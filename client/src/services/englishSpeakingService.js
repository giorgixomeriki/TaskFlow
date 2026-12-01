import englishApi from './englishApi';

export const getSpeakingPrompts = async (params = {}) => {
  const { data } = await englishApi.get('/speaking', { params });
  return data;
};

export const getSpeakingPromptDetail = async (slug) => {
  const { data } = await englishApi.get(`/speaking/${slug}`);
  return data;
};

export const submitSpeakingAttempt = async (promptId, notes) => {
  const { data } = await englishApi.post(`/speaking/${promptId}/attempts`, { notes });
  return data;
};
