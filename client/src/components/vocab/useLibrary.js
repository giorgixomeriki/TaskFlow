import { useCallback, useEffect, useRef, useState } from 'react';
import { browseLibrary } from '../../services/vocabularyStudioService';
import wordChanges from './wordChanges';

export const PAGE_SIZE = 50;

/**
 * The filtered library as one long list, of which only the pages on screen are
 * fetched. A new filter keeps the old words visible until the answer arrives.
 */
export default function useLibrary(filterKey, around) {
  const [list, setList] = useState({ key: null, pages: {}, total: 0, facets: null, didYouMean: null });
  const [error, setError] = useState(false);
  const loading = useRef({ key: null, pages: new Set(), abort: null });
  const latest = useRef(list);
  latest.current = list;

  const load = useCallback(async (key, page, target) => {
    const job = loading.current;
    if (job.key !== key || job.pages.has(page)) return;
    job.pages.add(page);
    const since = Date.now();
    try {
      const result = await browseLibrary(key, { page, pageSize: PAGE_SIZE, around: target, signal: job.abort.signal });
      job.pages.add(result.page);
      setError(false);
      setList((old) => ({
        key,
        pages: { ...(old.key === key ? old.pages : {}), [result.page]: result.items.map((item) => wordChanges.withPending(item, since)) },
        total: result.totalCount, facets: result.facets, didYouMean: result.didYouMean,
        startIndex: old.key === key ? old.startIndex : result.aroundIndex,
      }));
    } catch (err) {
      job.pages.delete(page);
      if (err.code !== 'ERR_CANCELED') setError(true);
    }
  }, []);

  const start = useCallback((target) => {
    loading.current.abort?.abort();
    loading.current = { key: filterKey, pages: new Set(), abort: new AbortController() };
    load(filterKey, 1, target);
  }, [filterKey, load]);

  const firstTarget = useRef(around); // only a link opened from outside needs the list moved to its word
  useEffect(() => {
    start(firstTarget.current);
    firstTarget.current = null;
    return () => loading.current.abort?.abort();
  }, [start]);

  const showRange = useCallback((from, to) => {
    if (latest.current.key !== filterKey) return;
    for (let page = Math.floor(from / PAGE_SIZE) + 1; page <= Math.floor(Math.max(from, to - 1) / PAGE_SIZE) + 1; page += 1) {
      if (!latest.current.pages[page]) load(filterKey, page);
    }
  }, [filterKey, load]);

  const itemAt = useCallback((index) => list.pages[Math.floor(index / PAGE_SIZE) + 1]?.[index % PAGE_SIZE], [list.pages]);

  const indexOf = useCallback((id) => {
    for (const [page, items] of Object.entries(list.pages)) {
      const i = items.findIndex((item) => item.id === id);
      if (i >= 0) return (page - 1) * PAGE_SIZE + i;
    }
    return -1;
  }, [list.pages]);

  /** Shows a change at once and in place: a word that no longer fits the filter stays until the list is reloaded, so nothing jumps. */
  const patch = useCallback((byId, change) => setList((old) => ({
    ...old,
    pages: Object.fromEntries(Object.entries(old.pages).map(([page, items]) => [page, items.map((item) => (byId.has(item.id) ? { ...item, ...change(item, byId.get(item.id)) } : item))])),
  })), []);

  /** After a large change: the pages around a row again, without moving the list. */
  const renew = useCallback((index) => {
    loading.current.abort?.abort();
    loading.current = { key: filterKey, pages: new Set(), abort: new AbortController() };
    const page = Math.floor(index / PAGE_SIZE) + 1;
    const near = [page - 1, page, page + 1].filter((p) => p >= 1);
    setList((old) => ({ ...old, pages: Object.fromEntries(Object.entries(old.pages).filter(([p]) => near.includes(Number(p)))) }));
    near.forEach((p) => load(filterKey, p));
  }, [filterKey, load]);

  /** The counts beside the filters, without touching the words. */
  const recount = useCallback(() => {
    browseLibrary(filterKey, { page: 1, pageSize: 1 }).then((r) => setList((old) => (old.key === filterKey ? { ...old, facets: r.facets } : old))).catch(() => {});
  }, [filterKey]);

  return { ...list, renew, recount, isStale: list.key !== filterKey, error, reload: start, showRange, itemAt, indexOf, patch };
}
