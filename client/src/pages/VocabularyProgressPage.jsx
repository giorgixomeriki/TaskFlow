import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { STAGES } from '../components/vocab/stages';
import { StatusIcon, StatusMeter } from '../components/vocab/Status';
import { STATUSES, STATUS_ORDER, messageOf, shortGeorgian, topicName } from '../components/vocab/words';
import { getWordStats } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const FEW_ANSWERS = 10;
const ROWS_SHOWN = 8;
const ASSESSED = STATUS_ORDER.map((s) => `status=${s}`).join('&');
const number = (n) => (n ?? 0).toLocaleString('en');

function Tile({ to, name, count, about }) {
  return <Link to={`${HOME}${to}`} className="vs-card vs-stage"><span className="vs-row">{name}</span><strong>{number(count)}</strong>{about && <span className="vs-muted">{about}</span>}</Link>;
}

function Breakdown({ title, rows, filter, name = (r) => r.name }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const cell = (row, query, count) => <td className="is-number">{count > 0 ? <Link to={`${HOME}?${filter}=${row.key}&${query}`}>{number(count)}</Link> : <span className="vs-muted">0</span>}</td>;
  return (
    <section className="vs-card">
      <h2 className="vs-h2" style={{ marginBottom: 6 }}>{title}</h2>
      <table className="vs-table">
        <thead><tr><th scope="col">&nbsp;</th><th scope="col" className="vs-wide">Your assessment</th><th scope="col" className="is-number">Assessed</th><th scope="col" className="is-number">Known</th><th scope="col" className="is-number">Mastered</th></tr></thead>
        <tbody>
          {(all ? rows : rows.slice(0, ROWS_SHOWN)).map((r) => (
            <tr key={r.key}>
              <td><Link to={`${HOME}?${filter}=${r.key}`} style={{ fontWeight: 600 }}>{name(r)}</Link> <span className="vs-muted">{number(r.total)}</span></td>
              <td className="vs-wide" style={{ width: '34%' }}><StatusMeter statuses={r.statuses} total={r.total} /></td>
              {cell(r, ASSESSED, r.total - (r.statuses.NotAssessed ?? 0))}
              {cell(r, 'status=Known', r.statuses.Known ?? 0)}
              {cell(r, 'stage=Retained', r.stages.Retained ?? 0)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > ROWS_SHOWN && <button type="button" className="vs-btn is-plain" style={{ marginTop: 8 }} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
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

  const { statuses, stages, total } = stats;
  const notAssessed = statuses.NotAssessed ?? 0;
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">Progress</h1>
        <div className="vs-stages">
          <Tile to="" name="All words" count={total} />
          <Tile to="?flag=InMyWords" name="My Words" count={stats.myWords} />
          <Tile to="?flag=Due&sort=NextReview" name="Due for review" count={stats.due} />
          <Tile to="?flag=Difficult&sort=MostForgotten" name="Difficult or forgotten" count={stats.difficult} about="Marked by you or shown by reviews" />
        </div>

        <section className="vs-stack">
          <div className="vs-row">
            <div className="vs-grow"><h2 className="vs-h2">What you say</h2><p className="vs-muted"><Link to={`${HOME}?${ASSESSED}`} className="vs-under">{number(total - notAssessed)} assessed</Link>, <Link to={`${HOME}?status=NotAssessed`} className="vs-under">{number(notAssessed)} not assessed</Link></p></div>
            {notAssessed > 0 && <Link to={`${HOME}/sort`} className="vs-btn is-primary">Quick sort</Link>}
          </div>
          <StatusMeter statuses={statuses} total={total} />
          <div className="vs-stages">
            {Object.keys(STATUSES).filter((s) => s !== 'NotAssessed').map((s) => <Tile key={s} to={`?status=${s}`} name={<><StatusIcon status={s} />{STATUSES[s]}</>} count={statuses[s]} />)}
          </div>
        </section>

        <section className="vs-stack">
          <div>
            <h2 className="vs-h2">What your reviews show</h2>
            <p className="vs-muted">
              Only answers count here, not what you say.
              {stats.usedInContext > 0 && ` ${stats.usedInContext} used correctly in a sentence.`}
              {stats.accuracyAnswers >= FEW_ANSWERS && ` ${stats.accuracyPercent}% right in your last ${stats.accuracyAnswers} reviews.`}
            </p>
          </div>
          <div className="vs-stages">
            {STAGES.map(([key, name, about], i) => <Tile key={key} to={`?stage=${key}`} name={<><i className="vs-swatch" style={{ background: `var(--stage-${i + 1})`, margin: 0 }} />{name}</>} count={stages[key]} about={about} />)}
          </div>
        </section>

        <Breakdown title="By level" rows={stats.levels} filter="level" />
        <Breakdown title="By collection" rows={stats.collections.filter((c) => c.total > 0)} filter="collection" />
        <Breakdown title="By topic" rows={stats.topics} filter="topic" name={(r) => topicName(r.key)} />
        {stats.mostForgotten.length > 0 && (
          <section className="vs-card">
            <h2 className="vs-h2" style={{ marginBottom: 6 }}>Most often missed</h2>
            <table className="vs-table"><tbody>
              {stats.mostForgotten.map((w) => (
                <tr key={w.id}><td><Link to={`${HOME}/${w.id}?flag=Forgotten&sort=MostForgotten`} lang="en" style={{ fontWeight: 600 }}>{w.displayWord}</Link></td><td lang="ka">{shortGeorgian(w.georgian)}</td><td className="is-number">{w.progress.incorrectCount} missed</td></tr>
              ))}
            </tbody></table>
          </section>
        )}
      </div>
    </div>
  );
}
