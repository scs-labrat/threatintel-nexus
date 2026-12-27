const TEXT_EXTENSIONS = new Set([
  "js", "jsx", "mjs", "cjs", "ts", "tsx", "py", "rb", "go", "rs", "java", "kt", "kts", "scala",
  "swift", "php", "c", "h", "cc", "cpp", "hpp", "cs", "m", "mm", "pl", "pm", "r", "lua", "dart",
  "ex", "exs", "erl", "hs", "clj", "fs", "vb", "asm", "s", "sql", "sh", "bash", "zsh", "fish",
  "ps1", "bat", "cmd", "html", "htm", "css", "scss", "sass", "less", "vue", "svelte", "astro",
  "ejs", "hbs", "twig", "j2", "json", "jsonc", "json5", "yml", "yaml", "toml", "ini", "cfg",
  "conf", "config", "properties", "env", "xml", "plist", "gradle", "tf", "tfvars", "hcl", "cmake",
  "md", "markdown", "rst", "txt", "text", "csv", "tsv", "log", "adoc", "tex", "pem", "crt", "cer",
  "key", "pub", "asc", "gitignore", "gitattributes", "dockerignore", "npmrc", "editorconfig",
  "lock", "ipynb", "pcap", "yar", "yara", "rules"
]);

const EXTENSIONLESS_FILES = new Set([
  "dockerfile", "makefile", "rakefile", "gemfile", "procfile", "jenkinsfile", "vagrantfile",
  "brewfile", "justfile", "cmakelists.txt", "license", "readme", "changelog"
]);

const SKIP_FILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "composer.lock", "gemfile.lock",
  "poetry.lock", "cargo.lock", "go.sum"
]);

const SKIP_DIRECTORIES = [
  "node_modules", ".git", ".svn", ".hg", "dist", "build", "out", "target", "vendor",
  "__pycache__", ".venv", "venv", ".next", ".nuxt", ".cache", "coverage", "obj",
  ".idea", ".vscode", ".terraform", "pods", "deriveddata"
];

const DOC_EXTENSIONS = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
};

// Per-file readability caps only: the number of files in an archive is never capped,
// because files are unpacked a batch at a time as the run reaches them.
const MAX_FILE_BYTES = 300 * 1024;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

// Data files carry the indicators, so they get the room a single upload would get.
// A dump that is skipped here would never be analysed at all.
const DATA_EXTENSIONS = new Set([
  "sql", "csv", "tsv", "log", "json", "jsonc", "json5", "xml", "yara", "rules", "pcap"
]);
const MAX_DATA_FILE_BYTES = 4 * 1024 * 1024;

const archiveCache = new WeakMap();

function extensionOf(path) {
  const base = path.toLowerCase().split("/").pop() || "";
  const dot = base.lastIndexOf(".");
  return dot === -1 ? "" : base.slice(dot + 1);
}

function isDocumentPath(path) {
  return Object.hasOwn(DOC_EXTENSIONS, extensionOf(path));
}

function mimeFor(path) {
  return DOC_EXTENSIONS[extensionOf(path)] || "application/octet-stream";
}

function maxBytesFor(path) {
  if (isDocumentPath(path)) return MAX_DOCUMENT_BYTES;
  if (DATA_EXTENSIONS.has(extensionOf(path))) return MAX_DATA_FILE_BYTES;
  return MAX_FILE_BYTES;
}

function isWantedPath(path) {
  const lower = path.toLowerCase();
  const base = lower.split("/").pop();

  if (!base) return false;
  if (SKIP_FILES.has(base)) return false;
  if (SKIP_DIRECTORIES.some((dir) => lower.startsWith(`${dir}/`) || lower.includes(`/${dir}/`))) return false;

  const dot = base.lastIndexOf(".");
  if (dot === -1) return EXTENSIONLESS_FILES.has(base);

  const ext = base.slice(dot + 1);
  return TEXT_EXTENSIONS.has(ext) || isDocumentPath(base);
}

