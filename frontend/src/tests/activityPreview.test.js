import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildActivityPreviewUrl,
  HTML_ACTIVITY_SRC_BY_ID,
  loadActivityPreviewSnapshot,
  resolveHtmlActivityUrl,
  saveActivityPreviewSnapshot,
  SKILL8_HTML_ACTIVITY_IDS,
} from "../utils/activityPreview.js";
import { GENERATED_ACTIVITY_HTML_PATHS } from "../utils/generatedActivityHtmlMap.js";
import { detectActivityRendererType, isActivityDataComplete } from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../../public");

test("HTML-based activities across Skill 01-08 resolve to existing public HTML URLs", () => {
  for (const activityId of SKILL8_HTML_ACTIVITY_IDS) {
    const url = resolveHtmlActivityUrl({ id: activityId });
    assert.ok(url.endsWith(".html"), `Expected .html URL for ${activityId}, got ${url}`);
    const decodedRelPath = decodeURIComponent(url).replace(/^\//, "");
    const fullPath = path.join(PUBLIC_DIR, decodedRelPath);
    assert.equal(
      fs.existsSync(fullPath),
      true,
      `Expected public HTML file to exist for ${activityId} at ${fullPath}`,
    );

    // buildActivityPreviewUrl routes HTML/Lumi activities through /activity-preview with assetPath
    const previewUrl = buildActivityPreviewUrl({ id: activityId, skill_id: "skill_04" });
    assert.ok(previewUrl.startsWith("/activity-preview?"), `Expected /activity-preview route, got ${previewUrl}`);
    const parsed = new URL(previewUrl, "http://localhost");
    assert.equal(parsed.searchParams.get("activityId"), activityId);
    assert.equal(parsed.searchParams.get("skillId"), "skill_04");
    assert.equal(parsed.searchParams.get("assetPath"), url);
  }
});

test("explicit asset_path ending in .html resolves to public HTML URL", () => {
  const activity = {
    item_id: "reflection_02_05",
    asset_path: "activity/reflection_02_05.html",
    skill_id: "skill_02",
  };
  assert.equal(resolveHtmlActivityUrl(activity), "/activity/reflection_02_05.html");
  const previewUrl = buildActivityPreviewUrl(activity);
  assert.ok(previewUrl.startsWith("/activity-preview?"));
  const parsed = new URL(previewUrl, "http://localhost");
  assert.equal(parsed.searchParams.get("activityId"), "reflection_02_05");
  assert.equal(parsed.searchParams.get("skillId"), "skill_02");
  assert.equal(parsed.searchParams.get("assetPath"), "/activity/reflection_02_05.html");
  assert.ok(HTML_ACTIVITY_SRC_BY_ID.activity_04_01.includes("Skill%2004"));
});

test("all 64 converted skill activities resolve to unified HTML files using shared template assets", () => {
  const entries = Object.entries(GENERATED_ACTIVITY_HTML_PATHS);
  assert.equal(entries.length, 64);
  assert.equal(
    fs.existsSync(path.join(PUBLIC_DIR, "activities/shared/activity-base.css")),
    true,
  );
  assert.equal(
    fs.existsSync(path.join(PUBLIC_DIR, "activities/shared/activity-engine.js")),
    true,
  );

  for (const [activityId, expectedUrl] of entries) {
    assert.equal(resolveHtmlActivityUrl({ id: activityId }), expectedUrl);
    const fullPath = path.join(PUBLIC_DIR, expectedUrl.replace(/^\//, ""));
    assert.equal(fs.existsSync(fullPath), true, `Missing HTML file for ${activityId} at ${fullPath}`);
    const html = fs.readFileSync(fullPath, "utf8");
    assert.ok(html.includes("../shared/activity-base.css"), `Missing shared CSS in ${activityId}`);
    assert.ok(html.includes("../shared/activity-engine.js"), `Missing shared JS in ${activityId}`);
  }
});

test("React-based activities, videos, reflections, and quizzes build /activity-preview URLs", () => {
  const cases = [
    {
      activity: { item_id: "activity_01_02", skill_id: "skill_01", objective_id: "obj_01_01", type: "activity" },
      expectedParams: { activityId: "activity_01_02", skillId: "skill_01", objectiveId: "obj_01_01", itemType: "activity" },
    },
    {
      activity: { video_id: "video_03_01", skill_id: "skill_03", type: "video", url: "/Videos/Untitled design.mp4" },
      expectedParams: { activityId: "video_03_01", skillId: "skill_03", itemType: "video" },
    },
    {
      activity: { quiz_id: "quiz_05_01", skill_id: "skill_05", type: "quiz" },
      expectedParams: { activityId: "quiz_05_01", skillId: "skill_05", itemType: "quiz" },
    },
    {
      activity: { id: "reflection_06_01", skill_id: "skill_06", type: "reflection" },
      expectedParams: { activityId: "reflection_06_01", skillId: "skill_06", itemType: "reflection" },
    },
  ];

  for (const { activity, expectedParams } of cases) {
    const previewUrl = buildActivityPreviewUrl(activity);
    assert.ok(previewUrl.startsWith("/activity-preview?"), `Expected /activity-preview route, got ${previewUrl}`);
    const parsed = new URL(previewUrl, "http://localhost");
    for (const [k, v] of Object.entries(expectedParams)) {
      assert.equal(parsed.searchParams.get(k), v);
    }
  }
});

test("saveActivityPreviewSnapshot and loadActivityPreviewSnapshot round-trip via localStorage", () => {
  const store = new Map();
  const originalWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      setItem: (k, v) => store.set(k, v),
      getItem: (k) => (store.has(k) ? store.get(k) : null),
    },
  };

  try {
    const sample = {
      activity: { id: "activity_03_01", title: "Empathy Practice", skill_id: "skill_03" },
      skillId: "skill_03",
      isCompleted: false,
    };
    assert.equal(saveActivityPreviewSnapshot("activity_03_01", sample), true);
    const loaded = loadActivityPreviewSnapshot("activity_03_01");
    assert.equal(loaded.activity.title, "Empathy Practice");
    assert.equal(loaded.skillId, "skill_03");
    assert.equal(loaded.isCompleted, false);
  } finally {
    globalThis.window = originalWindow;
  }
});

test("activities with rendering_method html and content_path resolve to interactive_html and valid preview URLs", () => {
  const cases = [
    {
      activity_id: "activity_01_01",
      skill_id: "skill_01",
      objective_id: "obj_01_01",
      activity_type: "videobased_activity",
      rendering_method: "html",
      content_path: "/activities/skill_01/activity_01_01_viva_bodymap.html",
      title: "Viva Voce Body Map: Notice Your Sensations",
      content_data: { activity_mode: "body_map_sensation" },
    },
    {
      activity_id: "activity_01_02",
      skill_id: "skill_01",
      objective_id: "obj_01_02",
      activity_type: "draganddrop_activity",
      rendering_method: "html",
      content_path: "/activities/skill_01/activity_01_02_sensation_words.html",
      title: "Match Sensation Words to Their Bodily Descriptions",
      content_data: { activity_mode: "multi_bucket_drag_drop" },
    },
  ];

  for (const act of cases) {
    assert.equal(detectActivityRendererType(act), "interactive_html");
    assert.equal(isActivityDataComplete(act), true);
    assert.equal(resolveHtmlActivityUrl(act), act.content_path);
    const previewUrl = buildActivityPreviewUrl(act);
    const parsed = new URL(previewUrl, "http://localhost");
    assert.equal(parsed.searchParams.get("activityId"), act.activity_id);
    assert.equal(parsed.searchParams.get("assetPath"), act.content_path);
    assert.equal(parsed.searchParams.get("itemType"), act.activity_type);
  }
});

test("activity_02_04_01_value_aligned_choices resolves to interactive_html with 4 scenarios and required reflection", () => {
  const act = {
    item_id: "activity_02_04_01_value_aligned_choices",
    skill_id: "skill_02",
    objective_id: "obj_02_04",
    activity_type: "multiple_choice_activity",
    activity_mode: "scenario_based_multiple_choice",
    rendering_method: "html",
    content_path: "/activities/skill_02/activity_02_04_01_value_aligned_choices.html",
    title: "Choose What Reflects Your Values",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_02/activity_02_04_01_value_aligned_choices.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_02/activity_02_04_01_value_aligned_choices.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"scenario_based_multiple_choice"'));
  assert.ok(html.includes('"scenario_04"'));
  assert.ok(html.includes('"How can remembering your personal values influence your decisions when you face pressure, conflict, or difficult situations?"'));
});

test("activity_05_01_01_understanding_bias resolves to interactive_html with 4 questions and optional reflection", () => {
  const act = {
    item_id: "activity_05_01_01_understanding_bias",
    skill_id: "skill_05",
    objective_id: "obj_05_01",
    activity_type: "multiple_choice_activity",
    activity_mode: "concept_identification_multiple_choice",
    rendering_method: "html",
    content_path: "/activities/skill_05/activity_05_01_01_understanding_bias.html",
    title: "Understanding Bias",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_05/activity_05_01_01_understanding_bias.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_05/activity_05_01_01_understanding_bias.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"concept_identification_multiple_choice"'));
  assert.ok(html.includes('"q_05_01_04"'));
  assert.ok(html.includes('"option_id": "a"'));
  assert.ok(html.includes('"completion_message"'));
});

test("activity_05_04_01_recognize_reduce_bias resolves to interactive_html with 3 categories and 8 draggable items", () => {
  const act = {
    item_id: "activity_05_04_01_recognize_reduce_bias",
    skill_id: "skill_05",
    objective_id: "obj_05_04",
    activity_type: "draganddrop_activity",
    activity_mode: "categorize_drag_drop",
    rendering_method: "html",
    content_path: "/activities/skill_05/activity_05_04_01_recognize_reduce_bias.html",
    title: "Recognize and Reduce Bias",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_05/activity_05_04_01_recognize_reduce_bias.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_05/activity_05_04_01_recognize_reduce_bias.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"categorize_drag_drop"'));
  assert.ok(html.includes('"explicit_bias"'));
  assert.ok(html.includes('"implicit_bias"'));
  assert.ok(html.includes('"weaken_bias"'));
  assert.ok(html.includes('"item_08"'));
  assert.ok(html.includes('"completion_message"'));
});

test("activity_05_05_01_practice_impartiality resolves to interactive_html with scenario and 6 ordering steps", () => {
  const act = {
    item_id: "activity_05_05_01_practice_impartiality",
    skill_id: "skill_05",
    objective_id: "obj_05_05",
    activity_type: "ordering_activity",
    activity_mode: "sequence_ordering",
    rendering_method: "html",
    content_path: "/activities/skill_05/activity_05_05_01_practice_impartiality.html",
    title: "Practice the Steps of Impartiality",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_05/activity_05_05_01_practice_impartiality.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_05/activity_05_05_01_practice_impartiality.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"sequence_ordering"'));
  assert.ok(html.includes('"step_06"'));
  assert.ok(html.includes('"scenario"'));
  assert.ok(html.includes('"completion_message"'));
});

test("activity_08_05_01_identify_compassion_thinking_traps resolves to interactive_html with 4 categories and 4 draggable items", () => {
  const act = {
    item_id: "activity_08_05_01_identify_compassion_thinking_traps",
    skill_id: "skill_08",
    objective_id: "obj_08_05",
    activity_type: "draganddrop_activity",
    activity_mode: "categorize_drag_drop",
    rendering_method: "html",
    content_path: "/activities/skill_08/activity_08_05_01_identify_compassion_thinking_traps.html",
    title: "Identify the Compassion Thinking Trap",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_08/activity_08_05_01_identify_compassion_thinking_traps.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_08/activity_08_05_01_identify_compassion_thinking_traps.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"categorize_drag_drop"'));
  assert.ok(html.includes('"compassion_as_weakness"'));
  assert.ok(html.includes('"powerlessness"'));
  assert.ok(html.includes('"trap_04"'));
  assert.ok(html.includes('"reflection_question"'));
});

test("activity_08_02_01_compassion_is_not_weakness resolves to interactive_html with 4 scenario questions", () => {
  const act = {
    item_id: "activity_08_02_01_compassion_is_not_weakness",
    skill_id: "skill_08",
    objective_id: "obj_08_02",
    activity_type: "multiple_choice_activity",
    activity_mode: "scenario_based_multiple_choice",
    rendering_method: "html",
    content_path: "/activities/skill_08/activity_08_02_01_compassion_is_not_weakness.html",
    title: "Is Compassion a Weakness?",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_08/activity_08_02_01_compassion_is_not_weakness.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_08/activity_08_02_01_compassion_is_not_weakness.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"scenario_based_multiple_choice"'));
  assert.ok(html.includes('"q4"'));
  assert.ok(html.includes('"is_correct": true'));
  assert.ok(html.includes('"reflection_question"'));
});

test("activity_08_03_01_three_components_compassion resolves to interactive_html with 3 categories and 6 draggable items", () => {
  const act = {
    item_id: "activity_08_03_01_three_components_compassion",
    skill_id: "skill_08",
    objective_id: "obj_08_03",
    activity_type: "draganddrop_activity",
    activity_mode: "categorize_drag_drop",
    rendering_method: "html",
    content_path: "/activities/skill_08/activity_08_03_01_three_components_compassion.html",
    title: "The Three Components of Compassion",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_08/activity_08_03_01_three_components_compassion.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_08/activity_08_03_01_three_components_compassion.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"categorize_drag_drop"'));
  assert.ok(html.includes('"noticing_suffering"'));
  assert.ok(html.includes('"empathic_concern"'));
  assert.ok(html.includes('"sense_of_agency"'));
  assert.ok(html.includes('"component_06"'));
  assert.ok(html.includes('"reflection_question"'));
});

test("activity_08_04_01_levels_of_compassion resolves to interactive_html with 3 levels and 6 scenarios", () => {
  const act = {
    item_id: "activity_08_04_01_levels_of_compassion",
    skill_id: "skill_08",
    objective_id: "obj_08_04",
    activity_type: "ordering_activity",
    activity_mode: "scenario_classification",
    rendering_method: "html",
    content_path: "/activities/skill_08/activity_08_04_01_levels_of_compassion.html",
    title: "From Wishing to Engaged Compassion",
  };
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(
    resolveHtmlActivityUrl(act),
    "/activities/skill_08/activity_08_04_01_levels_of_compassion.html",
  );
  const fullPath = path.join(PUBLIC_DIR, "activities/skill_08/activity_08_04_01_levels_of_compassion.html");
  const html = fs.readFileSync(fullPath, "utf8");
  assert.ok(html.includes('"scenario_classification"'));
  assert.ok(html.includes('"wishing_compassion"'));
  assert.ok(html.includes('"aspiring_compassion"'));
  assert.ok(html.includes('"engaged_compassion"'));
  assert.ok(html.includes('"scenario_06"'));
  assert.ok(html.includes('"important_note"'));
});
