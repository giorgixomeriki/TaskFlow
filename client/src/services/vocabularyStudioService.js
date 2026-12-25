import englishApi from './englishApi';

const data = (promise) => promise.then((r) => r.data);

/** Names used in the page address and in the API's query, so a filtered list can be linked to as it is. */
export const FILTER_KEYS = ['search', 'level', 'type', 'topic', 'state', 'flag', 'field', 'collection', 'status', 'stage'];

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
    field: params.get('field'), collectionId: params.get('collection'), statuses: list('status'), stages: list('stage'),
  };
}

export const browseLibrary = (filterKey, { page, pageSize, around, signal }) => {
  const params = new URLSearchParams(filterKey);
  params.set('pageSize', pageSize);
  if (around) params.set('around', around); else params.set('page', page);
  return data(englishApi.get('/vocabulary/library', { params, signal }));
};
/** The API changes at most this many words at once; the library has fewer. */
export const MAX_WORDS = 10000;
export const MAX_COLLECTION = 2000;
export const getLibraryIds = (params, take = MAX_WORDS) => {
  const query = filterParams(params);
  query.set('take', take);
  return data(englishApi.get('/vocabulary/library/ids', { params: query }));
};
export const getLibraryWord = (id) => data(englishApi.get(`/vocabulary/library/${id}`));
export const getStudio = () => data(englishApi.get('/vocabulary/studio'));
export const getWordStats = () => data(englishApi.get('/vocabulary/stats'));

export const getLibraryItems = (wordIds) => data(englishApi.post('/vocabulary/library/items', { wordIds }));

/**
 * Changes only the parts that are given. `before` in the answer, sent back, is the undo.
 * @param {{id: string, status?: string, inMyWords?: boolean, isPaused?: boolean}[]} words
 */
export const setWordStates = (words) => data(englishApi.put('/vocabulary/library/states', { words }));
export const saveWord = (id, on) => englishApi[on ? 'put' : 'delete'](`/vocabulary/library/${id}/marks/Saved`);
export const studyWords = (wordIds) => data(englishApi.post('/vocabulary/my-words', { wordIds }));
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
