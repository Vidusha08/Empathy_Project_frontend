const HIDDEN_CONTENT_ITEM_IDS = new Set([
  // Skill 1 (grounding & tracking hidden on Content Page)
  "activity_01_04",
  "activity_01_07_tracking",

  // Skill 2
  "reflection_02_01",

  // Skill 3
  "content_03_01",
  "content_03_02",
  "content_03_03",
  "content_03_04",
  "content_03_05",
  "content_03_06",
  "video_03_01",
  "video_03_02",
  "video_03_03",
  "video_03_04",
  "video_03_05",
  "video_03_06",
  "reflection_03_01",
  "reflection_03_02",
  "reflection_03_05",
  "quiz_03_01",
  "quiz_03_02",
  "quiz_03_03",

  // Skill 4
  "content_04_01",
  "content_04_02",
  "content_04_03",
  "content_04_04",
  "content_04_05",
  "content_04_06",
  "content_04_07",
  "video_04_02",
  "video_04_03",
  "video_04_04",
  "video_04_05",
  "video_04_06",
  "video_04_07",
  "reflection_04_01",
  "reflection_04_02",
  "reflection_04_05",

  // Skill 5
  "content_05_01",
  "content_05_02",
  "content_05_03",
  "content_05_04",
  "content_05_05",
  "video_05_01",
  "video_05_02",
  "video_05_03",
  "video_05_04",
  "video_05_05",
  "reflection_05_01",
  "reflection_05_02",
  "reflection_05_03",
  "reflection_05_04",

  // Skill 6
  "content_06_01",
  "content_06_02",
  "content_06_03",
  "content_06_04",
  "content_06_05",
  "content_06_06",
  "video_06_01",
  "video_06_02",
  "video_06_03",
  "video_06_04",
  "video_06_05",
  "video_06_06",
  "reflection_06_01",
  "reflection_06_02",
  "reflection_06_05",
]);

const HIDDEN_QUIZ_QUESTION_IDS = new Set([
  // Skill 5
  "q_05_01_01",

  // Skill 6
  "q_06_01_01",
  "q_06_02_01",
]);

const HIDDEN_CONTENT_CATEGORIES = new Set([
  "reflection",
  "grounding_practice",
  "tracking",
]);

const itemIdOf = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id ||
      item?.activity_id ||
      item?.video_id ||
      item?.quiz_id ||
      item?.id ||
      item?.activityId ||
      item?.videoId ||
      item?.quizId ||
      "";

const questionIdOf = (question) =>
  question?.question_id || question?.questionId || question?.id || "";

export function isHiddenContentItem(item) {
  const id = itemIdOf(item);
  if (id === "reflection_02_05") {
    return false;
  }
  if (item && typeof item === "object") {
    const category = String(item.category || item.item_type || item.type || "").toLowerCase();
    if (HIDDEN_CONTENT_CATEGORIES.has(category)) {
      return true;
    }
  }
  return Boolean(id && HIDDEN_CONTENT_ITEM_IDS.has(id));
}

export function isHiddenQuizQuestion(question) {
  const id = questionIdOf(question);
  return Boolean(id && HIDDEN_QUIZ_QUESTION_IDS.has(id));
}

export function filterQuizItem(item) {
  if (!item || typeof item !== "object") return item;
  if (isHiddenContentItem(item)) return null;
  if (!Array.isArray(item.questions)) return item;

  const filteredQuestions = item.questions.filter((q) => !isHiddenQuizQuestion(q));
  if (filteredQuestions.length === 0) {
    return null;
  }
  return {
    ...item,
    questions: filteredQuestions,
  };
}

const playableVideoUrlOf = (item) => {
  const url = typeof item?.url === "string" ? item.url.trim() : "";
  return url && (/^(https?:|blob:|data:)/i.test(url) || url.startsWith("/")) ? url : "";
};

