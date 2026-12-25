import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBox from '../components/ErrorBox';
import Icon, { IconButton } from '../components/vocab/Icon';
import { listening } from '../components/vocab/learnStores';
import { PAUSES } from '../components/vocab/sessions';
import useKeys from '../components/vocab/useKeys';
import useListening, { useGeorgianVoice } from '../components/vocab/useListening';
import { usePrefs } from '../components/vocab/usePrefs';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural, shortGeorgian, shuffle } from '../components/vocab/words';
import { pickPracticeWords } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const SIZE = 50;
const DEFAULTS = { repeat: 2, rate: 0.9, pause: 'medium', withGeorgian: true, loop: false };
const RATES = [[0.7, 'Slow'], [0.9, 'Normal'], [1.1, 'Fast']];
const SOURCES = { mine: ['My Words', { flags: ['InMyWords'] }], due: ['Due for review', { flags: ['InMyWords', 'Due'] }], difficult: ['Difficult words', { flags: ['Difficult'] }] };

function Choices({ label, options, value, onChange }) {
  return <div role="group" aria-label={label}><span>{label}</span>{options.map(([v, name]) => <button key={String(v)} type="button" className={`vs-chip${value === v ? ' is-on' : ''}`} aria-pressed={value === v} onClick={() => onChange(v)}>{name}</button>)}</div>;
}

function Settings({ settings, onChange, hasGeorgianVoice }) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  return (
    <div className="vs-settings">
      <Choices label="Languages" options={[[true, 'English and Georgian'], [false, 'English only']]} value={settings.withGeorgian} onChange={set('withGeorgian')} />
      {settings.withGeorgian && !hasGeorgianVoice && <p className="vs-muted">This device has no Georgian voice. The translation appears on the screen, with a silent moment to recall it.</p>}
      <Choices label="Say each word" options={[[1, 'Once'], [2, 'Twice'], [3, '3 times']]} value={settings.repeat} onChange={set('repeat')} />
      <Choices label="Speed" options={RATES} value={settings.rate} onChange={set('rate')} />
      <Choices label="Pauses" options={Object.entries(PAUSES)} value={settings.pause} onChange={set('pause')} />
      <Choices label="At the end" options={[[false, 'Stop'], [true, 'Start again']]} value={settings.loop} onChange={set('loop')} />
    </div>
  );
}

function Playing({ session, onSession, onClose }) {
  const { words, settings } = session;
  const [prefs] = usePrefs();
  const { supported, at, shown, playing, play, pause, go, hasGeorgianVoice } = useListening({ words, settings, accent: prefs.accent, start: session.at, onAt: (i) => onSession({ at: i }) });
  const { item, examples } = words[at];
  const isLater = (part) => playing && ['word', 'meaning', 'example'].indexOf(shown) < ['word', 'meaning', 'example'].indexOf(part);
  useKeys((key) => (key === ' ' ? (playing ? pause() : play()) ?? true : key === 'ArrowRight' ? go(at + 1) ?? true : key === 'ArrowLeft' ? go(at - 1) ?? true : undefined));
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <div className="vs-row"><IconButton icon="close" label="Choose other words" onClick={() => { pause(); onClose(); }} /><span className="vs-grow vs-muted">{session.name}</span><span className="vs-muted">{at + 1} of {words.length}</span></div>
        <div className="vs-card vs-listen">
          <h2 lang="en">{item.displayWord}</h2>
          {settings.withGeorgian && <p lang="ka" style={{ fontSize: '1.15rem' }} className={isLater('meaning') ? 'is-later' : ''}>{shortGeorgian(item.georgian)}</p>}
          {examples[0] && <p lang="en" className={`vs-muted${isLater('example') ? ' is-later' : ''}`}>{examples[0].englishText}</p>}
        </div>
        <div className="vs-row" style={{ justifyContent: 'center' }}>
          <button type="button" className="vs-btn is-large" aria-label="Previous word" onClick={() => go(at - 1)}><Icon name="previous" /></button>
          <button type="button" className="vs-btn is-primary is-large" style={{ minWidth: 130 }} disabled={!supported} onClick={playing ? pause : play}>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" className="vs-btn is-large" aria-label="Next word" onClick={() => go(at + 1)}><Icon name="next" /></button>
        </div>
        {!supported && <ErrorBox message="This browser can’t read text aloud." />}
        <p className="vs-muted">Keep this page open and the screen on: phones stop the voice when the screen is locked or another app is in front. Your place is kept.</p>
        <Settings settings={settings} onChange={(next) => onSession({ settings: next })} hasGeorgianVoice={hasGeorgianVoice} />
        <button type="button" className="vs-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { pause(); onSession({ words: shuffle(words), at: 0 }, true); }}>Shuffle</button>
      </div>
    </div>
  );
}

