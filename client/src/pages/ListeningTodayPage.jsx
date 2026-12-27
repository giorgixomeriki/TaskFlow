import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Card, { Cards, Line, useOpenLink } from '../components/listening/Cards';
import { DAILY_MINUTES, HOME, minutesOn, stateOf, weekOfListening } from '../components/listening/listening';
import { runs } from '../components/listening/stores';
import { useListening } from '../components/listening/useListening';
import Icon, { IconButton } from '../components/vocab/Icon';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural } from '../components/vocab/words';
import { makeDailyListening, saveListeningSettings } from '../services/englishListeningService';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function Week({ studio }) {
  const week = weekOfListening(studio.days, studio.today);
  const done = week.filter((d) => d.isDone).length;
  return (
    <div className="ls-week">
      <div role="img" aria-label={`Listened on ${done} of ${studio.settings.weeklyDays} days this week`}>{week.map((d, i) => <span key={d.date} className={`${d.isDone ? 'is-done' : ''}${d.date === studio.today ? ' is-today' : ''}`}>{LETTERS[i]}</span>)}</div>
      <span className="vs-muted">{done >= studio.settings.weeklyDays ? 'Weekly goal reached' : `${done} of ${studio.settings.weeklyDays} days this week`}{studio.streakDays > 1 && `, ${studio.streakDays} days of English in a row`}</span>
    </div>
  );
}

/** Today's session: made once a day by itself, and changed only when the learner wants that. */
function Session() {
  const { studio, setStudio, byKey, itemOf, today } = useListening();
  const { notify } = useStudio();
  const open = useOpenLink();
  const [busy, setBusy] = useState(false);
  const { settings, daily } = studio;
  const make = useCallback(async (body, before) => {
    setBusy(true);
    try {
      await before?.();
      const made = await makeDailyListening(body);
      setStudio((s) => ({ ...s, daily: made }));
    } catch (err) { notify(messageOf(err, 'Today’s session couldn’t be made. Please try again.')); }
    setBusy(false);
  }, [notify, setStudio]);
  useEffect(() => { if (!daily) make(); }, [!daily, make]); // eslint-disable-line react-hooks/exhaustive-deps

  const setMinutes = (dailyMinutes) => make({ isNew: true }, async () => { await saveListeningSettings({ ...settings, dailyMinutes }); setStudio((s) => ({ ...s, settings: { ...s.settings, dailyMinutes } })); });
  const heard = minutesOn(studio.days, today);
  const isDone = (key) => stateOf(itemOf(key)) === 'done' || studio.history.some((h) => h.key === key && h.day === today && h.activities.some((a) => a !== 'Listen'));
  const list = daily?.items.filter((i) => byKey.has(i.key)) ?? [];
  const next = list.find((i) => !isDone(i.key));
  const planned = studio.items.filter((i) => i.plannedOn === today && byKey.has(i.key) && !list.some((l) => l.key === i.key));
  return (
    <section className="vs-card vs-stack ls-today">
      <div className="vs-row">
        <div className="vs-grow"><h1 className="vs-title">Today’s listening</h1><p className="vs-muted">{heard} of {settings.dailyMinutes} minutes heard</p></div>
        <Week studio={studio} />
      </div>
      <div className="vs-bar" role="progressbar" aria-label="Minutes heard today" aria-valuemin={0} aria-valuemax={settings.dailyMinutes} aria-valuenow={Math.min(heard, settings.dailyMinutes)}><i style={{ width: `${Math.min(100, (100 * heard) / settings.dailyMinutes)}%` }} /></div>
      <div className="vs-segments ls-minutes" role="group" aria-label="Length of the session">{DAILY_MINUTES.map((m) => <button key={m} type="button" disabled={busy} className={settings.dailyMinutes === m ? 'is-on' : ''} aria-pressed={settings.dailyMinutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}</div>
      {!daily && <p className="vs-muted" role="status">{busy ? 'Choosing something for you…' : ''}</p>}
      <ul className="ls-lines">
        {list.map((i) => (
          <Line key={i.key} resource={byKey.get(i.key)} link={{ to: open(i.key) }} note={i.reason}>
            {isDone(i.key) ? <span className="vs-good ls-mine"><Icon name="check" />Done</span> : <IconButton icon="replay" label={`Something else instead of ${byKey.get(i.key).title}`} disabled={busy} onClick={() => make({ replace: i.key })} />}
          </Line>
        ))}
        {planned.map((i) => <Line key={i.key} resource={byKey.get(i.key)} link={{ to: open(i.key) }} note="You planned it for today">{isDone(i.key) && <span className="vs-good ls-mine"><Icon name="check" />Done</span>}</Line>)}
      </ul>
      {next ? <div className="gs-actions"><Link to={open(next.key)} className="vs-btn is-primary is-large"><Icon name="play" />{list.some((i) => isDone(i.key)) ? 'Continue' : 'Start'}</Link></div>
        : daily && <div className="gs-actions"><strong className="vs-good">Today’s session is done.</strong><button type="button" className="vs-btn" disabled={busy} onClick={() => make({ isNew: true })}>Give me more</button></div>}
    </section>
  );
}

export default function ListeningTodayPage() {
  const { studio, byKey, itemOf } = useListening();
  const open = useOpenLink();
  const started = runs.use();
  const inSession = new Set(studio.daily?.items.map((i) => i.key));
  const going = [...new Set([...studio.items.filter((i) => stateOf(i) === 'started').sort((a, b) => b.updatedAt?.localeCompare(a.updatedAt ?? '') ?? 0).map((i) => i.key), ...Object.keys(started)])]
    .filter((key) => byKey.has(key) && !inSession.has(key) && stateOf(itemOf(key)) !== 'done').slice(0, 3);
  const suggestions = studio.suggestions.filter((s) => byKey.has(s.key) && !inSession.has(s.key) && !going.includes(s.key)).slice(0, 6);
  const missed = studio.missedLines.length + studio.missedQuestions.length;
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <Session />
        {missed > 0 && <Link to={`${HOME}/practice`} className="vs-card vs-row ls-note-link"><span className="vs-grow"><b>{plural(missed, 'mistake')} to try again</b><span className="vs-muted">Sentences and questions you missed the last time</span></span><Icon name="next" /></Link>}
        {going.length > 0 && <section className="vs-stack"><h2 className="vs-h2">Continue where you left off</h2><div className="ls-cards">{going.map((key) => <Card key={key} resource={byKey.get(key)} />)}</div></section>}
        <section className="vs-stack">
          <div className="vs-row"><h2 className="vs-h2 vs-grow">Chosen for you at {studio.level}</h2><Link to={`${HOME}/explore`} className="vs-btn is-plain">Explore everything</Link></div>
          <Cards list={suggestions.map((s) => byKey.get(s.key))} reasons={Object.fromEntries(suggestions.map((s) => [s.key, s.reason]))} />
        </section>
      </div>
    </div>
  );
}
