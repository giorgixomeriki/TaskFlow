import { useEffect, useRef } from 'react';

const isTyping = (e) => e.target.closest('input, textarea, select, dialog');

/** Runs `run` for keys pressed outside a text field. It returns undefined for keys it doesn't use. */
export default function useKeys(run) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const onKey = (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e) && latest.current(e.key) !== undefined) e.preventDefault(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
