import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill, filterQuizItem } from "../utils/contentPageFilter.js";
import { detectActivityRendererType, isActivityDataComplete, isScenarioChoiceActivity } from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill8() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_08");
}

test("Skill 8 has five objectives in exact order and preserves reflections & grounding on filter", () => {
  const skill8 = loadSkill8();
  assert.ok(skill8);
  assert.deepEqual(
    skill8.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_08_01", "Define Compassion"],
      ["obj_08_02", "Identify Thinking Traps to Compassion"],
      ["obj_08_03", "Recognize Compassion Is Not a Weakness"],
      ["obj_08_04", "Explain the Three Necessary Components of Compassion"],
      ["obj_08_05", "Demonstrate Techniques for Different Groups"],
    ],
  );

  const filtered = filterContentPageSkill(skill8);
  assert.equal(filtered.objectives.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.ok(filtered.objectives[i].reflection, `Objective ${i + 1} reflection must be preserved`);
    const grounding = filtered.objectives[i].activities.filter((a) => a.category === "grounding_practice");
    assert.equal(grounding.length, 1);
    assert.equal(grounding[0].optional, true);
  }
});

test("Skill 8 new interactive activities map to valid renderers and complete data", () => {
  const skill8 = loadSkill8();
  const byId = Object.fromEntries(skill8.objectives.map((o) => [o.objective_id, o]));

  const traps = byId.obj_08_02.activities.find((a) => a.item_id === "activity_08_02_thinking_traps");
  assert.equal(detectActivityRendererType(traps), "multi_bucket_drag_drop");
  assert.equal(isActivityDataComplete(traps), true);

  const cw = byId.obj_08_03.activities.find((a) => a.item_id === "activity_08_03_compassion_or_weakness");
  assert.equal(isScenarioChoiceActivity(cw), true);
  assert.equal(detectActivityRendererType(cw), "scenario_choice");
  assert.equal(isActivityDataComplete(cw), true);

  const ca = byId.obj_08_05.activities.find((a) => a.item_id === "activity_08_05_compassionate_action");
  assert.equal(isScenarioChoiceActivity(ca), true);
  assert.equal(detectActivityRendererType(ca), "scenario_choice");
  assert.equal(isActivityDataComplete(ca), true);
});

test("Skill 8 has exactly one final quiz quiz_08_final with 90% passing score", () => {
  const skill8 = loadSkill8();
  for (const obj of skill8.objectives) {
    assert.equal(obj.quiz ?? null, null);
  }
  const filteredQuiz = filterQuizItem(skill8.quiz);
  assert.equal(filteredQuiz.item_id, "quiz_08_final");
  assert.equal(filteredQuiz.passing_score, 90);
  assert.ok(filteredQuiz.questions.length >= 10 && filteredQuiz.questions.length <= 15);
});
