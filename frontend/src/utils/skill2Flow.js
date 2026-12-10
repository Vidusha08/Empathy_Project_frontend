const listOf = (value) => (Array.isArray(value) ? value : []);

const itemIdOf = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id ||
      item?.activity_id ||
      item?.video_id ||
      item?.quiz_id ||
      item?.id ||
      "";

const FLOW_ITEM_IDS = new Set([
  "video_02_02",
  "activity_02_04_late_assignment",
  "reflection_02_05",
  "content_02_03_attention_stability",
]);

/**
 * Build the ordered Skill 2 (Ethical Mindfulness) learning sequence:
 * 1. Existing learning content
 * 2. video_02_02 video preview
 * 3. Late Assignment Submission video-based activity
 * 4. Video-based guided reflection
 * 5. Attention Stability and Metacognitive Awareness learning content
 */
export function buildSkill2LearningSequence(skillDetail) {
  const skill = skillDetail?.skill || skillDetail;
  const objectives = listOf(skill?.objectives || skillDetail?.objectives);

  const allItems = objectives.flatMap((objective) => {
    const objId = objective?.objective_id || objective?.id || "";
    const rawItems = listOf(objective?.items || objective?.learning_items);
    if (rawItems.length > 0) {
      return rawItems.map((item) => ({ ...item, objective_id: item.objective_id || objId }));
    }
    return [
      ...listOf(objective?.learning_content).map((item) => ({ ...item, type: "text", objective_id: objId })),
      ...listOf(objective?.videos).map((item) => ({ ...item, type: "video", objective_id: objId })),
      ...listOf(objective?.activities).map((item) => ({ ...item, type: "activity", objective_id: objId })),
      ...(objective?.reflection ? [{ ...objective.reflection, type: "reflection", objective_id: objId }] : []),
    ];
  });

  const byId = new Map();
  const existingContent = [];

  for (const item of allItems) {
    const id = itemIdOf(item);
    if (!id) continue;
    if (FLOW_ITEM_IDS.has(id)) {
      if (!byId.has(id)) {
        byId.set(id, item);
      }
      continue;
    }
    if (["text", "video", "activity", "practice"].includes(String(item.type || "").toLowerCase())) {
      existingContent.push(item);
    }
  }

  const video0202 = byId.get("video_02_02") || null;
  const lateAssignment = byId.get("activity_02_04_late_assignment") || null;
  const guidedReflection = byId.get("reflection_02_05") || null;
  const attentionStability = byId.get("content_02_03_attention_stability") || null;

  const sequence = [
    ...existingContent.map((item) => ({ stepType: "existing", item })),
    ...(video0202 ? [{ stepType: "video_preview", item: video0202 }] : []),
    ...(lateAssignment ? [{ stepType: "scenario_activity", item: lateAssignment }] : []),
    ...(guidedReflection ? [{ stepType: "guided_reflection", item: guidedReflection }] : []),
    ...(attentionStability ? [{ stepType: "attention_stability", item: attentionStability }] : []),
  ];

  return {
    sequence,
    flowItemIds: FLOW_ITEM_IDS,
    video0202,
    lateAssignment,
    guidedReflection,
    attentionStability,
  };
}

