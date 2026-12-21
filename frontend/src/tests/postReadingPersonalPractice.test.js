import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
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

test("ChatPage content_preview shows single Reading Completed notice and suggests existing Personal Practice without recommendNextObjective", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const start = source.indexOf('if (action === "content_preview")');
  const end = source.indexOf("if (!nextStep)", start);
  assert.ok(start !== -1 && end !== -1, "Could not locate content_preview handler in ChatPage.jsx");

  const block = source.slice(start, end);
  assert.match(block, /await completeItem\(/);
  assert.match(block, /eyebrow:\s*"Reading Completed"/);
  assert.doesNotMatch(block, /recommendNextObjective\(/);
  assert.doesNotMatch(block, /Lesson Content Completed/);
  assert.doesNotMatch(block, /is not complete yet/i);
  assert.match(block, /findObjectivePersonalPractice\(/);
  assert.match(block, /flowAction:\s*"activity"/);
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
