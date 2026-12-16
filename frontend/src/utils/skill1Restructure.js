import { playableVideoUrlOf } from "./embeddedActivityMeta.js";
import { filterContentPageSkill } from "./contentPageFilter.js";

const listOf = (value) => (Array.isArray(value) ? value : []);
const idOf = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id || item?.activity_id || item?.video_id || item?.id || "";

export const isSkill1GroundingPractice = (activity) =>
  Boolean(activity && (activity.category === "grounding_practice" || activity.optional === true));

export const isSkill1VideoBasedActivity = (activity) =>
  Boolean(activity && !isSkill1GroundingPractice(activity) && (activity.video_based === true || Boolean(activity.video_id)));

/**
 * Partition a Skill 01 objective into its ordered, non-duplicated sections
 * with pending/null-URL videos and quizzes excluded.
 */
export function getSkill1ObjectiveSections(objective) {
  const learningContent = listOf(objective?.learning_content);
  const playableVideos = listOf(objective?.videos).filter((video) => Boolean(playableVideoUrlOf(video)));
  const allActivities = listOf(objective?.activities);

  const videoBasedActivities = allActivities.filter(isSkill1VideoBasedActivity);
  const videoBasedIds = new Set(videoBasedActivities.map(idOf).filter(Boolean));

  const groundingPractices = allActivities.filter(isSkill1GroundingPractice);
  const practiceActivities = allActivities.filter(
    (activity) => !isSkill1GroundingPractice(activity) && !videoBasedIds.has(idOf(activity)),
  );

  const reflection = objective?.reflection && typeof objective.reflection === "object"
    ? objective.reflection
    : null;

  return {
    learningContent,
    playableVideos,
    videoBasedActivities,
    practiceActivities,
    groundingPractices,
    reflection,
  };
}

/**
 * Compute Skill 01 summary statistics dynamically from actual available resources.
 * Excludes quizzes and unavailable/pending videos.
 */
export function computeSkill1Stats(detail) {
  const filtered = filterContentPageSkill(detail);
  const skill = filtered?.skill || filtered;
  const objectives = listOf(skill?.objectives || filtered?.objectives);

  let learnCount = 0;
  let videoCount = 0;
  let activityCount = 0;
  let groundingCount = 0;
  let reflectionCount = 0;

  for (const objective of objectives) {
    const sections = getSkill1ObjectiveSections(objective);
    learnCount += sections.learningContent.length;
    videoCount += sections.playableVideos.length;
    activityCount += sections.videoBasedActivities.length + sections.practiceActivities.length;
    groundingCount += sections.groundingPractices.length;
    if (sections.reflection) {
      reflectionCount += 1;
    }
  }

  return {
    objectivesCount: objectives.length,
    learnCount,
    videoCount,
    activityCount,
    groundingCount,
    reflectionCount,
  };
}