function filterSkill01Objective(objective) {
  if (!objective || typeof objective !== "object") return objective;
  const next = { ...objective };

  if (Array.isArray(next.videos)) {
    next.videos = next.videos.filter((video) => Boolean(playableVideoUrlOf(video)));
  }

  for (const key of ["items", "learning_items"]) {
    if (Array.isArray(next[key])) {
      next[key] = next[key].filter((item) => {
        const type = String(item?.item_type || item?.type || "").toLowerCase();
        if (type === "quiz" || type === "assessment") return false;
        if (type === "video" && !playableVideoUrlOf(item)) return false;
        return true;
      });
    }
  }

  next.quiz = null;
  next.required_items = Array.isArray(next.required_items)
    ? next.required_items.filter((id) => !String(id).startsWith("quiz_01_"))
    : next.required_items;

  return next;
}

function filterObjectiveItems(list) {
  if (!Array.isArray(list)) return list;
  const result = [];
  for (const item of list) {
    if (isHiddenContentItem(item)) continue;
    if (Array.isArray(item?.questions)) {
      const filteredQuiz = filterQuizItem(item);
      if (filteredQuiz) result.push(filteredQuiz);
      continue;
    }
    result.push(item);
  }
  return result;
}

function filterObjective(objective) {
  if (!objective || typeof objective !== "object") return objective;
  const next = { ...objective };

  for (const key of ["items", "learning_items", "learning_content", "activities", "videos"]) {
    if (Array.isArray(next[key])) {
      next[key] = filterObjectiveItems(next[key]);
    }
  }

  if (next.quiz && typeof next.quiz === "object") {
    next.quiz = filterQuizItem(next.quiz);
  }

  if (next.reflection && itemIdOf(next.reflection) !== "reflection_02_05") {
    next.reflection = null;
  }

  return next;
}

export function filterContentPageSkill(detail) {
  if (!detail || typeof detail !== "object") return detail;

  const skillId = detail?.skill?.skill_id || detail?.skill_id || detail?.chapter_id;
  if (skillId === "skill_07" || skillId === "skill_05") {
    return detail;
  }

  if (skillId === "skill_08") {
    const filterHiddenOnlyTarget = (obj) => {
      if (!obj || typeof obj !== "object") return obj;
      const next = { ...obj };
      for (const key of ["objectives", "learning_objectives", "learningObjectives", "goals", "learning_goals"]) {
        if (Array.isArray(next[key])) {
          next[key] = next[key].map((objective) => {
            if (!objective || typeof objective !== "object") return objective;
            const updated = { ...objective };
            for (const listKey of ["items", "learning_items", "learning_content", "activities", "videos"]) {
              if (Array.isArray(updated[listKey])) {
                updated[listKey] = updated[listKey].filter((item) => !HIDDEN_CONTENT_ITEM_IDS.has(itemIdOf(item)));
              }
            }
            if (Array.isArray(updated.required_items)) {
              updated.required_items = updated.required_items.filter((id) => !HIDDEN_CONTENT_ITEM_IDS.has(id));
            }
            return updated;
          });
        }
      }
      return next;
    };
    const filtered = filterHiddenOnlyTarget(detail);
    if (filtered.skill && typeof filtered.skill === "object") {
      filtered.skill = filterHiddenOnlyTarget(filtered.skill);
    }
    return filtered;
  }

  if (skillId === "skill_01") {
    const filterSkill01Target = (obj) => {
      if (!obj || typeof obj !== "object") return obj;
      const next = { ...obj, quiz: null, final_quiz: null, quizzes: [] };
      for (const key of ["objectives", "learning_objectives", "learningObjectives", "goals", "learning_goals"]) {
        if (Array.isArray(next[key])) {
          next[key] = next[key].map(filterSkill01Objective);
        }
      }
      return next;
    };
    const filtered = filterSkill01Target(detail);
    if (filtered.skill && typeof filtered.skill === "object") {
      filtered.skill = filterSkill01Target(filtered.skill);
    }
    return filtered;
  }

  const filterTarget = (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    const next = { ...obj };
    if ("reflection" in next) {
      next.reflection = null;
    }
    for (const key of ["objectives", "learning_objectives", "learningObjectives", "goals", "learning_goals"]) {
      if (Array.isArray(next[key])) {
        next[key] = next[key].map((objective) => filterObjective(objective));
      }
    }
    return next;
  };

  const filtered = filterTarget(detail);
  if (filtered.skill && typeof filtered.skill === "object") {
    filtered.skill = filterTarget(filtered.skill);
  }
  return filtered;
}
