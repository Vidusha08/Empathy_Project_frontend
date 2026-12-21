const normalizeReflectionText = (value) =>
  String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function findVerifiedReflectionAssessment(
  messages,
  { reflectionText, itemId, skillId, objectiveId } = {},
) {
  if (!Array.isArray(messages)) return null;
  const expectedText = normalizeReflectionText(reflectionText);
  if (!expectedText) return null;

  for (let index = messages.length - 1; index > 0; index -= 1) {
    const candidate = messages[index];
    const precedingMessage = messages[index - 1];
    const assessment = candidate?.assessment;
    const submissionType = candidate?.assessmentSubmissionType
      || assessment?.metadata?.submission_type;
    const submittedText = String(precedingMessage?.content || "")
      .replace(/^\s*Reflection:\s*/i, "");

    if (
      candidate?.role === "assistant"
      && submissionType === "reflection"
      && typeof candidate.interactionId === "string"
      && candidate.interactionId
      && assessment?.verified === true
      && assessment.objective_completed === false
      && assessment.objective_completion_eligible === false
      && assessment.item_id === itemId
      && assessment.objective_id === objectiveId
      && assessment.metadata?.skill_id === skillId
      && precedingMessage?.role === "user"
      && normalizeReflectionText(submittedText) === expectedText
    ) {
      return {
        reflectionText,
        interactionId: candidate.interactionId,
        assessment,
      };
    }
  }

  return null;
}
