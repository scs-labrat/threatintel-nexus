// Spreads the analysed portion across the whole document so later pages are not ignored
export function sampleText(text, maxChars, windows = 6) {
  const source = String(text || "");
  if (source.length <= maxChars) return source;

  const size = Math.floor(maxChars / windows);
  const gap = Math.max(0, source.length - size);
  const parts = [];

  for (let i = 0; i < windows; i += 1) {
    const start = Math.round((gap * i) / (windows - 1));
    parts.push(source.slice(start, start + size).trim());
  }

  return parts.join("\n\n[...]\n\n");
}