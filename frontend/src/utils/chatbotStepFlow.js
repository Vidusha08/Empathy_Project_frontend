import { isPersonalPractice } from "./embeddedActivityMeta.js";

const itemIdOf = (item) => {
  if (!item || typeof item !== "object") return "";
  return String(item.progress_item_id || item.id || item.item_id || item.activity_id || "").trim();
};

/**
 * Find the existing authored Personal Practice (Grounding Practice or Reflection)
 * belonging to the given learning objective.
 */
export function findObjectivePersonalPractice({
  skillDetail = null,
  sourceMessage = null,
  skillId = "",
  objectiveId = "",
} = {}) {
  const resolvedSkillId = String(
    skillId
    || skillDetail?.skill_id
    || skillDetail?.id
    || sourceMessage?.skill?.skill_id
    || sourceMessage?.skill?.id
    || "",
  ).trim();
  const resolvedObjectiveId = String(
    objectiveId
    || sourceMessage?.learningObjective?.objective_id
    || sourceMessage?.learningObjective?.id
    || sourceMessage?.progressObjectiveId
    || "",
  ).trim();

  const objectives = Array.isArray(skillDetail?.objectives)
    ? skillDetail.objectives
    : (Array.isArray(sourceMessage?.skill?.objectives) ? sourceMessage.skill.objectives : []);
  const matchedObjective = resolvedObjectiveId
    ? objectives.find((obj) => String(obj?.objective_id || obj?.id || "").trim() === resolvedObjectiveId)
    : null;

  const normalizePractice = (raw, fallbackTitle = "Personal Practice") => {
    if (!raw || typeof raw !== "object") return null;
    const id = itemIdOf(raw);
    if (!id) return null;
    const type = String(raw.type || raw.item_type || (raw.category === "reflection" ? "reflection" : "activity")).trim();
    const content = raw.content || raw.instructions || raw.question || raw.prompt || raw.description || "";
    return {
      ...raw,
      id,
      item_id: raw.item_id || id,
      type,
      title: raw.title || (type === "reflection" ? "Personal Reflection" : fallbackTitle),
      display_category: raw.display_category || "Personal Practice",
      content,
      skill_id: raw.skill_id || resolvedSkillId || undefined,
      objective_id: raw.objective_id || resolvedObjectiveId || undefined,
      progress_item_id: raw.progress_item_id || id,
      progress_item_type: raw.progress_item_type || type,
      progress_objective_id: raw.progress_objective_id || raw.objective_id || resolvedObjectiveId || undefined,
    };
  };

  if (matchedObjective) {
    const candidateLists = [
      ...(Array.isArray(matchedObjective.activities) ? matchedObjective.activities : []),
      ...(Array.isArray(matchedObjective.items) ? matchedObjective.items : []),
      ...(Array.isArray(matchedObjective.learning_items) ? matchedObjective.learning_items : []),
    ];
    const authoredPractice = candidateLists.find((item) => isPersonalPractice(item));
    if (authoredPractice) {
      return normalizePractice(authoredPractice);
    }

    const rawReflection = Array.isArray(matchedObjective.reflection)
      ? matchedObjective.reflection[0]
      : matchedObjective.reflection;
    if (rawReflection && typeof rawReflection === "object") {
      const normalizedReflection = normalizePractice({
        ...rawReflection,
        type: rawReflection.type || "reflection",
        category: rawReflection.category || "reflection",
        display_category: rawReflection.display_category || "Personal Practice",
        completion_policy: (
          rawReflection.completion_policy && rawReflection.completion_policy !== "unsupported"
            ? rawReflection.completion_policy
            : "reflection_receipt"
        ),
        completion_evidence_version: rawReflection.completion_evidence_version || 1,
      }, "Personal Reflection");
      if (normalizedReflection) return normalizedReflection;
    }
  }

  const msgRec = sourceMessage?.recommendedActivity;
  if (msgRec && isPersonalPractice(msgRec)) {
    const msgRecObjId = String(msgRec.objective_id || msgRec.progress_objective_id || "").trim();
    if (!resolvedObjectiveId || !msgRecObjId || msgRecObjId === resolvedObjectiveId) {
      return normalizePractice(msgRec);
    }
  }

  return null;
}

