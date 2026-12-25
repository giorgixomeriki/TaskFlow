import { useCallback, useEffect, useState } from 'react';
import { useStudio } from './VocabularyStudio';

/** Loads authored content and keeps its library words up to date while they are changed here. */
export default function useWordContent(load) {
  const { change } = useStudio();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const reload = useCallback(() => { setError(false); load().then(setData).catch(() => setError(true)); }, [load]);
  useEffect(() => { reload(); }, [reload]);

  const add = async (words) => {
    const ids = new Set(words.map((w) => w.id));
    const mark = (state) => setData((d) => ({ ...d, items: Object.fromEntries(Object.entries(d.items).map(([k, i]) => [k, ids.has(i.id) ? { ...i, state } : i])) }));
    mark('Learning');
    if (!(await change(words, { inMyWords: true }, words.length === 1 ? `${words[0].displayWord} is in My Words` : `${words.length} words are in My Words`))) mark('Unseen');
  };
  return { data, error, reload, add };
}
