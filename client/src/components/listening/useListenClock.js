import { useEffect, useRef } from 'react';
import { useListening } from './useListening';

const SEND_AFTER = 120;
const WORTH_KEEPING = 15;
const LONGEST_STEP = 65; // a browser wakes a hidden page only once a minute; more than that means the device was asleep

/**
 * Counts the time something is really playing, and records it every two minutes, after a pause and when leaving.
 * @param {() => object} [changesOf] what to save with it, for example the place in the recording
 * @returns {{current: number}} seconds played since the page was opened
 */
export default function useListenClock(key, isPlaying, changesOf) {
  const { record } = useListening();
  const waiting = useRef(0);
  const total = useRef(0);
  const latest = useRef(null);
  latest.current = { record, changesOf };
  const send = useRef((least) => {
    if (waiting.current < least) return;
    const seconds = Math.round(waiting.current);
    waiting.current = 0;
    latest.current.record({ key, activity: 'Listen', seconds, changes: latest.current.changesOf?.() });
  });

  useEffect(() => {
    if (!isPlaying) return undefined;
    let last = Date.now();
    const count = () => { const now = Date.now(); const step = Math.min(LONGEST_STEP, (now - last) / 1000); last = now; waiting.current += step; total.current += step; if (waiting.current >= SEND_AFTER) send.current(1); };
    const timer = setInterval(count, 1000);
    return () => { clearInterval(timer); count(); send.current(WORTH_KEEPING); };
  }, [isPlaying]);
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') send.current(WORTH_KEEPING); };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); send.current(5); }; // eslint-disable-line react-hooks/exhaustive-deps
  }, []);
  return total;
}

const LONGEST_EXERCISE = 600;
/** Time spent on one step besides listening, which is counted by itself. @returns {() => number} */
export function useStepTime(step, played) {
  const start = useRef(null);
  useEffect(() => { start.current = { at: Date.now(), played: played.current }; }, [step, played]);
  return () => {
    const seconds = Math.round((Date.now() - start.current.at) / 1000 - (played.current - start.current.played));
    start.current = { at: Date.now(), played: played.current };
    return Math.min(LONGEST_EXERCISE, Math.max(0, seconds));
  };
}
