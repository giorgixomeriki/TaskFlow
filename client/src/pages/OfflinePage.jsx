import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import { openAccountStores } from '../components/vocab/accountStore';
import { ACTIVITIES, buildPractice } from '../components/vocab/exercises';
import Icon, { IconButton } from '../components/vocab/Icon';
import { isFresh, keepRunning, listening, missedWords, running } from '../components/vocab/learnStores';
import { lessonKey, lessonOf, packLesson, placeOf, startLesson, unpackLesson } from '../components/vocab/lesson';
import LessonView from '../components/vocab/LessonView';
import { LISTEN_DEFAULTS, Listening, wordsToHear } from '../components/vocab/Listening';
import { dayName, longDay, addDays, isDate, onDay } from '../components/vocab/plan';
import Player, { Results } from '../components/vocab/Player';
import { pack, unpack } from '../components/vocab/sessions';
import { usePrefs } from '../components/vocab/usePrefs';
import { StudioContext } from '../components/vocab/VocabularyStudio';
import { plural, shortGeorgian } from '../components/vocab/words';
import { useAuth } from '../context/AuthContext';
import { useEnglishAuth } from '../context/EnglishAuthContext';
import useSpeech, { englishVoices } from '../hooks/useSpeech';
import { ExportButtons, downloadState } from '../offline/DayDownloads';
import ListeningDownloads from '../offline/ListeningDownloads';
import TopicDownloads from '../offline/TopicDownloads';
import offline, { deviceToday, getAccount, install, sizeText, useGrammarOffline, useInstallOffer, useIsOnline, useListeningOffline, useOffline } from '../offline/offline';
import { getPlanRange } from '../services/vocabularyStudioService';
import '../components/vocab/studio.css';

const TOAST_MS = 5000;
const DAYS_BACK = 7;
const DAYS_AHEAD = 21;
/** Those that need no sound: without a connection a phone may have no English voice. */
const OFFLINE_ACTIVITIES = ['meaning', 'match', 'gap', 'context', 'trainer', 'sentence', 'definition'];
const nothing = () => {};

const savedText = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Whether there is a connection, and whether everything studied has reached the account. */
function SyncState() {
  const isOnline = useIsOnline();
  const words = useOffline();
  const grammar = useGrammarOffline();
  const listened = useListeningOffline();
  const all = [words, grammar, listened];
  const waiting = all.reduce((n, o) => n + o.waiting, 0);
  const refused = all.reduce((n, o) => n + o.refused, 0);
  const sync = ['sending', 'failed'].find((s) => all.some((o) => o.sync === s)) ?? 'idle';
  const { isAuthenticated, isUnreachable } = useAuth();
  const { status } = useEnglishAuth();
  const isSignedOut = !isAuthenticated && !isUnreachable && !localStorage.getItem('taskflow_token');
  const text = !waiting ? (isOnline ? 'Everything is synchronized' : 'Nothing waits to be sent')
    : sync === 'sending' && isOnline ? `Synchronizing ${plural(waiting, 'answer')}…`
    : isOnline && isSignedOut ? `${plural(waiting, 'answer')} waiting. Sign in to send ${waiting === 1 ? 'it' : 'them'}.`
    : isOnline && (!isAuthenticated || status !== 'ready') ? `${plural(waiting, 'answer')} waiting for the server to wake up`
    : isOnline && refused >= waiting ? `${plural(waiting, 'answer')} couldn’t be read by the server and ${waiting === 1 ? 'stays' : 'stay'} on this device`
    : isOnline && sync === 'idle' ? `Synchronizing ${plural(waiting, 'answer')}…`
    : `${plural(waiting, 'answer')} waiting to be sent${isOnline ? '' : ' when you’re online'}`;
  return (
    <div className="vs-row vs-sync" role="status">
      <span className={`vs-badge ${isOnline ? 'is-good' : 'is-warn'}`}>{isOnline ? 'Online' : 'Offline'}</span>
      <span className={waiting ? 'vs-warn' : 'vs-muted'}>{!waiting && isOnline && <Icon name="check" />}{text}</span>
      {isOnline && isSignedOut && <a href="/login" className="vs-under">Sign in</a>}
    </div>
  );
}

