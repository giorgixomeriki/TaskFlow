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

// ---- Listening Studio ----

const data = (promise) => promise.then((r) => r.data);

let library = null;
/** The same for everybody, so one request a visit is enough. */
export const getListeningLibrary = () => { library ??= data(englishApi.get('/listening/library')).catch((err) => { library = null; throw err; }); return library; };
export const getListeningStudio = () => data(englishApi.get('/listening/studio'));
export const getListeningLesson = (slug) => data(englishApi.get(`/listening/studio/lessons/${slug}`));
/** Safe to send again: each record counts once. */
export const sendListeningRecords = (body) => data(englishApi.post('/listening/studio/sync', body));
export const saveListeningSettings = (settings) => englishApi.put('/listening/studio/settings', settings);
/** @param {{replace?: string, isNew?: boolean}} [body] nothing: today's session, made now if there is none */
export const makeDailyListening = (body = {}) => data(englishApi.post('/listening/studio/daily', body));
export const getListeningPlan = (from, to) => data(englishApi.get('/listening/studio/plan', { params: { from, to } }));
/** @param {{id?: string, name: string, items: string[]}} collection */
export const saveListeningCollection = ({ id, name, items }) => data(id ? englishApi.put(`/listening/studio/collections/${id}`, { name, items }) : englishApi.post('/listening/studio/collections', { name, items }));
export const deleteListeningCollection = (id) => englishApi.delete(`/listening/studio/collections/${id}`);
