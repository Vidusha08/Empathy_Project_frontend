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
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill6() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_06");
}

test("Skill 06 has six objectives in exact order with required items and 90% quizzes", () => {
  const skill6 = loadSkill6();
  assert.ok(skill6);
  assert.equal(skill6.skill_title, "Forgiveness and Gratitude");
  assert.deepEqual(
    skill6.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_06_01", "Define forgiveness."],
      ["obj_06_02", "List strategies to practice forgiveness."],
      ["obj_06_03", "Identify thinking traps to forgiveness."],
      ["obj_06_04", "Define gratitude."],
      ["obj_06_05", "List strategies to cultivate gratitude."],
      ["obj_06_06", "Apply the tools to practice forgiveness and gratitude."],
    ],
  );

  for (const obj of skill6.objectives) {
    assert.ok(obj.quiz, `${obj.objective_id} must have a quiz`);
    assert.equal(obj.quiz.passing_score, 90);
    assert.ok(obj.quiz.questions.length >= 2);
    assert.ok(obj.reflection, `${obj.objective_id} must have a reflection`);
    assert.ok(Array.isArray(obj.required_items) && obj.required_items.length >= 2);
  }
});

test("Skill 06 activities, video, reflections, grounding practice, and quizzes map to valid renderers", () => {
  const skill6 = loadSkill6();
  const byId = Object.fromEntries(skill6.objectives.map((o) => [o.objective_id, o]));

  const expectedRenderers = [
    ["obj_06_01", "activity_06_01", "activity", "multi_bucket_drag_drop"],
    ["obj_06_02", "activity_06_02", "activity", "strategy_selection"],
    ["obj_06_03", "activity_06_03", "activity", "matching_pairs"],
    ["obj_06_04", "activity_06_04", "activity", "multi_bucket_drag_drop"],
    ["obj_06_05", "activity_06_05", "activity", "interdependence_meal"],
    ["obj_06_05", "activity_06_06", "activity", "strategy_selection"],
    ["obj_06_06", "activity_06_07", "activity", "naikan_practice"],
    ["obj_06_06", "Video-Based_Activity_06_01", "activity", "matching_pairs"],
    ["obj_06_06", "video_06_01", "video", "video"],
  ];

  for (const [objectiveId, activityId, itemType, expectedRenderer] of expectedRenderers) {
    const resolved = resolveContentActivityFromSkill({
      skillDetail: skill6,
      skillId: "skill_06",
      objectiveId,
      activityId,
      itemType,
    });
    assert.ok(resolved, `${activityId} should resolve`);
    assert.equal(detectActivityRendererType(resolved), expectedRenderer, `${activityId} renderer mismatch`);
    assert.equal(isActivityDataComplete(resolved), true, `${activityId} data should be complete`);
  }

  // Grounding practice in obj_06_06
  const grounding = normalizeEmbeddedActivity(byId.obj_06_06.grounding_practices[0]);
  assert.equal(grounding.item_id, "grounding_06_01");
  assert.equal(detectActivityRendererType(grounding), "guided_practice_steps");
  assert.equal(isActivityDataComplete(grounding), true);
  assert.equal(grounding.steps.length, 4);

  // Reflections & quizzes across all 6 objectives
  for (const obj of skill6.objectives) {
    const ref = resolveContentActivityFromSkill({
      skillDetail: skill6,
      skillId: "skill_06",
      objectiveId: obj.objective_id,
      activityId: obj.reflection.item_id,
      fallbackActivity: { ...obj.reflection, type: "reflection" },
      itemType: "reflection",
    });
    assert.equal(detectActivityRendererType(ref), "reflection_text");
    assert.equal(isActivityDataComplete(ref), true);

    const quiz = resolveContentActivityFromSkill({
      skillDetail: skill6,
      skillId: "skill_06",
      objectiveId: obj.objective_id,
      activityId: obj.quiz.item_id,
      itemType: "quiz",
    });
    assert.equal(detectActivityRendererType(quiz), "quiz");
    assert.equal(isActivityDataComplete(quiz), true);
  }
});

test("activity_06_01 maps to the Skill 06 Lumi HTML activity and notifies parent on completion", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_06_01["']/);
  assert.match(
    compassionSrc,
    /activity_06_01:\s*["']\/Lumi\/skill_06\/activity_06_01\.html["']/,
  );

  const htmlPath = path.resolve(__dirname, "../../public/Lumi/skill_06/activity_06_01.html");
  assert.equal(fs.existsSync(htmlPath), true, "Skill 06 HTML activity file must exist");
  const htmlSrc = fs.readFileSync(htmlPath, "utf8");
  assert.match(htmlSrc, /SKILL8_ACTIVITY_COMPLETE/);
  assert.match(htmlSrc, /activity_06_01/);
});

test("activity_06_05 maps to the Skill 06 Lumi HTML activity and notifies parent on completion", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_06_05["']/);
  assert.match(
    compassionSrc,
    /activity_06_05:\s*["']\/Lumi\/skill_06\/activity_06_05\.html["']/,
  );

  const htmlPath = path.resolve(__dirname, "../../public/Lumi/skill_06/activity_06_05.html");
  assert.equal(fs.existsSync(htmlPath), true, "Skill 06 activity_06_05 HTML file must exist");
  const htmlSrc = fs.readFileSync(htmlPath, "utf8");
  assert.match(htmlSrc, /SKILL8_ACTIVITY_COMPLETE/);
  assert.match(htmlSrc, /activity_06_05/);
});

test("activity_06_07 maps to the Skill 06 Lumi HTML activity and notifies parent on completion", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_06_07["']/);
  assert.match(
    compassionSrc,
    /activity_06_07:\s*["']\/Lumi\/skill_06\/activity_06_07\.html["']/,
  );

  const htmlPath = path.resolve(__dirname, "../../public/Lumi/skill_06/activity_06_07.html");
  assert.equal(fs.existsSync(htmlPath), true, "Skill 06 activity_06_07 HTML file must exist");
  const htmlSrc = fs.readFileSync(htmlPath, "utf8");
  assert.match(htmlSrc, /SKILL8_ACTIVITY_COMPLETE/);
  assert.match(htmlSrc, /activity_06_07/);
});