/**
 * Find the next incomplete related activity or video for the current objective,
 * prioritizing items listed in backend `missing_completion_items` and hydrating
 * full metadata from `skillDetail` / `sourceMessage.skill`.
 */
export function findMissingObjectiveActivityOrVideo({
  missingCompletionItems = [],
  skillDetail = null,
  sourceMessage = null,
  skillId = "",
  objectiveId = "",
  completedItemIds = new Set(),
} = {}) {
  const completedSet = completedItemIds instanceof Set
    ? completedItemIds
    : new Set(Array.isArray(completedItemIds) ? completedItemIds : []);

  const resolvedSkillId = String(
    skillId
    || skillDetail?.skill_id
    || skillDetail?.id
    || sourceMessage?.skill?.skill_id
    || sourceMessage?.skill?.id
    || "",
  ).trim();
  const resolvedObjectiveId = String(
    objectiveId
    || sourceMessage?.learningObjective?.objective_id
    || sourceMessage?.learningObjective?.id
    || sourceMessage?.progressObjectiveId
    || "",
  ).trim();

  const objectives = Array.isArray(skillDetail?.objectives)
    ? skillDetail.objectives
    : (Array.isArray(sourceMessage?.skill?.objectives) ? sourceMessage.skill.objectives : []);
  const matchedObjective = resolvedObjectiveId
    ? objectives.find((obj) => String(obj?.objective_id || obj?.id || "").trim() === resolvedObjectiveId)
    : null;

  const candidateMap = new Map();
  if (matchedObjective) {
    const orderedSources = [
      ...(Array.isArray(matchedObjective.activities) ? matchedObjective.activities.map((item) => ({ ...item, type: item?.type || "activity" })) : []),
      ...(Array.isArray(matchedObjective.videos) ? matchedObjective.videos.map((item) => ({ ...item, type: item?.type || "video" })) : []),
      ...(Array.isArray(matchedObjective.items) ? matchedObjective.items : []),
      ...(Array.isArray(matchedObjective.learning_items) ? matchedObjective.learning_items : []),
    ];
    for (const raw of orderedSources) {
      if (!raw || typeof raw !== "object") continue;
      const id = itemIdOf(raw);
      if (!id || candidateMap.has(id)) continue;
      candidateMap.set(id, raw);
    }
  }

  const normalizeCandidate = (raw, fallbackType = "activity", fallbackTitle = "") => {
    if (!raw || typeof raw !== "object") return null;
    const id = itemIdOf(raw);
    if (!id || completedSet.has(id)) return null;
    const rawType = String(raw.type || raw.item_type || fallbackType || "activity").trim().toLowerCase();
    const normalizedType = rawType === "video" ? "video" : "activity";
    if (!["activity", "practice", "video"].includes(rawType)) return null;
    if (isPersonalPractice(raw)) return null;
    const content = raw.content || raw.instructions || raw.description || raw.question || "";
    return {
      ...raw,
      id,
      item_id: raw.item_id || id,
      type: normalizedType,
      title: raw.title || fallbackTitle || (normalizedType === "video" ? "Related Video" : "Related Activity"),
      content,
      skill_id: raw.skill_id || resolvedSkillId || undefined,
      objective_id: raw.objective_id || resolvedObjectiveId || undefined,
      progress_item_id: raw.progress_item_id || id,
      progress_item_type: raw.progress_item_type || normalizedType,
      progress_objective_id: raw.progress_objective_id || raw.objective_id || resolvedObjectiveId || undefined,
    };
  };

  const missingList = Array.isArray(missingCompletionItems) ? missingCompletionItems : [];
  for (const missing of missingList) {
    if (!missing || typeof missing !== "object") continue;
    const missingType = String(missing.type || "").trim().toLowerCase();
    if (!["activity", "practice", "video"].includes(missingType)) continue;
    const missingId = itemIdOf(missing);
    if (!missingId || completedSet.has(missingId)) continue;
    const hydrated = candidateMap.get(missingId) || missing;
    const normalized = normalizeCandidate(hydrated, missingType, missing.title || "");
    if (normalized) return normalized;
  }

  for (const candidate of candidateMap.values()) {
    const normalized = normalizeCandidate(candidate);
    if (normalized) return normalized;
  }

  return null;
}

