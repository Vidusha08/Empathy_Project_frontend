const listOf = (value) => (Array.isArray(value) ? value : []);

export const resolveEntityId = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id ||
      item?.activity_id ||
      item?.video_id ||
      item?.quiz_id ||
      item?.progress_item_id ||
      item?.activityId ||
      item?.videoId ||
      item?.quizId ||
      item?.id ||
      item?.objective_id ||
      item?.objectiveId ||
      item?.skill_id ||
      item?.chapter_id;

const idOf = resolveEntityId;

export const DEFAULT_SENSATION_CATEGORIES = ["Pleasant", "Neutral", "Unpleasant"];

export const isSensationActivity = (item) =>
  item?.activity_mode === "sensation_drag_drop";

export const isScenarioChoiceActivity = (item) =>
  item?.activity_mode === "scenario_choice"
  || (
    idOf(item) === "activity_01_02"
    && !item?.content_path
    && item?.rendering_method !== "html"
    && !item?.content_data?.activity_mode
  );

export const normalizeEmbeddedActivity = (item) => {
  if (!item || typeof item !== "object") return item;
  let next = item;

  if (isSensationActivity(next)) {
    next = {
      ...next,
      categories: listOf(next.categories).length ? next.categories : DEFAULT_SENSATION_CATEGORIES,
    };
  }

  // Normalize grounding practices whose instructions are an array of steps
  const normType = String(next.type || next.item_type || "").toLowerCase();
  const normCategory = String(next.category || "").toLowerCase();
  if (
    (normType === "grounding" || normCategory === "grounding" || normCategory === "grounding_practice")
    && Array.isArray(next.instructions)
    && !Array.isArray(next.steps)
  ) {
    next = {
      ...next,
      steps: next.instructions,
      instructions: "Follow each grounding step below at your own pace.",
      category: "grounding_practice",
      optional: next.optional ?? true,
    };
  }

  // Normalize statement + options sorting activities (e.g. Myth or Fact, Emotion or Trait)
  if (
    Array.isArray(next.options) && next.options.length > 0
    && Array.isArray(next.statements) && next.statements.length > 0
    && next.statements.some((s) => s?.correct_answer || s?.correct_type)
    && !Array.isArray(next.buckets)
  ) {
    next = {
      ...next,
      buckets: next.options,
      items: next.statements.map((s, idx) => ({
        id: s.id || `stmt-${idx}`,
        text: s.text,
        correct_bucket: s.correct_answer || s.correct_type,
        reason: s.explanation || "",
      })),
    };
  }

  // Normalize statement matching activities (e.g. Thinking Traps, Naikan Video Drag & Drop)
  if (
    Array.isArray(next.statements) && next.statements.length > 0
    && next.statements.some((s) => s?.correct_meaning || s?.correct_purpose)
    && !Array.isArray(next.pairs)
  ) {
    next = {
      ...next,
      pairs: next.statements.map((s, idx) => ({
        pair_id: s.id || `pair-${idx}`,
        term: s.term || s.text,
        correct_meaning: s.correct_meaning || s.correct_purpose,
      })),
    };
  }

  // Normalize statement + components sorting activities (e.g. Beneficial vs Harmful Mental States)
  const itemId = idOf(next);
  if (
    itemId !== "Video-Based_Activity_02_01"
    && Array.isArray(next.components) && next.components.length > 0
    && Array.isArray(next.statements) && next.statements.length > 0
    && next.statements.some((s) => s?.correct_component)
    && !Array.isArray(next.buckets)
  ) {
    next = {
      ...next,
      buckets: next.components,
      items: next.statements.map((s, idx) => ({
        id: s.id || `stmt-${idx}`,
        text: s.text,
        correct_bucket: s.correct_component,
        reason: s.reason || "",
      })),
    };
  }

  // Normalize multi-question MCQ activities (non-quiz) into scenarios for ScenarioChoiceActivity
  if (
    normType !== "quiz"
    && normType !== "assessment"
    && !Array.isArray(next.scenarios)
    && Array.isArray(next.questions) && next.questions.length > 0
    && next.questions.some((q) => q && typeof q === "object" && Array.isArray(q.options) && q.options.length > 0 && !q.purpose)
  ) {
    next = {
      ...next,
      question_label: "Question",
      scenarios: next.questions.map((q, qIdx) => {
        const rawOptions = listOf(q.options);
        const mappedOptions = rawOptions.map((opt, optIdx) => {
          if (opt && typeof opt === "object") {
            return {
              id: opt.id || opt.key || String.fromCharCode(65 + optIdx),
              text: opt.text || opt.value || String(opt.id || ""),
            };
          }
          return {
            id: String.fromCharCode(65 + optIdx),
            text: String(opt),
          };
        });
        let bestAnswer = q.best_answer
          ?? q.bestAnswer
          ?? q.correct_option
          ?? q.correct_answer
          ?? q.correctAnswer
          ?? "";
        if (!bestAnswer && q.answer !== undefined) {
          const matched = mappedOptions.find(
            (opt) => opt.text === q.answer || opt.id === q.answer,
          );
          bestAnswer = matched?.id || "";
        } else if (bestAnswer !== "") {
          const matched = mappedOptions.find(
            (opt) => opt.text === bestAnswer || opt.id === bestAnswer,
          );
          if (matched) bestAnswer = matched.id;
        }
        const feedback = q.feedback && typeof q.feedback === "object"
          ? q.feedback
          : {
              correct: q.explanation ? `Correct! ${q.explanation}` : "Correct!",
              incorrect: q.explanation ? `Not quite. ${q.explanation}` : "Not quite. Try reviewing the concept.",
            };
        return {
          id: q.question_id || q.id || `q-${qIdx}`,
          scenario: q.question,
          options: mappedOptions,
          best_answer: bestAnswer,
          feedback,
        };
      }),
    };
  }

  return next;
};

