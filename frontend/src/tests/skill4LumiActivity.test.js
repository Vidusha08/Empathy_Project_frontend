import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

function loadSkill4() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_04");
}

test("Skill 04 obj_04_01 replaces video_04_01 with interactive Lumi activity_04_01", () => {
  const skill4 = loadSkill4();
  assert.ok(skill4);

  const obj1 = skill4.objectives.find((o) => o.objective_id === "obj_04_01");
  assert.ok(obj1);
  assert.equal(
    (obj1.videos || []).some((v) => v.item_id === "video_04_01"),
    false,
    "video_04_01 must be removed from obj_04_01.videos",
  );

  const activity = (obj1.activities || []).find((a) => a.item_id === "activity_04_01");
  assert.ok(activity, "activity_04_01 must exist in obj_04_01.activities");
  assert.equal(activity.type, "activity");
  assert.equal(activity.title, "Two Voices â€“ A Bad Quiz Result");
  assert.equal(activity.category, "interactive");
  assert.equal(activity.asset_path, "/Lumi/skill_04/Skill%2004%20-%20Activity%2001.html");
  assert.ok(obj1.required_items.includes("activity_04_01"));

  const resolved = resolveContentActivityFromSkill({
    skillDetail: skill4,
    skillId: "skill_04",
    objectiveId: "obj_04_01",
    activityId: "activity_04_01",
    itemType: "activity",
  });
  assert.ok(resolved);
  assert.equal(detectActivityRendererType(resolved), "interactive_html");
  assert.equal(isActivityDataComplete(resolved), true);
});

test("activity_04_01 maps to the Skill 04 Lumi HTML file in CompassionInAction.jsx", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_04_01["']/);
  assert.match(
    compassionSrc,
    /activity_04_01:\s*["']\/Lumi\/skill_04\/Skill%2004%20-%20Activity%2001\.html["']/,
  );

  const htmlPath = path.resolve(
    __dirname,
    "../../public/Lumi/skill_04/Skill 04 - Activity 01.html",
  );
  assert.equal(fs.existsSync(htmlPath), true, "Skill 04 HTML activity file must exist");
});

test("Skill 04 obj_04_03 replaces activity_04_03_happiness_tracker with interactive Lumi activity_04_03", () => {
  const skill4 = loadSkill4();
  assert.ok(skill4);

  const obj3 = skill4.objectives.find((o) => o.objective_id === "obj_04_03");
  assert.ok(obj3);
  assert.equal(
    (obj3.activities || []).some((a) => a.item_id === "activity_04_03_happiness_tracker"),
    false,
    "activity_04_03_happiness_tracker must be removed from obj_04_03.activities",
  );
  assert.equal(
    (obj3.required_items || []).includes("activity_04_03_happiness_tracker"),
    false,
    "activity_04_03_happiness_tracker must be removed from obj_04_03.required_items",
  );

  const activity = (obj3.activities || []).find((a) => a.item_id === "activity_04_03");
  assert.ok(activity, "activity_04_03 must exist in obj_04_03.activities");
  assert.equal(activity.type, "activity");
  assert.equal(activity.activity_mode, "interactive_html");
  assert.equal(activity.category, "interactive");
  assert.equal(activity.asset_path, "/Lumi/skill_04/Skill%2004%20-%20Activity%2002.html");
  assert.ok(obj3.required_items.includes("activity_04_03"));

  const resolved = resolveContentActivityFromSkill({
    skillDetail: skill4,
    skillId: "skill_04",
    objectiveId: "obj_04_03",
    activityId: "activity_04_03",
    itemType: "activity",
  });
  assert.ok(resolved);
  assert.equal(detectActivityRendererType(resolved), "interactive_html");
  assert.equal(isActivityDataComplete(resolved), true);
});

test("activity_04_03 maps to the Skill 04 Activity 02 Lumi HTML file in CompassionInAction.jsx", () => {
  const compassionPath = path.resolve(__dirname, "../components/content/CompassionInAction.jsx");
  const compassionSrc = fs.readFileSync(compassionPath, "utf8");
  assert.match(compassionSrc, /["']activity_04_03["']/);
  assert.match(
    compassionSrc,
    /activity_04_03:\s*["']\/Lumi\/skill_04\/Skill%2004%20-%20Activity%2002\.html["']/,
  );

  const htmlPath = path.resolve(
    __dirname,
    "../../public/Lumi/skill_04/Skill 04 - Activity 02.html",
  );
  assert.equal(fs.existsSync(htmlPath), true, "Skill 04 Activity 02 HTML file must exist");
});