/**
 * Resolve what should happen when advancing into Step 3 (from understanding -> activity),
 * skipping an already-completed Personal Practice if a follow-up regular activity is available.
 */
export function resolveStep3Entry({
  sourceMessage,
  nextStep,
  completedItemIds = new Set(),
  recommendedItemIds = new Set(),
}) {
  const stepActivity = nextStep?.activity || sourceMessage?.recommendedActivity || null;
  const stepActivityId = itemIdOf(stepActivity);
  const personalCompleted = Boolean(sourceMessage?.personalPracticeCompleted)
    || (stepActivityId && isPersonalPractice(stepActivity) && completedItemIds.has(stepActivityId));

  if (personalCompleted) {
    const followup = sourceMessage?.followupActivity || null;
    const followupId = itemIdOf(followup);
    if (followup && followupId && !completedItemIds.has(followupId) && !recommendedItemIds.has(followupId)) {
      return {
        kind: "followup_activity",
        activity: followup,
        step: {
          step: 4,
          type: "activity",
          content: followup.content || followup.instructions || followup.description || "",
          activity: followup,
        },
        flowAction: "activity",
        content: "You've already completed the personal practice for this objective. Here is a follow-up activity you can try next.",
      };
    }
    if (stepActivity && isPersonalPractice(stepActivity)) {
      return {
        kind: "step",
        activity: stepActivity,
        step: nextStep || {
          step: 3,
          type: "activity",
          content: stepActivity.content || stepActivity.instructions || stepActivity.description || "",
          activity: stepActivity,
        },
        flowAction: "activity",
        isPracticeReattempt: true,
        content: "You've already completed this Personal Practice before. You can revisit and submit it again below without changing your course progress.",
      };
    }
    return {
      kind: "complete",
      content: "You've already completed the personal practice and activities for this objective. Let me know if you'd like to explore another topic.",
    };
  }

  return {
    kind: "step",
    activity: stepActivity,
    step: nextStep,
    flowAction: "activity",
    content: "Great. Let's continue with the approved activity.",
  };
}

/**
 * Resolve what should happen after Step 3 (Personal Practice) or Step 4 (regular activity) completes.
 */
export function resolvePostActivityTransition({
  sourceMessage,
  nextStep = null,
  completedItemIds = new Set(),
  recommendedItemIds = new Set(),
}) {
  const currentActivity = sourceMessage?.step?.activity || sourceMessage?.recommendedActivity || null;
  if (isPersonalPractice(currentActivity)) {
    const followup = sourceMessage?.followupActivity || null;
    const followupId = itemIdOf(followup);
    if (
      followup
      && followupId
      && !isPersonalPractice(followup)
      && !completedItemIds.has(followupId)
      && !recommendedItemIds.has(followupId)
    ) {
      const activityTitle = followup.title || "the required learning activity";
      return {
        kind: "followup_prompt",
        activity: followup,
        flowAction: "followup_confirm",
        content: `You've completed the Personal Practice, but the required learning activity for this objective is not completed yet. Would you like to continue with ${activityTitle} now? You can start it now or continue it later.`,
      };
    }
    return {
      kind: "complete",
      content: "Thanks for completing this personal practice. You can continue chatting whenever you're ready.",
    };
  }

  if (nextStep && nextStep.type !== "activity") {
    return {
      kind: "next_step",
      step: nextStep,
      flowAction: "practice",
      content: "Thanks for trying that activity. Let's check one idea from what we explored.",
    };
  }

  return {
    kind: "complete",
    content: "Thanks for completing this step. You can continue chatting whenever you're ready.",
  };
}

