import { PARTS, parseMarks } from './grammar';

/** A sentence or formula with its parts in colour. The role is also in the title, so colour is never the only sign. */
export function Marked({ text }) {
  // eslint-disable-next-line react/no-array-index-key
  return <span lang="en">{parseMarks(text).map((p, i) => (p.role ? <span key={i} className={`gs-part is-${p.role}`} title={PARTS[p.role]}>{p.text}</span> : p.text))}</span>;
}

export function PartsKey({ texts }) {
  const used = new Set(texts.flatMap((t) => parseMarks(t).map((p) => p.role)));
  return <p className="gs-key">{Object.entries(PARTS).filter(([r]) => used.has(r)).map(([r, name]) => <span key={r} className={`gs-part is-${r}`}>{name}</span>)}</p>;
}

const [LEFT, WIDTH] = [16, 568];
const x = (at) => LEFT + (at / 100) * WIDTH;

/** Time runs from left to right. Labels take turns above and below the line, so they never lie on each other. */
function Timeline({ visual }) {
  const { sentence, marks, now } = visual;
  const label = (mark, i) => {
    const middle = x((mark.from + mark.to) / 2);
    const half = mark.label.length * 4;
    return <text x={Math.min(LEFT + WIDTH - half, Math.max(LEFT + half, middle))} y={i % 2 ? 112 : 34} textAnchor="middle" className="gs-label">{mark.label}</text>;
  };
  const shape = ({ kind, from, to }) => {
    if (kind === 'point') return <circle cx={x(from)} cy="70" r="7" className="gs-mark" />;
    if (kind === 'repeat') return Array.from({ length: 7 }, (_, n) => <circle key={n} cx={x(from + ((to - from) * n) / 6)} cy="70" r="5.5" className="gs-mark" />);
    if (kind === 'span') return <rect x={x(from)} y="62" width={x(to) - x(from)} height="16" rx="8" className="gs-mark is-span" />;
    return <><circle cx={x(from)} cy="70" r="7" className="gs-mark" /><path d={`M${x(from) + 10} 70H${x(to) - 12}`} className="gs-arrow" markerEnd="url(#gs-head)" /></>;
  };
  return (
    <>
      <p className="gs-sentence" lang="en">{sentence}</p>
      <svg viewBox="0 0 600 140" className="gs-timeline" role="img" aria-label={`Timeline for “${sentence}”: ${marks.map((m) => `${m.label}, ${m.from > now ? 'after now' : m.to >= now ? 'up to now' : 'before now'}`).join('; ')}.`}>
        <defs><marker id="gs-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10Z" className="gs-headfill" /></marker></defs>
        <path d={`M${LEFT} 70H${LEFT + WIDTH}`} className="gs-axis" markerEnd="url(#gs-head)" />
        <path d={`M${x(now)} 48V92`} className="gs-now" />
        <text x={x(now)} y="132" textAnchor="middle" className="gs-label is-now">now</text>
        {/* eslint-disable-next-line react/no-array-index-key */}
        {marks.map((m, i) => <g key={i}>{shape(m)}{label(m, i)}</g>)}
      </svg>
    </>
  );
}

const Transform = ({ visual }) => (
  <ol className="gs-steps">
    {/* eslint-disable-next-line react/no-array-index-key */}
    {visual.steps.map(([name, sentence], i) => <li key={i}><span className="vs-muted">{name}</span><Marked text={sentence} /></li>)}
  </ol>
);

/** Wide tables scroll inside their own box, never the page. */
export function Table({ rows, label }) {
  const [head, ...body] = rows;
  return (
    <div className="gs-table" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead><tr>{head.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>{/* eslint-disable-line react/no-array-index-key */}
        <tbody>{body.map((r) => <tr key={r.join()}>{r.map((c, i) => (i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i}>{c}</td>))}</tr>)}</tbody>{/* eslint-disable-line react/no-array-index-key */}
      </table>
    </div>
  );
}

export default function Visual({ visual }) {
  return (
    <figure className="vs-card gs-visual">
      <h3>{visual.title}</h3>
      {visual.kind === 'timeline' ? <Timeline visual={visual} /> : visual.kind === 'transform' ? <><Transform visual={visual} /><PartsKey texts={visual.steps.map((s) => s[1])} /></> : <Table rows={visual.rows} label={visual.title} />}
      <figcaption className="vs-muted">{visual.caption}</figcaption>
    </figure>
  );
}
