const SAFETY_CUE_PATTERNS = [
  /\b(want to die|wish i were dead|don'?t want to live|life isn'?t worth living|no reason to live)\b/i,
  /\b(suicidal|suicide|kill myself|ending my life|end my life)\b/i,
  /\b(harming myself|hurting myself|hurt myself|cut myself|took an overdose|overdose)\b/i,
  /\b(want to disappear forever|can'?t go on like this|can'?t go on with this|feeling trapped|completely hopeless|no way out)\b/i,
];

export function hasPotentialSafetyCue(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  const normalized = text.trim();
  return SAFETY_CUE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function resolveActivityModalAction({ text = "", actionType = "submit", isCompleted = false } = {}) {
  if (actionType === "interrupt_to_chat") {
    return { route: "chat_interrupt", markComplete: false };
  }
  if (!isCompleted && hasPotentialSafetyCue(text)) {
    return { route: "chat_interrupt", markComplete: false };
  }
  return { route: "complete_activity", markComplete: true };
}
