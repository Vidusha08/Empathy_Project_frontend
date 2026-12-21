export function isTrueFalseQuickCheck(step) {
  const questionType = String(step?.question_type || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (["true_false", "truefalse"].includes(questionType)) return true;
  const options = Array.isArray(step?.options)
    ? step.options.map((option) => String(option).trim().toLowerCase()).sort()
    : [];
  if (options.length === 2 && options[0] === "false" && options[1] === "true") return true;
  return /\btrue\s+or\s+false\b/i.test(String(step?.question || ""));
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
  const normalized = response.trim().toLowerCase();
  if (Array.isArray(step.options) && step.options.length > 0) {
    return step.options.some(
      (option) => typeof option === "string" && option.trim().toLowerCase() === normalized,
    );
  }
  const questionType = String(step.question_type || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["yes_no", "yesno"].includes(questionType)) {
    return ["yes", "no"].includes(normalized);
  }
  if (["true_false", "truefalse"].includes(questionType) || isTrueFalseQuickCheck(step)) {
    return ["true", "false"].includes(normalized);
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

export function getAssessmentPresentation(assessment, duplicateSubmission = false) {
  if (!assessment || typeof assessment !== "object" || Array.isArray(assessment)) return null;

  const outcome = typeof assessment.outcome === "string" ? assessment.outcome : "unknown";
  const titleByOutcome = {
    correct: "Correct",
    incorrect: "Not quite yet",
    partially_correct: "Partly correct",
    reflective_acknowledged: "Reflection received",
  };
  const title = outcome === "correct" && assessment.verified !== true
    ? "Assessment result needs review"
    : titleByOutcome[outcome] || "Assessment update";
  const feedback = typeof assessment.feedback === "string" ? assessment.feedback.trim() : "";
  const explanation = typeof assessment.explanation === "string" ? assessment.explanation.trim() : "";
  const detail = [feedback, explanation !== feedback ? explanation : ""]
    .filter(Boolean)
    .join("\n\n");

  return {
    outcome,
    title,
    detail,
    objectiveCompleted: assessment.objective_completed === true,
    duplicateSubmission: duplicateSubmission || assessment.duplicate_submission === true,
  };
}

export function getAssessmentStatusLabel(status) {
  const labels = {
    assessment_not_pending: "No assessment is currently pending.",
    assessment_context_missing: "Choose a learning activity to start an assessment.",
  };
  return labels[status] || "";
}
