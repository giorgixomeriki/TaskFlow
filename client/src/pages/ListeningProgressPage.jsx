import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOpenLink } from '../components/listening/Cards';
import { DAILY_MINUTES, SKILLS, UNDERSTOOD, calendarOf, minutesOn, percent, stateOf, timeText, weekOfListening } from '../components/listening/listening';
import { useListening } from '../components/listening/useListening';
import { longDay, shortMonth } from '../components/vocab/plan';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural } from '../components/vocab/words';
import { saveListeningSettings } from '../services/englishListeningService';

const describe = (d) => (d ? [d.seconds > 0 && `${Math.max(1, Math.round(d.seconds / 60))} minutes`, d.exercises > 0 && plural(d.exercises, 'exercise'), d.total > 0 && `${d.correct} of ${d.total} answers right`].filter(Boolean).join(', ') : 'Nothing heard');

/** Twelve weeks, one column each. The words under it say what a day holds, so the colour is never the only sign. */
function Calendar({ studio }) {
  const weeks = calendarOf(studio.days, studio.today, studio.settings.dailyMinutes);
  const [chosen, setChosen] = useState(studio.today);
  const active = studio.days.filter((d) => d.seconds > 0 || d.exercises > 0).length;
  return (
    <section className="vs-stack">
      <h2 className="vs-h2">The last twelve weeks</h2>
      <p className="vs-muted">Listened on {plural(active, 'day')}. The year view of the planner shows this together with your words.</p>
      <div className="ls-calendar" role="group" aria-label="Minutes heard on each day">
        <div aria-hidden="true">{['', 'Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i}>{d}</span>)}</div> {/* eslint-disable-line react/no-array-index-key */}
        {weeks.map((week, i) => (
          <div key={week[0].date}>
            <span aria-hidden="true">{(i === 0 && Number(week[0].date.slice(8)) < 22) || week.some((d) => d.date.endsWith('-01')) ? shortMonth(week.find((d) => d.date.endsWith('-01'))?.date ?? week[0].date) : ''}</span>
            {week.map((d) => <button key={d.date} type="button" className={`is-heat-${d.heat}${d.isFuture ? ' is-other' : ''}`} disabled={d.isFuture} aria-pressed={chosen === d.date} title={`${longDay(d.date)}: ${describe(d.day)}`} aria-label={`${longDay(d.date)}: ${describe(d.day)}`} onClick={() => setChosen(d.date)} />)}
          </div>
        ))}
      </div>
      <p aria-live="polite"><b>{longDay(chosen)}:</b> {describe(studio.days.find((d) => d.date === chosen))}</p>
    </section>
  );
}

function Goals() {
  const { studio, setStudio } = useListening();
  const { notify } = useStudio();
  const { settings } = studio;
  const save = async (change) => {
    const next = { ...settings, ...change };
    setStudio((s) => ({ ...s, settings: next }));
    try { await saveListeningSettings(next); } catch (err) { setStudio((s) => ({ ...s, settings })); notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
  };
  const pick = (label, options, value, onChange) => <div className="ls-choice"><span className="vs-muted">{label}</span><div className="vs-segments" role="group" aria-label={label}>{options.map(([v, name]) => <button key={name} type="button" className={value === v ? 'is-on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{name}</button>)}</div></div>;
  return (
    <section className="vs-stack">
      <h2 className="vs-h2">Goals</h2>
      <div className="ls-goals">
        {pick('Minutes a day', DAILY_MINUTES.map((m) => [m, `${m}`]), settings.dailyMinutes, (dailyMinutes) => save({ dailyMinutes }))}
        {pick('Days a week', [3, 4, 5, 6, 7].map((n) => [n, `${n}`]), settings.weeklyDays, (weeklyDays) => save({ weeklyDays }))}
        {pick('Accent to prefer', [[null, 'Both'], ['American', 'American'], ['British', 'British']], settings.accent, (accent) => save({ accent }))}
      </div>
    </section>
  );
}

export default function ListeningProgressPage() {
  const { studio, byKey, itemOf } = useListening();
  const open = useOpenLink();
  const done = studio.items.filter((i) => stateOf(i) === 'done' && byKey.has(i.key));
  const week = weekOfListening(studio.days, studio.today);
  const thisWeek = studio.days.filter((d) => d.date >= week[0].date).reduce((n, d) => n + d.seconds, 0);
  const figures = [[`${minutesOn(studio.days, studio.today)} of ${studio.settings.dailyMinutes}`, 'minutes today'], [`${week.filter((d) => d.isDone).length} of ${studio.settings.weeklyDays}`, 'days this week'], [timeText(thisWeek), 'this week'], [timeText(studio.totalSeconds), 'in the last year'], [done.length, 'completed']];
  const compared = studio.scores.filter((s) => byKey.has(s.key));
  const share = studio.professionalShare;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Progress</h1>
        <dl className="vs-figures ls-figures">{figures.map(([n, name]) => <div key={name}><dd>{n}</dd><dt>{name}</dt></div>)}</dl>
        <Goals />
        <Calendar studio={studio} />
        <section className="vs-stack">
          <h2 className="vs-h2">What your answers show</h2>
          {studio.skills.some((s) => s.total) ? (
            <table className="ls-skills"><thead><tr><th scope="col">Skill</th><th scope="col"><span className="ls-only-read">Share</span></th><th scope="col">Right</th></tr></thead><tbody>
              {studio.skills.filter((s) => s.total).map((s) => <tr key={s.kind}><th scope="row">{SKILLS[s.kind] ?? s.kind}</th><td><span className="vs-bar"><i style={{ width: `${percent(s.correct, s.total)}%` }} /></span></td><td>{percent(s.correct, s.total)}% <span className="vs-muted">{s.correct} of {s.total}</span></td></tr>)}
            </tbody></table>
          ) : <p className="vs-muted">Do a lesson with exercises, and you will see here which parts of listening are strong and which need work.</p>}
        </section>
        <section className="vs-stack">
          <h2 className="vs-h2">Your opinion and your answers</h2>
          <p className="vs-muted">They are kept apart. Feeling that you understood is useful, but only answers prove it.</p>
          {compared.length > 0 ? (
            <div className="gs-table"><table><thead><tr><th scope="col">Lesson</th><th scope="col">You felt you understood</th><th scope="col">Your answers, best</th><th scope="col">Last</th></tr></thead><tbody>
              {compared.map((s) => <tr key={s.key}><th scope="row"><Link className="vs-under" lang="en" to={open(s.key)}>{byKey.get(s.key).title}</Link></th><td>{UNDERSTOOD[itemOf(s.key).understood] ?? 'Not said'}</td><td>{s.bestPercent}%</td><td>{s.lastPercent}%</td></tr>)}
            </tbody></table></div>
          ) : <p className="vs-muted">Nothing to compare yet.</p>}
        </section>
        {share !== null && <section className="vs-stack"><h2 className="vs-h2">Everyday and professional English</h2><p>{Math.round(100 * (1 - share))}% everyday and {Math.round(100 * share)}% professional in the last two weeks. Recommendations aim for about 70 and 30.</p><div className="ls-balance" role="img" aria-label={`${Math.round(100 * share)}% professional`}><i style={{ width: `${100 * share}%` }} /><span style={{ left: '30%' }} /></div></section>}
      </div>
    </div>
  );
}