/** What every page without a connection has around it. `back` is the same place with a connection. */
export function Shell({ children, isPlaying, back = '/english/vocabulary/planner', backLabel = 'Planner', className = '' }) {
  const [toast, setToast] = useState('');
  const [prefs] = usePrefs();
  const speech = useSpeech();
  const isOnline = useIsOnline();
  const { user, isAuthenticated } = useAuth();
  const { date } = useParams();
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(''), TOAST_MS); return () => clearTimeout(timer); }, [toast]);
  // Signed in, this has already happened. Without a connection the unfinished session is found by the last account.
  useEffect(() => { if (!user && getAccount()) openAccountStores(getAccount().id); }, [user]);

  const day = useOffline().days.find((d) => d.date === date);
  const say = useCallback((text, rate) => speech.speak(text, { rate: rate ?? prefs.rate, accent: prefs.accent }), [speech.speak, prefs.rate, prefs.accent]);
  const sendAnswer = useCallback((wordId, body) => offline.answer(day, wordId, body, deviceToday()), [day]);
  const markStudied = useCallback((ids) => {
    const done = new Set(day.day.words.filter((w) => w.isStudied).map((w) => w.item.id));
    const left = ids.filter((id) => !done.has(id));
    return left.length ? offline.add(left.map((wordId) => ({ wordId, action: 'Studied' })), deviceToday()) : Promise.resolve();
  }, [day]);
  const value = useMemo(() => ({ overview: null, refresh: nothing, notify: setToast, change: nothing, say, speech, sendAnswer, markStudied }), [say, speech.speaking, sendAnswer, markStudied]);
  return (
    <StudioContext.Provider value={value}>
      <div className={`vs is-offline-app ${className}${prefs.hideGeorgian ? ' hides-ka' : ''}`} data-theme={prefs.theme}>
        <header className="vs-offline-bar">
          <div className="vs-row">
            <strong className="vs-grow">Offline downloads</strong>
            {isOnline && isAuthenticated && !isPlaying && <a href={back} className="vs-btn">{backLabel}</a>}
          </div>
          <SyncState />
        </header>
        {children}
        {toast && <div className="vs-toast" role="status"><span>{toast}</span></div>}
      </div>
    </StudioContext.Provider>
  );
}

function InstallCard() {
  const offer = useInstallOffer();
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isInstalled) return null;
  return (
    <section className="vs-card vs-row">
      <p className="vs-grow">{offer ? 'Open TaskFlow from your home screen, with or without a connection.' : 'To open TaskFlow from your home screen, choose “Add to Home screen” or “Install app” in the browser’s menu.'}</p>
      {offer && <button type="button" className="vs-btn is-primary" onClick={install}>Add to home screen</button>}
    </section>
  );
}

