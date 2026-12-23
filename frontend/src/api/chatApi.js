// src/api/chatApi.js
import api from "../utils/axiosInstance.js";

/**
 * @typedef {Object} LearningResponse
 * @property {string} [action] Optional backend-owned response action.
 * @property {Object} [action_metadata] Optional backend action details.
 * @property {string} [status] Explicit backend status, normalized from its status fields.
 * @property {Object[]} steps Backend step objects; `type` distinguishes answers, objectives, activities, and checks.
 * @property {Object} [assessment] Complete AssessmentAgent result, when supplied.
 * @property {Object} learning_context Backend learning context.
 * @property {string} message Backward-compatible display alias.
 * @property {Object|null} learningObjective Backward-compatible objective alias.
 * @property {Object|null} recommendedActivity Backward-compatible activity alias.
 */
/**
 * @returns {Promise<LearningResponse>}
 * Preserves backend-owned actions, typed steps, and assessment outcomes.
 * Status is normalized only from explicit backend status fields.
 */
export async function sendMessage(
  question,
  answerStyleOrOptions = "short",
  historyParam = [],
  conversationIdParam = "default",
  requestIdParam = null,
  personalPracticeContextParam = null,
) {
  const hasOptionsObject = typeof answerStyleOrOptions === "object" && answerStyleOrOptions !== null;
  const answerStyle = hasOptionsObject
    ? answerStyleOrOptions.answerStyle || answerStyleOrOptions.answer_style || "short"
    : answerStyleOrOptions || "short";
  const history = hasOptionsObject
    ? answerStyleOrOptions.history || []
    : historyParam || [];
  const conversationId = hasOptionsObject
    ? answerStyleOrOptions.conversationId || answerStyleOrOptions.conversation_id || "default"
    : conversationIdParam || "default";
  const requestId = hasOptionsObject
    ? answerStyleOrOptions.requestId || answerStyleOrOptions.request_id || null
    : requestIdParam;
  const personalPracticeContext = hasOptionsObject
    ? answerStyleOrOptions.personalPracticeContext || answerStyleOrOptions.personal_practice_context || null
    : personalPracticeContextParam;

  const finalRequestId = requestId || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  const payload = {
    question,
    answer_style: answerStyle,
    request_id: finalRequestId,
    conversation_id: conversationId,
    history: Array.isArray(history) ? history : [],
  };
  if (personalPracticeContext && typeof personalPracticeContext === "object") {
    payload.personal_practice_context = personalPracticeContext;
  }

  const apiResponse = await api.post("/api/learning-response", payload);

  const data = apiResponse?.data;
  const responseData = data && typeof data === "object" && !Array.isArray(data)
    ? data
    : {};
  const context = responseData.learning_context
    && typeof responseData.learning_context === "object"
    && !Array.isArray(responseData.learning_context)
    ? responseData.learning_context
    : responseData;
  const steps = Array.isArray(responseData.steps) ? responseData.steps : [];
  const hasAssessment = responseData.assessment !== null
    && typeof responseData.assessment === "object"
    && !Array.isArray(responseData.assessment);
  const isAssessmentResponse = responseData.active_agent === "assessment_agent" || hasAssessment;
  const recommendedActivity = context.recommended_activity
    ?? context.recommendedActivity
    ?? responseData.recommended_activity
    ?? responseData.recommendedActivity
    ?? null;
  const messageText = responseData.response
    ?? responseData.educational_response
    ?? responseData.answer
    ?? context.message
    ?? "";

  return {
    ...responseData,
    learning_context: context,
    message: messageText,
    response: responseData.response ?? messageText,
    educational_response: responseData.educational_response ?? messageText,
    active_agent: responseData.active_agent
      ?? context.active_agent
      ?? (isAssessmentResponse
        ? "assessment_agent"
        : steps.length > 0
          ? "tutor_agent"
          : "general_empathy_agent"),
    role: responseData.role ?? "assistant",
    status: context.status ?? responseData.status ?? responseData.assessment_status,
    emotion: context.detected_emotion ?? "calm",
    skill: context.skill ?? responseData.skill ?? null,
    topic: context.topic ?? responseData.topic ?? null,
    learningObjective: context.learning_objective
      ?? context.learningObjective
      ?? responseData.learningObjective
      ?? responseData.learning_objective
      ?? null,
    nextIncompleteObjective: context.next_incomplete_objective
      ?? context.nextIncompleteObjective
      ?? responseData.nextIncompleteObjective
      ?? null,
    progressRecommendation: context.progress_recommendation
      ?? context.progressRecommendation
      ?? responseData.progressRecommendation
      ?? null,
    recommendedActivity,
    followupActivity: context.followup_activity ?? context.followupActivity ?? null,
    personalPracticeCompleted: Boolean(
      context.personal_practice_completed ?? context.personalPracticeCompleted,
    ),
    progressItemId: recommendedActivity?.progress_item_id ?? null,
    progressObjectiveId: recommendedActivity?.progress_objective_id ?? null,
    progressItemType: recommendedActivity?.progress_item_type ?? null,
    sourcePage: context.source_page ?? context.sourcePage ?? responseData.sourcePage ?? null,
    steps,
    suggested_questions: Array.isArray(responseData.suggested_questions)
      ? responseData.suggested_questions
        .filter((q) => typeof q === "string" && q.trim())
        .map((q) => q.trim())
      : [],
    interactionId: responseData.interaction_id ?? responseData.interactionId ?? null,
    conversationId: responseData.conversation_id ?? responseData.conversationId ?? conversationId,
    safety: responseData.safety === true,
    riskLevel: responseData.risk_level ?? responseData.riskLevel ?? null,
    qualifyingEventCount: responseData.qualifying_event_count ?? responseData.qualifyingEventCount ?? null,
    accessRestricted: responseData.access_restricted === true || responseData.accessRestricted === true,
    restrictionActive: responseData.restriction_active === true || responseData.restrictionActive === true,
    screeningRequired: responseData.screening_required === true || responseData.screeningRequired === true,
    screeningCompleted: responseData.screening_completed === true || responseData.screeningCompleted === true,
    authorisationStatus: responseData.authorisation_status ?? responseData.authorisationStatus ?? "none",
    restrictionExpiresAt: responseData.restriction_expires_at ?? responseData.restrictionExpiresAt ?? null,
    counsellorContacts: responseData.counsellor_contacts ?? responseData.counsellorContacts ?? [],
    urgentGuidance: responseData.urgent_guidance ?? responseData.urgentGuidance ?? null,
  };
}

