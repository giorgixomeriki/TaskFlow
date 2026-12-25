import { useEffect, useState, useSyncExternalStore } from 'react';
import Icon from './Icon';
import { plural } from './words';
import wordChanges from './wordChanges';

const SHOWN_MS = 2500;

export const useSaveState = () => useSyncExternalStore(wordChanges.subscribe, wordChanges.getState);

/** Whether changes to words have reached the server. */
export default function SaveState() {
  const { status, count } = useSaveState();
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    if (status !== 'saved') { setIsDone(false); return undefined; }
    setIsDone(true);
    const timer = setTimeout(() => setIsDone(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [status]);
  const text = status === 'saving' ? 'Saving…' : status === 'waiting' ? `${plural(count, 'change')} not saved yet` : isDone ? 'Saved' : '';
  return (
    <span className={`vs-save is-${status}`} role="status" title={status === 'waiting' ? 'Kept on this device and sent as soon as the server answers.' : undefined}>
      {text && <span>{text === 'Saved' && <Icon name="check" />}{text}</span>}
    </span>
  );
}
