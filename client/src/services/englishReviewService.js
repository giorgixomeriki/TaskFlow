import englishApi from './englishApi';

export const getReviewQueue = async () => {
  const { data } = await englishApi.get('/review/queue');
  return data;
};

export const startReviewSession = async (requestedSize) => {
  const { data } = await englishApi.post('/review/sessions', requestedSize ? { requestedSize } : {});
  return data;
};

export const getNextReviewItem = async (sessionId) => {
  const res = await englishApi.get(`/review/sessions/${sessionId}/next`);
  return res.status === 204 ? null : res.data;
};

export const submitReviewAnswer = async (sessionId, { userVocabularyId, responseText, rating, responseTimeMilliseconds }) => {
  const { data } = await englishApi.post(`/review/sessions/${sessionId}/answers`, {
    userVocabularyId,
    responseText: responseText ?? null,
    rating,
    responseTimeMilliseconds: responseTimeMilliseconds ?? null,
  });
  return data;
};

export const completeReviewSession = async (sessionId) => {
  const { data } = await englishApi.post(`/review/sessions/${sessionId}/complete`);
  return data;
};