export default function VocabularyListenPage() {
  const { overview } = useStudio();
  const navigate = useNavigate();
  const { state } = useLocation();
  const voice = useGeorgianVoice();
  const saved = listening.use();
  const [open, setOpen] = useState(null);
  const [settings, setSettings] = useState({ ...DEFAULTS, ...saved?.settings });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async (name, body) => {
    setBusy(true);
    setError('');
    try {
      const { words } = await pickPracticeWords({ size: SIZE, mode: 'Random', ...body });
      if (words.length === 0) { setError(`There are no words here yet: ${name}.`); return; }
      const kept = words.map(({ item, examples }) => ({ item: { id: item.id, displayWord: item.displayWord, georgian: item.georgian }, examples: examples.slice(0, 1).map(({ englishText }) => ({ englishText })) }));
      listening.set({ name, words: kept, at: 0, settings });
      setOpen(Date.now());
    } catch (err) { setError(messageOf(err, 'The words could not be loaded. The server may still be waking up.')); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!state?.wordIds) return;
    navigate('.', { replace: true, state: null });
    start('Chosen words', { mode: 'Selected', wordIds: state.wordIds });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (change, isNew) => { listening.set({ ...listening.get(), ...change }); if (change.settings) setSettings(change.settings); if (isNew) setOpen(Date.now()); };
  if (open && saved) return <Playing key={open} session={saved} onSession={update} onClose={() => setOpen(null)} />;

  const collections = overview?.collections.filter((c) => c.words > 0) ?? [];
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Walk and listen</h1>
        <p>You hear a word, get a moment to recall it, then its meaning and an example.</p>
        {saved && <div className="vs-row"><button type="button" className="vs-btn is-primary is-large" onClick={() => setOpen(Date.now())}>Continue: {saved.name}, word {saved.at + 1} of {saved.words.length}</button></div>}
        <section>
          <h2 className="vs-h2" style={{ marginBottom: 10 }}>Words</h2>
          <div className="vs-choices">
            {Object.entries(SOURCES).map(([key, [name, filter]]) => {
              const count = { mine: overview?.myWords, due: overview?.due, difficult: overview?.difficult }[key];
              return <button key={key} type="button" className="vs-option" disabled={busy || count === 0} onClick={() => start(name, { filter })}>{name}<small>{count === undefined ? '\u00a0' : count > SIZE ? `${SIZE} of ${count} words` : plural(count, 'word')}</small></button>;
            })}
            {collections.map((c) => <button key={c.id} type="button" className="vs-option" disabled={busy} onClick={() => start(c.name, { filter: { collectionId: c.id } })}>{c.name}<small>{c.words > SIZE ? `${SIZE} of ${c.words} words` : plural(c.words, 'word')}</small></button>)}
            <button type="button" className="vs-option" disabled={busy} onClick={() => start('New words near your level', { mode: 'New', size: 20 })}>New words<small>20 near your level</small></button>
          </div>
        </section>
        {error && <ErrorBox message={error} />}
        <Settings settings={settings} onChange={setSettings} hasGeorgianVoice={!!voice} />
      </div>
    </div>
  );
}
