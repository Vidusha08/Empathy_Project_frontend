import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  buildPersonalPracticePreview,
  findActivePersonalPracticeInviteMessage,
  findMissingObjectiveActivityOrVideo,
  findObjectivePersonalPractice,
} from "../utils/chatbotStepFlow.js";
import { getActivityButtonState } from "../utils/embeddedActivityMeta.js";

test("findObjectivePersonalPractice resolves authored Personal Practice activity from objective.activities", () => {
  const skillDetail = {
    skill_id: "skill_04",
    objectives: [
      {
        objective_id: "obj_04_01",
        activities: [
          {
            item_id: "grounding_04_01",
            type: "activity",
            category: "grounding_practice",
            display_category: "Personal Practice",
            title: "Self-Compassion Breathing",
            instructions: "Place a hand on your heart and breathe slowly.",
          },
          {
            item_id: "activity_04_01",
            type: "activity",
            category: "activity",
            display_category: "Activity",
            title: "Regular Activity",
          },
        ],
      },
    ],
  };

  const found = findObjectivePersonalPractice({
    skillDetail,
    skillId: "skill_04",
    objectiveId: "obj_04_01",
  });

  assert.ok(found);
  assert.equal(found.id, "grounding_04_01");
  assert.equal(found.progress_item_id, "grounding_04_01");
  assert.equal(found.progress_objective_id, "obj_04_01");
  assert.equal(found.display_category, "Personal Practice");
});

test("findObjectivePersonalPractice resolves authored objective.reflection when no Personal Practice activity is in activities", () => {
  const skillDetail = {
    skill_id: "skill_06",
    objectives: [
      {
        objective_id: "obj_06_01",
        activities: [
          {
            item_id: "activity_06_01",
            type: "activity",
            category: "activity",
            display_category: "Activity",
            title: "Myth or Fact? Understanding Forgiveness",
          },
        ],
        reflection: {
          item_id: "reflection_06_01",
          question: "What does forgiveness mean to you?",
          category: "reflection",
        },
      },
    ],
  };

  const found = findObjectivePersonalPractice({
    skillDetail,
    skillId: "skill_06",
    objectiveId: "obj_06_01",
  });

  assert.ok(found);
  assert.equal(found.id, "reflection_06_01");
  assert.equal(found.type, "reflection");
  assert.equal(found.display_category, "Personal Practice");
  assert.equal(found.progress_item_id, "reflection_06_01");
  assert.equal(found.progress_objective_id, "obj_06_01");
  assert.equal(found.content, "What does forgiveness mean to you?");
});

