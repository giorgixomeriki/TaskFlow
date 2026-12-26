import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBox from '../components/ErrorBox';
import { listening } from '../components/vocab/learnStores';
import { LISTEN_DEFAULTS, ListenSettings, Listening, wordsToHear } from '../components/vocab/Listening';
import { useGeorgianVoice } from '../components/vocab/useListening';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural } from '../components/vocab/words';
import { pickPracticeWords } from '../services/vocabularyStudioService';

const SIZE = 50;
const SOURCES = { mine: ['My Words', { flags: ['InMyWords'] }], due: ['Due for review', { flags: ['InMyWords', 'Due'] }], difficult: ['Difficult words', { flags: ['Difficult'] }] };

export default function VocabularyListenPage() {
  const { overview } = useStudio();
  const navigate = useNavigate();
  const { state } = useLocation();
  const voice = useGeorgianVoice();
  const saved = listening.use();
  const [open, setOpen] = useState(null);
  const [settings, setSettings] = useState({ ...LISTEN_DEFAULTS, ...saved?.settings });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async (name, body, back) => {
    setBusy(true);
    setError('');
    try {
      const { words } = await pickPracticeWords({ size: SIZE, mode: 'Random', ...body });
      if (words.length === 0) { setError(`There are no words here yet: ${name}.`); return; }
      listening.set({ name, words: wordsToHear(words), at: 0, settings, back });
      setOpen(Date.now());
    } catch (err) { setError(messageOf(err, 'The words could not be loaded. The server may still be waking up.')); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!state?.wordIds) return;
    navigate('.', { replace: true, state: null });
    // The same list as last time goes on where it stopped.
    const same = (ids) => [...ids].sort().join();
    if (saved?.back && saved.back === state.back && same(saved.words.map((w) => w.item.id)) === same(state.wordIds)) setOpen(Date.now());
    else start(state.name ?? 'Chosen words', { mode: 'Selected', wordIds: state.wordIds }, state.back);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (change, isNew) => { listening.set({ ...listening.get(), ...change }); if (change.settings) setSettings(change.settings); if (isNew) setOpen(Date.now()); };
  if (open && saved) return <Listening key={open} session={saved} onSession={update} closeLabel={saved.back ? 'Back to the day' : undefined} onClose={() => (saved.back ? navigate(saved.back) : setOpen(null))} />;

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
        <ListenSettings settings={settings} onChange={setSettings} hasGeorgianVoice={!!voice} />
      </div>
    </div>
  );
}
