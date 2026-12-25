import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { STAGES, StageMeter } from '../components/vocab/StageMeter';
import { messageOf, shortGeorgian, topicName } from '../components/vocab/words';
import { getWordStats } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const FEW_ANSWERS = 10;
const TOPICS_SHOWN = 8;

function Breakdown({ title, rows, filter, name = (r) => r.name }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  return (
    <section className="vs-card">
      <h2 className="vs-h2" style={{ marginBottom: 6 }}>{title}</h2>
      <table className="vs-table">
        <thead><tr><th scope="col">&nbsp;</th><th scope="col">How well you know them</th><th scope="col" className="is-number">Recalled</th><th scope="col" className="is-number">Studied</th></tr></thead>
        <tbody>
          {(all ? rows : rows.slice(0, TOPICS_SHOWN)).map((r) => {
            const { Unseen = 0, Recalled = 0, Retained = 0 } = r.stages;
            return (
              <tr key={r.key}>
                <td><Link to={`${HOME}?${filter}=${r.key}`} style={{ fontWeight: 600 }}>{name(r)}</Link></td>
                <td style={{ width: '38%' }}><StageMeter stages={r.stages} /></td>
                <td className="is-number">{Recalled + Retained}</td>
                <td className="is-number">{r.total - Unseen}<span className="vs-muted"> of {r.total.toLocaleString('en')}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length > TOPICS_SHOWN && <button type="button" className="vs-btn is-plain" style={{ marginTop: 8 }} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </section>
  );
}

export default function VocabularyProgressPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); getWordStats().then(setStats).catch((err) => setError(messageOf(err, 'Your progress could not be loaded. The server may still be waking up.'))); }, []);
  useEffect(load, [load]);
  if (error) return <div className="vs-page"><LoadError message={error} onRetry={load} /></div>;
  if (!stats) return <div className="vs-page"><LoadingSpinner /></div>;

  const studied = STAGES.reduce((sum, [key]) => sum + (stats.stages[key] ?? 0), 0);
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">Progress</h1>
        {studied === 0 && <div className="vs-card"><p>Nothing to show yet. Learn your first words and this page fills in.</p><Link to={`${HOME}/practice?mode=New&size=10&start=1`} className="vs-btn is-primary" style={{ marginTop: 12 }}>Learn 10 words</Link></div>}
        <div className="vs-stages">
          {STAGES.map(([key, name, about], i) => (
            <div key={key} className="vs-card vs-stage">
              <span><i className="vs-swatch" style={{ background: `var(--stage-${i + 1})` }} />{name}</span>
              <strong>{(stats.stages[key] ?? 0).toLocaleString('en')}</strong>
              <span className="vs-muted">{about}</span>
            </div>
          ))}
        </div>
        <p className="vs-muted">
          {(stats.stages.Unseen ?? 0).toLocaleString('en')} words not studied yet.
          {stats.usedInContext > 0 && ` ${stats.usedInContext} used correctly in a sentence.`}
          {stats.accuracyAnswers >= FEW_ANSWERS && ` ${stats.accuracyPercent}% right in your last ${stats.accuracyAnswers} reviews.`}
          {stats.due > 0 && <> <Link to={`${HOME}?flag=Due&sort=NextReview`} style={{ textDecoration: 'underline' }}>{stats.due} due for review</Link>.</>}
          {stats.forgotten > 0 && <> <Link to={`${HOME}?flag=Forgotten&sort=MostForgotten`} style={{ textDecoration: 'underline' }}>{stats.forgotten} often forgotten</Link>.</>}
        </p>
        {stats.mostForgotten.length > 0 && (
          <section className="vs-card">
            <h2 className="vs-h2" style={{ marginBottom: 6 }}>Most often forgotten</h2>
            <table className="vs-table"><tbody>
              {stats.mostForgotten.map((w) => (
                <tr key={w.id}><td><Link to={`${HOME}/${w.id}?flag=Forgotten&sort=MostForgotten`} lang="en" style={{ fontWeight: 600 }}>{w.displayWord}</Link></td><td lang="ka">{shortGeorgian(w.georgian)}</td><td className="is-number">{w.progress.incorrectCount} missed</td></tr>
              ))}
            </tbody></table>
          </section>
        )}
        <Breakdown title="By level" rows={stats.levels} filter="level" />
        <Breakdown title="By collection" rows={stats.collections.filter((c) => c.total > 0)} filter="collection" />
        <Breakdown title="By topic" rows={stats.topics} filter="topic" name={(r) => topicName(r.key)} />
      </div>
    </div>
  );
}
