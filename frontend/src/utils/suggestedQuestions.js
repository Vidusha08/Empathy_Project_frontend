/**
 * Normalize and deduplicate backend-provided suggested questions while preserving
 * the canonical recommendation order (1. Next Objective, 2. Another Incomplete Objective).
 */
export function normalizeSuggestedQuestions(questions, maxCount = 2) {
  if (!Array.isArray(questions)) return [];
  const seen = new Set();
  const normalized = [];

  for (const item of questions) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
    if (normalized.length >= maxCount) break;
  }

  return normalized;
}
