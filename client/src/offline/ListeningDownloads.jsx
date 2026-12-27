import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { resourcesOf } from '../components/listening/listening';
import Icon, { IconButton } from '../components/vocab/Icon';
import { plural } from '../components/vocab/words';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import { getListeningLibrary } from '../services/englishListeningService';
import { listeningOffline, sizeText, useIsOnline, useListeningOffline } from './offline';

function More() {
  const { days, busy, failed } = useListeningOffline();
  const isOnline = useIsOnline();
  const { status } = useEnglishAuth();
  const [lessons, setLessons] = useState(null);
  const [isFailed, setIsFailed] = useState(false);
  const [slug, setSlug] = useState('');
  const canAsk = isOnline && status === 'ready';
  const load = useCallback(() => { setIsFailed(false); getListeningLibrary().then((l) => setLessons(resourcesOf(l).filter((r) => r.isLesson))).catch(() => setIsFailed(true)); }, []);
  useEffect(() => { if (canAsk) load(); }, [canAsk, load]);
  if (!isOnline) return <p className="vs-muted">You need a connection to download lessons.</p>;
  if (isFailed) return <div className="vs-row"><p>The lessons couldn’t be loaded.</p><button type="button" className="vs-btn" onClick={load}>Try again</button></div>;
  if (!lessons) return <p className="vs-muted">{canAsk || status === 'checking' ? 'Loading the lessons…' : 'The server isn’t answering yet.'}</p>;
  const isHere = (s) => days.some((d) => d.date === s);
  const others = lessons.filter((l) => !isHere(l.slug));
  const isBusy = Object.keys(busy).length > 0;
  if (!others.length) return <p className="vs-muted">Every listening lesson is on this device.</p>;
  return (
    <>
      <div className="vs-row">
        <select aria-label="A listening lesson" value={isHere(slug) ? '' : slug} onChange={(e) => setSlug(e.target.value)}><option value="">Choose a lesson…</option>{others.map((l) => <option key={l.slug} value={l.slug}>{l.level} {l.title}{l.hasRecording ? ' (recording)' : ''}</option>)}</select>
        <button type="button" className="vs-btn" disabled={!slug || isHere(slug) || isBusy} onClick={() => listeningOffline.download(slug)}><Icon name="download" />{busy[slug] ? 'Downloading…' : 'Download lesson'}</button>
      </div>
      <p className="vs-muted">Lessons with a recording take about 2 to 5 MB. The others are read by your device’s own voice. Videos can’t be downloaded: they belong to their publishers and need a connection.</p>
      {Object.keys(failed).length > 0 && <p className="vs-bad" role="alert">The download didn’t finish. Check the connection and try again.</p>}
    </>
  );
}

/** Listening on the page of downloads. */
export default function ListeningDownloads() {
  const { isLoaded, days } = useListeningOffline();
  if (!isLoaded) return null;
  return (
    <section className="vs-stack">
      <h2 className="vs-h2">Listening</h2>
      {days.length > 0 && (
        <ul className="vs-plan-list">
          {days.map((d) => (
            <li key={d.date} className="vs-plan-row">
              <span className="vs-good" title="Downloaded"><Icon name="check" /></span>
              <Link to={`/offline/listening/${d.date}`} className="vs-grow"><b lang="en">{d.lesson.title}</b><span className="vs-muted">{d.lesson.level}, {plural(d.lesson.minutes, 'minute')}, {sizeText(d.bytes + d.audioBytes)}</span></Link>
              <Link to={`/offline/listening/${d.date}`} className="vs-btn is-primary">Open</Link>
              <IconButton icon="close" label={`Remove ${d.lesson.title} from this device`} onClick={() => listeningOffline.remove(d.date)} />
            </li>
          ))}
        </ul>
      )}
      <More />
    </section>
  );
}
