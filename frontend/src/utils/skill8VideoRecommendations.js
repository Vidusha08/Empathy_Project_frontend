export const SKILL_8_ID = "skill_08";
export const SKILL_8_VIDEO_ID = "video_08_01";
export const SKILL_8_MCQ_ACTIVITY_ID = "Video-Based_Activity_08_03";
export const SKILL_8_DRAG_DROP_ACTIVITY_ID = "Video-Based_Activity_08_02";

const itemIdOf = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id || item?.activity_id || item?.id || item?.activityId || "";

const toIdSet = (completedItemIds) => {
  if (completedItemIds instanceof Set) return completedItemIds;
  if (Array.isArray(completedItemIds)) return new Set(completedItemIds);
  return new Set();
};

/**
 * Returns the ordered post-video activity recommendations for Skill 8
 * ("Kind and Firm") only after `video_08_01` has been completed.
 *
 * Uses the existing `Video-Based_Activity_08_03` and `Video-Based_Activity_08_02` activity objects
 * without duplicating content or affecting any other skill.
 */
export function getSkill8PostVideoRecommendations({
  skillId,
  completedItemIds,
  activities = [],
} = {}) {
  if (skillId !== SKILL_8_ID) return [];

  const completedSet = toIdSet(completedItemIds);
  if (!completedSet.has(SKILL_8_VIDEO_ID)) return [];

  const activityById = new Map();
  for (const activity of Array.isArray(activities) ? activities : []) {
    const id = itemIdOf(activity);
    if (id && !activityById.has(id)) {
      activityById.set(id, activity);
    }
  }

  const specs = [
    {
      activityId: SKILL_8_MCQ_ACTIVITY_ID,
      typeLabel: "Video-Based Activity",
      title: "Multiple Choice Questions",
      description:
        'Answer video-based questions related to the "Kind and Firm" dialogue.',
    },
    {
      activityId: SKILL_8_DRAG_DROP_ACTIVITY_ID,
      typeLabel: "Video-Based Activity",
      title: "Drag and Drop",
      description:
        "Match the dialogue lines from the video with the three components of compassion: Noticing Suffering, Empathic Concern, and Sense of Agency.",
    },
  ];

  const recommendations = [];
  for (const spec of specs) {
    const activity = activityById.get(spec.activityId);
    if (!activity) continue;
    recommendations.push({
      ...spec,
      typeLabel: activity.display_category || spec.typeLabel,
      activity,
      completed: completedSet.has(spec.activityId),
    });
  }

  return recommendations;
}