/** Days of the plan that aren't on the device yet. Needs a connection. */
function MoreDays() {
  const state = useOffline();
  const { status } = useEnglishAuth();
  const isOnline = useIsOnline();
  const [range, setRange] = useState(null);
  const [isFailed, setIsFailed] = useState(false);
  const [picked, setPicked] = useState(new Set());
  const canAsk = isOnline && status === 'ready';
  const load = useCallback(() => { setIsFailed(false); getPlanRange(addDays(deviceToday(), -DAYS_BACK), addDays(deviceToday(), DAYS_AHEAD)).then(setRange).catch(() => setIsFailed(true)); }, []);
  useEffect(() => { if (canAsk) load(); }, [canAsk, load]);

  const isBusy = Object.keys(state.busy).length > 0;
  const days = range?.days.filter((d) => (d.planned > 0 || (d.reviews > 0 && d.date === range.today)) && downloadState(state, d.date) !== 'ready') ?? [];
  const chosen = days.filter((d) => picked.has(d.date));
  const toggle = (date) => setPicked((old) => { const next = new Set(old); if (!next.delete(date)) next.add(date); return next; });
  const download = async () => { for (const { date } of chosen) if (await offline.download(date)) setPicked((old) => new Set([...old].filter((d) => d !== date))); }; // eslint-disable-line no-await-in-loop

  return (
    <section className="vs-stack">
      <h2 className="vs-h2">Download more days</h2>
      {!isOnline ? <p className="vs-muted">You need a connection to download days.</p>
        : isFailed ? <div className="vs-row"><p>Your plan couldn’t be loaded.</p><button type="button" className="vs-btn" onClick={load}>Try again</button></div>
        : !range ? <p className="vs-muted">{canAsk || status === 'checking' ? 'Loading your plan…' : 'The server isn’t answering yet.'}</p>
        : days.length === 0 ? <p className="vs-muted">{state.days.length ? 'All planned days from the last week to three weeks ahead are on this device.' : 'No words are planned yet. Plan some in the planner first.'}</p> : (
          <>
            <ul className="vs-plan-list">
              {days.map((d) => (
                <li key={d.date} className="vs-plan-row">
                  <label className="vs-check vs-grow"><input type="checkbox" checked={picked.has(d.date)} disabled={state.busy[d.date]} onChange={() => toggle(d.date)} /><span><b>{dayName(d.date, range.today)}</b> {[d.planned && plural(d.planned, 'word'), d.reviews && plural(d.reviews, 'review')].filter(Boolean).join(', ')}</span></label>
                  <span className={state.failed[d.date] ? 'vs-bad' : 'vs-muted'}>{state.busy[d.date] ? 'Downloading…' : state.failed[d.date] ? 'Not finished' : ''}</span>
                </li>
              ))}
            </ul>
            <div className="vs-row">
              <button type="button" className="vs-btn is-primary is-large" disabled={!chosen.length || isBusy} onClick={download}><Icon name="download" />{isBusy ? 'Downloading…' : chosen.length ? `Download ${plural(chosen.length, 'day')}` : 'Download'}</button>
              {chosen.length < days.length && <button type="button" className="vs-btn is-plain is-large" disabled={isBusy} onClick={() => setPicked(new Set(days.map((d) => d.date)))}>Select all</button>}
            </div>
          </>
        )}
    </section>
  );
}

function Downloads() {
  const { isLoaded, days, busy } = useOffline();
  const today = deviceToday();
  if (!isLoaded) return <div className="vs-page"><LoadingSpinner /></div>;
  if (!getAccount()) return <div className="vs-page"><div className="vs-empty"><h1 className="vs-h2">Sign in to see your downloads</h1><p className="vs-muted">Downloads belong to one account.</p><a href="/login" className="vs-btn is-primary">Sign in</a></div></div>;
  return (
    <div className="vs-page">
      <div className="vs-stack vs-plan">
        <section className="vs-stack">
          <h1 className="vs-title">On this device</h1>
          {days.length === 0 && <p className="vs-muted">Nothing yet. Download a day, and you can study it without a connection.</p>}
          {days.length > 0 && (
            <ul className="vs-plan-list">
              {days.map((d) => (
                <li key={d.date} className="vs-plan-row">
                  <span className="vs-good" title="Downloaded"><Icon name="check" /></span>
                  <Link to={`/offline/${d.date}`} className="vs-grow"><b>{dayName(d.date, today)}</b><span className="vs-muted">{plural(d.set.words.length, 'word')}, {d.day.words.filter((w) => w.isStudied).length} studied</span><span className="vs-muted">{busy[d.date] ? 'Downloading…' : `Downloaded ${savedText(d.savedAt)}, ${sizeText(d.bytes)}`}</span></Link>
                  <Link to={`/offline/${d.date}`} className="vs-btn is-primary">Open</Link>
                  <IconButton icon="close" label={`Remove ${dayName(d.date, today)} from this device`} onClick={() => offline.remove(d.date)} />
                </li>
              ))}
            </ul>
          )}
          {days.length > 0 && <p className="vs-muted">{sizeText(days.reduce((n, d) => n + d.bytes, 0))} in all. Removing a day here doesn’t change your plan, and answers that wait to be sent are kept.</p>}
        </section>
        <MoreDays />
        <TopicDownloads />
        <ListeningDownloads />
        <InstallCard />
      </div>
    </div>
  );
}

/** A voice that is on the device itself. Online voices are silent without a connection. */
const hasOwnVoice = () => 'speechSynthesis' in window && englishVoices().some((v) => v.localService);

