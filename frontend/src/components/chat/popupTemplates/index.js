import ActivityPopupTemplate from "./ActivityPopupTemplate";
import HtmlActivityPopupTemplate from "./HtmlActivityPopupTemplate";
import LearningContentPopupTemplate from "./LearningContentPopupTemplate";
import PracticePopupTemplate from "./PracticePopupTemplate";
import QuizPopupTemplate from "./QuizPopupTemplate";
import ReflectionPopupTemplate from "./ReflectionPopupTemplate";
import VideoPopupTemplate from "./VideoPopupTemplate";
import {
  isHtmlIframeActivity,
  POPUP_TEMPLATE_CATEGORIES,
  resolvePopupTemplateCategory,
} from "./popupTemplateResolver";

export const POPUP_TEMPLATE_BY_CATEGORY = Object.freeze({
  [POPUP_TEMPLATE_CATEGORIES.VIDEO]: VideoPopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.LEARNING_CONTENT]: LearningContentPopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.REFLECTION]: ReflectionPopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.QUIZ]: QuizPopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.PRACTICE]: PracticePopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.HTML_ACTIVITY]: HtmlActivityPopupTemplate,
  [POPUP_TEMPLATE_CATEGORIES.ACTIVITY]: ActivityPopupTemplate,
});

export function getPopupTemplateComponent(category) {
  return POPUP_TEMPLATE_BY_CATEGORY[category] || ActivityPopupTemplate;
}

export {
  ActivityPopupTemplate,
  HtmlActivityPopupTemplate,
  isHtmlIframeActivity,
  LearningContentPopupTemplate,
  POPUP_TEMPLATE_CATEGORIES,
  PracticePopupTemplate,
  QuizPopupTemplate,
  ReflectionPopupTemplate,
  resolvePopupTemplateCategory,
  VideoPopupTemplate,
};
