const RAW_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const API_BASE_URL = RAW_BASE_URL.endsWith('/api') ? RAW_BASE_URL : `${RAW_BASE_URL}/api`;

const getToken = () => {
  try {
    const rawAuthStorage = localStorage.getItem('auth-storage');
    const authStorage = rawAuthStorage ? JSON.parse(rawAuthStorage) : null;
    if (authStorage?.state?.token) return authStorage.state.token;
  } catch {
    // Ignore malformed persisted auth state.
  }
  return localStorage.getItem('token') || localStorage.getItem('access_token');
};

const apiRequest = async (endpoint, options = {}) => {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  let data = {};
  try {
    data = await response.json();
  } catch {
    // Successful empty responses are valid for completion requests.
  }

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('auth-storage');
      localStorage.removeItem('token');
      localStorage.removeItem('access_token');
      localStorage.removeItem('chat-storage');
      window.location.assign('/login');
      //window.location.assign('/');
    }
    const error = new Error(data.error || data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
};

const normalizeProgress = (response) => {
  const progress = response?.progress || response?.data || response || {};
  const completed = progress.completed_objective_ids || progress.completed_objectives || progress.completedObjectives || [];
  return {
    ...progress,
    completed_objective_ids: Array.isArray(completed)
      ? completed.map((item) => typeof item === 'object' ? item.id || item.objective_id : item)
      : [],
    completed_item_ids: Array.isArray(progress.completed_item_ids) ? progress.completed_item_ids : [],
  };
};

const findCompletionItem = (structure, skillId, itemId) => {
  const chapter = (structure?.chapters || structure?.skills || []).find(
    (entry) => (entry?.chapter_id || entry?.skill_id) === skillId,
  );
  if (!chapter) return null;
  const quizzes = [chapter.quiz, chapter.final_quiz].filter(Boolean);
  const objectiveItems = (chapter.objectives || []).flatMap((objective) => objective?.items || []);
  return [...objectiveItems, ...quizzes].find((item) => item?.item_id === itemId) || null;
};

const has = (record, key) => Object.prototype.hasOwnProperty.call(record || {}, key);

const answersFor = (item, submission) => {
  const questions = Array.isArray(item?.scenarios)
    ? item.scenarios
    : Array.isArray(item?.questions)
      ? item.questions
      : [item];
  const provided = submission?.answers || {};
  const selected = submission?.selectedOptions || submission?.selections || {};
  return questions.reduce((answers, question, index) => {
    const key = question?.question_id || question?.id || String(index);
    if (has(provided, key)) answers[key] = provided[key];
    else if (has(provided, String(index))) answers[key] = provided[String(index)];
    else if (has(selected, key)) answers[key] = selected[key];
    else if (has(selected, String(index))) answers[key] = selected[String(index)];
    else if (questions.length === 1 && submission?.selectedOption !== undefined) {
      answers[key] = submission.selectedOption;
    }
    return answers;
  }, {});
};