function DayPage({ date, download, onPlay, onLesson, onListen }) {
  const [error, setError] = useState('');
  const today = deviceToday();
  const { words, reviews, counts } = download.day;
  const left = words.filter((w) => !w.isStudied && !w.movedTo).length;
  const all = words.map((w) => w.item.id);
  const stored = running.use();
  const isHere = (kept) => isFresh(kept) && kept.words.every((w) => download.accepted[w.item.id]); // one begun in the planner may have newer words
  const lesson = isHere(stored[lessonKey(date)]) ? stored[lessonKey(date)] : null;
  const session = isFresh(stored.offline) && stored.offline.date === date ? stored.offline : null;
  const missed = missedWords.use().filter((id) => all.includes(id));

  const learn = async (only) => {
    setError('');
    const kept = stored[lessonKey(date, only)];
    if (isHere(kept) && kept.kind === 'Daily') { onLesson(unpackLesson(kept)); return; }
    const parts = only ? { cards: all, recall: all, exam: all, repeat: missed } : lessonOf({ ...download.day, today });
    const made = startLesson({ set: download.set, date, only, ...parts, startedAt: Date.now() });
    if (!made) { setError('There is nothing to study on this day.'); return; }
    try {
      // Starting is the decision to learn these words, so their first answers count, like in the planner.
      const added = only === 'exam' ? [] : download.set.words.filter((w) => w.item.state === 'Unseen' && (parts.cards.includes(w.item.id) || parts.recall.includes(w.item.id))).map((w) => ({ wordId: w.item.id, action: 'Start' }));
      if (added.length) await offline.add(added, today);
    } catch { setError('This device has no room to keep your answers. Free some space and try again.'); return; }
    keepRunning(lessonKey(date, only), packLesson(made));
    onLesson(made);
  };
  const play = (activity) => {
    setError('');
    const { questions } = buildPractice(activity, download.set, download.set.words.length);
    if (!questions.length) { setError('None of these words fits this exercise.'); return; }
    const next = { date, activity, questions, startedAt: Date.now() };
    keepRunning('offline', pack(next));
    onPlay(next);
  };
  const list = [...words.map((w) => ({ ...w, note: w.isRecalled ? 'Recalled' : w.isStudied ? 'Studied' : '' })), ...reviews.map((r) => ({ ...r, note: 'Review' }))];
  return (
    <div className="vs-page">
      <div className="vs-stack vs-plan">
        <div className="vs-row"><Link to="/offline" className="vs-icon" aria-label="All downloads"><Icon name="previous" /></Link><h1 className="vs-title vs-grow">{longDay(date)}</h1></div>
        <p>{plural(words.length, 'word')}, {words.length - left} studied{reviews.length > 0 && `, and ${plural(reviews.length, 'review')}`}.</p>
        {date > today && <p className="vs-muted">Planned for {onDay(date, today)}. If you start now, your answers count as reviews, and the day’s list stays open.</p>}
        {error && <p className="vs-bad" role="alert">{error}</p>}
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" onClick={() => learn()}>{!lesson && <Icon name="play" />}{lesson ? `Continue: ${placeOf(lesson)}` : left && left < words.length ? `Continue: ${plural(left, 'word')}` : left ? 'Start learning' : 'Study again'}</button>
          {session && <button type="button" className="vs-btn is-large" onClick={() => onPlay(unpack(session))}>Continue {ACTIVITIES[session.activity]?.name ?? 'the session'}, {(session.progress?.at ?? 0) + 1} of {session.progress?.queue.length ?? session.questions.length}</button>}
        </div>
        {words.length > 0 && (
          <div className="vs-ways" role="group" aria-label="One activity with this day’s words">
            <button type="button" className="vs-btn" onClick={() => learn('cards')}>Flashcards</button>
            <button type="button" className="vs-btn" onClick={() => learn('recall')}>Recall</button>
            <button type="button" className="vs-btn" disabled={!missed.length} onClick={() => learn('repeat')}>Missed{missed.length > 0 && ` (${missed.length})`}</button>
            <button type="button" className="vs-btn" onClick={() => learn('exam')}>Exam{counts.exam && ` ${counts.exam.correct}/${counts.exam.questions}`}</button>
            <button type="button" className="vs-btn" onClick={() => (hasOwnVoice() ? onListen(download.set.words.filter((w) => all.includes(w.item.id))) : setError('This device has no English voice of its own, so listening needs a connection.'))}>Listen</button>
          </div>
        )}
        <section>
          <h2 className="vs-h2" style={{ marginBottom: 10 }}>Games and sentences</h2>
          <div className="vs-choices">{OFFLINE_ACTIVITIES.map((key) => <button key={key} type="button" className="vs-option" onClick={() => play(key)}>{ACTIVITIES[key].name}<small>{ACTIVITIES[key].about}</small></button>)}</div>
        </section>
        <section>
          <h2 className="vs-h2">Words</h2>
          <ul className="vs-plan-list">
            {list.map(({ item, note }) => (
              <li key={item.id} className="vs-plan-row">
                <details className="vs-grow vs-word"><summary><b lang="en">{item.displayWord}</b><span className="vs-ka" lang="ka">{shortGeorgian(item.georgian)}</span></summary>
                  <p lang="en">{item.definition}</p>
                  {download.set.words.find((w) => w.item.id === item.id)?.examples.slice(0, 2).map((e) => <p key={e.englishText}><span lang="en">{e.englishText}</span><br /><span className="vs-muted" lang="ka">{e.georgianTranslation}</span></p>)}
                </details>
                {note && <span className="vs-muted">{note}</span>}
              </li>
            ))}
          </ul>
        </section>
        <div className="vs-row"><ExportButtons date={date} load={() => download} onError={setError} /><span className="vs-muted">Save this day as a file. The spoken words use your phone’s own voice, if it has an English one.</span></div>
      </div>
    </div>
  );
}

