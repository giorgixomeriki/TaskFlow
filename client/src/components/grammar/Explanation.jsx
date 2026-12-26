import { useState } from 'react';
import { IconButton } from '../vocab/Icon';
import { UNCHECKED, plainText } from './grammar';
import Visual, { Marked, PartsKey } from './Visuals';

export const Unchecked = () => <p className="vs-muted">{UNCHECKED}</p>;

export const Mistakes = ({ list }) => (
  <ul className="gs-mistakes">
    {list.map((m) => <li key={m.wrong}><p className="vs-bad" lang="en">✗ {m.wrong}</p><p className="vs-good" lang="en">✓ {m.right}</p><p className="vs-muted">{m.why}</p></li>)}
  </ul>
);

const KINDS = [['all', 'All'], ['everyday', 'Everyday'], ['work', 'At work']];

function Examples({ examples, say }) {
  const [kind, setKind] = useState('all');
  const shown = examples.filter((e) => kind === 'all' || (kind === 'work') === !!e.work);
  return (
    <section>
      <div className="vs-row"><h2 className="vs-h2 vs-grow">Examples</h2>
        <div className="vs-segments" role="group" aria-label="Which examples">{KINDS.map(([key, name]) => <button key={key} type="button" className={kind === key ? 'is-on' : ''} aria-pressed={kind === key} onClick={() => setKind(key)}>{name}</button>)}</div>
      </div>
      <ul className="gs-lines">
        {shown.map((e) => <li key={e.en} className="vs-row"><div className="vs-grow"><p lang="en">{e.en}</p><p className="vs-ka" lang="ka">{e.ka}</p></div><IconButton icon="sound" label={`Listen to: ${e.en}`} onClick={() => say(e.en)} /></li>)}
      </ul>
    </section>
  );
}

/** The explanation of one topic: the idea first, details for whoever wants them. The same with and without a connection. */
export default function Explanation({ lesson, guide, say }) {
  const [timelines, others] = [guide.visuals.filter((v) => v.kind === 'timeline'), guide.visuals.filter((v) => v.kind !== 'timeline')];
  return (
    <>
      <section className="vs-card vs-stack gs-idea">
        <p><strong>You will learn to:</strong> {guide.objective.charAt(0).toLowerCase() + guide.objective.slice(1)}</p>
        <p lang="ka">{guide.objectiveKa}</p>
        <hr />
        <p lang="ka" className="gs-ka">{lesson.georgian}</p>
        <Unchecked />
      </section>
      <section><h2 className="vs-h2">In short</h2><ul className="gs-points">{lesson.points.map((p) => <li key={p}>{p}</li>)}</ul></section>
      {timelines.length > 0 && <div className={timelines.length > 1 ? 'gs-pair' : ''}>{timelines.map((v) => <Visual key={v.title} visual={v} />)}</div>}
      <section>
        <h2 className="vs-h2">When to use it</h2>
        <ul className="gs-lines">{guide.use.map((u) => <li key={u.en}><p><strong>{u.en}</strong></p><p className="vs-ka" lang="ka">{u.ka}</p><p className="gs-example"><Marked text={u.example} /></p></li>)}</ul>
        <h2 className="vs-h2 gs-gap">When not to</h2>
        <ul className="gs-lines">{guide.avoid.map((a) => <li key={a.en}><p><strong>{a.en}</strong></p><p className="vs-ka" lang="ka">{a.ka}</p><p className="gs-example" lang="en">{a.instead}</p></li>)}</ul>
      </section>
      <section>
        <h2 className="vs-h2">How to build it</h2>
        <PartsKey texts={guide.forms.flatMap((f) => [f.formula, ...f.examples])} />
        <dl className="gs-forms">{guide.forms.map((f) => <div key={f.name}><dt>{f.name}</dt><dd><p className="gs-formula"><Marked text={f.formula} /></p>{f.examples.map((e) => <p key={e}><Marked text={e} /></p>)}</dd></div>)}</dl>
      </section>
      {others.map((v) => <Visual key={v.title} visual={v} />)}
      <Examples examples={guide.examples} say={say} />
      <section><h2 className="vs-h2">Common mistakes</h2><Mistakes list={guide.mistakes} /></section>
      <section>
        <h2 className="vs-h2">More details</h2>
        {lesson.exceptions?.length > 0 && <details className="gs-more"><summary>Exceptions</summary><ul className="gs-points">{lesson.exceptions.map((e) => <li key={e}>{e}</li>)}</ul></details>}
        {guide.details.map((d) => <details key={d.title} className="gs-more"><summary>{d.title}</summary><p>{d.text}</p></details>)}
        <details className="gs-more"><summary>More example sentences</summary><ul className="gs-points" lang="en">{lesson.examples.map((e) => <li key={e}>{e}</li>)}</ul></details>
      </section>
    </>
  );
}

/** Two or more structures side by side. */
export function ComparisonExplanation({ comparison, say }) {
  const { sides, contrasts, mistakes } = comparison;
  return (
    <>
      <div className="vs-card vs-stack gs-idea"><p><strong>{comparison.rule}</strong></p><p lang="ka" className="gs-ka">{comparison.ruleKa}</p><Unchecked /></div>
      <div className="gs-sides">
        {sides.map((s) => (
          <section key={s.name} className="vs-card vs-stack">
            <h2 className="vs-h2" lang="en">{s.name}</h2>
            <p>{s.use}</p>
            <p className="vs-ka" lang="ka">{s.useKa}</p>
            <p className="gs-formula"><Marked text={s.formula} /></p>
            {s.examples.map((e) => <div key={e} className="vs-row"><p className="vs-grow"><Marked text={e} /></p><IconButton icon="sound" label={`Listen to: ${plainText(e)}`} onClick={() => say(plainText(e))} /></div>)}
            {s.signals?.length > 0 && <p className="vs-muted">Often with: {s.signals.join(', ')}</p>}
          </section>
        ))}
      </div>
      <PartsKey texts={sides.flatMap((s) => [s.formula, ...s.examples])} />
      <section>
        <h2 className="vs-h2">The same words, a different meaning</h2>
        <ul className="gs-lines">{contrasts.map((c) => <li key={c.a}><div className="gs-contrast" lang="en"><p>{c.a}</p><p>{c.b}</p></div><p className="vs-muted">{c.note}</p></li>)}</ul>
      </section>
      <section><h2 className="vs-h2">Watch out</h2><Mistakes list={mistakes} /></section>
    </>
  );
}
