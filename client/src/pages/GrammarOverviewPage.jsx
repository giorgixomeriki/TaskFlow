import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StartPractice from '../components/learn/StartPractice';
import { CATEGORIES, HOME, LEVELS, PURPOSES, STATUSES } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import { Minutes } from '../components/grammar/PlanTopic';
import Icon from '../components/vocab/Icon';
import { usePrefs } from '../components/vocab/usePrefs';
import { messageOf, plural } from '../components/vocab/words';
import { getGrammarPlan } from '../services/englishGrammarService';
import { setLevel } from '../services/englishLearnService';

const SHOWN = 5;

export function Continue({ active }) {
  return <Link to={`/english/learn/${active.id}`} state={{ from: HOME }} className="vs-btn is-primary is-large"><Icon name="play" />Continue your session, {active.stepsDone} of {active.stepsTotal}</Link>;
}

/** One click for a whole grammar day. The topic is the planned one, or the next on the path. */
function Today({ studio }) {
  const [prefs, setPrefs] = usePrefs();
  const [plan, setPlan] = useState(null);
  useEffect(() => { getGrammarPlan(studio.today, studio.today).then((p) => setPlan(p.days[0] ?? { planned: [] })).catch(() => setPlan({ planned: [] })); }, [studio.today]); // without it the next topic is offered
  const planned = plan?.planned.find((p) => !p.isStudied);
  const done = plan?.planned.filter((p) => p.isStudied) ?? [];
  const next = studio.next && studio.topics.find((t) => t.slug === studio.next.slug);
  const minutes = prefs.grammarMinutes ?? 15;
  const { activeSession: active } = studio;
  return (
    <section className="vs-card gs-start">
      <div>
        <h1 className="vs-title">Today’s grammar</h1>
        {done.length > 0 && <p className="vs-good">Done today: {done.map((p) => p.title).join(', ')}</p>}
        {plan && (planned
          ? <p>You planned <Link className="vs-under" to={`${HOME}/topics/${planned.slug}`}>{planned.title}</Link> for today.</p>
          : next ? <p>{done.length ? 'If you want more, next' : 'Next'} is <Link className="vs-under" to={`${HOME}/topics/${next.slug}`}>{next.title}</Link>. <span className="vs-muted">{studio.next.reason}</span></p>
          : <p>Every topic is strong. New sentences will check from time to time whether it lasts.</p>)}
      </div>
      <ol className="vs-steps" aria-label="What is in it">{['Explanation', 'Practice', 'Your own sentences', 'Old mistakes', 'Revision'].map((s) => <li key={s}>{s}</li>)}</ol>
      {active && <Continue active={active} />}
      {plan && (planned || next) && (
        <div className="gs-actions">
          <Minutes value={planned ? planned.minutes : minutes} onChange={(m) => { if (planned) setPlan({ ...plan, planned: plan.planned.map((p) => (p === planned ? { ...p, minutes: m } : p)) }); else setPrefs({ grammarMinutes: m }); }} />
          <StartPractice options={{ mode: 'GrammarDaily', minutes: planned ? planned.minutes : minutes, topicSlug: planned?.slug }} label="Start today’s grammar" hasActive={!!active} className={`vs-btn is-large${active ? '' : ' is-primary'}`} />
        </div>
      )}
    </section>
  );
}

/** Only until the answers show a level, which then counts for more than what somebody says. */
function MyLevel({ studio }) {
  const { reload, notify } = useGrammar();
  const [busy, setBusy] = useState(false);
  const choose = async (level) => {
    setBusy(true);
    try { await setLevel(level); await reload(); } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
    setBusy(false);
  };
  return (
    <div className="vs-stack">
      <h2 className="vs-h2">What is your level?</h2>
      <p className="vs-muted">{studio.profileLevel ? 'Topics below it wait until last, unless your answers show a gap.' : 'Then you don’t have to start with topics you already know.'} Between two levels, choose the lower one.</p>
      <div className="vs-segments gs-level" role="group" aria-label="My level">{Object.entries(LEVELS).map(([key, name]) => <button key={key} type="button" title={name} disabled={busy} className={studio.profileLevel === key ? 'is-on' : ''} aria-pressed={studio.profileLevel === key} onClick={() => choose(key)}>{key}</button>)}</div>
    </div>
  );
}

