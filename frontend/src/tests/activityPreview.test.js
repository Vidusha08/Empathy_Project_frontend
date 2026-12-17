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
import { detectActivityRendererType } from "../utils/embeddedActivityMeta.js";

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

test("keyed embedded activities use evidence-capable React renderers instead of callback-only HTML", () => {
  const activities = [
    {
      id: "activity_01_04_choose_regulation_tool",
      activity_mode: "multi_bucket_drag_drop",
      buckets: ["calm", "energize"],
      items: [{ id: "tool-1", correct_bucket: "calm" }],
      renderer: "multi_bucket_drag_drop",
    },
    {
      id: "activity_02_03_sorting",
      activity_mode: "multi_bucket_drag_drop",
      buckets: ["helpful", "unhelpful"],
      items: [{ id: "thought-1", correct_bucket: "helpful" }],
      renderer: "multi_bucket_drag_drop",
    },
    {
      id: "activity_02_04_late_assignment",
      activity_mode: "interactive_dialogue",
      breakdown_rows: [{ id: "row-1" }],
      components: ["situation", "thought", "action"],
      renderer: "interactive_dialogue",
    },
    {
      id: "activity_05_02",
      activity_mode: "matching",
      pairs: [{ term: "term", correct_meaning: "meaning" }],
      renderer: "matching_pairs",
    },
    {
      id: "activity_07_02",
      activity_mode: "multi_bucket_drag_drop",
      buckets: ["compassionate", "not compassionate"],
      items: [{ id: "example-1", correct_bucket: "compassionate" }],
      renderer: "multi_bucket_drag_drop",
    },
  ];

  for (const activity of activities) {
    assert.equal(SKILL8_HTML_ACTIVITY_IDS.has(activity.id), false);
    assert.equal(resolveHtmlActivityUrl(activity), "");
    assert.equal(detectActivityRendererType(activity), activity.renderer);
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