/** Downloaded days: the list of them, one day, and studying it. Works the same with and without a connection. */
export default function OfflinePage() {
  const navigate = useNavigate();
  const { date } = useParams();
  const { isLoaded, days } = useOffline();
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const heard = listening.use();
  const download = isDate(date) ? days.find((d) => d.date === date) : null;
  const leave = useCallback(() => { setSession(null); setResult(null); setLesson(null); setIsListening(false); }, []);
  useEffect(() => { leave(); }, [date, leave]);
  const listen = (words) => { setLesson(null); listening.set({ name: longDay(date), words: wordsToHear(words), at: 0, settings: { ...LISTEN_DEFAULTS, ...listening.get()?.settings } }); setIsListening(true); };

  const onProgress = useCallback((progress) => { const s = running.get().offline; if (s) keepRunning('offline', { ...s, progress }); }, []);
  const onFinish = useCallback((r) => { keepRunning('offline', null); setResult(r); }, []);
  const words = useMemo(() => [...new Map(session?.questions.flatMap((q) => q.words ?? [q.word]).map((w) => [w.item.id, w]) ?? []).values()], [session]);
  const again = (ids) => {
    const set = { ...download.set, words: download.set.words.filter((w) => ids.includes(w.item.id)) };
    const next = { date, activity: 'battle', questions: buildPractice('battle', set, ids.length).questions, startedAt: Date.now() };
    keepRunning('offline', pack(next));
    setResult(null);
    setSession(next);
  };

  let content;
  if (isListening) content = <Listening session={heard} onSession={(change) => listening.set({ ...listening.get(), ...change })} closeLabel="Back to the day" onClose={leave} />;
  else if (lesson) content = <LessonView key={lesson.startedAt} lesson={lesson} name={longDay(lesson.date)} isOffline onLeave={leave} onListen={listen} />;
  else if (session && result) content = <Results activity={session.activity} isOffline result={result} words={words} againLabel="Back to the day" setupLabel="All downloads" onAgain={leave} onSetup={() => navigate('/offline')} onMissed={again} />;
  else if (session) content = <Player key={session.startedAt} activity={session.activity === 'day' ? undefined : session.activity} name={longDay(session.date)} questions={session.questions} saved={session.progress} onProgress={onProgress} onFinish={onFinish} onQuit={leave} />;
  else if (download) content = <DayPage date={date} download={download} onPlay={(s) => { setResult(null); setSession(s); }} onLesson={setLesson} onListen={listen} />;
  else if (date && isLoaded) content = <div className="vs-page"><div className="vs-empty"><h1 className="vs-h2">This day isn’t on this device</h1><Link to="/offline" className="vs-btn is-primary">All downloads</Link></div></div>;
  else content = <Downloads />;
  return <Shell isPlaying={(!!session && !result) || !!lesson || isListening}>{content}</Shell>;
}
