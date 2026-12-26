import englishApi from './englishApi';

const get = (path, params) => englishApi.get(`/grammar${path}`, { params }).then(({ data }) => data);

// ---- The earlier reading lessons, still used by the daily session ----
export const getGrammarLessonDetail = (slug) => get(`/lessons/${slug}`);
export const startGrammarLesson = async (lessonId) => (await englishApi.post(`/grammar/lessons/${lessonId}/start`)).data;
export const submitGrammarExercise = async (lessonId, exerciseIndex, answer) => (await englishApi.post(`/grammar/lessons/${lessonId}/exercises`, { exerciseIndex, answer })).data;
export const completeGrammarLesson = async (lessonId) => (await englishApi.post(`/grammar/lessons/${lessonId}/complete`)).data;

// ---- Grammar Studio ----
export const getGrammarStudio = () => get('/studio');
export const getGrammarGuide = (slug) => get(`/studio/topics/${slug}`);
export const getGrammarComparisons = () => get('/studio/comparisons');
export const setGrammarStatus = (slug, status) => englishApi.put(`/grammar/studio/topics/${slug}/status`, { status });
export const getGrammarPlan = (from, to) => get('/studio/plan', { from, to });
/** Without `from` it is added, without `to` taken off, and with the same day only its length changes. */
export const changeGrammarPlan = ({ slug, from = null, to = null, minutes }) => englishApi.put('/grammar/studio/plan', { slug, from, to, minutes });
export const chooseGrammarTopic = async (date, minutes) => (await englishApi.post(`/grammar/studio/plan/${date}/choose`, { minutes })).data;
/** The topic with its exercises and answers, to keep on the device. */
export const getOfflineTopic = (slug) => get(`/studio/topics/${slug}/offline`);
export const sendGrammarAnswers = async (body) => (await englishApi.post('/grammar/studio/sync', body)).data;