const POSITIVE_CONFIRM_RE = /^(?:yes(?:\s*,?\s*(?:let'?s\s+continue|please|start\s+(?:it\s+)?now|sure|ok|okay))?|start\s+(?:it\s+)?now|let'?s\s+(?:do\s+it|continue|start)|sure|ok(?:ay)?)[.!]?$/i;
const POSTPONE_RE = /^(?:i'?ll\s+do\s+it\s+later|do\s+it\s+later|later|not\s+now|maybe\s+later|skip\s+for\s+now|no(?:\s*,?\s*thanks?)?)[.!]?$/i;

export function isPositiveFollowupConfirmation(text = "") {
  return POSITIVE_CONFIRM_RE.test(String(text || "").trim());
}

export function isPostponeFollowupResponse(text = "") {
  return POSTPONE_RE.test(String(text || "").trim());
}

export function findActiveFollowupConfirmMessage(messages = []) {
  if (!Array.isArray(messages)) return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg
      && msg.role === "assistant"
      && msg.flowAction === "followup_confirm"
      && !msg.flowHandled
      && msg.followupActivity
    ) {
      return msg;
    }
  }
  return null;
}

export function findActivePersonalPracticeInviteMessage(messages = []) {
  if (!Array.isArray(messages)) return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg
      && msg.role === "assistant"
      && msg.flowAction === "personal_practice_invite"
      && !msg.flowHandled
      && (msg.recommendedActivity || msg.step?.activity)
    ) {
      return msg;
    }
  }
  return null;
}

/**
 * Build the Step 3 Personal Practice preview payload shown when the student
 * accepts the post-reading Personal Practice invitation.
 */
export function buildPersonalPracticePreview({
  personalPractice,
  objTitle = "Lesson Content",
  completedItemIds = new Set(),
} = {}) {
  if (!personalPractice || typeof personalPractice !== "object") return null;
  const practiceId = itemIdOf(personalPractice);
  const completedSet = completedItemIds instanceof Set
    ? completedItemIds
    : new Set(Array.isArray(completedItemIds) ? completedItemIds : []);
  const isPracticeReattempt = Boolean(practiceId && completedSet.has(practiceId));
  const content = isPracticeReattempt
    ? "You've already completed this Personal Practice before. You can revisit and submit it again below without changing your course progress."
    : `Now that you've finished reading "${objTitle || "this lesson"}", try this Personal Practice for this objective.`;
  const step = {
    step: 3,
    type: "activity",
    content: personalPractice.content || personalPractice.question || personalPractice.instructions || "",
    activity: personalPractice,
  };
  return {
    practiceId,
    isPracticeReattempt,
    content,
    step,
  };
}

/**
 * Resolve the student's choice ("Yes, let's continue" / "Yes" / "Start it now" / "Let's do it"
 * vs "I'll do it later") on the Step 3 -> Step 4 confirmation prompt.
 */
export function resolveFollowupChoice({
  sourceMessage,
  choiceText = "",
  completedItemIds = new Set(),
  recommendedItemIds = new Set(),
}) {
  const followup = sourceMessage?.followupActivity || null;
  const followupId = itemIdOf(followup);
  const isYes = isPositiveFollowupConfirmation(choiceText);

  if (!isYes) {
    return {
      kind: "deferred",
      activity: followup,
      content: "No problem! We'll keep this activity pending for later. Feel free to ask any other questions whenever you're ready.",
    };
  }

  if (
    followup
    && followupId
    && !isPersonalPractice(followup)
    && !completedItemIds.has(followupId)
    && !recommendedItemIds.has(followupId)
  ) {
    return {
      kind: "followup_activity",
      activity: followup,
      step: {
        step: 4,
        type: "activity",
        content: followup.content || followup.instructions || followup.description || "",
        activity: followup,
      },
      flowAction: "activity",
      content: "Great. Let's continue with the activity.",
    };
  }

  return {
    kind: "complete",
    content: "You've already completed the activity for this objective. You can continue chatting whenever you're ready.",
  };
}

/**
 * Extract all completed item IDs from getOverallProgress() response into a Set.
 */
export function extractCompletedItemIds(progressData) {
  const completedIds = new Set();
  if (!progressData || typeof progressData !== "object") return completedIds;

  for (const entry of progressData.skills || progressData.progress || []) {
    for (const cid of entry?.completed_item_ids || []) {
      if (cid) completedIds.add(String(cid));
    }
  }
  for (const cid of progressData.completed_item_ids || []) {
    if (cid) completedIds.add(String(cid));
  }
  return completedIds;
}

