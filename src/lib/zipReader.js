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

const MAX_FILES = 1000;
const MAX_FILE_BYTES = 300 * 1024;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
const MAX_DOCUMENTS = 15;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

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
  return isDocumentPath(path) ? MAX_DOCUMENT_BYTES : MAX_FILE_BYTES;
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

export async function readZipArchive(file, onProgress) {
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

  const wanted = entries.filter(
    (entry) =>
      !entry.name.endsWith("/") &&
      isWantedPath(entry.name) &&
      entry.uncompressedSize > 0 &&
      entry.uncompressedSize <= maxBytesFor(entry.name)
  );

  const textCandidates = wanted.filter((entry) => !isDocumentPath(entry.name));
  const documentCandidates = wanted.filter((entry) => isDocumentPath(entry.name));

  const truncated = textCandidates.length > MAX_FILES || documentCandidates.length > MAX_DOCUMENTS;
  const chosen = [...textCandidates.slice(0, MAX_FILES), ...documentCandidates.slice(0, MAX_DOCUMENTS)];

  const files = [];
  let totalBytes = 0;

  for (let i = 0; i < chosen.length; i++) {
    const entry = chosen[i];

    if (onProgress) onProgress({ current: i + 1, total: chosen.length, label: entry.name });

    if (entry.localOffset + 30 > buffer.byteLength) continue;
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

    if (totalBytes >= MAX_TOTAL_BYTES) continue;

    const text = decoder.decode(data);
    if (!text.trim()) continue;

    totalBytes += data.length;
    files.push({ path: entry.name, size, kind: "text", text });
  }

  files.sort((a, b) => a.path.localeCompare(b.path));

  return {
    files,
    truncated,
    ignored: entries.length - files.length
  };
}