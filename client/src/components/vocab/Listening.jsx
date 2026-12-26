import ErrorBox from '../ErrorBox';
import Icon, { IconButton } from './Icon';
import { PAUSES } from './sessions';
import useKeys from './useKeys';
import useListening from './useListening';
import { usePrefs } from './usePrefs';
import { shortGeorgian, shuffle } from './words';

export const LISTEN_DEFAULTS = { repeat: 2, rate: 0.9, pause: 'medium', withGeorgian: true, loop: false };
const LISTEN_RATES = [[0.55, 'Very slow'], [0.7, 'Slow'], [0.9, 'Normal'], [1.1, 'Fast']];

/** Only what is heard and shown is kept on the device. */
export const wordsToHear = (words) => words.map(({ item, examples }) => ({ item: { id: item.id, displayWord: item.displayWord, georgian: item.georgian }, examples: examples.slice(0, 1).map(({ englishText }) => ({ englishText })) }));

function Choices({ label, options, value, onChange }) {
  return <div role="group" aria-label={label}><span>{label}</span>{options.map(([v, name]) => <button key={String(v)} type="button" className={`vs-chip${value === v ? ' is-on' : ''}`} aria-pressed={value === v} onClick={() => onChange(v)}>{name}</button>)}</div>;
}

export function ListenSettings({ settings, onChange, hasGeorgianVoice }) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  return (
    <div className="vs-settings">
      <Choices label="Languages" options={[[true, 'English and Georgian'], [false, 'English only']]} value={settings.withGeorgian} onChange={set('withGeorgian')} />
      {settings.withGeorgian && !hasGeorgianVoice && <p className="vs-muted">This device has no Georgian voice. The translation appears on the screen, with a silent moment to recall it.</p>}
      <Choices label="Say each word" options={[[1, 'Once'], [2, 'Twice'], [3, '3 times'], [5, '5 times']]} value={settings.repeat} onChange={set('repeat')} />
      <Choices label="Speed" options={LISTEN_RATES} value={settings.rate} onChange={set('rate')} />
      <Choices label="Pauses" options={Object.entries(PAUSES)} value={settings.pause} onChange={set('pause')} />
      <Choices label="At the end" options={[[false, 'Stop'], [true, 'Start again']]} value={settings.loop} onChange={set('loop')} />
    </div>
  );
}

/** Plays a list of words with the device's own voice. */
export function Listening({ session, onSession, onClose, closeLabel = 'Choose other words' }) {
  const { words, settings } = session;
  const [prefs] = usePrefs();
  const { supported, at, shown, playing, play, pause, go, hasGeorgianVoice } = useListening({ words, settings, accent: prefs.accent, start: session.at, onAt: (i) => onSession({ at: i }) });
  const { item, examples } = words[at];
  const isLater = (part) => playing && ['word', 'meaning', 'example'].indexOf(shown) < ['word', 'meaning', 'example'].indexOf(part);
  useKeys((key) => (key === ' ' ? (playing ? pause() : play()) ?? true : key === 'ArrowRight' ? go(at + 1) ?? true : key === 'ArrowLeft' ? go(at - 1) ?? true : undefined));
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <div className="vs-row"><IconButton icon="close" label={closeLabel} onClick={() => { pause(); onClose(); }} /><span className="vs-grow vs-muted">{session.name}</span><span className="vs-muted">{at + 1} of {words.length}</span></div>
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
        <ListenSettings settings={settings} onChange={(next) => onSession({ settings: next })} hasGeorgianVoice={hasGeorgianVoice} />
        <button type="button" className="vs-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { pause(); onSession({ words: shuffle(words), at: 0 }, true); }}>Shuffle</button>
      </div>
    </div>
  );
}
