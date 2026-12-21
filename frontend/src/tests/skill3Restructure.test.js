import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  detectActivityRendererType,
  isActivityDataComplete,
  normalizeEmbeddedActivity,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_SKILLS_PATH = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill3() {
  const skills = JSON.parse(fs.readFileSync(CONTENT_SKILLS_PATH, "utf-8"));
  return skills.find((s) => s.skill_id === "skill_03");
}

test("Skill 03 has all 6 objectives obj_03_01 through obj_03_06 in order", () => {
  const skill3 = loadSkill3();
  assert.ok(skill3, "skill_03 should exist in content_skills.json");
  assert.equal(skill3.skill_title, "Emotional Awareness");
  assert.deepEqual(
    skill3.objectives.map((o) => o.objective_id),
    ["obj_03_01", "obj_03_02", "obj_03_03", "obj_03_04", "obj_03_05", "obj_03_06"],
  );
});

test("Skill 03 activities, video, reflections, and quizzes normalize to valid complete renderers", () => {
  const skill3 = loadSkill3();
  const expectedRenderers = [
    ["obj_03_01", "activity_03_01", "activity", "interactive_html"],
    ["obj_03_02", "activity_03_02", "activity", "interactive_html"],
    ["obj_03_03", "activity_03_03", "activity", "interactive_html"],
    ["obj_03_04", "activity_03_04", "activity", "interactive_html"],
    ["obj_03_05", "activity_03_05", "activity", "interactive_html"],
    ["obj_03_05", "video_03_01", "video", "video"],
    ["obj_03_05", "Video-Based_Activity_03_01", "activity", "interactive_html"],
    ["obj_03_06", "activity_03_07", "activity", "interactive_html"],
  ];

  for (const [objectiveId, itemId, itemType, expectedRenderer] of expectedRenderers) {
    const resolved = resolveContentActivityFromSkill({
      skillDetail: skill3,
      skillId: "skill_03",
      objectiveId,
      activityId: itemId,
      itemType,
    });
    assert.ok(resolved, `Should resolve ${itemId}`);
    assert.equal(
      detectActivityRendererType(resolved),
      expectedRenderer,
      `${itemId} should map to ${expectedRenderer}`,
    );
    assert.equal(
      isActivityDataComplete(resolved),
      true,
      `${itemId} should have complete data`,
    );
  }

  // Verify Beneficial/Harmful HTML activity resolution
  const htmlActivity = resolveContentActivityFromSkill({
    skillDetail: skill3,
    skillId: "skill_03",
    objectiveId: "obj_03_03",
    activityId: "activity_03_03",
  });
  assert.equal(htmlActivity.rendering_method, "html");
  assert.equal(htmlActivity.content_path, "/activities/skill_03/activity_03_03.html");

  // Verify every objective has a reflection and Skill 03 has a final quiz
  for (const obj of skill3.objectives) {
    const normalizedRef = normalizeEmbeddedActivity({ ...obj.reflection, type: "reflection" });
    assert.equal(detectActivityRendererType(normalizedRef), "reflection_text");
    assert.equal(isActivityDataComplete(normalizedRef), true);
  }
  assert.equal(skill3.quiz?.item_id, "quiz_03_final");
  assert.equal(detectActivityRendererType(skill3.quiz), "quiz");
  assert.equal(isActivityDataComplete(skill3.quiz), true);
});
