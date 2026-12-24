import englishApi from './englishApi';

export const getLearnHome = async (minutes) => {
  const { data } = await englishApi.get('/learn/home', { params: minutes ? { minutes } : {} });
  return data;
};

// Returns the unfinished session if there is one, unless `replace` is true.
export const startLearnSession = async ({ mode = 'Mission', minutes = 30, replace = false } = {}) => {
  const { data } = await englishApi.post('/learn/sessions', { mode, minutes, replace });
  return data;
};

export const getLearnSession = async (id) => {
  const { data } = await englishApi.get(`/learn/sessions/${id}`);
  return data;
};

// Safe to repeat: an already saved step returns its first result.
export const answerLearnItem = async (sessionId, itemId, { answer = null, skip = false, responseTimeMilliseconds = null }) => {
  const { data } = await englishApi.post(`/learn/sessions/${sessionId}/items/${itemId}/answer`, { answer, skip, responseTimeMilliseconds });
  return data;
};

export const completeLearnSession = async (id) => {
  const { data } = await englishApi.post(`/learn/sessions/${id}/complete`);
  return data;
};

export const getMistakes = async () => {
  const { data } = await englishApi.get('/learn/mistakes');
  return data;
};

/** The server's own explanation for a 4xx, otherwise the given fallback. */
export const messageFrom = (err, fallback) =>
  (err.response?.status >= 400 && err.response.status < 500 && err.response.data?.detail) || fallback;
