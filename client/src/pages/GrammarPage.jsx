import { Link, Navigate, useParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import GrammarLessonView from '../components/GrammarLessonView';
import { HOME } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';

/** One of the earlier reading lessons, with what was done in it. The topics of the studio have replaced them, but nothing was removed. */
export default function EarlierLessonPage() {
  const { slug } = useParams();
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <Link to={HOME} className="en-ghost">← Grammar</Link>
      <EnglishConnectGate><GrammarLessonView key={slug} slug={slug} /></EnglishConnectGate>
    </div>
  );
}

/** Old addresses, such as /english/grammar/reported-speech, lead to the topic that has the lesson in it. */
export function OldGrammarAddress() {
  const { slug } = useParams();
  const { studio } = useGrammar();
  const topic = studio.topics.find((t) => t.progress.lessons.includes(slug)) ?? studio.topics.find((t) => t.slug === slug);
  return <Navigate to={topic ? `${HOME}/topics/${topic.slug}` : HOME} replace />;
}
