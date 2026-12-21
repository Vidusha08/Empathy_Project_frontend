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
  resolveContentActivityFromSkill,
  resolveEntityId,
} from "../utils/embeddedActivityMeta.js";
import { buildActivityPreviewUrl, resolveHtmlActivityUrl } from "../utils/activityPreview.js";
import { GENERATED_ACTIVITY_HTML_PATHS } from "../utils/generatedActivityHtmlMap.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../../public");
const CONTENT_SKILLS_PATH = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);
const PROGRESS_STRUCTURE_PATH = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/progress_structure.json",
);

const TARGET_ITEMS = [
  { id: "activity_02_05_moment_handled_differently", skillId: "skill_02", objectiveId: "obj_02_01" },
  { id: "activity_02_06_pause_remember_notice", skillId: "skill_02", objectiveId: "obj_02_02" },
  { id: "activity_02_07_bring_attention_back", skillId: "skill_02", objectiveId: "obj_02_03" },
  { id: "activity_02_08_one_activity_full_attention", skillId: "skill_02", objectiveId: "obj_02_04" },
  { id: "activity_02_09_before_you_react", skillId: "skill_02", objectiveId: "obj_02_05" },
  { id: "activity_03_07", skillId: "skill_03", objectiveId: "obj_03_06" },
  { id: "grounding_04_01", skillId: "skill_04", objectiveId: "obj_04_01" },
  { id: "grounding_04_05", skillId: "skill_04", objectiveId: "obj_04_05" },
  { id: "grounding_04_07", skillId: "skill_04", objectiveId: "obj_04_07" },
];

test("All 9 replaced activities are Personal Practice (Grounding Practice) in content_skills.json, progress_structure.json, and HTML assets", () => {
  const skills = JSON.parse(fs.readFileSync(CONTENT_SKILLS_PATH, "utf-8"));
  const progress = JSON.parse(fs.readFileSync(PROGRESS_STRUCTURE_PATH, "utf-8"));

  for (const spec of TARGET_ITEMS) {
    const skill = skills.find((s) => s.skill_id === spec.skillId);
    assert.ok(skill, `Missing skill ${spec.skillId}`);
    const obj = skill.objectives.find((o) => o.objective_id === spec.objectiveId);
    assert.ok(obj, `Missing objective ${spec.objectiveId}`);

    const matches = (obj.activities || []).filter((a) => a.item_id === spec.id);
    assert.equal(matches.length, 1, `Expected exactly 1 entry for ${spec.id} in ${spec.objectiveId}`);
    const item = matches[0];

    assert.equal(item.type, "practice");
    assert.equal(item.display_category, "Personal Practice");
    assert.equal(item.category, "grounding_practice");
    assert.equal(item.activity_type, "grounding_practice");
    assert.equal(item.activity_mode, "guided_practice_steps");
    assert.equal(item.practice_subtype, "Grounding Practice");
    assert.equal(item.activity_subtype, "Grounding Practice");
    assert.equal(item.rendering_method, "html");

    // Frontend metadata helpers
    assert.equal(resolveEntityId(item), spec.id);
    assert.equal(resolveEntityId(skill), spec.skillId);
    assert.equal(resolveEntityId(obj), spec.objectiveId);
    assert.equal(isPersonalPractice(item), true);
    assert.equal(getPersonalPracticeSubtype(item), "Grounding Practice");
    assert.equal(getUserFacingActivityType(item), "Personal Practice");
    assert.equal(detectActivityRendererType(item), "interactive_html");
    assert.equal(isActivityDataComplete(item), true);

    // Resolution from skill detail & preview URL
    const resolved = resolveContentActivityFromSkill({
      skillDetail: skill,
      skillId: spec.skillId,
      objectiveId: spec.objectiveId,
      activityId: spec.id,
      itemType: "practice",
    });
    assert.ok(resolved, `Should resolve ${spec.id} via resolveContentActivityFromSkill`);
    const htmlUrl = resolveHtmlActivityUrl(resolved, spec.id);
    assert.equal(htmlUrl, GENERATED_ACTIVITY_HTML_PATHS[spec.id]);
    const previewUrl = buildActivityPreviewUrl(resolved, { activityId: spec.id });
    assert.ok(previewUrl.startsWith("/activity-preview?"));
    assert.ok(previewUrl.includes(`activityId=${encodeURIComponent(spec.id)}`));
    assert.ok(previewUrl.includes(`assetPath=${encodeURIComponent(htmlUrl)}`));

    // HTML file on disk & embedded ACTIVITY_CONFIG
    const htmlDiskPath = path.join(PUBLIC_DIR, htmlUrl.replace(/^\//, ""));
    assert.equal(fs.existsSync(htmlDiskPath), true, `Missing HTML file ${htmlDiskPath}`);
    const htmlText = fs.readFileSync(htmlDiskPath, "utf-8");
    const match = htmlText.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    assert.ok(match, `Missing ACTIVITY_CONFIG in ${htmlDiskPath}`);
    const cfg = JSON.parse(match[1]);

    assert.equal(cfg.item_id, spec.id);
    assert.equal(cfg.skill_id, spec.skillId);
    assert.equal(cfg.objective_id, spec.objectiveId);
    assert.equal(cfg.type, "practice");
    assert.equal(cfg.display_category, "Personal Practice");
    assert.equal(cfg.category, "grounding_practice");
    assert.equal(cfg.activity_mode, "guided_practice_steps");
    assert.equal(cfg.practice_subtype, "Grounding Practice");
    assert.equal(cfg.activity_subtype, "Grounding Practice");
    assert.ok(Array.isArray(cfg.steps) && cfg.steps.length >= 3, `${spec.id} must have >= 3 grounding steps`);
    assert.ok(Array.isArray(cfg.prompts) && cfg.prompts.length >= 1, `${spec.id} must have >= 1 optional prompt`);

    // Progress structure parity
    const chapter = (progress.chapters || []).find((c) => (c.chapter_id || c.skill_id) === spec.skillId);
    assert.ok(chapter, `Missing chapter ${spec.skillId} in progress_structure.json`);
    const pObj = (chapter.objectives || []).find((o) => o.objective_id === spec.objectiveId);
    assert.ok(pObj, `Missing objective ${spec.objectiveId} in progress_structure.json`);
    const pMatches = (pObj.items || []).filter((it) => it.item_id === spec.id);
    assert.equal(pMatches.length, 1, `Expected 1 progress item for ${spec.id}`);
    const pItem = pMatches[0];
    assert.equal(pItem.type, "practice");
    assert.equal(pItem.display_category, "Personal Practice");
    assert.equal(pItem.category, "grounding_practice");
    assert.equal(pItem.practice_subtype, "Grounding Practice");
    assert.equal(pItem.activity_subtype, "Grounding Practice");
  }
});
