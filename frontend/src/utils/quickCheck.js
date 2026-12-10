export function verifyQuickCheckAnswer(step, response) {
  if (typeof step?.correct_answer === "string") {
    if (typeof response !== "string") return null;
    return response.trim().toLowerCase() === step.correct_answer.trim().toLowerCase();
  }
  if (typeof step?.correct_answer !== "boolean") return null;

  const normalizedResponse = typeof response === "string" ? response.trim().toLowerCase() : "";
  let answer;
  if (["true", "yes"].includes(normalizedResponse)) {
    answer = true;
  } else if (["false", "no"].includes(normalizedResponse)) {
    answer = false;
  } else {
    return null;
  }

  return answer === step.correct_answer;
}

export function findActiveQuickCheckMessage(messages) {
  if (!Array.isArray(messages)) return null;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message?.role === "assistant"
      && message?.flowAction === "practice"
      && !message?.flowHandled
      && message?.step
    ) {
      return message;
    }
  }
  return null;
}

export function isQuickCheckResponse(step, response) {
  if (!step || typeof response !== "string" || !response.trim()) return false;
  if (typeof step.correct_answer === "boolean") {
    return verifyQuickCheckAnswer(step, response) !== null;
  }
  if (typeof step.correct_answer === "string" && Array.isArray(step.options)) {
    const normalized = response.trim().toLowerCase();
    return step.options.some(
      (option) => typeof option === "string" && option.trim().toLowerCase() === normalized,
    );
  }
  return false;
}

export function resolveQuickCheckSubmission(messages, response) {
  const activeQuickCheck = findActiveQuickCheckMessage(messages);
  if (activeQuickCheck && isQuickCheckResponse(activeQuickCheck.step, response)) {
    return { mode: "quick_check", activeQuickCheck };
  }
  return { mode: "chat", activeQuickCheck };
}
