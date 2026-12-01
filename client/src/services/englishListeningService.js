import englishApi from './englishApi';

export const getListeningTexts = async (params = {}) => {
  const { data } = await englishApi.get('/listening', { params });
  return data;
};

export const getListeningTextDetail = async (slug) => {
  const { data } = await englishApi.get(`/listening/${slug}`);
  return data;
};

export const submitListeningAttempt = async (textId, answers) => {
  const { data } = await englishApi.post(`/listening/${textId}/attempts`, { answers });
  return data;
};