const why = (t) => (t.progress.hasSlipped ? 'The last check went badly' : t.openMistakes ? plural(t.openMistakes, 'open mistake') : 'Time to check whether it lasted');

export function TopicBar({ topics }) {
  const count = (status) => topics.filter((t) => t.progress.status === status).length;
  const parts = [['Strong', 'strong'], ['Practising', 'practising'], ['NeedsWork', 'need work']].map(([s, name]) => [s, count(s), name]);
  const text = [...parts.filter(([, n]) => n).map(([, n, name]) => `${n} ${name}`), `${count('NotStarted')} not practised`].join(', ');
  return <><div className="gs-bar" role="img" aria-label={text}>{parts.map(([s, n]) => n > 0 && <i key={s} className={`is-${s}`} style={{ width: `${(100 * n) / topics.length}%` }} />)}</div><p className="vs-muted">{text}</p></>;
}

export default function GrammarOverviewPage() {
  const { studio } = useGrammar();
  const { topics, reviewSlugs, weakest, activeSession } = studio;
  const bySlug = Object.fromEntries(topics.map((t) => [t.slug, t]));
  const isNew = studio.answers === 0;
  const hard = topics.filter((t) => ['Difficult', 'Unknown'].includes(t.self) && t.progress.status !== 'Strong').slice(0, SHOWN);
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Today studio={studio} />
        {(isNew || studio.level.answers < 3) && (
          <section className="vs-card gs-start">
            {studio.level.answers < 3 && <MyLevel studio={studio} />}
            <div><h2 className="vs-h2">Not sure where to start?</h2><p className="vs-muted">Fifteen questions from different topics, about ten minutes. Your answers decide what is recommended.</p></div>
            <StartPractice options={{ mode: 'Check', minutes: 15 }} label="Take the quick check" hasActive={!!activeSession} className="vs-btn" />
          </section>
        )}
        {reviewSlugs.length > 0 && (
          <section>
            <h2 className="vs-h2">Worth repeating now</h2>
            <ul className="vs-plan-list">{reviewSlugs.slice(0, SHOWN).map((s) => <li key={s} className="vs-plan-row"><Link to={`${HOME}/topics/${s}`} className="vs-grow"><b>{bySlug[s].title}</b><span className="vs-muted">{why(bySlug[s])}</span></Link></li>)}</ul>
          </section>
        )}
        {weakest.length > 0 && (
          <section className="gs-start">
            <div><h2 className="vs-h2">Where your mistakes are</h2><p>{weakest.map((s, i) => <span key={s}>{i > 0 && ', '}<Link className="vs-under" to={`${HOME}/topics/${s}`}>{bySlug[s].title}</Link></span>)}</p></div>
            <StartPractice options={{ mode: 'Weakness', minutes: 15, topicSlugs: weakest }} label="Repeat only the difficult ones" hasActive={!!activeSession} className="vs-btn" />
          </section>
        )}
        {hard.length > 0 && <section><h2 className="vs-h2">You find these difficult</h2><p>{hard.map((t, i) => <span key={t.slug}>{i > 0 && ', '}<Link className="vs-under" to={`${HOME}/topics/${t.slug}`}>{t.title}</Link> <span className="vs-muted">({STATUSES[t.self].toLowerCase()})</span></span>)}</p></section>}
        <section className="vs-stack">
          <div className="vs-row"><h2 className="vs-h2 vs-grow">Your {topics.length} topics</h2><Link to={`${HOME}/topics`} className="vs-btn">See the path</Link></div>
          <TopicBar topics={topics} />
        </section>
        <section>
          <h2 className="vs-h2">For a purpose</h2>
          <div className="vs-choices gs-gap">
            {PURPOSES.map((key) => <Link key={key} to={`${HOME}/topics?category=${key}`} className="vs-option"><b>{CATEGORIES[key]}</b><small>{plural(topics.filter((t) => t.category === key).length, 'topic')}</small></Link>)}
          </div>
        </section>
      </div>
    </div>
  );
}
