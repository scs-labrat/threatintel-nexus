// Turns a SQL script or database extract into a compact table structure, so the whole
// file can be analysed through its schema and rows instead of an arbitrary text slice.

const MAX_TABLES = 80;
const MAX_COLUMNS = 40;
const MAX_SAMPLES = 3;
const MAX_DIGEST_CHARS = 18000;
const MAX_INDICATORS_PER_TYPE = 150;

const TABLE_PATTERN =
  /create\s+(?:or\s+replace\s+)?(?:(?:global|local)\s+)?(?:temporary\s+|temp\s+|unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?([`"[\]]?[\w$.-]+[`"\]]?)\s*\(/gi;

const INSERT_PATTERN =
  /\binsert\s+(?:or\s+\w+\s+)?into\s+([`"[\]]?[\w$.-]+[`"\]]?)\s*(?:\([^;()]*\))?\s*values\s*([\s\S]*?);/gi;

const COPY_PATTERN = /^copy\s+([`"[\]]?[\w$.-]+[`"\]]?)[^\n]*from\s+stdin;[ \t]*\r?\n([\s\S]*?)\r?\n\\\./gim;

const CONSTRAINT_PATTERN = /^(primary|foreign|unique|constraint|key|index|check|fulltext|spatial|exclude)\b/i;

const INDICATOR_PATTERNS = [
  { entity_type: "url", pattern: /\bhttps?:\/\/[^\s"'<>`]+/gi },
  { entity_type: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { entity_type: "file_hash", pattern: /\b[a-f0-9]{64}\b|\b[a-f0-9]{40}\b|\b[a-f0-9]{32}\b/gi },
  {
    entity_type: "ip_address",
    pattern: /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g
  },
  {
    entity_type: "domain",
    pattern:
      /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|io|ru|ir|cn|info|biz|xyz|top|onion|co|uk|de|fr|me|site|online|su|pw|cc|tk)\b/gi
  }
];

const IGNORED_VALUES = new Set(["127.0.0.1", "0.0.0.0", "255.255.255.255", "localhost", "example.com"]);

function unquote(name) {
  return String(name || "")
    .replace(/^[`"[\]]+|[`"\]]+$/g, "")
    .trim();
}

function readParenBody(text, openIndex) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = openIndex; i < text.length; i += 1) {
    const char = text[i];

    if (inSingle) {
      if (char === "'" && text[i + 1] === "'") i += 1;
      else if (char === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (char === '"') inDouble = false;
      continue;
    }

    if (char === "'") inSingle = true;
    else if (char === '"') inDouble = true;
    else if (char === "(") depth += 1;
    else if (char === ")") {
      depth -= 1;
      if (depth === 0) return { body: text.slice(openIndex + 1, i), end: i };
    }
  }

  return { body: text.slice(openIndex + 1), end: text.length };
}

function splitColumns(body) {
  const parts = [];
  let current = "";
  let depth = 0;
  let inSingle = false;

  for (const char of body) {
    if (inSingle) {
      current += char;
      if (char === "'") inSingle = false;
      continue;
    }
    if (char === "'") {
      inSingle = true;
      current += char;
      continue;
    }
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += char;
  }

  if (current.trim()) parts.push(current);
  return parts;
}

function parseColumns(body) {
  return splitColumns(body)
    .map((part) => part.trim())
    .filter((part) => part && !CONSTRAINT_PATTERN.test(part))
    .map((part) => {
      const match = part.match(/^([`"[\]]?[\w$.-]+[`"\]]?)\s+([^,\n]+)/);
      if (!match) return null;
      return `${unquote(match[1])} ${match[2].replace(/\s+/g, " ").trim().slice(0, 40)}`;
    })
    .filter(Boolean);
}

function countTuples(text) {
  let depth = 0;
  let count = 0;
  let inSingle = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inSingle) {
      if (char === "'" && text[i + 1] === "'") i += 1;
      else if (char === "'") inSingle = false;
      continue;
    }
    if (char === "'") {
      inSingle = true;
      continue;
    }

    if (char === "(") {
      if (depth === 0) count += 1;
      depth += 1;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
    }
  }

  return count;
}

function sampleTuples(text, max) {
  const samples = [];
  let depth = 0;
  let start = -1;
  let inSingle = false;

  for (let i = 0; i < text.length && samples.length < max; i += 1) {
    const char = text[i];

    if (inSingle) {
      if (char === "'" && text[i + 1] === "'") i += 1;
      else if (char === "'") inSingle = false;
      continue;
    }
    if (char === "'") {
      inSingle = true;
      continue;
    }

    if (char === "(") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        samples.push(text.slice(start, i + 1).replace(/\s+/g, " ").slice(0, 180));
        start = -1;
      }
    }
  }

  return samples;
}

export function buildSqlDigest(text) {
  const source = String(text || "");
  const tables = new Map();
  const order = [];

  const ensure = (rawName) => {
    const name = unquote(rawName);
    if (!name) return null;

    const key = name.toLowerCase();
    if (!tables.has(key)) {
      if (order.length >= MAX_TABLES) return null;
      tables.set(key, { name, columns: [], rowCount: 0, samples: [] });
      order.push(key);
    }

    return tables.get(key);
  };

  let match;
  const createRe = new RegExp(TABLE_PATTERN.source, "gi");

  while ((match = createRe.exec(source))) {
    const table = ensure(match[1]);
    if (!table) continue;

    const openIndex = match.index + match[0].length - 1;
    const { body, end } = readParenBody(source, openIndex);

    table.columns = parseColumns(body).slice(0, MAX_COLUMNS);
    createRe.lastIndex = end + 1;
  }

  const insertRe = new RegExp(INSERT_PATTERN.source, "gi");

  while ((match = insertRe.exec(source))) {
    const table = ensure(match[1]);
    if (!table) continue;

    const values = match[2] || "";
    table.rowCount += countTuples(values);

    if (table.samples.length < MAX_SAMPLES) {
      table.samples.push(...sampleTuples(values, MAX_SAMPLES - table.samples.length));
    }
  }

  const copyRe = new RegExp(COPY_PATTERN.source, "gim");

  while ((match = copyRe.exec(source))) {
    const table = ensure(match[1]);
    if (!table) continue;

    const rows = (match[2] || "").split("\n").filter((line) => line.trim());
    table.rowCount += rows.length;

    if (table.samples.length < MAX_SAMPLES) {
      table.samples.push(...rows.slice(0, MAX_SAMPLES - table.samples.length).map((row) => row.slice(0, 180)));
    }
  }

  const list = order
    .map((key) => tables.get(key))
    .filter((table) => table.columns.length > 0 || table.rowCount > 0);

  if (list.length === 0) return { tables: [], rowCount: 0, digest: "" };

  const rowCount = list.reduce((sum, table) => sum + table.rowCount, 0);
  const lines = [
    `Database content: ${list.length} table${list.length === 1 ? "" : "s"}, ${rowCount.toLocaleString()} rows.`
  ];
  let length = lines[0].length;

  for (const table of list) {
    if (length > MAX_DIGEST_CHARS) break;

    const block = ["", `Table ${table.name}${table.rowCount ? ` (${table.rowCount.toLocaleString()} rows)` : ""}`];
    if (table.columns.length > 0) block.push(`  columns: ${table.columns.join(", ")}`);
    if (table.samples.length > 0) block.push(`  sample rows: ${table.samples.join(" | ")}`);

    const blockText = block.join("\n");
    lines.push(blockText);
    length += blockText.length + 1;
  }

  return { tables: list, rowCount, digest: lines.join("\n").slice(0, MAX_DIGEST_CHARS) };
}

function contextAround(source, index, value) {
  const start = Math.max(0, index - 80);
  const end = Math.min(source.length, index + value.length + 80);
  return source.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 200);
}

// Reads indicators straight from the file text, so nothing is missed by sampling or by the model
export function scanIndicators(text) {
  const source = String(text || "");
  if (!source) return [];

  const found = new Map();
  const covered = [];

  for (const { entity_type, pattern } of INDICATOR_PATTERNS) {
    let taken = 0;

    for (const match of source.matchAll(pattern)) {
      if (taken >= MAX_INDICATORS_PER_TYPE) break;

      const start = match.index;
      const end = start + match[0].length;

      // A domain inside an address or a link is already captured by that entity
      if (entity_type === "domain" && covered.some(([from, to]) => start >= from && start < to)) continue;

      const value = match[0].replace(/[.,;:'")\]]+$/, "");
      const key = `${entity_type}|${value.toLowerCase()}`;
      if (found.has(key) || IGNORED_VALUES.has(value.toLowerCase())) continue;

      found.set(key, { entity_type, value, context: contextAround(source, start, value) });
      if (entity_type === "url" || entity_type === "email") covered.push([start, end]);
      taken += 1;
    }
  }

  return [...found.values()];
}