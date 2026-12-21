import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SKILL_INTRODUCTION_VIDEOS,
  getIntroductionVideoForSkill,
  normalizeIntroSkillId,
} from "../utils/introductionVideos.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const introVideosDir = path.resolve(__dirname, "../../public/Videos/Introduction Videos");
const contentPagePath = path.resolve(__dirname, "../pages/ContentPage.jsx");

test("normalizeIntroSkillId normalizes numeric and prefixed skill IDs", () => {
  assert.equal(normalizeIntroSkillId("skill_05"), "skill_05");
  assert.equal(normalizeIntroSkillId("skill_5"), "skill_05");
  assert.equal(normalizeIntroSkillId("skill-05"), "skill_05");
  assert.equal(normalizeIntroSkillId("5"), "skill_05");
  assert.equal(normalizeIntroSkillId(""), "");
  assert.equal(normalizeIntroSkillId(null), "");
});

test("Skill 05 resolves to its introduction video file in public/Videos/Introduction Videos", () => {
  const intro = getIntroductionVideoForSkill("skill_05");
  assert.ok(intro);
  assert.equal(intro.skillId, "skill_05");
  assert.equal(intro.filename, "Skill 5.mp4");
  assert.equal(intro.src, "/Videos/Introduction%20Videos/Skill%205.mp4");

  for (const entry of Object.values(SKILL_INTRODUCTION_VIDEOS)) {
    const filePath = path.join(introVideosDir, entry.filename);
    assert.equal(fs.existsSync(filePath), true, `Expected video file to exist at ${filePath}`);
  }
});

test("Skills without an introduction video return null", () => {
  for (const id of ["skill_01", "skill_02", "skill_03", "skill_04", "skill_06", "skill_07", "skill_08", "", null]) {
    assert.equal(getIntroductionVideoForSkill(id), null);
  }
});

test("ContentPage renders Introduction Video section conditionally before objectives", () => {
  const source = fs.readFileSync(contentPagePath, "utf8");
  const introIndex = source.indexOf("{introVideo && (");
  const objectivesIndex = source.indexOf("{objectives.map((objective, idx) => {");
  assert.ok(introIndex !== -1, "Expected conditional introVideo section in ContentPage.jsx");
  assert.ok(objectivesIndex !== -1, "Expected objectives.map in ContentPage.jsx");
  assert.ok(introIndex < objectivesIndex, "Expected Introduction Video section before Objective 1");
});
