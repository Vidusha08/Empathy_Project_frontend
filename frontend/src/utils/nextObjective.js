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

const cleanTitle = (value) => String(value || "").trim().replace(/[.!?:;]+$/, "");

/**
 * Suggested questions shown on the "Up Next" preview card. Uses questions the
 * objective already carries when present, otherwise builds them from the
 * objective title and its non-assessment learning items.
 */
export function buildNextObjectivePreviewQuestions(objective, maxCount = 3) {
  const provided = listOf(
    objective?.suggested_questions || objective?.suggestedQuestions,
  ).filter((question) => typeof question === "string" && question.trim());

  const title = cleanTitle(titleOf(objective));
  const generated = [];
  if (title) {
    generated.push(`What will I learn in "${title}"?`);
    objectiveItems(objective)
      .filter((item) => !["quiz", "assessment"].includes(item?.type))
      .map((item) => cleanTitle(item?.title))
      .filter(Boolean)
      .slice(0, 1)
      .forEach((itemTitle) => generated.push(`What is "${itemTitle}" about?`));
    generated.push(`Why is "${title}" important for empathy?`);
  }

  const seen = new Set();
  return [...provided, ...generated]
    .map((question) => question.trim())
    .filter((question) => {
      const key = question.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, maxCount);
}

/**
 * Builds the chat message for the "Up Next" preview card. The next objective
 * is not started until the student clicks "Explore next objective".
 */
export function buildNextObjectivePreviewMessage({ objective, skill, feedback = "" } = {}) {
  return {
    content: [feedback, "Your saved progress confirms this objective is complete."]
      .filter(Boolean)
      .join(" "),
    skill,
    flowAction: "objective",
    nextObjective: objective,
    previewQuestions: buildNextObjectivePreviewQuestions(objective),
  };
}

/**
 * Returns the Up Next card fields, or null when there is no valid next
 * objective (final objective reached, missing id/title, or the recommendation
 * points back at the objective that was just completed).
 */
export function resolveNextObjectivePreview({ recommendation, completedObjectiveId, feedback = "" } = {}) {
  const objective = recommendation?.objective;
  const objectiveId = idOf(objective);
  if (!objectiveId || !titleOf(objective)) return null;
  if (completedObjectiveId && objectiveId === completedObjectiveId) return null;
  return buildNextObjectivePreviewMessage({ objective, skill: recommendation.skill, feedback });
}

/** The chat message sent when the student clicks "Explore next objective". */
export function buildObjectiveStartPrompt(objective) {
  const title = cleanTitle(titleOf(objective));
  return title ? `I'd like to learn about ${title}.` : "";
}

/**
 * Shown when the backend answers the "Explore next objective" request with a
 * different objective: the approved objective content is displayed instead.
 */
export function buildObjectiveStartFallbackMessage(objective) {
  const title = titleOf(objective);
  return {
    content: `Your next incomplete objective is "${title}". ${objective?.content || "Start with the approved SEEK content for this objective."}`,
    learningObjective: objective,
    step: {
      type: "objective",
      content: objective?.content || `Approved learning objective: ${title}.`,
    },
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
