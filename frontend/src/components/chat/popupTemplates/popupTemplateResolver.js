import {
  detectActivityRendererType,
  isPersonalPractice,
  isReflectionItem,
} from "../../../utils/embeddedActivityMeta.js";
import {
  getActivityId,
  resolveHtmlActivityUrl,
  SKILL8_HTML_ACTIVITY_IDS,
} from "../../../utils/activityPreview.js";

export const POPUP_TEMPLATE_CATEGORIES = Object.freeze({
  VIDEO: "video",
  LEARNING_CONTENT: "learning_content",
  REFLECTION: "reflection",
  QUIZ: "quiz",
  PRACTICE: "practice",
  HTML_ACTIVITY: "html_activity",
  ACTIVITY: "activity",
});

/**
 * Returns true when an activity renders inside Skill8HtmlActivityFrame (an HTML/Lumi iframe).
 */
export function isHtmlIframeActivity(activity) {
  if (!activity || typeof activity !== "object") return false;
  const rendererType = detectActivityRendererType(activity);
  if (
    rendererType === "video"
    || rendererType === "quiz"
    || rendererType === "reflection_text"
    || rendererType === "learning_content"
  ) {
    return false;
  }
  if (rendererType === "interactive_html") {
    return true;
  }
  const htmlActivityId = getActivityId(activity);
  if (!htmlActivityId) return false;
  const htmlActivityUrl = resolveHtmlActivityUrl(activity, htmlActivityId);
  return Boolean(SKILL8_HTML_ACTIVITY_IDS.has(htmlActivityId) || htmlActivityUrl);
}

/**
 * Resolves the dedicated popup template category for any curriculum item across all skills.
 */
export function resolvePopupTemplateCategory(activity) {
  if (!activity || typeof activity !== "object") {
    return POPUP_TEMPLATE_CATEGORIES.ACTIVITY;
  }

  const rendererType = detectActivityRendererType(activity);

  if (rendererType === "video") {
    return POPUP_TEMPLATE_CATEGORIES.VIDEO;
  }

  if (rendererType === "learning_content") {
    return POPUP_TEMPLATE_CATEGORIES.LEARNING_CONTENT;
  }

  if (rendererType === "quiz") {
    return POPUP_TEMPLATE_CATEGORIES.QUIZ;
  }

  if (rendererType === "reflection_text" || isReflectionItem(activity)) {
    return POPUP_TEMPLATE_CATEGORIES.REFLECTION;
  }

  if (
    isPersonalPractice(activity)
    || rendererType === "guided_practice_steps"
    || rendererType === "naikan_practice"
  ) {
    return POPUP_TEMPLATE_CATEGORIES.PRACTICE;
  }

  if (isHtmlIframeActivity(activity)) {
    return POPUP_TEMPLATE_CATEGORIES.HTML_ACTIVITY;
  }

  return POPUP_TEMPLATE_CATEGORIES.ACTIVITY;
}
