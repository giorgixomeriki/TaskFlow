import englishApi from './englishApi';

export const getGrammarTopics = async () => {
  const { data } = await englishApi.get('/grammar/topics');
  return data;
};

export const getGrammarLessons = async (params = {}) => {
  const { data } = await englishApi.get('/grammar/lessons', { params });
  return data;
};

export const getGrammarLessonDetail = async (slug) => {
  const { data } = await englishApi.get(`/grammar/lessons/${slug}`);
  return data;
};

export const startGrammarLesson = async (lessonId) => {
  const { data } = await englishApi.post(`/grammar/lessons/${lessonId}/start`);
  return data;
};

export const submitGrammarExercise = async (lessonId, exerciseIndex, answer) => {
  const { data } = await englishApi.post(`/grammar/lessons/${lessonId}/exercises`, { exerciseIndex, answer });
  return data;
};

export const completeGrammarLesson = async (lessonId) => {
  const { data } = await englishApi.post(`/grammar/lessons/${lessonId}/complete`);
  return data;
};
