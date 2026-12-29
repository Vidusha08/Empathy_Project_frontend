import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SKILL_INTRODUCTION_VIDEOS,
  getIntroductionVideoForSkill,
  normalizeIntroSkillId,
  normalizeIntroVideoLanguage,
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

test("All skills (Skill 01 to Skill 08) resolve to their introduction video files in public/Videos/Introduction Videos", () => {
  for (let skillNumber = 1; skillNumber <= 8; skillNumber += 1) {
    const skillId = `skill_${String(skillNumber).padStart(2, "0")}`;
    const expectedFilename = `Skill ${skillNumber}.mp4`;
    const intro = getIntroductionVideoForSkill(skillId);

    assert.ok(intro, `Expected introduction video entry for ${skillId}`);
    assert.equal(intro.skillId, skillId);
    assert.equal(intro.filename, expectedFilename);
    assert.equal(intro.src, `/Videos/Introduction%20Videos/Skill%20${skillNumber}.mp4`);
    assert.equal(intro.title, "Introduction Video");
    assert.equal(
      intro.description,
      "Watch this introduction before beginning the learning objectives.",
    );
  }

  for (const entry of Object.values(SKILL_INTRODUCTION_VIDEOS)) {
    const filePath = path.join(introVideosDir, entry.filename);
    assert.equal(fs.existsSync(filePath), true, `Expected video file to exist at ${filePath}`);
  }
});

test("Skills without an introduction video return null", () => {
  for (const id of ["skill_09", "skill_99", "", null]) {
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
  assert.ok(source.includes("introVideo.variants"), "Expected language variant selector for introduction videos");
});

test("Skill 04 resolves English, Sinhala, and Tamil introduction video variants", () => {
  assert.equal(normalizeIntroVideoLanguage("en-US"), "en");
  assert.equal(normalizeIntroVideoLanguage("si-LK"), "si");
  assert.equal(normalizeIntroVideoLanguage("ta"), "ta");

  const expected = {
    en: "Skill 04/skill_4_English.mp4",
    si: "Skill 04/skill_4_Sinhala.mp4",
    ta: "Skill 04/skill_4_Tamil.mp4",
  };

  for (const [lang, relPath] of Object.entries(expected)) {
    const intro = getIntroductionVideoForSkill("skill_04", lang);
    assert.ok(intro, `Expected Skill 04 video for ${lang}`);
    assert.equal(intro.language, lang);
    assert.equal(intro.filename, relPath);
    assert.equal(intro.src, encodeURI(`/Videos/Introduction Videos/${relPath}`));
    assert.equal(intro.variants?.length, 3);
    const fullPath = path.join(introVideosDir, relPath);
    assert.equal(fs.existsSync(fullPath), true, `Expected video file to exist at ${fullPath}`);
  }
});
