import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SKILL_8_DRAG_DROP_ACTIVITY_ID,
  SKILL_8_ID,
  SKILL_8_MCQ_ACTIVITY_ID,
  SKILL_8_VIDEO_ID,
  getSkill8PostVideoRecommendations,
} from "../utils/skill8VideoRecommendations.js";
import { filterContentPageSkill } from "../utils/contentPageFilter.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

const listOf = (v) => (Array.isArray(v) ? v : []);

function loadSkillActivities(skillId) {
  const rawSkills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  const rawSkill = rawSkills.find((s) => s.skill_id === skillId);
  assert.ok(rawSkill, `Expected ${skillId} in content_skills.json`);

  const normalized = {
    ...rawSkill,
    objectives: listOf(rawSkill.objectives).map((objective) => ({
      ...objective,
      objective_id: objective.objective_id || objective.id,
      items: [
        ...listOf(objective.learning_content).map((item) => ({ ...item, type: "text" })),
        ...listOf(objective.activities).map((item) => ({ ...item, type: "activity" })),
        ...listOf(objective.videos).map((item) => ({ ...item, type: "video" })),
        ...(objective.quiz ? [{ ...objective.quiz, type: "quiz" }] : []),
        ...(objective.reflection ? [{ ...objective.reflection, type: "reflection" }] : []),
      ],
    })),
  };

  const filtered = filterContentPageSkill(normalized);
  return filtered.objectives.flatMap((o) =>
    listOf(o.items).filter((item) => ["activity", "practice"].includes(item.type)),
  );
}

test("1. Before completing Skill 8 video, recommendations are not displayed", () => {
  const activities = loadSkillActivities(SKILL_8_ID);

  assert.deepEqual(
    getSkill8PostVideoRecommendations({
      skillId: SKILL_8_ID,
      completedItemIds: new Set(),
      activities,
    }),
    [],
  );

  assert.deepEqual(
    getSkill8PostVideoRecommendations({
      skillId: SKILL_8_ID,
      completedItemIds: ["Activity_08_02", "quiz_08_final"],
      activities,
    }),
    [],
  );
});

test("2, 3, 4. After completing Skill 8 video, both Video-Based_Activity_08_03 (MCQ) and Activity_08_02 (Drag & Drop) are recommended", () => {
  const activities = loadSkillActivities(SKILL_8_ID);

  const recs = getSkill8PostVideoRecommendations({
    skillId: SKILL_8_ID,
    completedItemIds: new Set([SKILL_8_VIDEO_ID]),
    activities,
  });

  assert.equal(recs.length, 2);

  const [mcqRec, dragDropRec] = recs;
  assert.equal(mcqRec.activityId, SKILL_8_MCQ_ACTIVITY_ID);
  assert.equal(mcqRec.typeLabel, "Video-Based Activity");
  assert.equal(mcqRec.completed, false);
  assert.equal(mcqRec.activity.item_id, "Video-Based_Activity_08_03");
  assert.equal(mcqRec.activity.type, "activity");
  assert.equal(mcqRec.activity.category, "activity");
  assert.equal(mcqRec.activity.display_category, "Video-Based Activity");
  assert.equal(mcqRec.activity.rendering_method, "html");
  assert.equal(mcqRec.activity.content_path, "/activities/skill_08/Video-Based_Activity_08_03.html");

  assert.equal(dragDropRec.activityId, SKILL_8_DRAG_DROP_ACTIVITY_ID);
  assert.equal(dragDropRec.typeLabel, "Video-Based Activity");
  assert.equal(dragDropRec.completed, false);
  assert.equal(dragDropRec.activity.item_id, "Activity_08_02");
  assert.equal(dragDropRec.activity.type, "activity");
  assert.equal(dragDropRec.activity.category, "activity");
  assert.equal(dragDropRec.activity.display_category, "Video-Based Activity");
  assert.equal(dragDropRec.activity.rendering_method, "html");
  assert.equal(dragDropRec.activity.content_path, "/activities/skill_08/Activity_08_02.html");
});

test("5. Prevents duplicate recommendations and tracks activity completion state", () => {
  const activities = loadSkillActivities(SKILL_8_ID);
  const duplicatedActivities = [...activities, ...activities];

  const recs = getSkill8PostVideoRecommendations({
    skillId: SKILL_8_ID,
    completedItemIds: [SKILL_8_VIDEO_ID, SKILL_8_VIDEO_ID, SKILL_8_MCQ_ACTIVITY_ID],
    activities: duplicatedActivities,
  });

  assert.equal(recs.length, 2);
  assert.equal(recs[0].activityId, "Video-Based_Activity_08_03");
  assert.equal(recs[0].completed, true);
  assert.equal(recs[1].activityId, "Activity_08_02");
  assert.equal(recs[1].completed, false);
});

test("6. Other skills remain unaffected even if video_08_01 is completed", () => {
  for (const otherSkillId of ["skill_01", "skill_02", "skill_03", "skill_07"]) {
    const activities = loadSkillActivities(otherSkillId);
    const recs = getSkill8PostVideoRecommendations({
      skillId: otherSkillId,
      completedItemIds: new Set([SKILL_8_VIDEO_ID]),
      activities,
    });
    assert.deepEqual(recs, []);
  }
});

test("7. Activity_08_02 uses the native drag-and-drop renderer for verifiable placements", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']Activity_08_02["']/);
  assert.match(compassionSrc, /MultiBucketDragDropActivity/);
  assert.match(compassionSrc, /normalizeEmbeddedActivity\(dragDropActivity\)/);

  const previewPath = path.resolve(__dirname, "../utils/activityPreview.js");
  const previewSrc = fs.readFileSync(previewPath, "utf8");
  assert.doesNotMatch(previewSrc, /Activity_08_02:\s*["']\/Lumi\/skill_08\/Activity_08_02\.html["']/);

  const oldHtmlPath = path.resolve(
    __dirname,
    "../../public/activity/Video-Based_Activity_08_02.html",
  );
  assert.equal(fs.existsSync(oldHtmlPath), false, "Old Video-Based_Activity_08_02.html must be removed");

});
