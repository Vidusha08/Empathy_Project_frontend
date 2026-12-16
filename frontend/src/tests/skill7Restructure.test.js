import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill, filterQuizItem } from "../utils/contentPageFilter.js";
import {
  detectActivityRendererType,
  isActivityDataComplete,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill7() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_07");
}

test("Skill 07 has six objectives in exact order and preserves all content, reflections, and quizzes on filter", () => {
  const skill7 = loadSkill7();
  assert.ok(skill7);
  assert.equal(skill7.skill_title, "Empathic Concern");
  assert.deepEqual(
    skill7.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_07_01", "Define empathy and differentiate it from sympathy."],
      ["obj_07_02", "Identify the two types of empathy: affective and cognitive empathy."],
      ["obj_07_03", "Identify thinking traps against empathy."],
      ["obj_07_04", "Recognize the significance of Empathic Concern."],
      ["obj_07_05", "Explain empathic distress and the strategies to reduce it."],
      ["obj_07_06", "Apply strategies to cultivate sympathetic joy."],
    ],
  );

  const filtered = filterContentPageSkill(skill7);
  assert.equal(filtered.objectives.length, 6);
  for (const obj of filtered.objectives) {
    assert.ok(Array.isArray(obj.learning_content) && obj.learning_content.length >= 3);
    assert.ok(obj.reflection, `${obj.objective_id} reflection must be preserved`);
    assert.ok(obj.quiz, `${obj.objective_id} quiz must be preserved`);
    const filteredQuiz = filterQuizItem(obj.quiz);
    assert.equal(filteredQuiz.questions.length, obj.quiz.questions.length);
    assert.equal(filteredQuiz.passing_score, 90);
    assert.ok(Array.isArray(obj.required_items) && obj.required_items.length >= 2);
  }
});

test("Skill 07 activities, grounding practice, reflections, and quizzes map to valid renderers and complete data", () => {
  const skill7 = loadSkill7();

  const expectedRenderers = [
    ["obj_07_01", "activity_07_01", "activity", "scenario_choice"],
    ["obj_07_02", "activity_07_02", "activity", "multi_bucket_drag_drop"],
    ["obj_07_03", "activity_07_03", "activity", "scenario_choice"],
    ["obj_07_04", "activity_07_04", "activity", "scenario_choice"],
    ["obj_07_05", "activity_07_05", "activity", "scenario_choice"],
    ["obj_07_06", "activity_07_06", "activity", "interactive_dialogue"],
    ["obj_07_06", "activity_07_07", "activity", "matching_pairs"],
    ["obj_07_06", "activity_07_08", "activity", "guided_practice_steps"],
    ["obj_07_06", "grounding_07_01", "activity", "guided_practice_steps"],
  ];

  for (const [objectiveId, activityId, itemType, expectedRenderer] of expectedRenderers) {
    const resolved = resolveContentActivityFromSkill({
      skillDetail: skill7,
      skillId: "skill_07",
      objectiveId,
      activityId,
      itemType,
    });
    assert.ok(resolved, `${activityId} should resolve`);
    assert.equal(detectActivityRendererType(resolved), expectedRenderer, `${activityId} renderer mismatch`);
    assert.equal(isActivityDataComplete(resolved), true, `${activityId} data should be complete`);
  }

  // Verify card-sorting explanations exist on activity_07_02
  const cardSort = resolveContentActivityFromSkill({
    skillDetail: skill7,
    skillId: "skill_07",
    objectiveId: "obj_07_02",
    activityId: "activity_07_02",
    itemType: "activity",
  });
  assert.equal(cardSort.buckets.length, 2);
  assert.equal(cardSort.items.length, 4);
  for (const item of cardSort.items) {
    assert.ok(item.reason && item.reason.trim().length > 0, `${item.id} must include explanation`);
  }

  // Reflections & quizzes across all 6 objectives
  for (const obj of skill7.objectives) {
    const ref = resolveContentActivityFromSkill({
      skillDetail: skill7,
      skillId: "skill_07",
      objectiveId: obj.objective_id,
      activityId: obj.reflection.item_id,
      fallbackActivity: { ...obj.reflection, type: "reflection" },
      itemType: "reflection",
    });
    assert.equal(detectActivityRendererType(ref), "reflection_text");
    assert.equal(isActivityDataComplete(ref), true);

    const quiz = resolveContentActivityFromSkill({
      skillDetail: skill7,
      skillId: "skill_07",
      objectiveId: obj.objective_id,
      activityId: obj.quiz.item_id,
      itemType: "quiz",
    });
    assert.equal(detectActivityRendererType(quiz), "quiz");
    assert.equal(isActivityDataComplete(quiz), true);
  }
});

test("activity_07_02 maps to the Skill 07 Lumi HTML activity and notifies parent on completion", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_07_02["']/);
  assert.match(
    compassionSrc,
    /activity_07_02:\s*["']\/Lumi\/skill_07\/skill%207%20Empathy%20Sorting_%20Affective%20or%20Cognitive_\.html["']/,
  );

  const htmlPath = path.resolve(
    __dirname,
    "../../public/Lumi/skill_07/skill 7 Empathy Sorting_ Affective or Cognitive_.html",
  );
  assert.equal(fs.existsSync(htmlPath), true, "Skill 07 HTML activity file must exist");
  const htmlSrc = fs.readFileSync(htmlPath, "utf8");
  assert.match(htmlSrc, /SKILL8_ACTIVITY_COMPLETE/);
  assert.match(htmlSrc, /activity_07_02/);
});
