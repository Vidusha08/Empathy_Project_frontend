export const SKILL_2_ID = "skill_02";
export const SKILL_2_REEL_VIDEO_ID = "video_02_01";
export const SKILL_2_REEL_ACTIVITY_ID = "Video-Based_Activity_02_01";
export const SKILL_2_VIDEO_ID = "video_02_02";
export const SKILL_2_LATE_ASSIGNMENT_ID = "activity_02_04_late_assignment";
export const SKILL_2_REFLECTION_ID = "reflection_02_05";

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
 * Returns the ordered post-video activity recommendations for Skill 2
 * ("Pause Before You Post" after `video_02_01`, and "Late Assignment Submission" after `video_02_02`).
 */
export function getSkill2PostVideoRecommendations({
  skillId,
  videoId = SKILL_2_VIDEO_ID,
  completedItemIds,
  activities = [],
  reflectionItem = null,
} = {}) {
  if (skillId !== SKILL_2_ID) return [];

  const completedSet = toIdSet(completedItemIds);
  const activityById = new Map();
  for (const activity of Array.isArray(activities) ? activities : []) {
    const id = itemIdOf(activity);
    if (id && !activityById.has(id)) {
      activityById.set(id, activity);
    }
  }

  if (videoId === SKILL_2_REEL_VIDEO_ID) {
    if (!completedSet.has(SKILL_2_REEL_VIDEO_ID)) return [];
    const reelActivity = activityById.get(SKILL_2_REEL_ACTIVITY_ID);
    if (!reelActivity) return [];
    return [
      {
        activityId: SKILL_2_REEL_ACTIVITY_ID,
        itemType: "activity",
        typeLabel: reelActivity.display_category || "Video-Based Activity",
        title: reelActivity.title || "Pause Before You Post – Drag and Drop",
        description:
          reelActivity.instructions
          || "After watching the 'Pause Before You Post' reel, drag the correct answer into each question.",
        activity: reelActivity,
        completed: completedSet.has(SKILL_2_REEL_ACTIVITY_ID),
      },
    ];
  }

  if (!completedSet.has(SKILL_2_VIDEO_ID)) return [];

  const recommendations = [];
  const lateAssignment = activityById.get(SKILL_2_LATE_ASSIGNMENT_ID);
  if (lateAssignment) {
    recommendations.push({
      activityId: SKILL_2_LATE_ASSIGNMENT_ID,
      itemType: "activity",
      typeLabel: lateAssignment.display_category || "Video-Based Activity",
      title: lateAssignment.title || "Late Assignment Submission",
      description:
        lateAssignment.instructions
        || "Identify which ethical mindfulness component (Heedfulness, Mindfulness, or Awareness) is demonstrated in each key moment.",
      activity: lateAssignment,
      completed: completedSet.has(SKILL_2_LATE_ASSIGNMENT_ID),
    });
  }

  if (reflectionItem && itemIdOf(reflectionItem) === SKILL_2_REFLECTION_ID) {
    recommendations.push({
      activityId: SKILL_2_REFLECTION_ID,
      itemType: "reflection",
      typeLabel: reflectionItem.display_category || "Video-Based Activity",
      title: reflectionItem.title || "Video-Based Reflection – Applying Awareness",
      description: reflectionItem.question || "",
      activity: { ...reflectionItem, type: "reflection" },
      completed: completedSet.has(SKILL_2_REFLECTION_ID),
    });
  }

  return recommendations;
}
