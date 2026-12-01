const listOf = (value) => (Array.isArray(value) ? value : []);

const idOf = (item) =>
  typeof item === "string"
    ? item
    : item?.skill_id ||
      item?.chapter_id ||
      item?.activity_id ||
      item?.video_id ||
      item?.quiz_id ||
      item?.item_id ||
      item?.objective_id ||
      item?.id ||
      item?.activityId ||
      item?.videoId ||
      item?.quizId ||
      item?.objectiveId;

const ACTIVITY_TITLE = "Match each sensation to its likely category";
const ACTIVITY_INSTRUCTIONS =
  "Drag each sensation into Pleasant, Neutral, or Unpleasant. There may be more than one reasonable answer—this activity is about noticing your own experience.";
const ACTIVITY_SENSATIONS = [
  "Warmth in your hands",
  "Tingling in your fingers",
  "Tightness in your shoulders",
  "Steady pressure where your feet touch the floor",
];
export const DEFAULT_SENSATION_CATEGORIES = ["Pleasant", "Neutral", "Unpleasant"];

export const isSensationActivity = (item) => idOf(item) === "activity_01_01";

export const isScenarioChoiceActivity = (item) => idOf(item) === "activity_01_02";

export const normalizeEmbeddedActivity = (item) =>
  isSensationActivity(item)
    ? {
        ...item,
        title: ACTIVITY_TITLE,
        instructions: item.instructions || ACTIVITY_INSTRUCTIONS,
        sensations: listOf(item.sensations).length ? item.sensations : ACTIVITY_SENSATIONS,
        categories: listOf(item.categories).length ? item.categories : DEFAULT_SENSATION_CATEGORIES,
        reflection: item.reflection || "Did any sensation feel different from what you expected?",
      }
    : item;

