import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectActivityRendererType,
  getPersonalPracticeSubtype,
  getUserFacingActivityType,
  isActivityDataComplete,
  isPersonalPractice,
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

test("Skill 04 has 0 videos, 8 activities, 4 reflections, 3 grounding practices, and no duplicate IDs", () => {
  const skill4 = loadSkill4();
  const seenIds = new Set();
  const activityIds = [];
  const groundingTitles = [];
  const reflectionIds = [];
  const objectivesWithGrounding = new Set(["obj_04_01", "obj_04_05", "obj_04_07"]);
  const objectivesWithReflection = new Set(["obj_04_02", "obj_04_06", "obj_04_03", "obj_04_04"]);

  for (const obj of skill4.objectives) {
    assert.equal(obj.learning_content.length, 1);
    assert.equal(obj.videos.length, 0, `${obj.objective_id} should have no videos`);

    const grounding = obj.activities.filter((a) => a.category === "grounding_practice");
    const expectedGrounding = objectivesWithGrounding.has(obj.objective_id) ? 1 : 0;
    assert.equal(grounding.length, expectedGrounding, `${obj.objective_id} grounding count mismatch`);
    for (const gp of grounding) {
      assert.equal(gp.optional, true);
      assert.equal(gp.rendering_method, "html");
      assert.match(String(gp.content_path || ""), /^\/activities\/skill_04\/grounding_04_.*\.html$/);
      groundingTitles.push(gp.title);
      assert.equal(detectActivityRendererType(gp), "interactive_html");
      assert.equal(isActivityDataComplete(gp), true);
    }

    const interactive = obj.activities.filter((a) => a.category !== "grounding_practice");
    assert.ok(interactive.length >= 1, `${obj.objective_id} must have at least 1 interactive activity`);
    for (const act of interactive) {
      activityIds.push(act.item_id);
      assert.notEqual(detectActivityRendererType(act), "unsupported", `${act.item_id} must map to valid renderer`);
      assert.equal(isActivityDataComplete(act), true, `${act.item_id} must have complete data`);
    }

    if (objectivesWithReflection.has(obj.objective_id)) {
      assert.ok(obj.reflection, `${obj.objective_id} must have a reflection`);
      reflectionIds.push(obj.reflection.item_id);
      const refPayload = { ...obj.reflection, type: "reflection" };
      assert.equal(detectActivityRendererType(refPayload), "reflection_text");
      assert.equal(isActivityDataComplete(refPayload), true);
    } else {
      assert.equal(obj.reflection ?? null, null, `${obj.objective_id} reflection should be removed`);
    }

    const allItems = [...obj.learning_content, ...obj.videos, ...obj.activities];
    if (obj.reflection) allItems.push(obj.reflection);
    for (const item of allItems) {
      assert.ok(item.item_id, "Every item must have an item_id");
      assert.equal(seenIds.has(item.item_id), false, `Duplicate item_id: ${item.item_id}`);
      seenIds.add(item.item_id);
    }
  }

  assert.equal(activityIds.length, 8);
  assert.equal(groundingTitles.length, 3);
  assert.equal(reflectionIds.length, 4);

  // Verify Objective 1 activity display_category updated to Video-Based Activity
  const obj1 = skill4.objectives.find((o) => o.objective_id === "obj_04_01");
  const act1 = obj1.activities.find((a) => a.item_id === "activity_04_01");
  assert.equal(act1.display_category, "Video-Based Activity");

  // Verify Objective 4 check-in recreated as Multiple Choice Activity
  const resolvedCheckin = resolveContentActivityFromSkill({
    skillDetail: skill4,
    skillId: "skill_04",
    objectiveId: "obj_04_06",
    activityId: "activity_04_06_self_compassion_checkin",
  });
  assert.equal(resolvedCheckin.display_category, "Multiple Choice Activity");
  assert.equal(resolvedCheckin.activity_mode, "multiple_choice");
  assert.equal(detectActivityRendererType(resolvedCheckin), "interactive_html");
  assert.equal(isActivityDataComplete(resolvedCheckin), true);

  // Verify dynamic resolution for modal opening
  const resolved = resolveContentActivityFromSkill({
    skillDetail: skill4,
    skillId: "skill_04",
    objectiveId: "obj_04_02",
    activityId: "activity_04_02_spot_thinking_trap",
  });
  assert.equal(resolved.item_id, "activity_04_02_spot_thinking_trap");
  assert.equal(detectActivityRendererType(resolved), "interactive_html");

  // Verify ContentPage.jsx opens learning content in the popup modal (not undefined markComplete)
  // and hides Key Concepts & Overview for Skill 04
  const contentPageSrc = fs.readFileSync(
    path.resolve(__dirname, "../pages/ContentPage.jsx"),
    "utf8",
  );
  assert.doesNotMatch(contentPageSrc, /onClick=\{\(\) => markComplete\(/);
  assert.match(contentPageSrc, /onOpenActivity\(\{\s*skillId,\s*objectiveId:\s*objId,\s*activityId:\s*lcId,/);
  assert.match(contentPageSrc, /\{!isSkill04 && \(concepts\.length > 0/);
});

test("Skill 04 six activities have user-facing activity types matching their interaction components", () => {
  const skill4 = loadSkill4();
  const byId = new Map();
  for (const obj of skill4.objectives) {
    for (const act of obj.activities) {
      byId.set(act.item_id, act);
    }
  }

  const expected = [
    {
      id: "activity_04_02_spot_thinking_trap",
      activityType: "Drag and Drop Activity",
      rawActivityType: "draganddrop_activity",
      mode: "multi_bucket_drag_drop",
      renderer: "multi_bucket_drag_drop",
    },
    {
      id: "activity_04_05_impact_map",
      activityType: "Reflective Activity",
      mode: "structured_prompts",
      renderer: "structured_prompts",
    },
    {
      id: "activity_04_06_letter_to_friend",
      activityType: "Reflective Activity",
      mode: "structured_prompts",
      renderer: "structured_prompts",
    },
    {
      id: "activity_04_07_three_step_challenge",
      activityType: "Reflective Activity",
      mode: "structured_prompts",
      renderer: "structured_prompts",
    },
    {
      id: "activity_04_03",
      activityType: "HTML Interactive Activity",
      mode: "interactive_html",
      renderer: "interactive_html",
    },
    {
      id: "activity_04_04_aspiration_or_expectation",
      activityType: "Drag and Drop Activity",
      rawActivityType: "draganddrop_activity",
      mode: "multi_bucket_drag_drop",
      renderer: "multi_bucket_drag_drop",
    },
  ];

  for (const spec of expected) {
    const act = byId.get(spec.id);
    assert.ok(act, `Missing activity ${spec.id}`);
    assert.equal(act.activity_mode, spec.mode);
    assert.equal(act.activity_type, spec.rawActivityType || spec.activityType);
    assert.equal(act.display_category, spec.activityType);
    assert.equal(getUserFacingActivityType(act), spec.activityType);
    assert.equal(detectActivityRendererType(act), "interactive_html");
    assert.equal(isActivityDataComplete(act), true);
  }

  const htmlAct = byId.get("activity_04_03");
  assert.equal(htmlAct.content_path, "/activities/skill_04/activity_04_03.html");
  const htmlFile = path.resolve(__dirname, "../../public/activities/skill_04/activity_04_03.html");
  assert.equal(fs.existsSync(htmlFile), true);

  const aspirationAct = byId.get("activity_04_04_aspiration_or_expectation");
  assert.equal(aspirationAct.content_path, "/activities/skill_04/activity_04_04_aspiration_or_expectation.html");

  // Ensure internal mode names are never returned as user-facing labels even if activity_type is absent
  assert.equal(getUserFacingActivityType({ activity_mode: "multi_bucket_drag_drop" }), "Drag and Drop Activity");
  assert.equal(getUserFacingActivityType({ activity_mode: "structured_prompts" }), "Reflective Activity");
  assert.equal(getUserFacingActivityType({ activity_mode: "interactive_html" }), "HTML Interactive Activity");
});

test("Skill 04 all seven objectives have Personal Practice items with Reflection or Grounding Practice subtype", () => {
  const skill4 = loadSkill4();
  const expectedByObjective = {
    obj_04_01: { id: "grounding_04_01", subtype: "Grounding Practice", internalType: "practice", category: "grounding_practice" },
    obj_04_02: { id: "reflection_04_02", subtype: "Reflection", internalType: "reflection", category: "reflection" },
    obj_04_05: { id: "grounding_04_05", subtype: "Grounding Practice", internalType: "practice", category: "grounding_practice" },
    obj_04_06: { id: "reflection_04_06", subtype: "Reflection", internalType: "reflection", category: "reflection" },
    obj_04_07: { id: "grounding_04_07", subtype: "Grounding Practice", internalType: "practice", category: "grounding_practice" },
    obj_04_03: { id: "reflection_04_03", subtype: "Reflection", internalType: "reflection", category: "reflection" },
    obj_04_04: { id: "reflection_04_04", subtype: "Reflection", internalType: "reflection", category: "reflection" },
  };

  for (const obj of skill4.objectives) {
    const spec = expectedByObjective[obj.objective_id];
    assert.ok(spec, `Expected Personal Practice spec for ${obj.objective_id}`);
    const item = obj.reflection?.item_id === spec.id
      ? obj.reflection
      : (obj.activities || []).find((a) => a.item_id === spec.id);
    assert.ok(item, `Missing Personal Practice item ${spec.id} in ${obj.objective_id}`);
    assert.notEqual(item.type, "activity");
    assert.equal(item.type, spec.internalType);
    assert.equal(item.category, spec.category);
    assert.equal(item.display_category, "Personal Practice");
    assert.equal(item.practice_subtype, spec.subtype);
    assert.equal(isPersonalPractice(item), true);
    assert.equal(getPersonalPracticeSubtype(item), spec.subtype);
    assert.equal(getUserFacingActivityType(item), "Personal Practice");
  }
});
