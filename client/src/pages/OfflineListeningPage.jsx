import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { emptyItem, resourcesOf } from '../components/listening/listening';
import LessonPage from '../components/listening/LessonPage';
import { ListeningContext } from '../components/listening/useListening';
import LoadingSpinner from '../components/LoadingSpinner';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { deviceToday, listeningOffline, useListeningOffline } from '../offline/offline';
import { Shell } from './OfflinePage';
import '../components/grammar/grammar.css';
import '../components/listening/listening.css';

function Lesson({ copy }) {
  const navigate = useNavigate();
  const { notify } = useStudio();
  // Once, so that a copy brought up to date meanwhile doesn't start the recording again.
  const [{ lesson, words, audio }] = useState(copy);
  const [resource] = useState(() => ({ ...resourcesOf({ videos: [], lessons: [lesson] })[0], hasRecording: !!lesson.audio }));
  const record = useCallback(({ key, activity, seconds = 0, answers, changes }) => listeningOffline.add([{ key, activity, seconds, answers, changes }], deviceToday()).catch(() => notify('This device has no room to keep your answers. Free some space and try again.')), [notify]);
  const item = copy.item ?? emptyItem(resource.key);
  const value = useMemo(() => ({ studio: null, resources: [], byKey: new Map(), today: deviceToday(), itemOf: () => item, record, mark: (key, changes) => record({ key, changes }), isOffline: true }), [item, record]);
  return (
    <ListeningContext.Provider value={value}>
      <div className="vs-page"><LessonPage resource={resource} lesson={lesson} words={words} audio={audio} onClose={() => navigate('/offline')} /></div>
    </ListeningContext.Provider>
  );
}

function Body() {
  const { slug } = useParams();
  const { isLoaded, days } = useListeningOffline();
  const copy = days.find((d) => d.date === slug);
  if (copy) return <Lesson key={slug} copy={copy} />;
  if (!isLoaded) return <div className="vs-page"><LoadingSpinner /></div>;
  return <div className="vs-page"><div className="vs-empty"><h1 className="vs-h2">This lesson isn’t on this device</h1><Link to="/offline" className="vs-btn is-primary">All downloads</Link></div></div>;
}

/** A downloaded listening lesson, the same as with a connection except for looking up words. */
export default function OfflineListeningPage() {
  return <Shell back="/english/listening" backLabel="Listening" className="gs ls"><Body /></Shell>;
}
