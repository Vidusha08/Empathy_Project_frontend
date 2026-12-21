import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  findActiveFollowupConfirmMessage,
  isPositiveFollowupConfirmation,
  isPostponeFollowupResponse,
  resolveFollowupChoice,
  resolvePostActivityTransition,
  resolveStep3Entry,
} from "../utils/chatbotStepFlow.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const reflectionItem = {
  id: "reflection_04_02",
  progress_item_id: "reflection_04_02",
  progress_item_type: "reflection",
  type: "reflection",
  category: "reflection",
  display_category: "Personal Practice",
  practice_subtype: "Reflection",
  title: "Reflection: Spotting Your Thinking Traps",
  objective_id: "obj_04_02",
};

const groundingItem = {
  id: "grounding_04_01",
  progress_item_id: "grounding_04_01",
  progress_item_type: "activity",
  type: "practice",
  category: "grounding_practice",
  display_category: "Personal Practice",
  practice_subtype: "Grounding Practice",
  title: "Pause and Acknowledge",
  objective_id: "obj_04_01",
};

const regularActivity = {
  id: "activity_04_02_spot_thinking_trap",
  progress_item_id: "activity_04_02_spot_thinking_trap",
  progress_item_type: "activity",
  type: "activity",
  category: "activity",
  display_category: "Drag and Drop Activity",
  title: "Spot the Thinking Trap",
  objective_id: "obj_04_02",
};

test("1. Reflection pending shows Reflection in Step 3", () => {
  const entry = resolveStep3Entry({
    sourceMessage: {
      recommendedActivity: reflectionItem,
      followupActivity: regularActivity,
      personalPracticeCompleted: false,
    },
    nextStep: { step: 3, type: "activity", activity: reflectionItem },
    completedItemIds: new Set(),
    recommendedItemIds: new Set(),
  });
  assert.equal(entry.kind, "step");
  assert.equal(entry.activity.id, "reflection_04_02");
  assert.equal(entry.flowAction, "activity");
});

test("2. Grounding Practice pending shows Grounding Practice in Step 3", () => {
  const entry = resolveStep3Entry({
    sourceMessage: {
      recommendedActivity: groundingItem,
      followupActivity: regularActivity,
      personalPracticeCompleted: false,
    },
    nextStep: { step: 3, type: "activity", activity: groundingItem },
    completedItemIds: new Set(),
    recommendedItemIds: new Set(),
  });
  assert.equal(entry.kind, "step");
  assert.equal(entry.activity.id, "grounding_04_01");
  assert.equal(entry.flowAction, "activity");
});

