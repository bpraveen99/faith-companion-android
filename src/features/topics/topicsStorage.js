/**
 * Local user state for Bible Topics & Promises:
 * - Saved / bookmarked topic IDs (`savedTopicIds`)
 * - Private reflection prompt answers (`reflections["topicId:promptId"]`)
 */

const STORAGE_KEY = 'fc_topics_user_state_v1';

const DEFAULT_STATE = {
  savedTopicIds: [],
  reflections: {},
};

const readState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { savedTopicIds: [], reflections: {} };
    const parsed = JSON.parse(raw);
    return {
      savedTopicIds: Array.isArray(parsed?.savedTopicIds) ? parsed.savedTopicIds : [],
      reflections: parsed?.reflections && typeof parsed.reflections === 'object' ? parsed.reflections : {},
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
};

const writeState = (state) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota failure
  }
};

export const getSavedTopicIds = () => readState().savedTopicIds;

export const isTopicSaved = (topicId) => {
  if (!topicId) return false;
  return readState().savedTopicIds.includes(topicId);
};

export const toggleSavedTopic = (topicId) => {
  if (!topicId) return { saved: false, savedTopicIds: getSavedTopicIds() };
  const state = readState();
  const exists = state.savedTopicIds.includes(topicId);
  const nextIds = exists
    ? state.savedTopicIds.filter((id) => id !== topicId)
    : [topicId, ...state.savedTopicIds];
  writeState({ ...state, savedTopicIds: nextIds });
  return { saved: !exists, savedTopicIds: nextIds };
};

export const getReflectionAnswer = (topicId, promptId) => {
  if (!topicId || !promptId) return '';
  const entry = readState().reflections[`${topicId}:${promptId}`];
  return typeof entry === 'string' ? entry : entry?.text || '';
};

export const getTopicReflections = (topicId) => {
  if (!topicId) return {};
  const { reflections } = readState();
  const prefix = `${topicId}:`;
  const result = {};
  for (const [k, v] of Object.entries(reflections)) {
    if (k.startsWith(prefix)) {
      const promptId = k.slice(prefix.length);
      result[promptId] = typeof v === 'string' ? v : v?.text || '';
    }
  }
  return result;
};

export const saveReflectionAnswer = (topicId, promptId, text) => {
  if (!topicId || !promptId) return;
  const state = readState();
  const key = `${topicId}:${promptId}`;
  const value = String(text || '');
  const nextReflections = { ...state.reflections };
  if (!value.trim()) {
    delete nextReflections[key];
  } else {
    nextReflections[key] = { text: value, updatedAt: Date.now() };
  }
  writeState({ ...state, reflections: nextReflections });
};
