import { useCallback, useEffect, useState } from 'react';
import { listeningOffline, useListeningOffline } from '../../offline/offline';
import { getListeningLesson } from '../../services/englishListeningService';
import LoadError from '../LoadError';
import LoadingSpinner from '../LoadingSpinner';
import Icon from '../vocab/Icon';
import { useStudio } from '../vocab/VocabularyStudio';
import { Line, useOpenLink } from './Cards';
import LessonPage from './LessonPage';
import { stateOf } from './listening';
import { useListening } from './useListening';
import VideoPage from './VideoPage';

const NEXT = 3;

/** What fits after this: the same topics first, then what is suggested anyway. */
function Next({ resource }) {
  const { resources, studio, byKey, itemOf } = useListening();
  const open = useOpenLink();
  const isNew = (r) => r && r.key !== resource.key && stateOf(itemOf(r.key)) !== 'done';
  const near = resources.filter((r) => isNew(r) && r.level === resource.level && [...r.grammar, ...r.vocabulary].some((t) => [...resource.grammar, ...resource.vocabulary].includes(t)));
  const list = [...new Set([...near.slice(0, 2), ...studio.suggestions.map((s) => byKey.get(s.key)).filter(isNew), ...near])].slice(0, NEXT);
  return <section className="vs-stack"><h2 className="vs-h2">Listen next</h2><ul className="ls-lines">{list.map((r) => <Line key={r.key} resource={r} link={{ to: open(r.key) }} />)}</ul></section>;
}

function Download({ slug }) {
  const { days, busy, failed } = useListeningOffline();
  const { notify } = useStudio();
  if (days.some((d) => d.date === slug) && !busy[slug]) return <a href={`/offline/listening/${slug}`} className="vs-btn is-plain"><span className="vs-good vs-row"><Icon name="check" /></span>Downloaded</a>;
  const download = async () => notify(await listeningOffline.download(slug) ? 'Downloaded. This lesson works without a connection.' : 'The download didn’t finish. Check the connection and try again.');
  return <button type="button" className="vs-btn is-plain" disabled={!!busy[slug]} onClick={download}><Icon name="download" />{busy[slug] ? 'Downloading…' : failed[slug] ? 'Try the download again' : 'Download'}</button>;
}

function Lesson({ resource, ...rest }) {
  const [data, setData] = useState(null);
  const [isFailed, setIsFailed] = useState(false);
  const load = useCallback(() => { setIsFailed(false); getListeningLesson(resource.slug).then(setData).catch(() => setIsFailed(true)); }, [resource.slug]);
  useEffect(() => { load(); }, [load]);
  if (!data) return isFailed ? <LoadError message="The lesson could not be loaded." onRetry={load} /> : <LoadingSpinner />;
  return <LessonPage resource={resource} lesson={data.lesson} words={data.words} {...rest} />;
}

/** One video or lesson, over the page it was opened from. */
export default function Resource({ resourceKey, firstStep, onClose }) {
  const { byKey } = useListening();
  const resource = byKey.get(resourceKey);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !e.target.closest?.('input, textarea, select')) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const View = resource?.isLesson ? Lesson : VideoPage;
  return (
    <div className="vs-page ls-page">
      <div className="vs-stack">
        <div className="vs-row"><button type="button" className="vs-btn is-plain" onClick={onClose}><Icon name="previous" />Back</button><span className="vs-grow" />{resource?.isLesson && <Download slug={resource.slug} />}</div>
        {resource ? <View resource={resource} firstStep={firstStep} onClose={onClose} next={<Next resource={resource} />} /> : <div className="vs-empty"><h1 className="vs-h2">This isn’t in the library any more</h1><button type="button" className="vs-btn is-primary" onClick={onClose}>Back</button></div>}
      </div>
    </div>
  );
}