test("3. Personal Practice submitted prompts confirmation before showing Step 4 regular activity", () => {
  const transition = resolvePostActivityTransition({
    sourceMessage: {
      step: { step: 3, type: "activity", activity: reflectionItem },
      recommendedActivity: reflectionItem,
      followupActivity: regularActivity,
    },
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(["reflection_04_02"]),
  });
  assert.equal(transition.kind, "followup_prompt");
  assert.equal(transition.flowAction, "followup_confirm");
  assert.equal(transition.activity.id, "activity_04_02_spot_thinking_trap");
  assert.match(transition.content, /You've completed the Personal Practice, but the required learning activity for this objective is not completed yet\. Would you like to continue with Spot the Thinking Trap now\? You can start it now or continue it later\./);

  const yesChoice = resolveFollowupChoice({
    sourceMessage: { followupActivity: regularActivity },
    choiceText: "Yes, let's continue",
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(["reflection_04_02"]),
  });
  assert.equal(yesChoice.kind, "followup_activity");
  assert.equal(yesChoice.activity.id, "activity_04_02_spot_thinking_trap");
  assert.equal(yesChoice.flowAction, "activity");

  const laterChoice = resolveFollowupChoice({
    sourceMessage: { followupActivity: regularActivity },
    choiceText: "I'll do it later",
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(["reflection_04_02"]),
  });
  assert.equal(laterChoice.kind, "deferred");
  assert.equal(laterChoice.activity.id, "activity_04_02_spot_thinking_trap");
});

test("4. Personal Practice already completed skips to regular activity", () => {
  const entry = resolveStep3Entry({
    sourceMessage: {
      recommendedActivity: reflectionItem,
      followupActivity: regularActivity,
      personalPracticeCompleted: true,
    },
    nextStep: { step: 3, type: "activity", activity: reflectionItem },
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(),
  });
  assert.equal(entry.kind, "followup_activity");
  assert.equal(entry.activity.id, "activity_04_02_spot_thinking_trap");
});

test("5. Both completed allows revisiting Personal Practice as a reattempt without blocking", () => {
  const entry = resolveStep3Entry({
    sourceMessage: {
      recommendedActivity: reflectionItem,
      followupActivity: regularActivity,
      personalPracticeCompleted: true,
    },
    nextStep: { step: 3, type: "activity", activity: reflectionItem },
    completedItemIds: new Set(["reflection_04_02", "activity_04_02_spot_thinking_trap"]),
    recommendedItemIds: new Set(),
  });
  assert.equal(entry.kind, "step");
  assert.equal(entry.activity.id, "reflection_04_02");
  assert.equal(entry.isPracticeReattempt, true);
  assert.equal(entry.flowAction, "activity");
});

test("6. Student leaves before submission preserves pending Personal Practice for resume", () => {
  const entry = resolveStep3Entry({
    sourceMessage: {
      recommendedActivity: groundingItem,
      followupActivity: regularActivity,
      personalPracticeCompleted: false,
    },
    nextStep: { step: 3, type: "activity", activity: groundingItem },
    completedItemIds: new Set(),
    recommendedItemIds: new Set(),
  });
  assert.equal(entry.kind, "step");
  assert.equal(entry.activity.id, "grounding_04_01");
});

test("7. Duplicate submission/recommendation does not re-recommend already recommended activity", () => {
  const transition = resolvePostActivityTransition({
    sourceMessage: {
      step: { step: 3, type: "activity", activity: reflectionItem },
      recommendedActivity: reflectionItem,
      followupActivity: regularActivity,
    },
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(["reflection_04_02", "activity_04_02_spot_thinking_trap"]),
  });
  assert.equal(transition.kind, "complete");
});

test("8. No follow-up activity completes gracefully without inventing an activity", () => {
  const transition = resolvePostActivityTransition({
    sourceMessage: {
      step: { step: 3, type: "activity", activity: reflectionItem },
      recommendedActivity: reflectionItem,
      followupActivity: null,
    },
    completedItemIds: new Set(["reflection_04_02"]),
    recommendedItemIds: new Set(["reflection_04_02"]),
  });
  assert.equal(transition.kind, "complete");
  assert.equal(transition.activity, undefined);
});

test("9. Grounding Practice completion prompts Step 4 confirmation without treating it as a Reflection", () => {
  const chatPageSrc = fs.readFileSync(path.resolve(__dirname, "../pages/ChatPage.jsx"), "utf8");
  assert.match(chatPageSrc, /isActualReflectionItem\s*=\s*\(/);
  assert.match(chatPageSrc, /assessModalReflection\s*=\s*isActivitySubmission\s*&&\s*isActualReflectionItem/);
  assert.match(chatPageSrc, /postTransition\?\.kind\s*!==\s*"followup_activity"/);

  const transition = resolvePostActivityTransition({
    sourceMessage: {
      step: { step: 3, type: "activity", activity: groundingItem },
      recommendedActivity: groundingItem,
      followupActivity: { ...regularActivity, objective_id: "obj_04_01", id: "activity_04_01" },
    },
    completedItemIds: new Set(["grounding_04_01"]),
    recommendedItemIds: new Set(["grounding_04_01"]),
  });
  assert.equal(transition.kind, "followup_prompt");
  assert.equal(transition.flowAction, "followup_confirm");
  assert.equal(transition.activity.id, "activity_04_01");
});

test("10. Duplicate reflection acknowledgement is prevented, confirmation choices render, and deferred resume state is persisted", () => {
  const chatMessageSrc = fs.readFileSync(path.resolve(__dirname, "../components/chat/ChatMessage.jsx"), "utf8");
  const chatPageSrc = fs.readFileSync(path.resolve(__dirname, "../pages/ChatPage.jsx"), "utf8");
  assert.match(chatMessageSrc, /assessmentPresentation\?\.detail\s*&&\s*content\.trim\(\)\s*===\s*assessmentPresentation\.detail\.trim\(\)/);
  assert.match(chatMessageSrc, /visibleFlowAction === "followup_confirm"/);
  assert.match(chatMessageSrc, /Yes, let&apos;s continue/);
  assert.match(chatMessageSrc, /I&apos;ll do it later/);
  assert.match(chatPageSrc, /if\s*\(!reflectionAssessmentSubmitted\)/);
  assert.match(chatPageSrc, /empathy_chat_flow_/);
  assert.match(chatPageSrc, /empathy_deferred_activity_/);
});

test("11. Positive typed/clicked confirmations launch ActivityPopupModal while postponement defers without opening", () => {
  for (const phrase of ["Yes, let's continue", "Yes", "Start it now", "Let's do it"]) {
    assert.equal(isPositiveFollowupConfirmation(phrase), true, `Expected positive confirmation for "${phrase}"`);
    const choice = resolveFollowupChoice({
      sourceMessage: { followupActivity: { ...regularActivity, id: "activity_04_01", title: "Two Voices – A Bad Quiz Result", asset_path: "/Lumi/skill_04/Skill%2004%20-%20Activity%2001.html" } },
      choiceText: phrase,
    });
    assert.equal(choice.kind, "followup_activity");
    assert.equal(choice.activity.id, "activity_04_01");
    assert.equal(choice.activity.asset_path, "/Lumi/skill_04/Skill%2004%20-%20Activity%2001.html");
  }

  assert.equal(isPostponeFollowupResponse("I'll do it later"), true);
  const laterChoice = resolveFollowupChoice({
    sourceMessage: { followupActivity: regularActivity },
    choiceText: "I'll do it later",
  });
  assert.equal(laterChoice.kind, "deferred");

  const active = findActiveFollowupConfirmMessage([
    { id: 1, role: "assistant", flowAction: "followup_confirm", flowHandled: false, followupActivity: regularActivity },
  ]);
  assert.equal(active?.id, 1);

  const chatPageSrc = fs.readFileSync(path.resolve(__dirname, "../pages/ChatPage.jsx"), "utf8");
  assert.match(chatPageSrc, /await openActivityModal\(step4Message\)/);
  assert.match(chatPageSrc, /findActiveFollowupConfirmMessage\(messages\)/);
});
