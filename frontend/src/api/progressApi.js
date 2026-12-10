const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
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

const completeItem = (skillId, itemId, itemType, source = 'skills_page', quizPayload, reflectionPayload) => {
  const normalizedSkillId = typeof skillId === 'object'
    ? skillId?.skill_id || skillId?.chapter_id || skillId?.id
    : skillId;
  const normalizedItemId = typeof itemId === 'object'
    ? itemId?.item_id || itemId?.activity_id || itemId?.video_id || itemId?.quiz_id || itemId?.id
    : itemId;
  if (!normalizedSkillId) throw new Error('skillId is required.');
  if (!normalizedItemId) throw new Error('itemId is required.');
  const extra = {};
  if (quizPayload !== undefined && quizPayload !== null) {
    if (typeof quizPayload === 'object') {
      if (quizPayload.answers !== undefined) extra.answers = quizPayload.answers;
      else if (quizPayload.quiz_answers !== undefined) extra.answers = quizPayload.quiz_answers;
      const inlineReflection = quizPayload.reflection_text ?? quizPayload.reflection;
      if (typeof inlineReflection === 'string' && inlineReflection.trim()) {
        extra.reflection_text = inlineReflection.trim();
      }
    } else {
      extra.quiz_score = quizPayload;
    }
  }
  if (reflectionPayload && typeof reflectionPayload === 'object') {
    if (typeof reflectionPayload.reflection_text === 'string' && reflectionPayload.reflection_text.trim()) {
      extra.reflection_text = reflectionPayload.reflection_text.trim();
    }
    if (Array.isArray(reflectionPayload.reflection_responses) && reflectionPayload.reflection_responses.length > 0) {
      extra.reflection_responses = reflectionPayload.reflection_responses;
    }
  }
  const body = {
    skill_id: String(normalizedSkillId).trim(),
    item_id: String(normalizedItemId).trim(),
    source,
    ...(itemType ? { item_type: String(itemType).trim().toLowerCase() } : {}),
    ...extra,
  };
  console.info('[progressApi.completeItem] request', body);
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
