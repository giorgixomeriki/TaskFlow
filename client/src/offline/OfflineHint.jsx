import { useGrammarOffline, useOffline } from './offline';

/** A way out of waiting for the server, for those who have words on this device. */
export default function OfflineHint({ isInline }) {
  const words = useOffline().days.length;
  const topics = useGrammarOffline().days.length;
  if (!words && !topics) return null;
  const place = isInline ? {} : { position: 'fixed', left: 0, right: 0, bottom: 48, textAlign: 'center' };
  return <p style={place}><a href="/offline" style={{ display: 'inline-block', padding: 12, textDecoration: 'underline', color: 'var(--text-secondary)' }}>{words ? 'Study downloaded words now' : 'Study downloaded grammar now'}</a></p>;
}