export function getActivityFeedback(activity, selectedOption) {
  const feedback = activity?.feedback;
  if (!feedback || typeof feedback !== "object") {
    return "Great work! You've completed this activity.";
  }
  if (selectedOption && typeof feedback[selectedOption] === "string" && feedback[selectedOption].trim()) {
    return feedback[selectedOption].trim();
  }
  if (typeof feedback.correct === "string" && feedback.correct.trim()) {
    return feedback.correct.trim();
  }
  return "Great work! You've completed this activity.";
}

export function resolveModalActivity(message) {
  const recommended = message?.recommendedActivity && typeof message.recommendedActivity === "object"
    ? message.recommendedActivity
    : null;
  const stepActivity = message?.step?.activity && typeof message.step.activity === "object"
    ? message.step.activity
    : null;
  if (!recommended && !stepActivity) return null;

  const merged = { ...(recommended || {}) };
  if (stepActivity) {
    for (const [key, value] of Object.entries(stepActivity)) {
      if (value !== undefined && value !== null && value !== "") {
        merged[key] = value;
      }
    }
  }
  const skillId = merged.skill_id
    || merged.chapter_id
    || message?.skill?.skill_id
    || message?.skill?.id
    || message?.skill?.chapter_id;
  const objectiveId = merged.objective_id
    || merged.progress_objective_id
    || message?.progressObjectiveId
    || message?.learningObjective?.objective_id
    || message?.learningObjective?.id;
  const skillTitle = merged.skill_title
    || merged.skill_name
    || message?.skill?.skill_title
    || message?.skill?.title
    || message?.skill?.name;
  const objectiveTitle = merged.objective_title
    || merged.objective_name
    || message?.learningObjective?.objective_title
    || message?.learningObjective?.title
    || message?.learningObjective?.name;
  if (skillId && !merged.skill_id) merged.skill_id = skillId;
  if (objectiveId && !merged.objective_id) merged.objective_id = objectiveId;
  if (skillTitle && !merged.skill_title) merged.skill_title = skillTitle;
  if (objectiveTitle && !merged.objective_title) merged.objective_title = objectiveTitle;
  delete merged.best_answer;
  return merged;
}

export function playableVideoUrlOf(item) {
  const url = typeof item?.url === "string" ? item.url.trim() : "";
  return url && (/^(https?:|blob:|data:)/i.test(url) || url.startsWith("/")) ? url : "";
}

/**
 * Determines the rendering format ("html" or "mp4") for a video activity
 * from an explicit format property or the playable URL's file extension.
 */