async function inflateRaw(raw) {
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function readDirectory(file) {
  const cached = archiveCache.get(file);
  if (cached) return cached;

  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser can't open ZIP archives. Try a recent Chrome, Edge, Firefox or Safari.");
  }

  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  let endOfDirectory = -1;
  const floor = Math.max(0, buffer.byteLength - 65557);
  for (let i = buffer.byteLength - 22; i >= floor; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      endOfDirectory = i;
      break;
    }
  }

  if (endOfDirectory < 0) throw new Error("That file isn't a valid ZIP archive.");

  const totalEntries = view.getUint16(endOfDirectory + 10, true);
  const directoryOffset = view.getUint32(endOfDirectory + 16, true);

  if (directoryOffset === 0xffffffff) {
    throw new Error("This archive uses the ZIP64 format, which isn't supported. Re-zip it as a standard archive.");
  }

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const entries = [];
  let pointer = directoryOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (pointer + 46 > buffer.byteLength) break;
    if (view.getUint32(pointer, true) !== 0x02014b50) break;

    const method = view.getUint16(pointer + 10, true);
    const compressedSize = view.getUint32(pointer + 20, true);
    const uncompressedSize = view.getUint32(pointer + 24, true);
    const nameLength = view.getUint16(pointer + 28, true);
    const extraLength = view.getUint16(pointer + 30, true);
    const commentLength = view.getUint16(pointer + 32, true);
    const localOffset = view.getUint32(pointer + 42, true);
    const name = decoder.decode(bytes.subarray(pointer + 46, pointer + 46 + nameLength));

    entries.push({ name, method, compressedSize, uncompressedSize, localOffset });
    pointer += 46 + nameLength + extraLength + commentLength;
  }

  const wanted = entries
    .filter(
      (entry) =>
        !entry.name.endsWith("/") &&
        isWantedPath(entry.name) &&
        entry.uncompressedSize > 0 &&
        entry.uncompressedSize <= maxBytesFor(entry.name)
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const directory = { view, bytes, entries, wanted };
  archiveCache.set(file, directory);
  return directory;
}

export async function listArchiveEntries(file) {
  const { entries, wanted } = await readDirectory(file);

  return {
    files: wanted.map((entry) => ({
      path: entry.name,
      size: entry.uncompressedSize,
      kind: isDocumentPath(entry.name) ? "document" : "text"
    })),
    ignored: entries.length - wanted.length
  };
}

export async function extractArchiveEntries(file, paths, onProgress) {
  const { view, bytes, wanted } = await readDirectory(file);
  const wantedPaths = new Set(paths);
  const targets = wanted.filter((entry) => wantedPaths.has(entry.name));
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const files = [];

  for (let i = 0; i < targets.length; i++) {
    const entry = targets[i];

    if (onProgress) onProgress({ current: i + 1, total: targets.length, label: entry.name });

    if (entry.localOffset + 30 > bytes.byteLength) continue;
    if (view.getUint32(entry.localOffset, true) !== 0x04034b50) continue;

    const localNameLength = view.getUint16(entry.localOffset + 26, true);
    const localExtraLength = view.getUint16(entry.localOffset + 28, true);
    const dataStart = entry.localOffset + 30 + localNameLength + localExtraLength;
    const raw = bytes.subarray(dataStart, dataStart + entry.compressedSize);

    let data;
    if (entry.method === 0) {
      data = raw;
    } else if (entry.method === 8) {
      data = await inflateRaw(raw);
    } else {
      continue;
    }

    const size = entry.uncompressedSize || data.length;

    if (isDocumentPath(entry.name)) {
      files.push({ path: entry.name, size, kind: "document", mime: mimeFor(entry.name), bytes: data });
      continue;
    }

    const text = decoder.decode(data);
    if (!text.trim()) continue;

    files.push({ path: entry.name, size, kind: "text", text });
  }

  return files;
}