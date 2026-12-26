import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { changeGrammarPlan, chooseGrammarTopic, getGrammarPlan, getGrammarStudio } from '../../services/englishGrammarService';
import StartPractice from '../learn/StartPractice';
import Icon, { IconButton } from '../vocab/Icon';
import { addDays, onDay } from '../vocab/plan';
import { useStudio } from '../vocab/VocabularyStudio';
import { messageOf, plural } from '../vocab/words';
import { HOME, slugsOf } from './grammar';
import PlanTopic, { Minutes } from './PlanTopic';
import '../learn/learn.css';
import './grammar.css';

const EXAM_MINUTES = 10;

/** Grammar in the calendar: one more line on a day. If it can't be loaded, the words are still there. */
export function useGrammarPlan(from, to) {
  const [state, setState] = useState({ days: new Map(), today: null });
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try { const plan = await getGrammarPlan(from, to); setState({ today: plan.today, days: new Map(plan.days.map((d) => [d.date, d])) }); } catch { setFailed(true); }
  }, [from, to]);
  useEffect(() => { load(); }, [load]);
  return { ...state, failed, reload: load };
}

/** The grammar of one day, in the same plan as its words. */
export default function PlannerGrammar({ date, today }) {
  const { notify } = useStudio();
  const yesterday = addDays(date, -1);
  const { days, failed, today: loaded, reload } = useGrammarPlan(yesterday, date);
  const [studio, setStudio] = useState(null);
  const [minutes, setMinutes] = useState(20);
  const [moving, setMoving] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getGrammarStudio().then(setStudio).catch(() => {}); }, []); // only the list to pick from needs it

  const isPast = date < today;
  const day = days.get(date);
  const planned = day?.planned ?? [];
  const practised = day?.practised ?? [];
  const before = slugsOf(days.get(yesterday));
  const done = slugsOf(day);
  const difficult = done.filter((slug) => [...planned, ...practised].some((t) => t.slug === slug && t.correct < t.answers));
  const hasActive = !!studio?.activeSession;

  const change = async (work, text) => {
    setBusy(true);
    try { const result = await work(); await reload(); notify(typeof text === 'function' ? text(result) : text); } catch (err) { notify(messageOf(err, 'The plan wasn’t saved. Please try again.')); }
    setBusy(false);
  };
  const add = (slug) => change(() => changeGrammarPlan({ slug, to: date, minutes }), 'Added to the plan');
  const start = (mode, label, options, isMain) => <StartPractice options={{ mode, minutes: EXAM_MINUTES, ...options }} label={label} hasActive={hasActive} className={`vs-btn${isMain ? ' is-primary' : ''}`} />;
  const free = studio?.topics.filter((t) => !planned.some((p) => p.slug === t.slug)) ?? [];

  if (isPast && loaded && !planned.length && !practised.length && !day?.checkQuestions) return null;
  return (
    <section className="gs-planner vs-stack">
      <div className="vs-row vs-plan-head"><h2 className="vs-h2 vs-grow">Grammar</h2><Link to={HOME} className="vs-btn is-plain">Grammar Studio</Link></div>
      {failed ? <div className="vs-row"><p>The grammar plan could not be loaded.</p><button type="button" className="vs-btn" onClick={reload}>Try again</button></div> : !loaded ? <p className="vs-muted">Loading…</p> : (
        <>
          {(planned.length > 0 || practised.length > 0) && (
            <ul className="vs-plan-list">
              {planned.map((p) => (
                <li key={p.slug} className="vs-plan-row gs-planned">
                  <span className={`vs-done${p.isStudied ? ' is-on' : ''}`}>{p.isStudied && <Icon name="check" />}</span>
                  <Link to={`${HOME}/topics/${p.slug}`} className="vs-grow"><b>{p.title}</b><span className="vs-muted">{p.answers ? `${p.correct} of ${plural(p.answers, 'answer')} right` : `${p.level}, ${p.minutes} minutes`}</span></Link>
                  {date === today && start('GrammarDaily', p.isStudied ? 'Study again' : 'Start', { topicSlug: p.slug, minutes: p.minutes }, !p.isStudied)}
                  {!p.isStudied && <IconButton icon="calendar" label={`Move ${p.title} to another day`} onClick={() => setMoving(p)} />}
                  {!p.isStudied && <IconButton icon="close" label={`Take ${p.title} off this day`} disabled={busy} onClick={() => change(() => changeGrammarPlan({ slug: p.slug, from: date, minutes: p.minutes }), `${p.title} is off this day`)} />}
                </li>
              ))}
              {practised.map((p) => <li key={p.slug} className="vs-plan-row"><span className="vs-done is-on"><Icon name="check" /></span><Link to={`${HOME}/topics/${p.slug}`} className="vs-grow"><b>{p.title}</b><span className="vs-muted">Practised, {p.correct} of {plural(p.answers, 'answer')} right</span></Link></li>)}
            </ul>
          )}
          {day?.checkQuestions > 0 && <p>Grammar exam: {day.checkCorrect} of {day.checkQuestions} right.</p>}
          {!isPast && (
            <div className="gs-actions">
              {planned.length === 0 && <p className="vs-muted">No grammar planned for {onDay(date, today)} yet.</p>}
              <Minutes value={minutes} onChange={setMinutes} label="How long to study a topic" />
              <button type="button" className="vs-btn" disabled={busy} onClick={() => change(() => chooseGrammarTopic(date, minutes), (r) => `${r.title}: ${r.reason}`)}>Choose a topic for me</button>
              {free.length > 0 && <select aria-label="Add a grammar topic" value="" disabled={busy} onChange={(e) => add(e.target.value)}><option value="">Add a topic…</option>{free.map((t) => <option key={t.slug} value={t.slug}>{t.level} {t.title}</option>)}</select>}
            </div>
          )}
          {date === today && (before.length > 0 || done.length > 0) && (
            <div className="gs-actions">
              {before.length > 0 && start('Check', 'Check yesterday’s topics', { topicSlugs: before })}
              {difficult.length > 0 && start('Weakness', 'Repeat only the difficult ones', { topicSlugs: difficult })}
              {done.length > 0 && start('Check', 'Daily grammar exam', { topicSlugs: done })}
            </div>
          )}
        </>
      )}
      {moving && <PlanTopic topic={moving} today={today} from={date} minutes={moving.minutes} onDone={(text) => { notify(text); reload(); }} onClose={() => setMoving(null)} />}
    </section>
  );
}

/** For the bar above a week. */
export function WeeklyGrammarExam({ grammar }) {
  const slugs = [...new Set([...grammar.values()].flatMap(slugsOf))];
  const [hasActive, setHasActive] = useState(false);
  useEffect(() => { getGrammarStudio().then((s) => setHasActive(!!s.activeSession)).catch(() => {}); }, []);
  if (!slugs.length) return null;
  return <StartPractice options={{ mode: 'Check', minutes: 15, topicSlugs: slugs }} label="Weekly grammar exam" hasActive={hasActive} className="vs-btn" />;
}

