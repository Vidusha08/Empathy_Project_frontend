const listOf = (value) => (Array.isArray(value) ? value : []);

export const idOf = (item) =>
  typeof item === "string"
    ? item
    : item?.objective_id
      || item?.objectiveId
      || item?.skill_id
      || item?.chapter_id
      || item?.id
      || item?.skillId;

export const titleOf = (item) =>
  typeof item === "string"
    ? item
    : item?.title
      || item?.objective_title
      || item?.name
      || item?.label
      || "";

const objectivesOf = (skill) =>
  listOf(skill?.objectives || skill?.learning_objectives || skill?.learningObjectives);

const completedObjectiveIdsOf = (progress) => {
  const completedIds = listOf(
    progress?.completed_objective_ids
      || progress?.completed_objectives
      || progress?.completedObjectives,
  ).map((item) => (typeof item === "object" ? idOf(item) : item));
  const completedFromSummary = listOf(
    progress?.skill?.objectives || progress?.objectives,
  )
    .filter((objective) => objective?.completed === true)
    .map(idOf);

  return new Set([...completedIds, ...completedFromSummary].filter(Boolean));
};

const isCompleted = (objective, progress) => {
  const objectiveId = idOf(objective);
  return objectiveId
    ? completedObjectiveIdsOf(progress).has(objectiveId)
    : false;
};

const firstIncomplete = (skill, progress) =>
  objectivesOf(skill).find((objective) => idOf(objective) && !isCompleted(objective, progress));

export function findNextObjective(currentSkill, currentProgress, nextSkills = []) {
  const currentObjective = firstIncomplete(
    {
      objectives: objectivesOf(currentSkill).slice(
        Math.max(
          0,
          objectivesOf(currentSkill).findIndex(
            (objective) => idOf(objective) === idOf(currentSkill.currentObjective),
          ) + 1,
        ),
      ),
    },
    currentProgress,
  );
  if (currentObjective) return { skill: currentSkill, objective: currentObjective };

  for (const skill of nextSkills) {
    const objective = firstIncomplete(skill, skill.progress);
    if (objective) return { skill, objective };
  }

  return null;
}

export function objectiveItems(objective) {
  return listOf(objective?.items || objective?.learning_items);
}

export function buildIncompleteObjectiveGuidance({
  objective,
  objectiveProgress,
  feedback = "",
} = {}) {
  const objectiveTitle = titleOf(objective) || "This learning objective";
  const items = objectiveItems(objective);
  const missingConditions = listOf(objectiveProgress?.missing_completion_conditions);
  const activityMissing = objectiveProgress?.activity_completed !== true;
  const activity = activityMissing
    ? items.find((item) => ["activity", "practice"].includes(item.type))
    : null;
  const quizMissing = !activityMissing && (
    missingConditions.includes("quiz") || objectiveProgress?.quiz_completed !== true
  );
  const quiz = quizMissing
    ? items.find((item) => ["quiz", "assessment"].includes(item.type))
    : null;

  const itemTitle = activity?.title || activity?.item_id || "the remaining required learning item";
  const quizTitle = quiz?.title || quiz?.item_id || "the quiz";

  let nextStepText;
  if (activity) {
    nextStepText = `Next, complete the approved activity "${itemTitle}".`;
  } else if (quizMissing) {
    nextStepText = `You've completed the activity. Next, complete ${quiz ? `"${quizTitle}"` : "the quiz"} to finish this objective.`;
  } else {
    nextStepText = "Saved progress still shows this objective as incomplete. Continue with its remaining learning items.";
  }

  const requiredActivity = activity
    ? {
      ...activity,
      progress_item_id: activity.item_id,
      progress_item_type: activity.type,
      progress_objective_id: idOf(objective),
    }
    : null;

  return {
    objectiveCompleted: false,
    objectiveTitle,
    activity,
    quizMissing,
    requiredActivity,
    content: `${feedback ? `${feedback} ` : ""}"${objectiveTitle}" is not complete yet. ${nextStepText}${activity?.content ? `\n\n${activity.content}` : ""}`,
  };
}

export function validateNextObjectiveResponse(response, targetObjectiveId) {
  const responseContext = response?.learning_context || response;
  const responseObjective = responseContext?.learning_objective
    || responseContext?.learningObjective;
  if (idOf(responseObjective) !== targetObjectiveId) {
    throw new Error("The learning response did not match the next incomplete objective.");
  }
  return responseObjective;
}
