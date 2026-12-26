import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SHEETS from '../components/grammar/sheets';
import Icon, { IconButton } from '../components/vocab/Icon';
import { addDays, dayName } from '../components/vocab/plan';
import { plural } from '../components/vocab/words';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import { getGrammarPlan, getGrammarStudio } from '../services/englishGrammarService';
import { deviceToday, grammarOffline, sizeText, useGrammarOffline, useIsOnline } from './offline';

const DAYS_AHEAD = 6;

/** Topics that aren't on the device yet: this week's planned ones with one click, any other from the list. */
function MoreTopics() {
  const { days, busy, failed } = useGrammarOffline();
  const isOnline = useIsOnline();
  const { status } = useEnglishAuth();
  const [topics, setTopics] = useState(null);
  const [planned, setPlanned] = useState([]);
  const [isFailed, setIsFailed] = useState(false);
  const [slug, setSlug] = useState('');
  const canAsk = isOnline && status === 'ready';
  const load = useCallback(async () => {
    setIsFailed(false);
    try {
      const today = deviceToday();
      const [studio, plan] = await Promise.all([getGrammarStudio(), getGrammarPlan(today, addDays(today, DAYS_AHEAD))]);
      setPlanned(plan.days.flatMap((d) => d.planned.filter((p) => !p.isStudied).map((p) => ({ ...p, date: d.date }))));
      setTopics(studio.topics);
    } catch { setIsFailed(true); }
  }, []);
  useEffect(() => { if (canAsk) load(); }, [canAsk, load]);
  if (!isOnline) return <p className="vs-muted">You need a connection to download topics.</p>;
  if (isFailed) return <div className="vs-row"><p>Your topics couldn’t be loaded.</p><button type="button" className="vs-btn" onClick={load}>Try again</button></div>;
  if (!topics) return <p className="vs-muted">{canAsk || status === 'checking' ? 'Loading your topics…' : 'The server isn’t answering yet.'}</p>;
  const isHere = (s) => days.some((d) => d.date === s);
  const isBusy = Object.keys(busy).length > 0;
  const week = [...new Map(planned.filter((p) => !isHere(p.slug)).map((p) => [p.slug, p])).values()];
  const others = topics.filter((t) => !isHere(t.slug));
  const all = async () => { for (const p of week) await grammarOffline.download(p.slug); }; // eslint-disable-line no-await-in-loop
  if (!others.length) return <p className="vs-muted">Every topic is on this device.</p>;
  return (
    <>
      {week.length > 0 && <div className="vs-row"><p className="vs-grow">Planned for this week: {week.map((p) => `${p.title} (${dayName(p.date, deviceToday())})`).join(', ')}</p><button type="button" className="vs-btn is-primary" disabled={isBusy} onClick={all}><Icon name="download" />{isBusy ? 'Downloading…' : `Download ${plural(week.length, 'topic')}`}</button></div>}
      <div className="vs-row">
        <select aria-label="A grammar topic" value={isHere(slug) ? '' : slug} onChange={(e) => setSlug(e.target.value)}><option value="">Choose a topic…</option>{others.map((t) => <option key={t.slug} value={t.slug}>{t.level} {t.title}</option>)}</select>
        <button type="button" className="vs-btn" disabled={!slug || isHere(slug) || isBusy} onClick={() => grammarOffline.download(slug)}><Icon name="download" />{busy[slug] ? 'Downloading…' : 'Download topic'}</button>
      </div>
      {Object.keys(failed).length > 0 && <p className="vs-bad" role="alert">The download didn’t finish. Check the connection and try again.</p>}
    </>
  );
}

/** Grammar on the page of downloads: what is here, what could be, and the cheat sheets, which always are. */
export default function TopicDownloads() {
  const { isLoaded, days } = useGrammarOffline();
  if (!isLoaded) return null;
  return (
    <section className="vs-stack">
      <h2 className="vs-h2">Grammar</h2>
      {days.length > 0 && (
        <ul className="vs-plan-list">
          {days.map((d) => (
            <li key={d.date} className="vs-plan-row">
              <span className="vs-good" title="Downloaded"><Icon name="check" /></span>
              <Link to={`/offline/grammar/${d.date}`} className="vs-grow"><b>{d.guide.topic.title}</b><span className="vs-muted">{plural(d.exercises.length, 'exercise')}, {sizeText(d.bytes)}</span></Link>
              <Link to={`/offline/grammar/${d.date}`} className="vs-btn is-primary">Open</Link>
              <IconButton icon="close" label={`Remove ${d.guide.topic.title} from this device`} onClick={() => grammarOffline.remove(d.date)} />
            </li>
          ))}
        </ul>
      )}
      <MoreTopics />
      <details className="vs-word"><summary>Cheat sheets</summary><ul className="vs-plan-list">{SHEETS.map((s) => <li key={s.key} className="vs-plan-row"><Link to={`/offline/sheets/${s.key}`} className="vs-grow"><b>{s.title}</b><span className="vs-muted" lang="ka">{s.titleKa}</span></Link></li>)}</ul></details>
    </section>
  );
}
