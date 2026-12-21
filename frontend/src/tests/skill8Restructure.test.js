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

test("Skill 8 has five objectives in exact order and preserves reflections on filter", () => {
  const skill8 = loadSkill8();
  assert.ok(skill8);
  assert.deepEqual(
    skill8.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_08_01", "Define compassion as the courageous motivation to relieve suffering backed by agency and critical inquiry."],
      ["obj_08_05", "Identify thinking traps to compassion."],
      ["obj_08_02", "Identify and dismantle misconceptions framing compassion as weakness or passivity."],
      ["obj_08_03", "Explain the three essential components of compassion: noticing suffering, empathic concern, and sense of agency."],
      ["obj_08_04", "Distinguish between wishing, aspiring, and engaged levels of compassion across personal and social spheres."],
    ],
  );

  const filtered = filterContentPageSkill(skill8);
  assert.equal(filtered.objectives.length, 5);
  assert.ok(filtered.objectives[0].reflection, "obj_08_01 reflection must be preserved");
  assert.ok(filtered.objectives[2].reflection, "obj_08_02 reflection must be preserved");
});

test("Skill 8 interactive HTML activities map to interactive_html and complete data", () => {
  const skill8 = loadSkill8();
  const byId = Object.fromEntries(skill8.objectives.map((o) => [o.objective_id, o]));

  const mcq = byId.obj_08_02.activities.find((a) => a.item_id === "Video-Based_Activity_08_03");
  assert.ok(mcq);
  assert.equal(mcq.rendering_method, "html");
  assert.equal(mcq.content_path, "/activities/skill_08/Video-Based_Activity_08_03.html");
  assert.equal(detectActivityRendererType(mcq), "interactive_html");
  assert.equal(isActivityDataComplete(mcq), true);

  const dragDrop = byId.obj_08_03.activities.find((a) => a.item_id === "Activity_08_02");
  assert.ok(dragDrop);
  assert.equal(dragDrop.rendering_method, "html");
  assert.equal(dragDrop.content_path, "/activities/skill_08/Activity_08_02.html");
  assert.equal(detectActivityRendererType(dragDrop), "interactive_html");
  assert.equal(isActivityDataComplete(dragDrop), true);

  const htmlPath = path.resolve(__dirname, "../../public/activities/skill_08/Activity_08_02.html");
  const lumiPath = path.resolve(__dirname, "../../public/Lumi/skill_08/Activity_08_02.html");
  assert.equal(fs.existsSync(lumiPath), true, "Lumi/skill_08/Activity_08_02.html must exist");

  const html = fs.readFileSync(htmlPath, "utf8");
  const configMatch = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(configMatch, "Expected window.ACTIVITY_CONFIG in Activity_08_02.html");
  const config = JSON.parse(configMatch[1]);
  assert.equal(config.lumi_src, "/Lumi/skill_08/Activity_08_02.html");
  assert.equal(config.require_h5p_completion, true);
  assert.equal(config.scoring?.total_questions, 3);

  const lumiHtml = fs.readFileSync(lumiPath, "utf8");
  assert.ok(lumiHtml.includes("LUMI_H5P_RESULT"));
  assert.ok(lumiHtml.includes("SKILL8_ACTIVITY_COMPLETE"));
});

test("Skill 8 has exactly one final quiz quiz_08_final with 80% stored threshold (90% enforced on backend)", () => {
  const skill8 = loadSkill8();
  for (const obj of skill8.objectives) {
    assert.equal(obj.quiz ?? null, null);
  }
  const filteredQuiz = filterQuizItem(skill8.quiz);
  assert.equal(filteredQuiz.item_id, "quiz_08_final");
  assert.equal(filteredQuiz.passing_score, 80);
  assert.ok(filteredQuiz.questions.length >= 5 && filteredQuiz.questions.length <= 15);
});
