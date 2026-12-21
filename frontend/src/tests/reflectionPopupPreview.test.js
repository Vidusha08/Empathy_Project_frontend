import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectActivityRendererType,
  getPersonalPracticeSubtype,
  getReflectionHeaderInfo,
  getReflectionHeaderTitle,
  getStandardizedCategoryTypeLabel,
  getStandardizedPreviewHeaderInfo,
  getUserFacingActivityType,
  isPersonalPractice,
  isReflectionItem,
  resolveContentActivityFromSkill,
  resolveModalActivity,
} from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const headerSource = fs.readFileSync(
  path.resolve(__dirname, "../components/content/PreviewPopupHeader.jsx"),
  "utf8",
);
const modalSource = fs.readFileSync(
  path.resolve(__dirname, "../components/chat/ActivityPopupModal.jsx"),
  "utf8",
);
const previewSource = fs.readFileSync(
  path.resolve(__dirname, "../pages/ActivityPreviewPage.jsx"),
  "utf8",
);
const runnerSource = fs.readFileSync(
  path.resolve(__dirname, "../components/content/ActivityRunner.jsx"),
  "utf8",
);

test("Reflections are classified under Personal Practice -> Reflection and never Reflective Activity", () => {
  const categoryOnlyReflection = {
    item_id: "reflection_01_01",
    category: "reflection",
    question: "Think about a recent high-pressure moment.",
  };

  assert.equal(isReflectionItem(categoryOnlyReflection), true);
  assert.equal(isPersonalPractice(categoryOnlyReflection), true);
  assert.equal(getPersonalPracticeSubtype(categoryOnlyReflection), "Reflection");
  assert.equal(getUserFacingActivityType(categoryOnlyReflection), "Personal Practice");
  assert.equal(detectActivityRendererType(categoryOnlyReflection), "reflection_text");

  const mislabeledReflection = {
    item_id: "reflection_02_05",
    type: "reflection",
    category: "reflection",
    display_category: "Reflective Activity",
    activity_subtype: "Reflective Activity",
    question: "How did awareness help you pause?",
  };

  assert.equal(isReflectionItem(mislabeledReflection), true);
  assert.equal(isPersonalPractice(mislabeledReflection), true);
  assert.equal(getPersonalPracticeSubtype(mislabeledReflection), "Reflection");
  assert.equal(getUserFacingActivityType(mislabeledReflection), "Personal Practice");
});

test("getReflectionHeaderInfo and getReflectionHeaderTitle include Skill and Objective numbers dynamically", () => {
  const questionText = "What physical sensations did your body show first?";
  const headerInfo = getReflectionHeaderInfo({
    item_id: "reflection_01_02",
    skill_id: "skill_01",
    objective_id: "obj_01_02",
    skill_title: "Calming the Body and Mind",
    objective_title: "Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
    title: questionText,
    question: questionText,
  });

  assert.equal(headerInfo.skillLine, "Skill 01 | Calming the Body and Mind");
  assert.equal(
    headerInfo.objectiveLine,
    "Objective 01.02 | Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
  );

  assert.equal(
    getReflectionHeaderTitle({
      item_id: "reflection_01_02",
      skill_id: "skill_01",
      objective_id: "obj_01_02",
      skill_title: "Calming the Body and Mind",
      objective_title: "Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
      title: questionText,
      question: questionText,
    }),
    "Skill 01 | Calming the Body and Mind | Objective 01.02 | Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
  );

  assert.equal(
    getReflectionHeaderTitle({
      item_id: "activity_custom",
      type: "reflection",
      title: questionText,
      question: questionText,
    }),
    "Reflection",
  );
});

