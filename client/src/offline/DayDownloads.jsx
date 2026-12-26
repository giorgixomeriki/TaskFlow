import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/vocab/Icon';
import { longDay } from '../components/vocab/plan';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { getOfflineDay } from '../services/vocabularyStudioService';
import { saveCsv, savePdf } from './exports';
import offline, { useOffline } from './offline';

export const DownloadsLink = () => <Link to="/offline" className="vs-btn" aria-label="Offline downloads" title="Offline downloads"><Icon name="download" /></Link>;

const idsOf = ({ words }) => words.map((w) => w.item.id).sort().join();

/** @returns {'none'|'busy'|'failed'|'old'|'ready'} old: the plan has changed since */
export function downloadState({ days, busy, failed }, date, day) {
  const kept = days.find((d) => d.date === date);
  if (busy[date]) return 'busy';
  if (failed[date]) return 'failed';
  return !kept ? 'none' : day && idsOf(kept.day) !== idsOf(day) ? 'old' : 'ready';
}

/** @param {{date: string, load: () => Promise<object> | object}} props load gives the day as it is downloaded */
export function ExportButtons({ date, load, onError }) {
  const [busy, setBusy] = useState('');
  const run = async (kind) => {
    setBusy(kind);
    try { const data = await load(); if (kind === 'PDF') await savePdf(date, longDay(date, true), data); else saveCsv(date, data); } catch { onError(`The ${kind} couldn’t be made. Check the connection and try again.`); }
    setBusy('');
  };
  return ['PDF', 'CSV'].map((kind) => <button key={kind} type="button" className="vs-btn" disabled={!!busy} aria-label={`Save as ${kind}`} onClick={() => run(kind)}>{busy === kind ? 'Making…' : kind}</button>);
}

/** Under a day in the planner: keep it on this device, or save it as a file. */
export default function DayDownloads({ day }) {
  const { notify } = useStudio();
  const { date } = day.counts;
  const state = downloadState(useOffline(), date, day);
  const download = async () => notify(await offline.download(date) ? 'Downloaded. You can study this day without a connection.' : 'The download didn’t finish. Check the connection and try again.');
  return (
    <div className="vs-row">
      {state === 'ready'
        ? <Link to={`/offline/${date}`} className="vs-btn"><span className="vs-good vs-row"><Icon name="check" /></span>Downloaded</Link>
        : <button type="button" className="vs-btn" disabled={state === 'busy'} onClick={download}><Icon name="download" />{{ none: 'Download for offline', busy: 'Downloading…', failed: 'Try the download again', old: 'Update the download' }[state]}</button>}
      <ExportButtons date={date} load={() => getOfflineDay(date)} onError={notify} />
    </div>
  );
}
