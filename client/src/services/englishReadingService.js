import englishApi from './englishApi';

export const getReadingTexts = async (params = {}) => {
  const { data } = await englishApi.get('/reading', { params });
  return data;
};

export const getReadingTextDetail = async (slug) => {
  const { data } = await englishApi.get(`/reading/${slug}`);
  return data;
};

export const submitReadingAttempt = async (textId, answers, durationSeconds) => {
  const { data } = await englishApi.post(`/reading/${textId}/attempts`, { answers, durationSeconds });
  return data;
};

export const getReadingNote = async (textId) => {
  const { data } = await englishApi.get(`/reading/${textId}/notes`);
  return data;
};

export const saveReadingNote = async (textId, noteText) => {
  const { data } = await englishApi.put(`/reading/${textId}/notes`, { noteText });
  return data;
};