test("resolveContentActivityFromSkill and resolveModalActivity attach skill_title and objective_title", () => {
  const skillDetail = {
    skill_id: "skill_01",
    skill_title: "Calming the Body and Mind",
    objectives: [
      {
        objective_id: "obj_01_01",
        objective_title: "Body Literacy",
        reflection: {
          item_id: "reflection_01_01",
          category: "reflection",
          question: "What physical sensations did your body show first?",
        },
      },
    ],
  };

  const resolvedFromSkill = resolveContentActivityFromSkill({
    skillDetail,
    skillId: "skill_01",
    objectiveId: "obj_01_01",
    activityId: "reflection_01_01",
    itemType: "reflection",
  });

  assert.equal(resolvedFromSkill.skill_title, "Calming the Body and Mind");
  assert.equal(resolvedFromSkill.objective_title, "Body Literacy");
  assert.equal(
    getReflectionHeaderTitle(resolvedFromSkill),
    "Skill 01 | Calming the Body and Mind | Objective 01.01 | Body Literacy",
  );

  const resolvedFromMessage = resolveModalActivity({
    skill: { skill_id: "skill_01", skill_title: "Calming the Body and Mind" },
    learningObjective: { objective_id: "obj_01_01", objective_title: "Body Literacy" },
    recommendedActivity: {
      id: "reflection_01_01",
      type: "reflection",
      question: "What physical sensations did your body show first?",
    },
  });

  assert.equal(resolvedFromMessage.skill_title, "Calming the Body and Mind");
  assert.equal(resolvedFromMessage.objective_title, "Body Literacy");
  assert.equal(
    getReflectionHeaderTitle(resolvedFromMessage),
    "Skill 01 | Calming the Body and Mind | Objective 01.01 | Body Literacy",
  );
});

test("Popup modal, preview page, and ActivityRunner use centralized PreviewPopupHeader and deduplication", () => {
  assert.match(modalSource, /<PreviewPopupHeader/);
  assert.match(previewSource, /<PreviewPopupHeader/);
  assert.match(headerSource, /getStandardizedPreviewHeaderInfo/);
  assert.match(headerSource, /categoryTypeLabel/);
  assert.match(headerSource, /secondaryLine/);

  assert.match(runnerSource, /rawInstructions\.trim\(\) === normalizedQuestion/);
  assert.match(runnerSource, /extraReflectionQuestions/);
  assert.match(runnerSource, /placeholder="Write a short reflection\.\.\."/);
  assert.match(runnerSource, /rendererType === "reflection_text"\s*\?\s*"Submit"/);
});

test("Standardized header supports all content types with Skill and Objective numbers", () => {
  const mcq = getStandardizedPreviewHeaderInfo({
    item_id: "activity_01_02",
    skill_id: "skill_01",
    objective_id: "obj_01_02",
    skill_title: "Calming the Body and Mind",
    objective_title: "Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
    activity_mode: "scenario_choice",
    scenario: "A student feels tense before an exam.",
    options: [{ id: "A", text: "Pause and notice" }],
  });
  assert.equal(mcq.categoryTypeLabel, "Activity · Multiple Choice");
  assert.equal(mcq.skillLine, "Skill 01 | Calming the Body and Mind");
  assert.equal(
    mcq.objectiveLine,
    "Objective 01.02 | Sensation Vocabulary – Identify vocabulary for different bodily sensations.",
  );

  assert.equal(
    getStandardizedCategoryTypeLabel({
      item_id: "video_01_01",
      type: "video",
      url: "https://example.com/video.mp4",
    }),
    "Video · Learning Video",
  );

  assert.equal(
    getStandardizedCategoryTypeLabel({
      item_id: "grounding_04_01",
      type: "practice",
      category: "grounding_practice",
      display_category: "Personal Practice",
      practice_subtype: "Grounding Practice",
      steps: ["Step 1"],
    }),
    "Personal Practice · Grounding Practice",
  );

  assert.equal(
    getStandardizedCategoryTypeLabel({
      item_id: "reflection_01_01",
      category: "reflection",
      question: "Reflect on your sensations.",
    }),
    "Personal Practice · Reflection",
  );

  assert.equal(
    getStandardizedCategoryTypeLabel({
      item_id: "activity_05_05_01",
      activity_mode: "sequence_ordering",
      stages: ["Step 1", "Step 2"],
      correct_order: ["Step 1", "Step 2"],
    }),
    "Activity · Ordering",
  );

  assert.equal(
    getStandardizedCategoryTypeLabel({
      item_id: "activity_01_01",
      activity_mode: "multi_bucket_drag_drop",
      buckets: ["A"],
      items: [{ id: "1", text: "Item", correct_bucket: "A" }],
    }),
    "Activity · Drag and Drop",
  );
});
