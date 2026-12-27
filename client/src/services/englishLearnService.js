import englishApi from './englishApi';

export const getLearnHome = async (minutes) => {
  const { data } = await englishApi.get('/learn/home', { params: minutes ? { minutes } : {} });
  return data;
};

// Returns the unfinished session if there is one, unless `replace` is true.
export const startLearnSession = async ({ mode = 'Mission', minutes = 60, replace = false, topicSlug, topicSlugs } = {}) => {
  const { data } = await englishApi.post('/learn/sessions', { mode, minutes, replace, topicSlug, topicSlugs });
  return data;
};

export const getLearnSession = async (id) => {
  const { data } = await englishApi.get(`/learn/sessions/${id}`);
  return data;
};

// Safe to repeat: an already saved step returns its first result.
export const answerLearnItem = async (sessionId, itemId, { answer = null, skip = false, confidence = null, responseTimeMilliseconds = null }) => {
  const { data } = await englishApi.post(`/learn/sessions/${sessionId}/items/${itemId}/answer`, { answer, skip, confidence, responseTimeMilliseconds });
  return data;
};

// After a hint the answer no longer counts as the learner's own.
export const getLearnHint = async (sessionId, itemId) => {
  const { data } = await englishApi.post(`/learn/sessions/${sessionId}/items/${itemId}/hint`);
  return data.hint;
};

export const disputeLearnItem = async (sessionId, itemId) => {
  const { data } = await englishApi.post(`/learn/sessions/${sessionId}/items/${itemId}/dispute`);
  return data;
};

export const getInsights = async () => {
  const { data } = await englishApi.get('/learn/insights');
  return data;
};

export const completeLearnSession = async (id) => {
  const { data } = await englishApi.post(`/learn/sessions/${id}/complete`);
  return data;
};

// The profile is saved as a whole, so everything else in it is sent back unchanged.
const changeProfile = async (changes) => {
  const { data: profile } = await englishApi.get('/profile');
  await englishApi.put('/profile', { ...profile, ...changes });
};
export const setDailyMinutes = (dailyGoalMinutes) => changeProfile({ dailyGoalMinutes });
export const setLevel = (currentEstimatedLevel) => changeProfile({ currentEstimatedLevel });

export const getMistakes = async () => {
  const { data } = await englishApi.get('/learn/mistakes');
  return data;
};

/** The server's own explanation for a 4xx, otherwise the given fallback. */
export const messageFrom = (err, fallback) =>
  (err.response?.status >= 400 && err.response.status < 500 && err.response.data?.detail) || fallback;
