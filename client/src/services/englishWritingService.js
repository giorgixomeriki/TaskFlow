import englishApi from './englishApi';

export const getWritingPrompts = async (params = {}) => {
  const { data } = await englishApi.get('/writing', { params });
  return data;
};

export const getWritingPromptDetail = async (slug) => {
  const { data } = await englishApi.get(`/writing/${slug}`);
  return data;
};

export const submitWritingSubmission = async (promptId, text) => {
  const { data } = await englishApi.post(`/writing/${promptId}/submissions`, { text });
  return data;
};