export function getVideoContentFormat(item) {
  const explicit = String(
    item?.content_format || item?.format || item?.rendering_method || item?.mime_type || item?.mimeType || "",
  ).trim().toLowerCase();

  if (explicit === "html" || explicit === "text/html") {
    return "html";
  }
  if (explicit === "mp4" || explicit === "video/mp4" || explicit === "video") {
    return "mp4";
  }

  const url = playableVideoUrlOf(item);
  if (!url) return "";
  if (/\.html?(?:[?#].*)?$/i.test(url)) {
    return "html";
  }
  return "mp4";
}

export function detectActivityRendererType(activity) {
  if (!activity || typeof activity !== "object") return "unsupported";

  const normalizedType = String(activity.type || activity.item_type || "").toLowerCase();
  const resolvedId = idOf(activity);
  if (
    normalizedType === "video"
    && (playableVideoUrlOf(activity) || resolvedId === "video_06_01" || resolvedId === "video_03_01")
  ) {
    return "video";
  }

  if (["quiz", "assessment"].includes(normalizedType)) {
    return "quiz";
  }

  if (normalizedType === "text" || normalizedType === "content" || normalizedType === "learning_content") {
    return "learning_content";
  }

  if (
    resolvedId === "activity_04_01"
    || activity.activity_mode === "interactive_html"
    || activity.activity_mode === "lumi_html"
    || normalizedType === "lumi_html"
    || activity.rendering_method === "html"
    || (typeof activity.asset_path === "string" && /\.html(?:[?#].*)?$/i.test(activity.asset_path.trim()))
    || (typeof activity.content_path === "string" && /\.html(?:[?#].*)?$/i.test(activity.content_path.trim()))
  ) {
    return "interactive_html";
  }

  if (resolvedId === "Activity_08_02" || resolvedId === "Video-Based_Activity_02_01") {
    return "compassion_drag_drop";
  }

  const mode = activity.activity_mode;
  const hasOptions = Array.isArray(activity.options) && activity.options.length > 0;
  const hasBucketsAndItems = (
    Array.isArray(activity.buckets) && activity.buckets.length > 0
    && Array.isArray(activity.items) && activity.items.length > 0
  ) || (
    hasOptions && Array.isArray(activity.statements) && activity.statements.some((s) => s?.correct_answer || s?.correct_type)
  );
  const hasBodyPartsAndSensations = Array.isArray(activity.body_parts) && activity.body_parts.length > 0
    && Array.isArray(activity.sensations) && activity.sensations.length > 0;
  const hasStatementsAndComponents = Array.isArray(activity.statements) && activity.statements.length > 0
    && Array.isArray(activity.components) && activity.components.length > 0;
  const hasDialogueLines = Array.isArray(activity.dialogue_lines) && activity.dialogue_lines.length > 0;
  const hasPairs = (Array.isArray(activity.pairs) && activity.pairs.length > 0)
    || (Array.isArray(activity.statements) && activity.statements.some((s) => s?.correct_meaning || s?.correct_purpose));
  const hasNaikanQuestions = Array.isArray(activity.questions)
    && activity.questions.some((q) => q && typeof q === "object" && q.question && q.purpose);
  const hasRolesExample = Array.isArray(activity.roles_example) && activity.roles_example.length > 0;
  const hasStrategies = Array.isArray(activity.strategies) && activity.strategies.length > 0;
  const hasSteps = (Array.isArray(activity.steps) && activity.steps.length > 0)
    || (
      (normalizedType === "grounding" || String(activity.category || "").toLowerCase() === "grounding")
      && Array.isArray(activity.instructions) && activity.instructions.length > 0
    );
  const hasStagesOrder = Array.isArray(activity.stages) && activity.stages.length > 0
    && Array.isArray(activity.correct_order) && activity.correct_order.length > 0;
  const hasPrompts = Array.isArray(activity.prompts) && activity.prompts.length > 0;

  if (hasNaikanQuestions) {
    return "naikan_practice";
  }
  if (hasRolesExample) {
    return "interdependence_meal";
  }
  if (hasStrategies) {
    return "strategy_selection";
  }

  if (mode === "body_map_sensation" || hasBodyPartsAndSensations) {
    return "body_map_sensation";
  }
  if (mode === "sensation_drag_drop" || (Array.isArray(activity.sensations) && activity.sensations.length > 0)) {
    return "sensation_drag_drop";
  }
  if (mode === "multi_bucket_drag_drop" || hasBucketsAndItems) {
    return "multi_bucket_drag_drop";
  }
  if (mode === "matching" || hasPairs) {
    return "matching_pairs";
  }
  if (hasStatementsAndComponents) {
    return "compassion_drag_drop";
  }
  if (
    mode === "scenario_choice"
    || mode === "multiple_choice"
    || (Array.isArray(activity.scenarios) && activity.scenarios.length > 0)
    || (
      normalizedType !== "quiz"
      && normalizedType !== "assessment"
      && Array.isArray(activity.questions)
      && activity.questions.some((q) => q && typeof q === "object" && Array.isArray(q.options) && q.options.length > 0 && !q.purpose)
    )
    || (hasOptions && (activity.scenario || activity.question))
  ) {
    return "scenario_choice";
  }
  if (mode === "interactive_dialogue" || hasDialogueLines) {
    return "interactive_dialogue";
  }
  if (mode === "sequence_ordering" || hasStagesOrder) {
    return "sequence_ordering";
  }
  if (mode === "guided_practice_steps" || (hasSteps && mode !== "structured_prompts")) {
    return "guided_practice_steps";
  }
  if (mode === "structured_prompts" || hasPrompts) {
    return "structured_prompts";
  }
  if (
    normalizedType === "reflection"
    || isReflectionItem(activity)
    || activity.interaction_type === "reflective"
    || activity.interaction_type === "combined"
  ) {
    return "reflection_text";
  }
  return "unsupported";
}

export function isActivityDataComplete(activity) {
  if (!activity || typeof activity !== "object") return false;
  if (!idOf(activity)) return false;

  const rendererType = detectActivityRendererType(activity);
  if (rendererType === "unsupported") return false;

  if (rendererType === "quiz") {
    return Array.isArray(activity.questions) && activity.questions.length > 0;
  }

  if (rendererType === "scenario_choice") {
    if (Array.isArray(activity.scenarios) && activity.scenarios.length > 0) {
      return activity.scenarios.every(
        (s) => typeof s?.scenario === "string" && s.scenario.trim() && Array.isArray(s?.options) && s.options.length > 0,
      );
    }
    if (Array.isArray(activity.questions) && activity.questions.length > 0) {
      return activity.questions.every(
        (q) => typeof q?.question === "string" && q.question.trim() && Array.isArray(q?.options) && q.options.length > 0,
      );
    }
    const hasScenarioOrQuestion = Boolean(
      (typeof activity.scenario === "string" && activity.scenario.trim())
      || (typeof activity.question === "string" && activity.question.trim()),
    );
    return hasScenarioOrQuestion && Array.isArray(activity.options) && activity.options.length > 0;
  }
  if (rendererType === "matching_pairs") {
    if (Array.isArray(activity.pairs) && activity.pairs.length > 0) {
      return activity.pairs.every(
        (p) => typeof p?.term === "string" && p.term.trim() && typeof p?.correct_meaning === "string" && p.correct_meaning.trim(),
      );
    }
    return Array.isArray(activity.statements) && activity.statements.length > 0 && activity.statements.every(
      (s) => typeof (s?.term || s?.text) === "string" && (s.term || s.text).trim()
        && typeof (s?.correct_meaning || s?.correct_purpose) === "string" && (s.correct_meaning || s.correct_purpose).trim(),
    );
  }
  if (rendererType === "video") {
    return Boolean(
      playableVideoUrlOf(activity)
      || ((idOf(activity) === "video_06_01" || idOf(activity) === "video_03_01") && activity.description),
    );
  }
  if (rendererType === "sequence_ordering") {
    return Array.isArray(activity.stages) && activity.stages.length > 0
      && Array.isArray(activity.correct_order) && activity.correct_order.length > 0;
  }
  if (rendererType === "learning_content") {
    return Boolean(
      (typeof activity.content === "string" && activity.content.trim())
      || (typeof activity.description === "string" && activity.description.trim())
      || (typeof activity.summary === "string" && activity.summary.trim())
      || (Array.isArray(activity.sections) && activity.sections.some(
        (s) => (typeof s?.heading === "string" && s.heading.trim())
          || (typeof s?.content === "string" && s.content.trim()),
      ))
      || (Array.isArray(activity.stages) && activity.stages.length > 0),
    );
  }
  if (rendererType === "reflection_text") {
    return Boolean(
      (typeof activity.instructions === "string" && activity.instructions.trim())
      || (typeof activity.content === "string" && activity.content.trim())
      || (typeof activity.scenario === "string" && activity.scenario.trim())
      || (typeof activity.question === "string" && activity.question.trim())
      || (Array.isArray(activity.questions) && activity.questions.some((q) => typeof q === "string" && q.trim())),
    );
  }
  return true;
}

export function resolveContentActivityFromSkill({
  skillDetail,
  skillId,
  objectiveId,
  activityId,
  fallbackActivity = null,
  itemType = "",
} = {}) {
  const skillObj = skillDetail?.skill || skillDetail;
  const objectives = listOf(skillObj?.objectives || skillDetail?.objectives);

  const findInObjective = (obj) => {
    if (!obj || typeof obj !== "object") return null;
    const candidates = [
      ...listOf(obj.items),
      ...listOf(obj.learning_items),
      ...listOf(obj.activities),
      ...listOf(obj.grounding_practices),
      ...listOf(obj.videos),
      ...listOf(obj.learning_content),
      ...(obj.reflection ? [obj.reflection] : []),
      ...(obj.quiz ? [obj.quiz] : []),
    ];
    return candidates.find((item) => idOf(item) === activityId) || null;
  };

  let matched = null;
  let matchedObjective = null;
  let matchedObjectiveId = objectiveId || "";

  if (objectiveId) {
    const targetObj = objectives.find(
      (obj) => (obj?.objective_id || obj?.id) === objectiveId,
    );
    if (targetObj) {
      matched = findInObjective(targetObj);
      if (matched) {
        matchedObjective = targetObj;
      }
    }
  }

  if (!matched && activityId) {
    for (const obj of objectives) {
      const found = findInObjective(obj);
      if (found) {
        matched = found;
        matchedObjective = obj;
        matchedObjectiveId = matchedObjectiveId || obj?.objective_id || obj?.id || "";
        break;
      }
    }
  }

  if (!matched && activityId) {
    const topQuiz = skillObj?.quiz || skillObj?.final_quiz || skillDetail?.quiz || skillDetail?.final_quiz;
    if (topQuiz && idOf(topQuiz) === activityId) {
      matched = topQuiz;
    }
  }

  const base = fallbackActivity && typeof fallbackActivity === "object" ? fallbackActivity : {};
  const source = matched && typeof matched === "object" ? matched : {};
  if (!matched && !fallbackActivity) return null;

  const resolvedSkillTitle =
    source.skill_title
    || source.skill_name
    || base.skill_title
    || base.skill_name
    || skillObj?.skill_title
    || skillObj?.title
    || skillObj?.name
    || undefined;
  const resolvedObjectiveTitle =
    source.objective_title
    || source.objective_name
    || base.objective_title
    || base.objective_name
    || matchedObjective?.objective_title
    || matchedObjective?.title
    || matchedObjective?.name
    || undefined;

  const merged = {
    ...base,
    ...source,
    id: idOf(source) || idOf(base) || activityId,
    item_id: source.item_id || base.item_id || activityId,
    skill_id: source.skill_id || base.skill_id || skillId || idOf(skillObj),
    objective_id: source.objective_id || base.objective_id || matchedObjectiveId || undefined,
    ...(resolvedSkillTitle ? { skill_title: resolvedSkillTitle } : {}),
    ...(resolvedObjectiveTitle ? { objective_title: resolvedObjectiveTitle } : {}),
    type: source.type || source.item_type || base.type || base.item_type || itemType || "activity",
  };

  return normalizeEmbeddedActivity(merged);
}

const isOptionalEntry = (entry) => {
  if (entry && typeof entry === "object") {
    if (entry.optional === true || entry.required === false) return true;
  }
  const text = typeof entry === "string"
    ? entry
    : entry?.prompt || entry?.text || entry?.step || entry?.label || "";
  return /\boptional\b/i.test(text);
};

export function getGuidedPracticeValidation(activity, checkedSteps = {}, responses = {}) {
  const steps = listOf(activity?.steps);
  const prompts = listOf(activity?.prompts);

  const remainingSteps = steps.filter(
    (step, idx) => !isOptionalEntry(step) && !checkedSteps?.[idx],
  ).length;
  const remainingPrompts = prompts.filter(
    (prompt, idx) => !isOptionalEntry(prompt) && !String(responses?.[idx] ?? "").trim(),
  ).length;

  const hasContent = steps.length > 0 || prompts.length > 0;
  const canSubmit = hasContent && remainingSteps === 0 && remainingPrompts === 0;

  let guidance = "All required steps and prompts completed — ready to submit.";
  if (!hasContent) {
    guidance = "No practice steps available.";
  } else if (remainingSteps > 0 && remainingPrompts > 0) {
    guidance = `Check ${remainingSteps} remaining ${remainingSteps === 1 ? "step" : "steps"} and fill ${remainingPrompts} remaining ${remainingPrompts === 1 ? "prompt" : "prompts"} to continue.`;
  } else if (remainingSteps > 0) {
    guidance = `Check ${remainingSteps} remaining ${remainingSteps === 1 ? "step" : "steps"} to continue.`;
  } else if (remainingPrompts > 0) {
    guidance = `Complete ${remainingPrompts} remaining reflection ${remainingPrompts === 1 ? "prompt" : "prompts"} to continue.`;
  }

  return {
    canSubmit,
    remainingSteps,
    remainingPrompts,
    guidance,
  };
}

export function getActivityButtonState(message, startedMessageIds = new Set()) {
  const activity = message?.recommendedActivity || message?.step?.activity || null;
  const isVideo = Boolean(
    activity && (
      String(activity.type || "").toLowerCase() === "video"
      || String(message?.progressItemType || "").toLowerCase() === "video"
      || detectActivityRendererType(activity) === "video"
    )
  );
  if (message?.flowHandled) {
    return { label: isVideo ? "Review Video" : "Review Activity", status: "completed" };
  }
  if (startedMessageIds instanceof Set ? startedMessageIds.has(message?.id) : Boolean(startedMessageIds?.[message?.id])) {
    return { label: isVideo ? "Resume Video" : "Resume Activity", status: "in_progress" };
  }
  return { label: isVideo ? "Watch Video" : "Start Activity", status: "not_started" };
}

export function canSubmitActivityModal(
  activity,
  {
    selectedOption = null,
    reflectionText = "",
    practiceConfirmed = false,
    isSubmitting = false,
    isCompleted = false,
  } = {},
) {
  if (isSubmitting || isCompleted || !isActivityDataComplete(activity)) {
    return false;
  }

  const hasOptions = Array.isArray(activity.options) && activity.options.length > 0;
  if (hasOptions) {
    return activity.options.some((opt) => opt?.id === selectedOption);
  }

  if (detectActivityRendererType(activity) === "video") {
    return practiceConfirmed === true;
  }

  if (detectActivityRendererType(activity) === "learning_content") {
    return true;
  }

  const activityMode = activity.interaction_type
    || (activity.type === "reflection" ? "reflective" : "practical");
  if (activityMode === "reflective") {
    return Boolean(typeof reflectionText === "string" && reflectionText.trim());
  }
  if (activityMode === "combined") {
    return Boolean(typeof reflectionText === "string" && reflectionText.trim()) && practiceConfirmed === true;
  }
  return practiceConfirmed === true;
}

const INTERNAL_ACTIVITY_MODE_VALUES = new Set([
  "multi_bucket_drag_drop",
  "structured_prompts",
  "interactive_html",
  "lumi_html",
  "sensation_drag_drop",
  "body_map_sensation",
  "scenario_choice",
  "scenario_based_multiple_choice",
  "multiple_choice",
  "guided_practice_steps",
  "sequence_ordering",
  "matching",
  "matching_pairs",
  "compassion_drag_drop",
  "draganddrop_activity",
]);

const ACTIVITY_MODE_TO_LABEL = {
  multi_bucket_drag_drop: "Drag and Drop Activity",
  compassion_drag_drop: "Drag and Drop Activity",
  sensation_drag_drop: "Drag and Drop Activity",
  body_map_sensation: "Drag and Drop Activity",
  structured_prompts: "Reflective Activity",
  interactive_html: "HTML Interactive Activity",
  lumi_html: "HTML Interactive Activity",
  multiple_choice: "Multiple Choice Activity",
  scenario_choice: "Multiple Choice Activity",
  scenario_based_multiple_choice: "Multiple Choice Activity",
  guided_practice_steps: "Guided Practice",
};

export function isReflectionItem(item) {
  if (!item || typeof item !== "object") return false;
  const type = String(item.type || item.item_type || "").trim().toLowerCase();
  const category = String(item.category || "").trim().toLowerCase();
  const practiceSubtype = String(item.practice_subtype || item.activity_subtype || "").trim().toLowerCase();
  const itemId = String(idOf(item) || "").trim().toLowerCase();
  return (
    type === "reflection"
    || category === "reflection"
    || practiceSubtype === "reflection"
    || itemId.startsWith("reflection_")
  );
}

export function isPersonalPractice(item) {
  if (!item || typeof item !== "object") return false;
  const type = String(item.type || item.item_type || "").trim().toLowerCase();
  const category = String(item.category || "").trim().toLowerCase();
  const displayCategory = String(item.display_category || "").trim().toLowerCase();
  return (
    isReflectionItem(item)
    || type === "practice"
    || category === "grounding_practice"
    || category === "grounding"
    || displayCategory === "personal practice"
  );
}

export function getPersonalPracticeSubtype(item) {
  if (!isPersonalPractice(item)) return "";
  const category = String(item.category || "").trim().toLowerCase();
  const type = String(item.type || item.item_type || "").trim().toLowerCase();
  if (
    category === "grounding_practice"
    || category === "grounding"
    || item.activity_mode === "guided_practice_steps"
    || type === "practice"
  ) {
    return "Grounding Practice";
  }
  if (isReflectionItem(item)) {
    return "Reflection";
  }
  const explicitSubtype = typeof item.activity_subtype === "string" && item.activity_subtype.trim()
    ? item.activity_subtype.trim()
    : (typeof item.practice_subtype === "string" ? item.practice_subtype.trim() : "");
  if (explicitSubtype && explicitSubtype.toLowerCase() !== "reflective activity") {
    return explicitSubtype;
  }
  return "Reflection";
}

function formatSkillNumber(activity) {
  const rawNumber = activity?.skill_number;
  if (rawNumber !== undefined && rawNumber !== null && String(rawNumber).trim()) {
    const match = String(rawNumber).trim().match(/(\d+)/);
    if (match) return match[1].padStart(2, "0");
  }
  const rawId = String(activity?.skill_id || activity?.chapter_id || "").trim();
  const idMatch = rawId.match(/(\d+)/);
  if (idMatch) return idMatch[1].padStart(2, "0");
  const itemIdMatch = String(idOf(activity) || "").trim().match(/reflection_(\d+)(?:_\d+)?/i);
  if (itemIdMatch) return itemIdMatch[1].padStart(2, "0");
  return "";
}

function formatObjectiveNumber(activity, skillNum = "") {
  const rawNumber = activity?.objective_number;
  if (rawNumber !== undefined && rawNumber !== null && String(rawNumber).trim()) {
    const pairMatch = String(rawNumber).trim().match(/(\d+)[_.-](\d+)/);
    if (pairMatch) {
      return `${pairMatch[1].padStart(2, "0")}.${pairMatch[2].padStart(2, "0")}`;
    }
    const singleMatch = String(rawNumber).trim().match(/(\d+)/);
    if (singleMatch) {
      return skillNum ? `${skillNum}.${singleMatch[1].padStart(2, "0")}` : singleMatch[1].padStart(2, "0");
    }
  }
  const rawId = String(activity?.objective_id || activity?.progress_objective_id || "").trim();
  const pairMatch = rawId.match(/(\d+)[_.-](\d+)/);
  if (pairMatch) {
    return `${pairMatch[1].padStart(2, "0")}.${pairMatch[2].padStart(2, "0")}`;
  }
  const singleMatch = rawId.match(/(\d+)/);
  if (singleMatch) {
    return skillNum ? `${skillNum}.${singleMatch[1].padStart(2, "0")}` : singleMatch[1].padStart(2, "0");
  }
  const itemIdMatch = String(idOf(activity) || "").trim().match(/reflection_(\d+)[_.-](\d+)/i);
  if (itemIdMatch) {
    return `${itemIdMatch[1].padStart(2, "0")}.${itemIdMatch[2].padStart(2, "0")}`;
  }
  return "";
}

const RENDERER_TYPE_LABELS = {
  scenario_choice: "Activity · Multiple Choice",
  multiple_choice: "Activity · Multiple Choice",
  multi_bucket_drag_drop: "Activity · Drag and Drop",
  sensation_drag_drop: "Activity · Drag and Drop",
  body_map_sensation: "Activity · Drag and Drop",
  compassion_drag_drop: "Activity · Drag and Drop",
  sequence_ordering: "Activity · Ordering",
  matching_pairs: "Activity · Matching",
  interactive_dialogue: "Activity · Interactive Dialogue",
  structured_prompts: "Activity · Structured Prompts",
  strategy_selection: "Activity · Strategy Selection",
  interdependence_meal: "Activity · Interactive Activity",
};

const ACTIVITY_LABEL_TO_STANDARD = {
  "Multiple Choice Activity": "Activity · Multiple Choice",
  "Drag and Drop Activity": "Activity · Drag and Drop",
  "Video-Based Activity": "Activity · Video-Based",
  "Reflective Activity": "Activity · Reflective",
  "HTML Interactive Activity": "Activity · Interactive Activity",
  "Interactive Activity": "Activity · Interactive Activity",
};

export function getStandardizedCategoryTypeLabel(activity, rendererTypeOverride = "") {
  if (!activity || typeof activity !== "object") return "Activity";
  const rendererType = rendererTypeOverride || detectActivityRendererType(activity);

  if (rendererType === "learning_content") {
    const category = String(activity.category || "").trim();
    return category ? `Learning Content · ${category}` : "Learning Content · Lesson";
  }

  if (rendererType === "video") {
    return "Video · Learning Video";
  }

  if (rendererType === "quiz") {
    const isFinal = Boolean(activity.final_quiz) || /final/i.test(String(idOf(activity) || ""));
    return isFinal ? "Quiz · Final Assessment" : "Quiz · Knowledge Check";
  }

  if (isPersonalPractice(activity)) {
    const subtype = isReflectionItem(activity) || rendererType === "reflection_text"
      ? "Reflection"
      : getPersonalPracticeSubtype(activity) || "Practice";
    return `Personal Practice · ${subtype}`;
  }

  if (RENDERER_TYPE_LABELS[rendererType]) {
    return RENDERER_TYPE_LABELS[rendererType];
  }

  const userFacing = getUserFacingActivityType(activity, "Interactive Activity");
  if (ACTIVITY_LABEL_TO_STANDARD[userFacing]) {
    return ACTIVITY_LABEL_TO_STANDARD[userFacing];
  }
  const normalizedMode = String(activity.activity_mode || "").trim().toLowerCase();
  if (RENDERER_TYPE_LABELS[normalizedMode]) {
    return RENDERER_TYPE_LABELS[normalizedMode];
  }
  if (/^activity\s*·/i.test(userFacing)) {
    return userFacing;
  }
  const cleaned = userFacing.replace(/\s+Activity$/i, "").trim();
  return cleaned ? `Activity · ${cleaned}` : "Activity · Interactive Activity";
}

export function getStandardizedPreviewHeaderInfo(
  activity,
  { isLoading = false, rendererType = "" } = {},
) {
  const resolvedRenderer = rendererType || detectActivityRendererType(activity);
  const isLearningContent = resolvedRenderer === "learning_content";
  const categoryTypeLabel = getStandardizedCategoryTypeLabel(activity, resolvedRenderer);

  if (isLoading) {
    return {
      categoryTypeLabel,
      skillLine: isLearningContent ? "Loading content..." : "Loading activity...",
      objectiveLine: "",
      fallbackTitle: isLearningContent ? "Learning Content" : "Activity",
    };
  }

  if (!activity || typeof activity !== "object") {
    return {
      categoryTypeLabel,
      skillLine: "",
      objectiveLine: "",
      fallbackTitle: isLearningContent ? "Learning Content" : "Activity",
    };
  }

  const skillNum = formatSkillNumber(activity);
  const objectiveNum = formatObjectiveNumber(activity, skillNum);
  const skillName = String(activity.skill_title || activity.skill_name || "").trim();
  const objectiveName = String(activity.objective_title || activity.objective_name || "").trim();

  const skillPrefix = skillNum ? `Skill ${skillNum}` : "";
  const objectivePrefix = objectiveNum ? `Objective ${objectiveNum}` : "";

  const skillLine = skillPrefix && skillName
    ? `${skillPrefix} | ${skillName}`
    : skillName || skillPrefix;
  const objectiveLine = objectivePrefix && objectiveName
    ? `${objectivePrefix} | ${objectiveName}`
    : objectiveName || objectivePrefix;

  const rawTitle = String(activity.title || "").trim();
  const rawQuestion = String(activity.question || "").trim();
  const fallbackTitle = rawTitle && rawTitle !== "No activity selected" && rawTitle !== rawQuestion
    ? rawTitle
    : isReflectionItem(activity) || resolvedRenderer === "reflection_text"
      ? "Reflection"
      : isLearningContent
        ? "Learning Content"
        : "Activity";

  return {
    categoryTypeLabel,
    skillLine,
    objectiveLine,
    fallbackTitle,
  };
}

export function getReflectionHeaderInfo(activity) {
  const { skillLine, objectiveLine, fallbackTitle } = getStandardizedPreviewHeaderInfo(activity);
  return { skillLine, objectiveLine, fallbackTitle };
}

export function getReflectionHeaderTitle(activity) {
  const { skillLine, objectiveLine, fallbackTitle } = getReflectionHeaderInfo(activity);
  if (skillLine && objectiveLine) {
    return `${skillLine} | ${objectiveLine}`;
  }
  return skillLine || objectiveLine || fallbackTitle;
}

export function getUserFacingActivityType(activity, fallback = "Interactive Activity") {
  if (!activity || typeof activity !== "object") return fallback;

  if (isPersonalPractice(activity)) {
    return "Personal Practice";
  }

  const isInternalMode = (value) =>
    INTERNAL_ACTIVITY_MODE_VALUES.has(String(value || "").trim().toLowerCase());

  const explicitType = typeof activity.activity_type === "string" ? activity.activity_type.trim() : "";
  if (explicitType && !isInternalMode(explicitType)) {
    return explicitType;
  }

  const displayCategory = typeof activity.display_category === "string" ? activity.display_category.trim() : "";
  if (displayCategory && !isInternalMode(displayCategory) && displayCategory !== "Interactive Activity") {
    return displayCategory;
  }

  const rawMode = String(activity.activity_mode || "").trim().toLowerCase();
  if (ACTIVITY_MODE_TO_LABEL[rawMode]) {
    return ACTIVITY_MODE_TO_LABEL[rawMode];
  }

  const rendererType = detectActivityRendererType(activity);
  if (ACTIVITY_MODE_TO_LABEL[rendererType]) {
    return ACTIVITY_MODE_TO_LABEL[rendererType];
  }

  if (displayCategory && !isInternalMode(displayCategory)) {
    return displayCategory;
  }

  return fallback;
}

