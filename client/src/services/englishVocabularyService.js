import englishApi from './englishApi';

export const getVocabularyProgress = async () => {
  const { data } = await englishApi.get('/vocabulary/progress');
  return data;
};

export const getVocabularyTopics = async () => {
  const { data } = await englishApi.get('/vocabulary/topics');
  return data;
};

export const addWordToDeck = async (wordId) => {
  const { data } = await englishApi.post(`/vocabulary/${wordId}/learn`);
  return data;
};

export const lookupVocabularyWord = async (word) => {
  const res = await englishApi.get('/vocabulary/lookup', { params: { word } });
  return res.status === 204 ? null : res.data;
};

export const getEnglishProgress = async () => {
  const { data } = await englishApi.get('/progress/english');
  return data;
};
