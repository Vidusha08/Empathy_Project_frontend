import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectActivityRendererType,
  isActivityDataComplete,
  playableVideoUrlOf,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill4() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_04");
}

test("Skill 04 has the 7 preserved module objectives and final quiz_04_final", () => {
  const skill4 = loadSkill4();
  assert.ok(skill4);
  assert.equal(skill4.quiz?.item_id, "quiz_04_final");
  assert.deepEqual(
    skill4.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_04_01", "Define self-compassion."],
      ["obj_04_02", "Identify the different thinking traps and how they impact well-being."],
      ["obj_04_05", "Recognize the importance of self-compassion."],
      ["obj_04_06", "Examine if you practice self-compassion."],
      ["obj_04_07", "Describe the three steps to cultivate compassion."],
      [
        "obj_04_03",
        "Analyze how suffering and happiness depend on our thoughts and emotions rather than external situations.",
      ],
      ["obj_04_04", "Practice tools to develop greater self-compassion."],
    ],
  );

  for (const obj of skill4.objectives) {
    assert.equal(obj.quiz ?? null, null, `${obj.objective_id} must not have an outdated quiz`);
    assert.ok(
      !(obj.required_items || []).some((id) => String(id).startsWith("quiz_04_")),
      `${obj.objective_id} required_items must not contain quiz IDs`,
    );
  }
});

test("Skill 04 has all 6 missing-asset videos, 12 activities, 7 reflections, 7 grounding practices, and no duplicate IDs", () => {
  const skill4 = loadSkill4();
  const seenIds = new Set();
  const videoTitles = [];
  const activityIds = [];
  const groundingTitles = [];
  const reflectionIds = [];

  for (const obj of skill4.objectives) {
    assert.equal(obj.learning_content.length, 1);
    const expectedVideos = obj.objective_id === "obj_04_01" ? 0 : 1;
    assert.equal(obj.videos.length, expectedVideos);
    if (expectedVideos === 1) {
      const video = obj.videos[0];
      assert.equal(video.url, null, `${video.item_id} should mark missing asset with url: null`);
      assert.equal(video.missing_asset, true);
      assert.equal(playableVideoUrlOf(video), "");
      videoTitles.push(video.title);
    }

    const grounding = obj.activities.filter((a) => a.category === "grounding_practice");
    assert.equal(grounding.length, 1, `${obj.objective_id} must have 1 grounding practice`);
    assert.equal(grounding[0].optional, true);
    assert.ok(grounding[0].steps.length >= 3);
    groundingTitles.push(grounding[0].title);

    const interactive = obj.activities.filter((a) => a.category !== "grounding_practice");
    assert.ok(interactive.length >= 1, `${obj.objective_id} must have at least 1 interactive activity`);
    for (const act of interactive) {
      activityIds.push(act.item_id);
      assert.notEqual(detectActivityRendererType(act), "unsupported", `${act.item_id} must map to valid renderer`);
      assert.equal(isActivityDataComplete(act), true, `${act.item_id} must have complete data`);
    }
    for (const gp of grounding) {
      assert.notEqual(detectActivityRendererType(gp), "unsupported");
      assert.equal(isActivityDataComplete(gp), true);
    }

    assert.ok(obj.reflection, `${obj.objective_id} must have a reflection`);
    reflectionIds.push(obj.reflection.item_id);
    const refPayload = { ...obj.reflection, type: "reflection" };
    assert.equal(detectActivityRendererType(refPayload), "reflection_text");
    assert.equal(isActivityDataComplete(refPayload), true);

    for (const item of [...obj.learning_content, ...obj.videos, ...obj.activities, obj.reflection]) {
      assert.ok(item.item_id, "Every item must have an item_id");
      assert.equal(seenIds.has(item.item_id), false, `Duplicate item_id: ${item.item_id}`);
      seenIds.add(item.item_id);
    }
  }

  assert.equal(videoTitles.length, 6);
  assert.equal(activityIds.length, 13);
  assert.equal(groundingTitles.length, 7);
  assert.equal(reflectionIds.length, 7);

  // Verify dynamic resolution for modal opening
  const resolved = resolveContentActivityFromSkill({
    skillDetail: skill4,
    skillId: "skill_04",
    objectiveId: "obj_04_02",
    activityId: "activity_04_02_spot_thinking_trap",
  });
  assert.equal(resolved.item_id, "activity_04_02_spot_thinking_trap");
  assert.equal(detectActivityRendererType(resolved), "multi_bucket_drag_drop");
});
