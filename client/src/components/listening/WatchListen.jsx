import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getListeningLibrary } from '../../services/englishListeningService';
import { plural } from '../vocab/words';
import { Line, linkFrom } from './Cards';
import { HOME, forGrammar, resourcesOf } from './listening';
import './listening.css';

const FEW = 3;
const PARTS = [['explain', 'Explained in a video'], ['hear', 'Heard in use'], ['practise', 'Listen and do exercises']];

/** What to watch and hear for one grammar topic. If it can't be loaded, the lesson is complete without it. */
export default function WatchListen({ slug, title, level }) {
  const { pathname, search } = useLocation();
  const [resources, setResources] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => { getListeningLibrary().then((l) => setResources(resourcesOf(l))).catch(() => setResources([])); }, []);
  if (!resources?.length) return null;
  const found = forGrammar(resources, slug, level);
  const total = PARTS.reduce((n, [key]) => n + found[key].length, 0);
  if (!total) return null;
  const isLong = PARTS.some(([key]) => found[key].length > FEW);
  return (
    <section className="vs-card vs-stack ls-inline" id="watch-and-listen">
      <div className="vs-row"><h2 className="vs-h2 vs-grow">Watch and listen</h2><Link to={`${HOME}/topics?view=grammar&topic=${slug}`} className="vs-btn is-plain">Open in Listening</Link></div>
      {PARTS.map(([key, name]) => found[key].length > 0 && (
        <div key={key}><h3 className="vs-muted">{name}</h3><ul className="ls-lines">{(isOpen ? found[key] : found[key].slice(0, FEW)).map((r) => <Line key={r.key} resource={r} link={linkFrom(r.key, `${pathname}${search}`)} />)}</ul></div>
      ))}
      {isLong && <div><button type="button" className="vs-btn" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>{isOpen ? 'Show fewer' : `Show all ${total}`}</button></div>}
      <p className="vs-muted">{plural(total, 'thing')} to watch or hear about {title}, the closest to {level} first. Videos need an internet connection.</p>
    </section>
  );
}
