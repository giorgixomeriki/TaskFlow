import englishApi from './englishApi';

const data = (promise) => promise.then((r) => r.data);

/** Names used in the page address and in the API's query, so a filtered list can be linked to as it is. */
export const FILTER_KEYS = ['search', 'level', 'type', 'topic', 'state', 'flag', 'field', 'collection'];

/** @param {URLSearchParams} params */
export function filterParams(params) {
  const result = new URLSearchParams();
  [...FILTER_KEYS, 'sort'].forEach((key) => params.getAll(key).forEach((value) => value && result.append(key, value)));
  return result;
}

/** The same filter as the JSON body that /practice expects. */
export function filterBody(params) {
  const list = (key) => (params.getAll(key).length ? params.getAll(key) : null);
  return {
    search: params.get('search'), levels: list('level'), types: list('type'), topics: list('topic'), states: list('state'), flags: list('flag'),
    field: params.get('field'), collectionId: params.get('collection'),
  };
}

export const browseLibrary = (filterKey, { page, pageSize, around, signal }) => {
  const params = new URLSearchParams(filterKey);
  params.set('pageSize', pageSize);
  if (around) params.set('around', around); else params.set('page', page);
  return data(englishApi.get('/vocabulary/library', { params, signal }));
};
export const getLibraryIds = (params, take = 500) => {
  const query = filterParams(params);
  query.set('take', take);
  return data(englishApi.get('/vocabulary/library/ids', { params: query }));
};
export const getLibraryWord = (id) => data(englishApi.get(`/vocabulary/library/${id}`));
export const getStudio = () => data(englishApi.get('/vocabulary/studio'));
export const getWordStats = () => data(englishApi.get('/vocabulary/stats'));

/** @param {'Saved'|'Difficult'} mark */
export const markWord = (id, mark, on) => englishApi[on ? 'put' : 'delete'](`/vocabulary/library/${id}/marks/${mark}`);
export const studyWords = (wordIds) => data(englishApi.post('/vocabulary/my-words', { wordIds }));
export const pauseWord = (userVocabularyId, paused) => data(englishApi.post(`/vocabulary/deck/${userVocabularyId}/${paused ? 'suspend' : 'resume'}`));
export const removeFromMyWords = (userVocabularyId) => englishApi.delete(`/vocabulary/deck/${userVocabularyId}`);
export const saveNote = (userVocabularyId, note) => data(englishApi.put(`/vocabulary/deck/${userVocabularyId}/note`, { note }));

export const pickPracticeWords = (body) => data(englishApi.post('/vocabulary/practice', body));
export const answerWord = (id, answer) => data(englishApi.post(`/vocabulary/library/${id}/answers`, answer));

export const createCollection = (name, wordIds = []) => data(englishApi.post('/vocabulary/collections', { name, wordIds }));
export const renameCollection = (id, name) => englishApi.put(`/vocabulary/collections/${id}`, { name });
export const deleteCollection = (id) => englishApi.delete(`/vocabulary/collections/${id}`);
export const orderCollections = (collectionIds) => englishApi.put('/vocabulary/collections/order', { collectionIds });
export const changeCollectionWords = (id, wordIds, remove = false) =>
  data(englishApi.post(`/vocabulary/collections/${id}/words${remove ? '/remove' : ''}`, { wordIds }));

export const saveOwnWord = (id, word) => data(id ? englishApi.put(`/vocabulary/own-words/${id}`, word) : englishApi.post('/vocabulary/own-words', word));
export const removeOwnWord = (id) => englishApi.delete(`/vocabulary/own-words/${id}`);