/**
 * Return false when a saved sessionStorage flow snapshot references an activity
 * or followup activity that is already completed in authoritative backend progress.
 */
export function shouldRestoreSessionFlow(savedFlow, completedItemIds = new Set()) {
  if (!savedFlow || typeof savedFlow !== "object" || !savedFlow.flowAction) return false;
  if (savedFlow.flowAction === "content_preview") {
    const items = Array.isArray(savedFlow.learningContent) ? savedFlow.learningContent : [];
    if (items.length === 0) return false;
    return getUnreadLearningContentItems(items, completedItemIds).length > 0;
  }
  const activity = savedFlow.recommendedActivity || savedFlow.followupActivity || null;
  const activityId = itemIdOf(activity);
  if (activityId && completedItemIds.has(activityId)) {
    return false;
  }
  return true;
}

/**
 * Return true only when a deferred activity exists and is not yet completed.
 */
export function shouldRestoreDeferredActivity(deferred, completedItemIds = new Set()) {
  const activity = deferred?.activity || null;
  const activityId = itemIdOf(activity);
  return Boolean(activity && activityId && !completedItemIds.has(activityId));
}

/**
 * Resolve canonical Skill title, Objective title, and learning_content items
 * from getSkill(skillId) detail or backend-supplied learning_context items.
 */
export function resolveCanonicalLearningContent({
  skillDetail = null,
  skill = null,
  learningObjective = null,
  skillId = "",
  objectiveId = "",
  fallbackContent = [],
} = {}) {
  const resolvedSkillId = String(
    skillId
    || skillDetail?.skill_id
    || skillDetail?.id
    || skill?.skill_id
    || skill?.id
    || "",
  ).trim();
  const resolvedObjectiveId = String(
    objectiveId
    || learningObjective?.objective_id
    || learningObjective?.id
    || "",
  ).trim();

  const skillTitle = String(
    skillDetail?.skill_title
    || skillDetail?.title
    || skill?.skill_title
    || skill?.title
    || "",
  ).trim();

  const objectives = Array.isArray(skillDetail?.objectives) ? skillDetail.objectives : [];
  const matchedObjective = objectives.find((obj) => (
    String(obj?.objective_id || obj?.id || "").trim() === resolvedObjectiveId
  )) || null;

  const objectiveTitle = String(
    matchedObjective?.objective_title
    || matchedObjective?.title
    || learningObjective?.objective_title
    || learningObjective?.title
    || "",
  ).trim();

  const rawItems = Array.isArray(matchedObjective?.learning_content) && matchedObjective.learning_content.length > 0
    ? matchedObjective.learning_content
    : (Array.isArray(learningObjective?.learning_content) && learningObjective.learning_content.length > 0
        ? learningObjective.learning_content
        : (Array.isArray(fallbackContent) ? fallbackContent : []));

  const items = rawItems
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const id = String(item.item_id || item.progress_item_id || item.id || "").trim();
      return {
        ...item,
        item_id: id,
        progress_item_id: id,
        progress_item_type: item.type || "text",
        skill_id: item.skill_id || resolvedSkillId,
        objective_id: item.objective_id || resolvedObjectiveId,
        type: item.type || "text",
        completion_policy: item.completion_policy || "content_read",
        completion_evidence_version: item.completion_evidence_version || 1,
      };
    })
    .filter((item) => Boolean(item.item_id));

  return {
    skillId: resolvedSkillId,
    objectiveId: resolvedObjectiveId,
    skillTitle,
    objectiveTitle,
    items,
  };
}

/**
 * Filter canonical learning_content items to those not yet marked completed.
 */
export function getUnreadLearningContentItems(items = [], completedItemIds = new Set()) {
  if (!Array.isArray(items)) return [];
  const completedSet = completedItemIds instanceof Set
    ? completedItemIds
    : new Set(Array.isArray(completedItemIds) ? completedItemIds : []);
  return items.filter((item) => {
    const id = String(item?.item_id || item?.progress_item_id || item?.id || "").trim();
    return Boolean(id) && !completedSet.has(id);
  });
}
