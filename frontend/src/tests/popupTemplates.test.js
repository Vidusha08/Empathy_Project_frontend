import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isHtmlIframeActivity,
  POPUP_TEMPLATE_CATEGORIES,
  resolvePopupTemplateCategory,
} from "../components/chat/popupTemplates/popupTemplateResolver.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const popupTemplatesDir = path.resolve(__dirname, "../components/chat/popupTemplates");
const runnerSource = fs.readFileSync(
  path.resolve(__dirname, "../components/content/ActivityRunner.jsx"),
  "utf8",
);
const modalSource = fs.readFileSync(
  path.resolve(__dirname, "../components/chat/ActivityPopupModal.jsx"),
  "utf8",
);
const cssSource = fs.readFileSync(
  path.resolve(popupTemplatesDir, "PopupTemplates.css"),
  "utf8",
);

test("resolvePopupTemplateCategory routes every content category to its dedicated popup template", () => {
  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "video_01_01",
      type: "video",
      title: "Calming the Body and Mind",
      description: "Introduction to calming the body and mind.",
      url: "/Videos/Skill 1.mp4",
    }),
    POPUP_TEMPLATE_CATEGORIES.VIDEO,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "content_01_01",
      type: "text",
      title: "Body Literacy and the Body Mind Connection",
      content: "Our minds and bodies are like a car engine.",
    }),
    POPUP_TEMPLATE_CATEGORIES.LEARNING_CONTENT,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "reflection_01_01",
      category: "reflection",
      question: "What physical sensations did your body show first?",
    }),
    POPUP_TEMPLATE_CATEGORIES.REFLECTION,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "quiz_01_final",
      type: "quiz",
      questions: [{ question: "Q1", options: ["A", "B"] }],
    }),
    POPUP_TEMPLATE_CATEGORIES.QUIZ,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "grounding_01_02",
      type: "activity",
      category: "grounding_practice",
      rendering_method: "html",
      content_path: "/activities/skill_01/grounding_01_02.html",
    }),
    POPUP_TEMPLATE_CATEGORIES.PRACTICE,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "grounding_04_01",
      type: "practice",
      category: "grounding_practice",
      activity_mode: "guided_practice_steps",
      steps: ["Breathe in", "Breathe out"],
    }),
    POPUP_TEMPLATE_CATEGORIES.PRACTICE,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "activity_01_01_viva_bodymap",
      type: "activity",
      rendering_method: "html",
      content_path: "/activities/skill_01/activity_01_01_viva_bodymap.html",
    }),
    POPUP_TEMPLATE_CATEGORIES.HTML_ACTIVITY,
  );

  assert.equal(
    resolvePopupTemplateCategory({
      item_id: "activity_custom_mcq",
      type: "activity",
      activity_mode: "scenario_choice",
      scenario: "A student feels anxious before a presentation.",
      options: [{ id: "A", text: "Take a slow breath" }],
    }),
    POPUP_TEMPLATE_CATEGORIES.ACTIVITY,
  );
});

test("isHtmlIframeActivity distinguishes HTML iframe items from React-rendered items", () => {
  assert.equal(
    isHtmlIframeActivity({
      item_id: "grounding_01_02",
      category: "grounding_practice",
      rendering_method: "html",
      content_path: "/activities/skill_01/grounding_01_02.html",
    }),
    true,
  );

  assert.equal(
    isHtmlIframeActivity({
      item_id: "grounding_custom_steps",
      type: "practice",
      category: "grounding_practice",
      activity_mode: "guided_practice_steps",
      steps: ["Step 1"],
    }),
    false,
  );

  assert.equal(
    isHtmlIframeActivity({
      item_id: "video_01_01",
      type: "video",
      url: "/Videos/Skill 1.mp4",
    }),
    false,
  );
});

test("Separate popup template components and responsive CSS rules exist for every category", () => {
  const expectedFiles = [
    "VideoPopupTemplate.jsx",
    "LearningContentPopupTemplate.jsx",
    "ReflectionPopupTemplate.jsx",
    "QuizPopupTemplate.jsx",
    "PracticePopupTemplate.jsx",
    "HtmlActivityPopupTemplate.jsx",
    "ActivityPopupTemplate.jsx",
    "PopupTemplateShell.jsx",
    "PopupTemplates.css",
    "index.js",
  ];

  for (const file of expectedFiles) {
    assert.equal(
      fs.existsSync(path.join(popupTemplatesDir, file)),
      true,
      `Expected popup template file ${file} to exist`,
    );
  }

  assert.match(modalSource, /resolvePopupTemplateCategory/);
  assert.match(modalSource, /getPopupTemplateComponent/);
  assert.match(modalSource, /<PreviewPopupHeader/);

  for (const modifier of [
    "activity-popup-modal--video",
    "activity-popup-modal--learning-content",
    "activity-popup-modal--reflection",
    "activity-popup-modal--quiz",
    "activity-popup-modal--practice",
    "activity-popup-modal--html-activity",
    "activity-popup-modal--activity",
  ]) {
    assert.match(cssSource, new RegExp(`\\.${modifier}\\b`));
  }

  assert.match(cssSource, /@media\s*\(max-width:\s*1024px\)/);
  assert.match(cssSource, /@media\s*\(max-width:\s*768px\)/);
  assert.match(cssSource, /@media\s*\(max-width:\s*640px\)/);
  assert.match(cssSource, /@media\s*\(max-width:\s*420px\)/);
  assert.match(cssSource, /@media\s*\(max-height:\s*640px\)/);
});

test("ActivityRunner omits the video description block above the player while keeping non-video instructions", () => {
  assert.match(
    runnerSource,
    /\{instructions\s*&&\s*rendererType\s*!==\s*"learning_content"\s*&&\s*rendererType\s*!==\s*"video"\s*&&\s*\(/,
  );
});

test("Activity popups hide inner badge/duration/title header content and bold only the instruction sentence", () => {
  const activityBaseCss = fs.readFileSync(
    path.resolve(__dirname, "../../public/activities/shared/activity-base.css"),
    "utf8",
  );
  const activityEngineJs = fs.readFileSync(
    path.resolve(__dirname, "../../public/activities/shared/activity-engine.js"),
    "utf8",
  );

  assert.match(
    activityBaseCss,
    /html\[data-in-popup="true"\]\s+\.act-meta-row,[\s\S]*?html\[data-in-popup="true"\]\s+\.act-title\s*\{\s*display:\s*none;/,
  );
  assert.match(
    activityBaseCss,
    /html\[data-in-popup="true"\]\s+\.act-instructions\s*\{[\s\S]*?font-weight:\s*700;/,
  );
  assert.match(activityEngineJs, /document\.documentElement\.dataset\.inPopup\s*=\s*"true"/);
});
