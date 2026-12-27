import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { deviceToday, listeningOffline } from '../../offline/offline';
import { getListeningPlan } from '../../services/englishListeningService';
import Icon, { IconButton } from '../vocab/Icon';
import { onDay } from '../vocab/plan';
import { useStudio } from '../vocab/VocabularyStudio';
import { plural } from '../vocab/words';
import { linkFrom } from './Cards';
import { HOME } from './listening';

/** Listening in the calendar. If it can't be loaded, the words are still there. */
export function useListeningPlan(from, to) {
  const [state, setState] = useState({ days: new Map(), dailyMinutes: 15, isLoaded: false });
  const load = useCallback(async () => {
    try { await listeningOffline.flush(); const plan = await getListeningPlan(from, to); setState({ dailyMinutes: plan.dailyMinutes, days: new Map(plan.days.map((d) => [d.date, d])), isLoaded: true }); } catch { setState((s) => ({ ...s, isLoaded: false })); }
  }, [from, to]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export const minutesHeard = (day) => (day ? Math.max(day.exercises > 0 ? 1 : 0, Math.round(day.seconds / 60)) : 0);
export const describeListening = (day) => (day ? [minutesHeard(day) > 0 && `${plural(minutesHeard(day), 'minute')} of listening`, day.planned.length > 0 && `${day.planned.length} to listen to`].filter(Boolean).join(', ') : '');

/** The listening of one day, in the same plan as its words and its grammar. */
export default function PlannerListening({ date, today }) {
  const { notify } = useStudio();
  const { pathname } = useLocation();
  const { days, dailyMinutes, isLoaded, reload } = useListeningPlan(date, date);
  const day = days.get(date);
  if (!isLoaded || (date < today && !day)) return null;
  const off = async (p) => {
    try { await listeningOffline.add([{ key: p.key, seconds: 0, changes: { Planned: null } }], deviceToday()); await reload(); notify(`${p.title} is off this day`); } catch { notify('The plan wasn’t saved. Please try again.'); }
  };
  const minutes = Math.floor((day?.seconds ?? 0) / 60);
  return (
    <section className="gs-planner vs-stack">
      <div className="vs-row vs-plan-head"><h2 className="vs-h2 vs-grow">Listening</h2><Link to={HOME} className="vs-btn is-plain">Listening Studio</Link></div>
      {day?.planned.length > 0 && (
        <ul className="vs-plan-list">
          {day.planned.map((p) => (
            <li key={p.key} className="vs-plan-row gs-planned">
              <span className={`vs-done${p.isDone ? ' is-on' : ''}`}>{p.isDone && <Icon name="check" />}</span>
              <Link {...linkFrom(p.key, pathname)} className="vs-grow"><b lang="en">{p.title}</b><span className="vs-muted">{p.level}, {plural(p.minutes, 'minute')}</span></Link>
              {date === today && <Link {...linkFrom(p.key, pathname)} className={`vs-btn${p.isDone ? '' : ' is-primary'}`}>{p.isDone ? 'Listen again' : 'Start'}</Link>}
              {!p.isDone && <IconButton icon="close" label={`Take ${p.title} off this day`} onClick={() => off(p)} />}
            </li>
          ))}
        </ul>
      )}
      {date <= today && (minutes > 0 || day?.total > 0 || date === today) && <p className="vs-muted">{date === today ? `${minutes} of ${dailyMinutes} minutes heard today.` : minutes > 0 && `${plural(minutes, 'minute')} heard.`}{day?.total > 0 && ` ${day.correct} of ${plural(day.total, 'answer')} right.`}</p>}
      {date >= today && <div className="gs-actions">{date === today && <Link to={HOME} className="vs-btn">Today’s listening session</Link>}<Link to={`${HOME}/explore`} className="vs-btn is-plain">Choose something for {onDay(date, today)}</Link></div>}
    </section>
  );
}