test("ChatPage content_preview omits Reading Completed card and invites student to try Personal Practice", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const start = source.indexOf('if (action === "content_preview")');
  const end = source.indexOf("if (!nextStep)", start);
  assert.ok(start !== -1 && end !== -1, "Could not locate content_preview handler in ChatPage.jsx");

  const block = source.slice(start, end);
  assert.match(block, /await completeItem\(/);
  assert.doesNotMatch(block, /Reading Completed/);
  assert.doesNotMatch(block, /step_complete/);
  assert.doesNotMatch(block, /recommendNextObjective\(/);
  assert.doesNotMatch(block, /Lesson Content Completed/);
  assert.doesNotMatch(block, /is not complete yet/i);
  assert.match(block, /findObjectivePersonalPractice\(/);
  assert.match(block, /flowAction:\s*"personal_practice_invite"/);
  assert.match(block, /Would you like to try a Personal Practice to apply what you've learned\?/);
  assert.doesNotMatch(block, /openActivityModal\(/);
});

test("ChatPage and ChatMessage handle personal_practice_invite Yes/No without duplicates or auto-launch", () => {
  const chatPageSrc = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const chatMessageSrc = readFileSync(new URL("../components/chat/ChatMessage.jsx", import.meta.url), "utf8");

  assert.match(chatMessageSrc, /visibleFlowAction === "personal_practice_invite"/);
  assert.match(chatMessageSrc, /ariaLabel="Yes, try Personal Practice"/);
  assert.match(chatMessageSrc, /ariaLabel="No, skip Personal Practice"/);

  const inviteStart = chatPageSrc.indexOf('if (action === "personal_practice_invite")');
  const inviteEnd = chatPageSrc.indexOf('if (action === "followup_confirm")', inviteStart);
  assert.ok(inviteStart !== -1 && inviteEnd !== -1, "Could not locate personal_practice_invite handler");

  const inviteBlock = chatPageSrc.slice(inviteStart, inviteEnd);
  assert.match(inviteBlock, /if \(!isPositiveFollowupConfirmation\(text\)\) \{\s*return true;\s*\}/);
  assert.match(inviteBlock, /buildPersonalPracticePreview\(/);
  assert.match(inviteBlock, /flowAction:\s*"activity"/);
  assert.doesNotMatch(inviteBlock, /openActivityModal\(/);
  assert.match(chatPageSrc, /handledFlowMessageIdsRef\.current\.has\(sourceMessage\.id\)/);
  assert.match(chatPageSrc, /findActivePersonalPracticeInviteMessage\(messages\)/);
});

test("findActivePersonalPracticeInviteMessage and buildPersonalPracticePreview support all skills and reattempts", () => {
  const practice = {
    id: "reflection_06_01",
    progress_item_id: "reflection_06_01",
    type: "reflection",
    display_category: "Personal Practice",
    title: "Personal Reflection",
    content: "What does forgiveness mean to you?",
  };

  const active = findActivePersonalPracticeInviteMessage([
    { id: "m1", role: "assistant", flowAction: "personal_practice_invite", flowHandled: true, recommendedActivity: practice },
    { id: "m2", role: "assistant", flowAction: "personal_practice_invite", flowHandled: false, recommendedActivity: practice },
  ]);
  assert.equal(active?.id, "m2");

  const firstAttempt = buildPersonalPracticePreview({
    personalPractice: practice,
    objTitle: "Understanding Forgiveness",
    completedItemIds: new Set(),
  });
  assert.equal(firstAttempt.isPracticeReattempt, false);
  assert.equal(firstAttempt.step.step, 3);
  assert.equal(firstAttempt.step.type, "activity");
  assert.equal(firstAttempt.step.activity.id, "reflection_06_01");
  assert.match(firstAttempt.content, /Understanding Forgiveness/);

  const reattempt = buildPersonalPracticePreview({
    personalPractice: practice,
    objTitle: "Understanding Forgiveness",
    completedItemIds: new Set(["reflection_06_01"]),
  });
  assert.equal(reattempt.isPracticeReattempt, true);
  assert.match(reattempt.content, /already completed this Personal Practice before/i);
});

test("ChatPage sends submitted Personal Practice response to Gemini for feedback", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  assert.match(source, /isActivitySubmission && isPersonalPractice\(sourceActivity\)/);
  assert.match(source, /phase:\s*"feedback"/);
  assert.match(source, /student_response:\s*submittedPracticeResponse/);
});

test("findMissingObjectiveActivityOrVideo hydrates missing activity or video from skillDetail", () => {
  const skillDetail = {
    skill_id: "skill_06",
    objectives: [
      {
        objective_id: "obj_06_02",
        activities: [
          {
            item_id: "activity_06_02",
            type: "activity",
            title: "Choose a Forgiveness Strategy",
            rendering_method: "html",
            content_path: "/activities/skill_06/activity_06_02.html",
            instructions: "Select a strategy that you could try applying.",
          },
        ],
        videos: [
          {
            item_id: "video_06_02",
            type: "video",
            title: "Practicing Forgiveness Video",
            content_path: "/videos/skill_06/video_06_02.mp4",
          },
        ],
      },
    ],
  };

  const activity = findMissingObjectiveActivityOrVideo({
    missingCompletionItems: [
      { item_id: "activity_06_02", type: "activity", title: "Choose a Forgiveness Strategy" },
    ],
    skillDetail,
    skillId: "skill_06",
    objectiveId: "obj_06_02",
    completedItemIds: new Set(["reflection_06_02"]),
  });

  assert.ok(activity);
  assert.equal(activity.item_id, "activity_06_02");
  assert.equal(activity.type, "activity");
  assert.equal(activity.content_path, "/activities/skill_06/activity_06_02.html");
  assert.equal(activity.progress_objective_id, "obj_06_02");

  const video = findMissingObjectiveActivityOrVideo({
    missingCompletionItems: [
      { item_id: "video_06_02", type: "video", title: "Practicing Forgiveness Video" },
    ],
    skillDetail,
    skillId: "skill_06",
    objectiveId: "obj_06_02",
    completedItemIds: new Set(["reflection_06_02", "activity_06_02"]),
  });

  assert.ok(video);
  assert.equal(video.item_id, "video_06_02");
  assert.equal(video.type, "video");
  assert.equal(video.content_path, "/videos/skill_06/video_06_02.mp4");
  assert.deepEqual(
    getActivityButtonState({ id: "m-video", recommendedActivity: video, progressItemType: "video", flowHandled: false }),
    { label: "Watch Video", status: "not_started" },
  );
  assert.deepEqual(
    getActivityButtonState({ id: "m-video", recommendedActivity: video, progressItemType: "video", flowHandled: true }),
    { label: "Review Video", status: "completed" },
  );
});

test("ChatPage suggests related missing activity or video interactively after Personal Practice feedback", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  assert.match(source, /pendingRelatedObjectiveItem = findMissingObjectiveActivityOrVideo\(/);
  assert.match(source, /if \(!pendingRelatedObjectiveItem\)/);
  assert.match(source, /if \(pendingRelatedObjectiveItem\)/);
  assert.match(source, /watch the related video/);
  assert.match(source, /try the related activity/);
});

test("Reflection submission suppresses generic Reflection received acknowledgement and keeps personalized feedback", () => {
  const chatPageSource = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const chatMessageSource = readFileSync(new URL("../components/chat/ChatMessage.jsx", import.meta.url), "utf8");

  assert.match(chatPageSource, /if\s*\(personalPracticeContext\?\.phase\s*===\s*"reflection_assess"\)\s*\{\s*return res;\s*\}/);
  assert.match(chatPageSource, /isGenericReflectionAck/);
  assert.match(chatPageSource, /!isGenericReflectionAck/);
  assert.match(chatMessageSource, /assessmentPresentation\.outcome\s*!==\s*"reflective_acknowledged"/);
  assert.match(chatMessageSource, /isSuppressedReflectionAck/);
  assert.match(chatMessageSource, /if\s*\(isSuppressedReflectionAck\)\s*\{\s*return null;\s*\}/);
});
