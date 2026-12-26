import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { HOME, byCategory, describeGrammar, opinionNote } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import { addDays, dayName } from '../components/vocab/plan';
import { plural } from '../components/vocab/words';
import { getGrammarPlan } from '../services/englishGrammarService';
import { TopicBar } from './GrammarOverviewPage';
import { Evidence } from './GrammarTopicsPage';

const DAYS = 28;

function History({ today }) {
  const [days, setDays] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); getGrammarPlan(addDays(today, 1 - DAYS), today).then((p) => setDays(p.days.filter((d) => d.practised.length || d.checkQuestions || d.planned.some((t) => t.answers)).reverse())).catch(() => setFailed(true)); }, [today]);
  useEffect(() => { load(); }, [load]);
  if (failed) return <LoadError message="Your history could not be loaded." onRetry={load} />;
  if (!days) return <LoadingSpinner />;
  if (!days.length) return <p className="vs-muted">Nothing practised in the last four weeks.</p>;
  return (
    <ul className="vs-plan-list">
      {days.map((d) => { const all = [...d.planned, ...d.practised]; return <li key={d.date} className="vs-plan-row"><Link to={`/english/vocabulary/planner/${d.date}`} className="vs-grow"><b>{dayName(d.date, today)}</b><span className="vs-muted">{describeGrammar(d)}</span></Link><span className="vs-muted">{all.reduce((n, t) => n + t.correct, 0)} of {plural(all.reduce((n, t) => n + t.answers, 0), 'answer')} right</span></li>; })}
    </ul>
  );
}

export default function GrammarProgressPage() {
  const { studio: { topics, today, level } } = useGrammar();
  const notes = topics.map((t) => [t, opinionNote(t)]).filter(([, note]) => note);
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Progress</h1>
        <section className="vs-stack"><TopicBar topics={topics} /><p className="vs-muted">Strong means at least 12 recent answers on two different days, most of them right without a hint or a guess. Opening or finishing a lesson changes nothing here.{level.low && ` Your grammar level so far: ${level.low === level.high ? level.low : `${level.low} to ${level.high}`}, from ${plural(level.answers, 'answer')}.`}</p></section>
        {notes.length > 0 && <section><h2 className="vs-h2">Your opinion and your answers</h2><ul className="gs-lines">{notes.map(([t, note]) => <li key={t.slug}><Link className="vs-under" to={`${HOME}/topics/${t.slug}`}>{t.title}</Link><p className="vs-muted">{note}</p></li>)}</ul></section>}
        <section>
          <h2 className="vs-h2">By category</h2>
          <div className="gs-table" tabIndex={0} role="region" aria-label="Progress by category">
            <table><thead><tr><th scope="col">Category</th><th scope="col">Topic</th><th scope="col">Right lately</th><th scope="col">Your answers show</th></tr></thead>
              <tbody>{byCategory(topics).flatMap((c) => c.topics.map((t, i) => <tr key={t.slug}><th scope="row">{i === 0 && c.name}</th><td><Link className="vs-under" to={`${HOME}/topics/${t.slug}`}>{t.title}</Link></td><td>{t.progress.recentTotal ? `${t.progress.recentCorrect} of ${t.progress.recentTotal}` : 'None yet'}</td><td><Evidence status={t.progress.status} /></td></tr>))}</tbody>
            </table>
          </div>
        </section>
        <section><div className="vs-row"><h2 className="vs-h2 vs-grow">Last four weeks</h2><Link to="/english/vocabulary/planner?view=month" className="vs-btn">Open the calendar</Link></div><History today={today} /></section>
      </div>
    </div>
  );
}
