import learningApi from './learningApi';

export const getSkills = async () => {
  const { data } = await learningApi.get('/skills');
  return data;
};

export const startPractice = async ({ topicId, difficulty, questionCount }) => {
  const { data } = await learningApi.post('/practice/start', { topicId, difficulty: difficulty || null, questionCount });
  return data;
};

export const submitPracticeAnswer = async (sessionId, { questionId, selectedOptionIndex, responseText }) => {
  const { data } = await learningApi.post(`/practice/sessions/${sessionId}/answers`, {
    questionId,
    selectedOptionIndex: selectedOptionIndex ?? null,
    responseText: responseText ?? null,
  });
  return data;
};

export const completePracticeSession = async (sessionId) => {
  const { data } = await learningApi.post(`/practice/sessions/${sessionId}/complete`);
  return data;
};

export const getProgress = async () => {
  const { data } = await learningApi.get('/progress');
  return data;
};

export const getAiStatus = async () => {
  const { data } = await learningApi.get('/ai/status');
  return data;
};

export const generateQuestions = async ({ topicId, difficulty, count }) => {
  const { data } = await learningApi.post('/ai/generate-questions', { topicId, difficulty, count });
  return data;
};
