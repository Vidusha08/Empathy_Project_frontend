import { isPersonalPractice } from "./embeddedActivityMeta.js";

const itemIdOf = (item) => {
  if (!item || typeof item !== "object") return "";
  return String(item.progress_item_id || item.id || item.item_id || item.activity_id || "").trim();
};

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
