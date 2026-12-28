const INTERNAL_MARKER_LINE_RE = /^\s*\[(?:RESPONSE\s+STYLE|LANGUAGE\s+PREFERENCE|USER\s+PREFERENCE|CONVERSATIONAL\s+CONTEXT)\s*:[^\]]*\]\s*(?:\r?\n+|$)/i;

/**
 * Strips leading legacy internal prompt metadata markers (e.g. `[RESPONSE STYLE: short]`)
 * without altering legitimate student-facing bracketed text.
 */
export function stripInternalPromptMarkers(text) {
  if (typeof text !== "string" || !text) {
    return "";
  }
  let cleaned = text;
  while (INTERNAL_MARKER_LINE_RE.test(cleaned)) {
    cleaned = cleaned.replace(INTERNAL_MARKER_LINE_RE, "");
  }
  return cleaned.trimStart();
}

/**
 * Normalizes accidental backslash-escaped Markdown sequences (e.g. `\###`, `\*`, `\_`, `\-`)
 * and strips any legacy internal prompt metadata markers (e.g. `[RESPONSE STYLE: short]`)
 * so headings, lists, and emphasis render cleanly in the chat UI.
 */
export function normalizeMarkdownText(text) {
  if (typeof text !== "string" || !text) {
    return "";
  }
  return stripInternalPromptMarkers(text).replace(/\\([#*_\-])/g, "$1");
}
