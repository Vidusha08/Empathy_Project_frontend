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
import {
  HTML_ACTIVITY_SRC_BY_ID,
  resolveHtmlActivityUrl,
  SKILL8_HTML_ACTIVITY_IDS,
} from "../utils/activityPreview.js";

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
    assert.ok(Array.isArray(obj.learning_content) && obj.learning_content.length >= 1);
    assert.ok(Array.isArray(obj.required_items) && obj.required_items.length >= 1);
  }
  assert.equal(skill7.quiz?.item_id, "quiz_07_final");
  const filteredQuiz = filterQuizItem(skill7.quiz);
  assert.equal(filteredQuiz.questions.length, skill7.quiz.questions.length);
  assert.equal(filteredQuiz.passing_score, 80);
});

test("Skill 07 activities, grounding practice, reflections, and quizzes map to valid renderers and complete data", () => {
  const skill7 = loadSkill7();

  const expectedRenderers = [
    ["obj_07_01", "activity_07_01", "activity", "interactive_html"],
    ["obj_07_02", "activity_07_02", "activity", "interactive_html"],
    ["obj_07_03", "activity_07_03", "activity", "interactive_html"],
    ["obj_07_04", "activity_07_04", "activity", "interactive_html"],
    ["obj_07_05", "activity_07_05", "activity", "interactive_html"],
    ["obj_07_06", "activity_07_07", "activity", "interactive_html"],
    ["obj_07_06", "activity_07_08", "activity", "interactive_html"],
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

  // Verify activity_07_02 resolves to its HTML file
  const cardSort = resolveContentActivityFromSkill({
    skillDetail: skill7,
    skillId: "skill_07",
    objectiveId: "obj_07_02",
    activityId: "activity_07_02",
    itemType: "activity",
  });
  assert.equal(cardSort.rendering_method, "html");
  assert.equal(cardSort.content_path, "/activities/skill_07/activity_07_02.html");

  // Reflections across all 6 objectives & Skill 07 final quiz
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
  }
  assert.equal(detectActivityRendererType(skill7.quiz), "quiz");
  assert.equal(isActivityDataComplete(skill7.quiz), true);
});

test("activity_07_02 uses unified HTML rendering with valid content_path", () => {
  const skill7 = loadSkill7();
  const activity = skill7.objectives
    .flatMap((objective) => objective.activities || [])
    .find((item) => item.item_id === "activity_07_02");

  assert.ok(activity);
  assert.equal(detectActivityRendererType(activity), "interactive_html");
  assert.equal(isActivityDataComplete(activity), true);
  assert.equal(SKILL8_HTML_ACTIVITY_IDS.has("activity_07_02"), false);
  assert.equal(HTML_ACTIVITY_SRC_BY_ID.activity_07_02, undefined);
  assert.equal(resolveHtmlActivityUrl(activity), "/activities/skill_07/activity_07_02.html");

  const htmlPath = path.resolve(__dirname, "../../public/activities/skill_07/activity_07_02.html");
  const lumiPath = path.resolve(
    __dirname,
    "../../public/Lumi/skill_07/skill 7 Empathy Sorting_ Affective or Cognitive_.html",
  );
  assert.equal(fs.existsSync(lumiPath), true, "Skill 07 Lumi HTML file must exist");

  const html = fs.readFileSync(htmlPath, "utf8");
  const configMatch = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(configMatch, "Expected window.ACTIVITY_CONFIG in activity_07_02.html");
  const config = JSON.parse(configMatch[1]);
  assert.equal(config.lumi_src, "/Lumi/skill_07/skill%207%20Empathy%20Sorting_%20Affective%20or%20Cognitive_.html");
  assert.equal(config.require_h5p_completion, true);
  assert.equal(config.scoring?.total_questions, 4);

  const lumiHtml = fs.readFileSync(lumiPath, "utf8");
  assert.ok(lumiHtml.includes("LUMI_H5P_RESULT"));
  assert.ok(lumiHtml.includes("SKILL8_ACTIVITY_COMPLETE"));
});
