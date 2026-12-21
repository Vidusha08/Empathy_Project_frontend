import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill } from "../utils/contentPageFilter.js";
import { detectActivityRendererType, isActivityDataComplete } from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill5() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_05");
}

test("Skill 5 has five objectives in exact order and preserves content on filter", () => {
  const skill5 = loadSkill5();
  assert.ok(skill5);
  assert.deepEqual(
    skill5.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_05_01", "Define Bias"],
      ["obj_05_02", "Identify what all human beings have in common"],
      ["obj_05_03", "Explain impartiality and common humanity"],
      ["obj_05_04", "Identify explicit and implicit bias and techniques to weaken them"],
      ["obj_05_05", "Practice tools to cultivate impartiality"],
    ],
  );

  const filtered = filterContentPageSkill(skill5);
  assert.equal(filtered.objectives.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.ok(filtered.objectives[i].learning_content.length > 0, `Objective ${i + 1} learning_content preserved`);
    assert.ok(filtered.objectives[i].reflection, `Objective ${i + 1} reflection preserved`);
  }
});

test("Skill 5 activities and reflections map to valid renderers with complete data", () => {
  const skill5 = loadSkill5();
  const byId = Object.fromEntries(skill5.objectives.map((o) => [o.objective_id, o]));

  const mindMap = byId.obj_05_02.activities.find((a) => a.item_id === "activity_05_01");
  assert.equal(detectActivityRendererType(mindMap), "interactive_html");
  assert.equal(isActivityDataComplete(mindMap), true);
  assert.equal(mindMap.rendering_method, "html");
  assert.equal(mindMap.content_path, "/activities/skill_05/activity_05_01.html");

  const matching = byId.obj_05_03.activities.find((a) => a.item_id === "activity_05_02");
  assert.equal(detectActivityRendererType(matching), "interactive_html");
  assert.equal(isActivityDataComplete(matching), true);
  assert.equal(matching.rendering_method, "html");
  assert.equal(matching.content_path, "/activities/skill_05/activity_05_02.html");

  for (const obj of skill5.objectives) {
    assert.equal(detectActivityRendererType(obj.reflection), "reflection_text");
    assert.equal(isActivityDataComplete(obj.reflection), true);
  }
});