const completionEvidencePayload = (policy, item, submission, quizPayload) => {
  const data = submission && typeof submission === 'object' ? submission : {};
  if (policy === 'quiz_answers') {
    const answers = quizPayload?.answers ?? quizPayload?.quiz_answers;
    if (!answers || typeof answers !== 'object') throw new Error('Quiz answers are required to complete this item.');
    return { answers };
  }
  if (policy === 'content_read') {
    return { acknowledged: true };
  }
  if (policy === 'video_watch') {
    if (data.watched !== true) {
      throw new Error('Finish watching the video to complete this item.');
    }
    return { watched: true };
  }
  if (policy === 'multiple_choice' || policy === 'video_check' || policy === 'content_check') {
    const answers = policy === 'multiple_choice'
      ? answersFor(item, data)
      : (data.answers || quizPayload?.answers || {});
    if (!answers || typeof answers !== 'object' || Object.keys(answers).length === 0) {
      throw new Error('Answers are required to complete this item.');
    }
    return { answers };
  }
  if (policy === 'drag_drop') {
    const mode = String(item?.activity_mode || '').toLowerCase();
    if (mode === 'sequence_ordering' || Array.isArray(item?.correct_order)) {
      if (!Array.isArray(data.order) || data.order.length === 0) throw new Error('A completed sequence is required.');
      return { order: data.order };
    }
    if (Array.isArray(item?.pairs) || (Array.isArray(item?.statements) && item.statements.some((entry) => entry?.correct_meaning || entry?.correct_purpose))) {
      if (!data.matches || typeof data.matches !== 'object') throw new Error('Every matching response is required.');
      return { matches: data.matches };
    }
    if (!data.placements || typeof data.placements !== 'object') throw new Error('Every drag-and-drop placement is required.');
    return { placements: data.placements };
  }
  if (policy === 'interactive') {
    const mode = String(item?.activity_mode || '').toLowerCase();
    const isHtml = (
      mode === 'interactive_html'
      || String(item?.rendering_method || '').toLowerCase() === 'html'
      || /\.html(?:[?#].*)?$/i.test(String(item?.content_path || '').trim())
    );
    if (isHtml) {
      return { completed: data.completed ?? true, source: data.source || 'html_activity' };
    }
    if (mode === 'body_map_sensation') {
      return { body_parts: data.body_parts || [], sensations: data.sensations || [] };
    }
    if (
      mode === 'strategy_selection'
      || (mode !== 'interdependence_meal' && Array.isArray(item?.strategies))
    ) {
      return { selected_strategies: data.selected_strategies || data.selectedStrategies || [] };
    }
    if (mode === 'interdependence_meal') return { roles: data.roles || [] };
    if (mode === 'interactive_dialogue') return { selections: data.selections || {} };
    if (mode === 'naikan_practice') return { answers: data.answers || {} };
    if (mode === 'interactive_html') {
      return { completed: data.completed ?? true, source: data.source || 'h5p_xapi' };
    }
    if (Array.isArray(item?.prompts) && item.prompts.length > 0) {
      return { responses: data.responses || {} };
    }
  }
  throw new Error('This item has no supported completion evidence schema.');
};

const getProgress = async (skillId) => {
  if (!skillId) throw new Error('skillId is required.');
  return normalizeProgress(await apiRequest(`/progress/${encodeURIComponent(skillId)}`));
};

const getSkillProgress = getProgress;
const getProgressStructure = () => apiRequest('/progress/structure');
const getOverallProgress = () => apiRequest('/progress');

const getAllSkillProgress = async (skillIds = []) => {
  if (!Array.isArray(skillIds) || skillIds.length === 0) return {};
  const results = await Promise.all(skillIds.map(async (skillId) => {
    try {
      return { skillId, progress: await getProgress(skillId) };
    } catch (error) {
      console.error(`Could not load progress for skill "${skillId}":`, error);
      return { skillId, progress: null };
    }
  }));
  return results.reduce((result, item) => {
    if (item.progress) result[item.skillId] = item.progress;
    return result;
  }, {});
};

const completeItem = async (
  skillId,
  itemId,
  itemType,
  source = 'skills_page',
  quizPayload,
  reflectionPayload,
  completionOptions = {},
) => {
  const normalizedSkillId = typeof skillId === 'object'
    ? skillId?.skill_id || skillId?.chapter_id || skillId?.id
    : skillId;
  const normalizedItemId = typeof itemId === 'object'
    ? itemId?.item_id || itemId?.activity_id || itemId?.video_id || itemId?.quiz_id || itemId?.id
    : itemId;
  if (!normalizedSkillId) throw new Error('skillId is required.');
  if (!normalizedItemId) throw new Error('itemId is required.');
  const skillKey = String(normalizedSkillId).trim();
  const itemKey = String(normalizedItemId).trim();
  let completionItem = completionOptions?.completionItem;
  if (!completionItem?.completion_policy) {
    const structure = await getProgressStructure();
    completionItem = findCompletionItem(structure, skillKey, itemKey);
  }
  if (!completionItem?.completion_policy) {
    throw new Error('The server has not assigned a completion evidence policy to this item.');
  }
  const hasVideoCheckQuestions = Array.isArray(completionItem?.completion_check?.questions)
    ? completionItem.completion_check.questions.length > 0
    : Array.isArray(completionItem?.questions) && completionItem.questions.length > 0;
  const policy = (
    completionItem.completion_policy === 'video_check'
    && !hasVideoCheckQuestions
    && completionOptions?.completionEvidencePayload?.watched === true
  )
    ? 'video_watch'
    : completionItem.completion_policy;
  const evidence = policy === 'reflection_receipt'
    ? null
    : {
        version: completionItem.completion_evidence_version || 1,
        kind: policy,
        payload: completionEvidencePayload(
          policy,
          completionItem,
          completionOptions?.completionEvidencePayload || quizPayload,
          quizPayload,
        ),
      };
  const extra = {};
  if (evidence) extra.completion_evidence = evidence;
  if (policy === 'reflection_receipt' && reflectionPayload && typeof reflectionPayload === 'object') {
    if (typeof reflectionPayload.reflection_text === 'string' && reflectionPayload.reflection_text.trim()) {
      extra.reflection_text = reflectionPayload.reflection_text.trim();
    }
    if (Array.isArray(reflectionPayload.reflection_responses) && reflectionPayload.reflection_responses.length > 0) {
      extra.reflection_responses = reflectionPayload.reflection_responses;
    }
    if (
      typeof reflectionPayload.assessment_interaction_id === 'string'
      && reflectionPayload.assessment_interaction_id.trim()
    ) {
      extra.assessment_interaction_id = reflectionPayload.assessment_interaction_id.trim();
    }
    if (reflectionPayload.reattempt === true) {
      extra.reattempt = true;
    }
  }
  if (completionOptions?.reattempt === true) {
    extra.reattempt = true;
  }
  const body = {
    skill_id: skillKey,
    item_id: itemKey,
    source,
    ...(itemType ? { item_type: String(itemType).trim().toLowerCase() } : {}),
    ...(
      typeof completionOptions?.objectiveId === 'string' && completionOptions.objectiveId.trim()
        ? { objective_id: completionOptions.objectiveId.trim() }
        : typeof completionOptions?.objective_id === 'string' && completionOptions.objective_id.trim()
          ? { objective_id: completionOptions.objective_id.trim() }
          : {}
    ),
    ...extra,
  };
  return apiRequest('/progress/item-complete', {
    method: 'POST',
    body: JSON.stringify(body),
  });
};

const completeObjective = (skillId, objectiveId, completionContext = {}) => {
  if (!skillId) throw new Error('skillId is required.');
  if (!objectiveId) throw new Error('objectiveId is required.');
  return apiRequest(`/objectives/${encodeURIComponent(objectiveId)}/complete`, {
    method: 'POST',
    body: JSON.stringify({ skill_id: skillId, ...completionContext }),
  });
};

const isObjectiveCompleted = (progress, objectiveId) =>
  Array.isArray(progress?.completed_objective_ids) && progress.completed_objective_ids.includes(objectiveId);

const calculateSkillPercentage = (progress, totalObjectives) => {
  if (!progress || !totalObjectives) return 0;
  const completed = Array.isArray(progress.completed_objective_ids) ? progress.completed_objective_ids.length : 0;
  return Math.min(100, Math.round((completed / totalObjectives) * 100));
};

const progressApi = {
  getProgress, getSkillProgress, getProgressStructure, getOverallProgress,
  getAllSkillProgress, completeItem,
  completeObjective,
  isObjectiveCompleted, calculateSkillPercentage,
};

export default progressApi;
export {
  getProgress, getSkillProgress, getProgressStructure, getOverallProgress,
  getAllSkillProgress, completeItem,
  completeObjective,
  isObjectiveCompleted, calculateSkillPercentage,
};
