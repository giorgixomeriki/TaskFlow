import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import Explanation, { ComparisonExplanation } from '../components/grammar/Explanation';
import runs, { keepRun, runKey } from '../components/grammar/runs';
import { runSource, startRun } from '../components/grammar/offlineRun';
import SHEETS, { topicSheet } from '../components/grammar/sheets';
import { plainText } from '../components/grammar/grammar';
import Icon from '../components/vocab/Icon';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { plural } from '../components/vocab/words';
import { saveSheetPdf } from '../offline/exports';
import { deviceToday, getAccount, grammarOffline, useGrammarOffline } from '../offline/offline';
import { Sheet } from './GrammarSheetsPage';
import { SessionPlayer } from './LearnSessionPage';
import { Shell } from './OfflinePage';
import '../components/learn/learn.css';
import '../components/grammar/grammar.css';

const HOME = '/offline/grammar';
const Missing = ({ text }) => <div className="vs-page"><div className="vs-empty"><h1 className="vs-h2">{text}</h1><Link to="/offline" className="vs-btn is-primary">All downloads</Link></div></div>;

/** Practice on the device. Every answer is stored before its result is shown, and goes to the account with the next connection. */
function Practice({ pack, comparison }) {
  const { slug } = pack.guide.topic;
  // One source for the whole practice: the copy changes with every answer, and must not start it again.
  const [source] = useState(() => {
    const key = runKey(slug, comparison);
    const kept = runs.get()[key];
    const run = kept?.items.every((i) => !i.key || pack.exercises.some((e) => e.key === i.key)) ? kept : startRun(pack, comparison);
    return runSource(run, pack.exercises, { keep: (r) => keepRun(key, r), store: (record) => grammarOffline.add([record], deviceToday()) });
  });
  return <div className="vs-page gs-play"><SessionPlayer source={source} back={`${HOME}/${slug}`} isOffline /></div>;
}

function Topic({ pack }) {
  const { say, notify } = useStudio();
  const [params, setParams] = useSearchParams();
  const kept = runs.use();
  const { guide: { topic, lesson, guide }, comparisons, exercises } = pack;
  const comparison = comparisons.find((c) => c.slug === params.get('compare'));
  const own = exercises.filter((e) => !e.key.startsWith('compare:'));
  const label = (run, start) => (run ? `Continue, ${run.items.filter((i) => i.feedback).length} of ${run.items.length}` : start);
  if (comparison) {
    return (
      <div className="vs-page" key={comparison.slug}>
        <div className="vs-stack">
          <Link to={`${HOME}/${topic.slug}`} className="vs-muted vs-under">{topic.title}</Link>
          <div><h1 className="vs-title">{comparison.title}</h1><p className="vs-ka" lang="ka">{comparison.titleKa}</p></div>
          <ComparisonExplanation comparison={comparison} say={say} />
          <div className="gs-actions"><Link to={`${HOME}/${topic.slug}/practice?compare=${comparison.slug}`} className="vs-btn is-primary is-large">{label(kept[runKey(topic.slug, comparison.slug)], 'Practise the difference')}</Link></div>
        </div>
      </div>
    );
  }
  const save = () => saveSheetPdf(`grammar-${topic.slug}`, topicSheet(pack.guide, plainText)).catch(() => notify('The PDF couldn’t be made.'));
  return (
    <div className="vs-page" key="topic">
      <div className="vs-stack">
        <Link to="/offline" className="vs-muted vs-under">All downloads</Link>
        <div><h1 className="vs-title">{topic.title}</h1><p className="vs-ka" lang="ka">{topic.titleKa}</p></div>
        <div className="gs-actions"><Link to={`${HOME}/${topic.slug}/practice`} className="vs-btn is-primary is-large"><Icon name="play" />{label(kept[topic.slug], 'Practise')}</Link><span className="vs-muted">{own.filter((e) => e.seen === 2).length} of {plural(own.length, 'exercise')} right the last time</span></div>
        <Explanation lesson={lesson} guide={guide} say={say} />
        {comparisons.length > 0 && <section><h2 className="vs-h2">Easy to confuse</h2><div className="vs-choices gs-gap">{comparisons.map((c) => <button key={c.slug} type="button" className="vs-option" onClick={() => setParams({ compare: c.slug })}><b>{c.title}</b></button>)}</div></section>}
        <div><button type="button" className="vs-btn" onClick={save}><Icon name="download" />Save as PDF</button></div>
      </div>
    </div>
  );
}

/** A downloaded grammar topic: its explanation, its comparisons and its exercises. */
export default function OfflineGrammarPage({ isPlaying = false }) {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const { isLoaded, days } = useGrammarOffline();
  const pack = days.find((d) => d.date === slug);
  const comparison = pack?.comparisons.find((c) => c.slug === params.get('compare'))?.slug;
  return (
    <Shell isPlaying={isPlaying} back="/english/grammar" backLabel="Grammar">
      {!isLoaded ? <div className="vs-page"><LoadingSpinner /></div>
        : !pack || !getAccount() ? <Missing text="This topic isn’t on this device" />
        : isPlaying ? <Practice key={comparison ?? ''} pack={pack} comparison={comparison} /> : <Topic pack={pack} />}
    </Shell>
  );
}

function SheetBody() {
  const { key } = useParams();
  const { notify } = useStudio();
  const sheet = useMemo(() => SHEETS.find((s) => s.key === key), [key]);
  if (!sheet) return <Missing text="There is no such sheet" />;
  return <div className="vs-page"><div className="vs-stack"><Link to="/offline" className="vs-muted vs-under">All downloads</Link><Sheet sheet={sheet} notify={notify} /></div></div>;
}

/** Cheat sheets are part of the app, so they are there as soon as the app is. */
export const OfflineSheetPage = () => <Shell back="/english/grammar" backLabel="Grammar"><SheetBody /></Shell>;
