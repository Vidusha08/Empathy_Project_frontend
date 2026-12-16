import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill, filterQuizItem } from "../utils/contentPageFilter.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

const listOf = (v) => (Array.isArray(v) ? v : []);
const normalizeItem = (item, type) => ({
  ...item,
  type,
  item_id: item?.item_id,
  title: item?.title || item?.question || type,
  content: item?.content || item?.description || item?.question || "",
});
const normalizeSkill = (skill) => ({
  ...skill,
  title: skill?.title || skill?.skill_title || "",
  objectives: listOf(skill?.objectives).map((objective) => {
    const items = [
      ...listOf(objective.learning_content).map((item) => normalizeItem(item, "text")),
      ...listOf(objective.activities).map((item) => normalizeItem(item, "activity")),
      ...listOf(objective.videos).map((item) => normalizeItem(item, "video")),
      ...(objective.quiz ? [normalizeItem(objective.quiz, "quiz")] : []),
      ...(objective.reflection ? [normalizeItem(objective.reflection, "reflection")] : []),
    ];
    return {
      ...objective,
      objective_id: objective.objective_id || objective.id,
      items,
    };
  }),
});

function extractRenderedIds(skill) {
  const objectives = listOf(skill?.objectives);
  const learningItems = objectives.flatMap((o) => listOf(o?.items));
  const texts = learningItems.filter((i) => i.type === "text");
  const videos = learningItems.filter((i) => i.type === "video");
  const activities = learningItems.filter((i) => ["activity", "practice", "reflection"].includes(i.type));
  const reflectionItems = learningItems.filter((i) => i.type === "reflection");
  const primaryReflectionItem = reflectionItems[0] || null;
  const quizzes = learningItems.filter((i) => ["quiz", "assessment"].includes(i.type) && listOf(i.questions).length > 0);
  const questionIds = quizzes.flatMap((q) => listOf(q.questions).map((qq) => qq.question_id));

  const renderedOccurrences = [
    ...texts.map((i) => i.item_id),
    ...videos.map((i) => i.item_id),
    ...activities.map((i) => i.item_id),
    ...(primaryReflectionItem ? [primaryReflectionItem.item_id] : []),
    ...quizzes.map((i) => i.item_id),
    ...questionIds,
  ];

  return { renderedOccurrences, texts, videos, activities, primaryReflectionItem, quizzes, questionIds };
}

const REMOVED_IDS = [
  "reflection_02_01",
  "content_03_01", "content_03_02", "content_03_03", "content_03_04", "content_03_05", "content_03_06",
  "video_03_01", "video_03_02", "video_03_03", "video_03_04", "video_03_05", "video_03_06",
  "reflection_03_01", "reflection_03_02", "reflection_03_05",
  "quiz_03_01", "quiz_03_02", "quiz_03_03",
  "content_04_01", "content_04_02", "content_04_03", "content_04_04", "content_04_05", "content_04_06", "content_04_07",
  "video_04_02", "video_04_03", "video_04_04", "video_04_05", "video_04_06", "video_04_07",
  "reflection_04_01", "reflection_04_02", "reflection_04_05",
  "content_05_01", "content_05_02", "content_05_03", "content_05_04", "content_05_05",
  "video_05_01", "video_05_02", "video_05_03", "video_05_04", "video_05_05",
  "reflection_05_01", "reflection_05_02", "reflection_05_03", "reflection_05_04",
  "q_05_01_01",
  "content_06_01", "content_06_02", "content_06_03", "content_06_04", "content_06_05", "content_06_06",
  "video_06_01", "video_06_02", "video_06_03", "video_06_04", "video_06_05", "video_06_06",
  "reflection_06_01", "reflection_06_02", "reflection_06_05",
  "q_06_01_01", "q_06_02_01",
  "content_07_01", "content_07_02", "content_07_03", "content_07_04", "content_07_05", "content_07_06",
  "video_07_01", "video_07_02", "video_07_03", "video_07_04", "video_07_05", "video_07_06",
  "reflection_07_01", "reflection_07_02", "reflection_07_03",
  "q_07_01_01", "q_07_02_01",
];

