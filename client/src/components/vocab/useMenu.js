import { useEffect, useRef } from 'react';

/** Closes a <details> menu when the learner clicks elsewhere. */
export default function useMenu() {
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) ref.current?.removeAttribute('open'); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return ref;
}
