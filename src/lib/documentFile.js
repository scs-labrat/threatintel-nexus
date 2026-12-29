import { base44 } from "@/api/base44Client";

// Hashes any File or Blob with SHA-256 so a document can be proven unchanged later.
export async function sha256(blob) {
  const buffer = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Reads only the beginning of a text file, straight from the browser, so a very
// large dump never fills memory and never has to be fetched back over the network.
export async function readFileCapped(file, maxChars) {
  if (!file.stream) {
    const text = await file.text();
    return text.slice(0, maxChars);
  }

  const reader = file.stream().getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let text = "";

  while (text.length < maxChars) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }

  reader.cancel().catch(() => {});
  return text.slice(0, maxChars);
}

// The original file is kept in private storage; only a short-lived signed link
// is ever handed to the browser.
export async function uploadDocumentFile(file) {
  // The hash is custody evidence, not a reason to lose the import: a browser
  // that cannot hash the file still stores it, just without a checksum.
  const [{ file_uri }, file_hash] = await Promise.all([
    base44.integrations.Core.UploadPrivateFile({ file }),
    sha256(file).catch(() => null)
  ]);

  return { file_uri, file_hash };
}

export function hasStoredFile(doc) {
  return !!(doc?.file_uri || doc?.file_url);
}

// Opens the original. Private files are signed on demand, so the link expires
// shortly after it is used and can never be shared as a permanent address.
export async function openStoredFile(doc) {
  // The tab is opened on the click itself, before signing, so the browser never
  // treats the link as a popup and blocks it.
  const tab = window.open("", "_blank");

  try {
    let url = null;

    if (doc?.file_uri) {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: doc.file_uri,
        expires_in: 300
      });
      url = signed_url;
    } else if (doc?.file_url) {
      url = doc.file_url;
    }

    if (!url) {
      tab?.close();
      return false;
    }

    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }

    return true;
  } catch (err) {
    tab?.close();
    throw err;
  }
}