test("filterContentPageSkill hides all listed IDs and duplicates while preserving unlisted content", () => {
  const rawSkills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8")).map(normalizeSkill);
  assert.equal(rawSkills.length, 8);

  const beforeCounts = {};
  const afterOccurrences = [];

  for (const rawSkill of rawSkills) {
    const before = extractRenderedIds(rawSkill);
    for (const id of before.renderedOccurrences) {
      beforeCounts[id] = (beforeCounts[id] || 0) + 1;
    }

    const filteredSkill = filterContentPageSkill(rawSkill);
    assert.equal(filteredSkill.objectives.length, rawSkill.objectives.length);
    const after = extractRenderedIds(filteredSkill);
    afterOccurrences.push(...after.renderedOccurrences);
  }

  const afterSet = new Set(afterOccurrences);
  for (const id of REMOVED_IDS) {
    assert.equal(afterSet.has(id), false, `Expected ${id} to be removed from rendered ContentPage`);
    assert.ok((beforeCounts[id] || 0) >= 1, `Expected ${id} to exist before filtering`);
  }

  // Verify unlisted activities & quizzes remain visible, while reflections/grounding/tracking are hidden for Skills 1-7
  assert.equal(afterSet.has("Activity_08_02"), true);
  assert.equal(afterSet.has("Video-Based_Activity_08_03"), true);
  assert.equal(afterSet.has("reflection_08_01"), true);
  assert.equal(afterSet.has("grounding_08_01"), true);
  assert.equal(afterSet.has("activity_01_05_viva_bodymap"), true);
  assert.equal(afterSet.has("video_01_01"), true);
  assert.equal(afterSet.has("video_08_01"), true);
  assert.equal(afterSet.has("activity_04_01"), true);
  assert.equal(afterSet.has("video_04_01"), false);
  assert.equal(afterSet.has("activity_01_04"), false);
  assert.equal(afterSet.has("activity_01_07_tracking"), false);
  assert.equal(afterSet.has("activity_02_01"), false);
  assert.equal(afterSet.has("activity_02_02"), false);
  assert.equal(afterSet.has("reflection_03_03"), false);
  assert.equal(afterSet.has("reflection_04_03"), false);
  assert.equal(afterSet.has("reflection_05_05"), false);
  assert.equal(afterSet.has("reflection_06_03"), false);
  assert.equal(afterSet.has("reflection_07_04"), false);

  // Log duplicate counts removed
  const duplicates = Object.entries(beforeCounts)
    .filter(([id, count]) => REMOVED_IDS.includes(id) && count > 1)
    .sort(([a], [b]) => a.localeCompare(b));
  console.log("Duplicate occurrences removed:", Object.fromEntries(duplicates));

  // Verify filterQuizItem directly
  assert.equal(filterQuizItem({ item_id: "quiz_03_01", questions: [{ question_id: "q_03_01_01" }] }), null);
  const partialQuiz = filterQuizItem({
    item_id: "quiz_05_01",
    questions: [{ question_id: "q_05_01_01" }, { question_id: "q_05_01_02" }],
  });
  assert.deepEqual(partialQuiz.questions.map((q) => q.question_id), ["q_05_01_02"]);
});

test("filterContentPageSkill preserves skill_01 playable videos, activities, grounding, and reflections while removing quizzes and pending videos", () => {
  const skill1 = {
    skill_id: "skill_01",
    reflection: ["Top-level reflection"],
    objectives: [
      {
        objective_id: "obj_01_01",
        videos: [
          { item_id: "video_01_01", type: "video", url: "/Videos/calming-body-mind.mp4.mp4" },
          { item_id: "video_01_05_pending_sns", type: "video", url: null, pending_asset: true },
        ],
        activities: [{ item_id: "activity_01_01_viva_bodymap", type: "activity" }],
        reflection: { item_id: "reflection_01_01", category: "reflection" },
        quiz: { item_id: "quiz_01_01", type: "quiz", questions: [{ question_id: "q_01_01_01" }] },
        required_items: ["content_01_01", "video_01_01", "activity_01_01_viva_bodymap", "reflection_01_01", "quiz_01_01"],
        items: [
          { item_id: "video_01_01", type: "video", url: "/Videos/calming-body-mind.mp4.mp4" },
          { item_id: "video_01_05_pending_sns", type: "video", url: null },
          { item_id: "activity_01_01_viva_bodymap", type: "activity" },
          { item_id: "reflection_01_01", type: "reflection" },
          { item_id: "quiz_01_01", type: "quiz", questions: [{ question_id: "q_01_01_01" }] },
        ],
      },
    ],
  };

  const filtered = filterContentPageSkill(skill1);
  assert.equal(filtered.quiz, null);
  assert.deepEqual(filtered.objectives[0].videos.map((v) => v.item_id), ["video_01_01"]);
  assert.deepEqual(filtered.objectives[0].activities.map((a) => a.item_id), ["activity_01_01_viva_bodymap"]);
  assert.equal(filtered.objectives[0].reflection.item_id, "reflection_01_01");
  assert.equal(filtered.objectives[0].quiz, null);
  assert.deepEqual(filtered.objectives[0].items.map((i) => i.item_id), [
    "video_01_01",
    "activity_01_01_viva_bodymap",
    "reflection_01_01",
  ]);
  assert.deepEqual(filtered.objectives[0].required_items, [
    "content_01_01",
    "video_01_01",
    "activity_01_01_viva_bodymap",
    "reflection_01_01",
  ]);
});
