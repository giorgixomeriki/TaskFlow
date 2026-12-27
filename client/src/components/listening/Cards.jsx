import { Link, useLocation } from 'react-router-dom';
import Icon, { IconButton } from '../vocab/Icon';
import { CATEGORIES, HOME, KINDS, lengthOf, percent, stateOf } from './listening';
import { useListening } from './useListening';

/** Opens something over the page one is on, which keeps its place and its filters. */
export function useOpenLink() {
  const { pathname, search } = useLocation();
  return (key, step) => { const params = new URLSearchParams(search); params.set('open', key); if (step) params.set('step', step); else params.delete('step'); return { pathname, search: params.toString() }; };
}
/** From another part of the app; closing it leads back there. */
export const linkFrom = (key, from) => ({ to: `${HOME}/explore?open=${encodeURIComponent(key)}`, state: { from } });

export function Picture({ resource: r }) {
  return (
    <span className={`ls-picture is-${r.category}`}>
      {r.isLesson
        ? <><Icon name="headphones" /><span className="ls-quote">{r.intro}</span></>
        : <img src={`https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`} alt="" loading="lazy" width="320" height="180" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
      <span className="ls-length">{lengthOf(r)}</span>
    </span>
  );
}

export const facts = (r) => [KINDS[r.kind], CATEGORIES[r.category], r.accent].filter(Boolean).filter((x, i, all) => all.indexOf(x) === i).join(', ');

/** @param {{resource: object, reason?: string, step?: string, children?: React.ReactNode}} props */
export default function Card({ resource: r, reason, step, children }) {
  const { itemOf, mark, studio } = useListening();
  const open = useOpenLink();
  const item = itemOf(r.key);
  const state = stateOf(item);
  const score = studio?.scores.find((s) => s.key === r.key);
  const done = state === 'started' && !r.isLesson ? percent(item.positionSeconds, r.seconds) : null;
  return (
    <article className="vs-card ls-card">
      <Link to={open(r.key, step)} className="ls-open">
        <Picture resource={r} />
        {done > 0 && <span className="vs-bar ls-watched"><i style={{ width: `${Math.min(100, done)}%` }} /></span>}
        <span className="ls-about">
          <b lang="en">{r.title}</b>
          <span className="vs-muted">{r.by}</span>
          {reason && <span className="ls-reason">{reason}</span>}
        </span>
      </Link>
      <div className="ls-foot">
        <span className="ls-level">{r.level}</span>
        <span className="vs-muted vs-grow">{state === 'done' ? <span className="vs-good"><Icon name="check" />Done{score && `, ${score.bestPercent}%`}</span> : [CATEGORIES[r.category], r.accent].filter(Boolean).join(', ')}</span>
        <IconButton icon="heart" label={`Favourite: ${r.title}`} on={item.isFavorite} onClick={() => mark(r.key, { Favorite: item.isFavorite ? null : 'true' })} />
        <IconButton icon="clock" label={`Watch later: ${r.title}`} on={item.isLater} filled={false} onClick={() => mark(r.key, { Later: item.isLater ? null : 'true' })} />
      </div>
      {children}
    </article>
  );
}

export const Cards = ({ list, reasons, step }) => <div className="ls-cards">{list.map((r) => <Card key={r.key} resource={r} reason={reasons?.[r.key]} step={step} />)}</div>;

/** One line instead of a card, for lists beside something else. */
export function Line({ resource: r, link, note, children }) {
  return (
    <li className="ls-line">
      <Link {...link}><Picture resource={r} /><span className="vs-grow"><b lang="en">{r.title}</b><span className="vs-muted">{note ?? [r.by, facts(r)].join(', ')}</span></span></Link>
      <span className="ls-level">{r.level}</span>
      {children}
    </li>
  );
}
