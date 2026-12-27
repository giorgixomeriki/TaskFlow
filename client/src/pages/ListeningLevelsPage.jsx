import { useSearchParams } from 'react-router-dom';
import { Cards } from '../components/listening/Cards';
import { CATEGORIES, LEVELS, LEVEL_ABOUT, findResources, stateOf } from '../components/listening/listening';
import { useListening } from '../components/listening/useListening';
import { plural } from '../components/vocab/words';

const FEW = 6;

export default function ListeningLevelsPage() {
  const { resources, itemOf, level: mine } = useListening();
  const [params, setParams] = useSearchParams();
  const level = LEVELS.includes(params.get('level')) ? params.get('level') : mine;
  const wide = params.get('all');
  const set = (change) => setParams((old) => { const next = new URLSearchParams(old); Object.entries(change).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k))); return next; }, { replace: true });
  const own = findResources(resources, { level }, itemOf, level);
  const groups = [['Lesson', 'Lessons with exercises', own.filter((r) => r.isLesson)], ...Object.entries(CATEGORIES).map(([key, name]) => [key, name, own.filter((r) => !r.isLesson && r.category === key)])].filter(([, , list]) => list.length);
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <h1 className="vs-title">By level</h1>
        <div className="ls-levels" role="group" aria-label="Level">
          {LEVELS.map((l) => { const all = resources.filter((r) => r.level === l); const done = all.filter((r) => stateOf(itemOf(r.key)) === 'done').length; return <button key={l} type="button" className={l === level ? 'is-on' : ''} aria-pressed={l === level} onClick={() => set({ level: l, all: '' })}><b>{l}</b>{l === mine && <span className="ls-yours">Your level</span>}<span className="vs-muted">{LEVEL_ABOUT[l]}</span><span className="vs-muted">{all.length} to hear{done > 0 && `, ${done} done`}</span></button>; })}
        </div>
        {groups.map(([key, name, list]) => (
          <section key={key} className="vs-stack">
            <div className="vs-row"><h2 className="vs-h2 vs-grow">{name}</h2>{list.length > FEW && <button type="button" className="vs-btn is-plain" onClick={() => set({ all: wide === key ? '' : key })}>{wide === key ? 'Show fewer' : `Show all ${list.length}`}</button>}</div>
            <Cards list={wide === key ? list : list.slice(0, FEW)} />
          </section>
        ))}
        <p className="vs-muted">{plural(own.length, 'video or lesson', 'videos and lessons')} at {level}. Levels come from the publisher where they give one; the others are estimates.</p>
      </div>
    </div>
  );
}
