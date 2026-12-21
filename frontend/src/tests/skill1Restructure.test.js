import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectActivityRendererType, isActivityDataComplete, playableVideoUrlOf } from "../utils/embeddedActivityMeta.js";
import { filterContentPageSkill } from "../utils/contentPageFilter.js";
import { computeSkill1Stats, getSkill1ObjectiveSections } from "../utils/skill1Restructure.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill1() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_01");
}

test("Skill 01 has six objectives, final quiz_01_final, and all required learning resources", () => {
  const skill1 = loadSkill1();
  assert.ok(skill1);
  assert.equal(skill1.objectives.length, 6);
  assert.equal(skill1.quiz?.item_id, "quiz_01_final");

  for (const obj of skill1.objectives) {
    assert.equal(obj.quiz ?? null, null, `${obj.objective_id} must not have a quiz`);
    assert.ok(
      !(obj.required_items || []).some((id) => String(id).startsWith("quiz_01_")),
      `${obj.objective_id} required_items must not contain quiz IDs`,
    );
  }
});

test("Skill 01 Objective 01 integrates video_01_01 and activity_01_01_viva_bodymap without duplication", () => {
  const skill1 = filterContentPageSkill(loadSkill1());
  const obj1 = skill1.objectives[0];
  assert.equal(obj1.objective_id, "obj_01_01");

  const sections = getSkill1ObjectiveSections(obj1);
  assert.deepEqual(sections.playableVideos.map((v) => v.item_id), ["video_01_01"]);
  assert.equal(playableVideoUrlOf(sections.playableVideos[0]), "/Videos/calming-body-mind.mp4.mp4");
  assert.deepEqual(sections.videoBasedActivities.map((a) => a.item_id), ["activity_01_01_viva_bodymap"]);
  assert.deepEqual(sections.practiceActivities, []);
  assert.deepEqual(sections.groundingPractices.map((g) => g.item_id), []);
  assert.equal(sections.reflection?.item_id, "reflection_01_01");
});

test("Skill 01 statistics exclude pending videos and quizzes and count all real resources", () => {
  const skill1 = loadSkill1();
  const stats = computeSkill1Stats(skill1);
  assert.deepEqual(stats, {
    objectivesCount: 6,
    learnCount: 6,
    videoCount: 1,
    activityCount: 7,
    groundingCount: 4,
    reflectionCount: 6,
  });
});

test("All Skill 01 activities, grounding practices, video, and reflections pass renderer validation", () => {
  const skill1 = filterContentPageSkill(loadSkill1());
  for (const obj of skill1.objectives) {
    const sections = getSkill1ObjectiveSections(obj);
    for (const video of sections.playableVideos) {
      assert.equal(detectActivityRendererType(video), "video");
      assert.equal(isActivityDataComplete(video), true);
    }
    for (const act of [...sections.videoBasedActivities, ...sections.practiceActivities, ...sections.groundingPractices]) {
      assert.notEqual(detectActivityRendererType(act), "unsupported", `${act.item_id} must map to a valid renderer`);
      assert.equal(isActivityDataComplete(act), true, `${act.item_id} must have complete data`);
    }
    assert.ok(sections.reflection, `${obj.objective_id} must have a reflection`);
    const ref = { ...sections.reflection, type: "reflection" };
    assert.equal(detectActivityRendererType(ref), "reflection_text");
    assert.equal(isActivityDataComplete(ref), true);
  }
});