export async function getSafetyStatus() {
  const { data } = await api.get("/api/safety/status");
  return data;
}

export async function submitSafetyScreening(answers) {
  const { data } = await api.post("/api/safety/screening", answers);
  return data;
}

export async function getSafetyCases(includeResolved = false) {
  const { data } = await api.get("/api/safety/cases", {
    params: includeResolved ? { include_resolved: "true" } : undefined,
  });
  return data;
}

export async function resolveSafetyRestriction(studentId, notes = "") {
  const { data } = await api.post(`/api/safety/resolve/${encodeURIComponent(studentId)}`, {
    notes: notes.trim() || undefined,
  });
  return data;
}

export async function getLearningHistory(conversationId = null) {
  const params = conversationId ? { conversation_id: conversationId } : undefined;
  const { data } = await api.get("/api/learning-history", params ? { params } : undefined);
  return Array.isArray(data.interactions) ? data.interactions : [];
}

export async function createConversation({ conversationId = null, title = "New Chat", mode = "unified" } = {}) {
  const payload = { title, mode };
  if (conversationId) {
    payload.conversation_id = conversationId;
  }
  const { data } = await api.post("/api/conversations", payload);
  return data.conversation || { conversation_id: data.conversation_id };
}

export async function listConversations() {
  const { data } = await api.get("/api/conversations");
  return Array.isArray(data.conversations) ? data.conversations : [];
}

export async function getConversation(conversationId) {
  const { data } = await api.get(`/api/conversations/${encodeURIComponent(conversationId)}`);
  return data;
}

export async function deleteConversation(conversationId) {
  const { data } = await api.delete(`/api/conversations/${encodeURIComponent(conversationId)}`);
  return data;
}
