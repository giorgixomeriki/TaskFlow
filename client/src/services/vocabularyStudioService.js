import { EN_TOKEN_KEY } from '../constants';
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
const setWordStates = (words) => data(englishApi.put('/vocabulary/library/states', { words }));
const statesOf = (changes) => changes.map(({ isSaved, ...state }) => state).filter((state) => Object.keys(state).length > 1);

/** Saves what words should be. Bookmarks have their own address and go first, so the answer about the rest includes them. */
export async function saveWordChanges(changes) {
  for (const { id, isSaved } of changes.filter((c) => c.isSaved !== undefined)) await englishApi[isSaved ? 'put' : 'delete'](`/vocabulary/library/${id}/marks/Saved`);
  const states = statesOf(changes);
  return states.length ? setWordStates(states) : { items: {}, before: [] };
}

/** While the page closes, only this kind of request is let through, and only up to 64 KB. */
export function sendWordChangesOnLeave(changes) {
  const body = JSON.stringify({ words: statesOf(changes) });
  const token = localStorage.getItem(EN_TOKEN_KEY);
  if (!token || body.length > 60000 || body.length < 15) return;
  fetch('/api/v1/vocabulary/library/states', { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body }).catch(() => {});
}
/** Adding a word twice does no harm. The API refuses when a change still being saved adds the same word at that moment; by then it is there. */
export const studyWords = (wordIds) => {
  const add = () => data(englishApi.post('/vocabulary/my-words', { wordIds }));
  return add().catch((err) => { if (err.response?.status === 409) return add(); throw err; });
};
export const saveNote = (userVocabularyId, note) => data(englishApi.put(`/vocabulary/deck/${userVocabularyId}/note`, { note }));

export const pickPracticeWords = (body) => data(englishApi.post('/vocabulary/practice', body));
/** @param {{minutes: number, newPerDay: number, filter?: object, missedIds?: string[]}} body */
export const planDay = (body) => data(englishApi.post('/vocabulary/practice/day', body));
export const getFamilies = () => data(englishApi.get('/vocabulary/families'));
export const getComparisons = () => data(englishApi.get('/vocabulary/comparisons'));
export const getWordStories = () => data(englishApi.get('/vocabulary/word-stories'));
export const answerWord = (id, answer) => data(englishApi.post(`/vocabulary/library/${id}/answers`, answer));

/** Words the API plans, moves or takes off at once. */
export const MAX_PLANNED = 1000;
export const getPlanDay = (date) => data(englishApi.get(`/vocabulary/planner/${date ?? 'today'}`));
export const getPlanRange = (from, to) => data(englishApi.get('/vocabulary/planner', { params: { from, to } }));
/** @param {{id: string, from?: string, to?: string}[]} changes no `from`: add, no `to`: take off, both: move. The answer's `undo`, sent the same way, takes it back. */
export const changePlan = (changes) => data(englishApi.put('/vocabulary/planner/words', { changes }));
export const choosePlanWords = (date) => data(englishApi.post(`/vocabulary/planner/${date}/choose`));
export const preparePlan = () => data(englishApi.post('/vocabulary/planner/prepare'));
export const savePlanSettings = (settings) => englishApi.put('/vocabulary/planner/settings', settings);
export const markPlanStudied = (wordIds) => englishApi.post('/vocabulary/planner/studied', { wordIds });

/** One day with everything its exercises need, to keep on the device. */
export const getOfflineDay = (date) => data(englishApi.get(`/vocabulary/planner/${date}/offline`));
/** Words studied in the week of that day, with some from the weeks before. */
export const getWeekExam = (date) => data(englishApi.get(`/vocabulary/planner/${date}/week-exam`));
/** Safe to send again: each record counts once. */
export const sendOfflineRecords = (body) => data(englishApi.post('/vocabulary/planner/sync', body));

export const createCollection = (name, wordIds = []) => data(englishApi.post('/vocabulary/collections', { name, wordIds }));
export const renameCollection = (id, name) => englishApi.put(`/vocabulary/collections/${id}`, { name });
export const deleteCollection = (id) => englishApi.delete(`/vocabulary/collections/${id}`);
export const orderCollections = (collectionIds) => englishApi.put('/vocabulary/collections/order', { collectionIds });
export const changeCollectionWords = (id, wordIds, remove = false) =>
  data(englishApi.post(`/vocabulary/collections/${id}/words${remove ? '/remove' : ''}`, { wordIds }));

export const saveOwnWord = (id, word) => data(id ? englishApi.put(`/vocabulary/own-words/${id}`, word) : englishApi.post('/vocabulary/own-words', word));
export const removeOwnWord = (id) => englishApi.delete(`/vocabulary/own-words/${id}`);
