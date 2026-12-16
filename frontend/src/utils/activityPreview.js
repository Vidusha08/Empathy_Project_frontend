export const SKILL8_HTML_ACTIVITY_IDS = new Set([
  "activity_01_04_choose_regulation_tool",
  "Video-Based_Activity_02_01",
  "activity_02_03_sorting",
  "activity_02_04_late_assignment",
  "activity_03_03",
  "activity_04_01",
  "activity_04_03",
  "activity_05_02",
  "activity_06_01",
  "activity_06_05",
  "activity_06_07",
  "activity_07_02",
  "activity_08_02_thinking_traps",
  "Activity_08_02",
  "Video-Based_Activity_08_03",
  "activity_08_03_compassion_or_weakness",
  "activity_08_05_compassionate_action",
]);

export const HTML_ACTIVITY_SRC_BY_ID = {
  activity_01_04_choose_regulation_tool: "/Lumi/skill_01/activity_01_04.html",
  activity_02_03_sorting: "/Lumi/skill_02/activity_02_01.html",
  activity_03_03: "/Lumi/skill_03/activity_03_03.html",
  activity_04_01: "/Lumi/skill_04/Skill%2004%20-%20Activity%2001.html",
  activity_04_03: "/Lumi/skill_04/Skill%2004%20-%20Activity%2002.html",
  activity_05_02: "/Lumi/skill_05/activity_05_01.html",
  activity_06_01: "/Lumi/skill_06/activity_06_01.html",
  activity_06_05: "/Lumi/skill_06/activity_06_05.html",
  activity_06_07: "/Lumi/skill_06/activity_06_07.html",
  activity_07_02: "/Lumi/skill_07/skill%207%20Empathy%20Sorting_%20Affective%20or%20Cognitive_.html",
  Activity_08_02: "/Lumi/skill_08/Activity_08_02.html",
};

const PREVIEW_STORAGE_PREFIX = "empathy_activity_preview:";

export function getActivityId(activity) {
  if (!activity || typeof activity !== "object") return "";
  return (
    activity.id ||
    activity.item_id ||
    activity.activity_id ||
    activity.progress_item_id ||
    activity.video_id ||
    activity.quiz_id ||
    ""
  );
}

/**
 * Returns the public HTML URL when an activity is rendered via an HTML asset,
 * or an empty string for React-based activities.
 */
export function resolveHtmlActivityUrl(activity, explicitActivityId = "") {
  const activityId = explicitActivityId || getActivityId(activity);
  if (!activityId) return "";

  if (HTML_ACTIVITY_SRC_BY_ID[activityId]) {
    return HTML_ACTIVITY_SRC_BY_ID[activityId];
  }

  const assetPath = typeof activity?.asset_path === "string" ? activity.asset_path.trim() : "";
  if (assetPath && /\.html(?:[?#].*)?$/i.test(assetPath)) {
    return assetPath.startsWith("/") || /^https?:\/\//i.test(assetPath)
      ? assetPath
      : `/${assetPath}`;
  }

  if (SKILL8_HTML_ACTIVITY_IDS.has(activityId) || activity?.activity_mode === "interactive_html") {
    return `/activity/${encodeURIComponent(activityId)}.html`;
  }

  return "";
}

/**
 * Builds the standalone /activity-preview URL to open an activity in a new browser tab.
 * Includes assetPath for HTML / Lumi activities so ActivityPreviewPage can render them in an iframe.
 */
export function buildActivityPreviewUrl(activity, options = {}) {
  const activityId = options.activityId || getActivityId(activity);
  if (!activityId) return "";

  const params = new URLSearchParams();
  params.set("activityId", activityId);

  const skillId = options.skillId || activity?.skill_id || activity?.chapter_id || "";
  if (skillId) params.set("skillId", skillId);

  const objectiveId = options.objectiveId || activity?.objective_id || "";
  if (objectiveId) params.set("objectiveId", objectiveId);

  const itemType = options.itemType || activity?.type || activity?.item_type || "";
  if (itemType) params.set("itemType", itemType);

  const htmlUrl = resolveHtmlActivityUrl(activity, activityId);
  if (htmlUrl) {
    params.set("assetPath", htmlUrl);
  }

  const title = options.title || activity?.title || "";
  if (title && title !== "No activity selected") {
    params.set("title", title);
  }

  return `/activity-preview?${params.toString()}`;
}

export function saveActivityPreviewSnapshot(activityId, payload) {
  if (!activityId || typeof window === "undefined" || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      `${PREVIEW_STORAGE_PREFIX}${activityId}`,
      JSON.stringify({
        ...payload,
        savedAt: Date.now(),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadActivityPreviewSnapshot(activityId) {
  if (!activityId || typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${PREVIEW_STORAGE_PREFIX}${activityId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
