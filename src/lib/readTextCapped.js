// Reads only the beginning of a text file so a very large dump never fills memory
export async function readTextCapped(url, maxChars) {
  const response = await fetch(url);

  if (!response.body || !response.body.getReader) {
    const text = await response.text();
    return text.slice(0, maxChars);
  }

  const reader = response.body.getReader();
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