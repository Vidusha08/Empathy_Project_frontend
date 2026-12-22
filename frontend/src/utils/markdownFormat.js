/**
 * Normalizes accidental backslash-escaped Markdown sequences (e.g. `\###`, `\*`, `\_`, `\-`)
 * so headings, lists, and emphasis render cleanly in the chat UI.
 */
export function normalizeMarkdownText(text) {
  if (typeof text !== "string" || !text) {
    return "";
  }
  return text.replace(/\\([#*_\-])/g, "$1");
}
