import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LoadError from '../LoadError';
import { getLibraryWord, removeOwnWord, saveNote } from '../../services/vocabularyStudioService';
import { CollectionDialog, OwnWordDialog } from './Dialogs';
import Highlight from './Highlight';
import { IconButton } from './Icon';
import PlanDialog from './PlanDialog';
import { StatusButtons } from './Status';
import wordChanges from './wordChanges';
import { usePrefs } from './usePrefs';
import { useStudio } from './VocabularyStudio';
import { TYPES, messageOf, plural, topicName, whenText } from './words';

const RELATIONS = [['Synonym', 'Similar meaning'], ['Antonym', 'Opposite'], ['WordFamily', 'Word family'], ['ConfusedWith', 'Easy to confuse with'], ['Related', 'Related']];
const EXERCISES = { Recognition: 'Recognised', SelfRatedFlashcard: 'Flashcard', ReverseRecall: 'Typed from memory', ContextFill: 'Used in a sentence' };
const RATINGS = { Again: 'forgot', Hard: 'hard', Good: 'good', Easy: 'easy' };
const SLOW = 0.6;

/** What the answers show, and why the app thinks so. */
function Knowledge({ word, knowledge: k, history }) {
  const { progress } = word;
  const rows = [
    ['Typed from memory', k.typed > 0 && `${k.recalled} of ${k.typed} right without a hint`],
    ['Flashcards', k.flashcards > 0 && `${k.recognised} of ${k.flashcards} remembered`],
    ['After 3 weeks or more', k.delayedRecalls > 0 && `Remembered ${plural(k.delayedRecalls, 'time')}, longest break ${plural(k.longestBreakDays, 'day')}`],
    ['Missed', k.answers > 0 && `${k.missed} of ${plural(k.answers, 'review')}${k.forgotten > 0 ? `, forgotten ${plural(k.forgotten, 'time')} after learning it` : ''}`],
    ['Hints used', k.hintsUsed > 0 && k.hintsUsed],
    ['How sure you felt', k.confidence],
    ['Last review', progress?.lastReviewedAt && whenText(progress.lastReviewedAt)],
    ['Next review', progress && (progress.isSuspended ? 'Paused' : whenText(progress.nextReviewAt))],
  ].filter(([, value]) => value);
  return (
    <section>
      <h3>What reviews show</h3>
      {k.reasons.map((r) => <p key={r}>{r}</p>)}
      {rows.length > 0 && <table className="vs-table is-facts"><tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody></table>}
      {history.length > 0 && (
        <details style={{ marginTop: 6 }}>
          <summary className="vs-muted">Review history</summary>
          <ul className="vs-muted">{history.map((h) => <li key={h.reviewedAt}>{new Date(h.reviewedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: {EXERCISES[h.exercise]}, <span className={h.wasCorrect ? 'vs-good' : 'vs-bad'}>{RATINGS[h.rating]}</span></li>)}</ul>
        </details>
      )}
    </section>
  );
}

const STARTERS = [['Sounds like', 'Sounds like '], ['Picture', 'I picture '], ['Reminds me of', 'Reminds me of '], ['Short scene', 'Scene: ']];

/** The learner's own way to remember a word. It is shown when the word is introduced and after a mistake. */
function Note({ word, onSaved }) {
  const [prefs, setPrefs] = usePrefs();
  const field = useRef(null);
  const { notify, change } = useStudio();
  const saved = word.progress?.personalNote ?? '';
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);
  const save = async (value = text) => {
    setBusy(true);
    try {
      const item = word.progress ? word : (await change([word], { inMyWords: true }, `${word.displayWord} is in My Words`))?.items[word.id]; // notes belong to words being studied
      if (!item) return;
      await saveNote(item.progress.userVocabularyId, value);
      notify(value ? 'Note saved' : 'Note removed');
      onSaved();
    } catch (err) { notify(messageOf(err, 'The note wasn’t saved. Please try again.')); } finally { setBusy(false); }
  };
  return (
    <section>
      <div className="vs-row"><h3 className="vs-grow" style={{ margin: 0 }}><label htmlFor="vs-note">My note or memory trick</label></h3>{saved && <button type="button" className="vs-btn is-plain" onClick={() => setPrefs({ hideNotes: !prefs.hideNotes })}>{prefs.hideNotes ? 'Show notes' : 'Hide notes'}</button>}</div>
      {prefs.hideNotes && saved ? <p className="vs-muted">Your notes are hidden, here and in practice.</p> : <>
      <textarea id="vs-note" ref={field} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Where you saw it, a trick to remember it…" />
      {!text && <div className="vs-row" style={{ marginTop: 6 }}>{STARTERS.map(([label, start]) => <button key={label} type="button" className="vs-chip" onClick={() => { setText(start); field.current.focus(); }}>{label}</button>)}</div>}
      {saved && text.trim() === saved && <button type="button" className="vs-btn is-plain" disabled={busy} onClick={() => save('')}>Remove note</button>}
      {text.trim() !== saved && (
        <div className="vs-row" style={{ marginTop: 8 }}>
          <button type="button" className="vs-btn is-primary" disabled={busy} onClick={() => save(text.trim())}>Save note</button>
          {!word.progress && <span className="vs-muted">This also adds the word to My Words.</span>}
        </div>
      )}
      </>}
    </section>
  );
}

const sharesBase = (a, b) => {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return !/ /.test(x + y) && (x.includes(y.slice(0, 4)) || y.includes(x.slice(0, 4)));
};

/** Everything about one word. Shows what the list already knows at once, and the rest when it arrives. */
export default function WordPanel({ id, listed, position, total, search, onPrevious, onNext, onClose, onOpenWord, actions, onLoaded, onListChanged }) {
  const navigate = useNavigate();
  const { say, notify, refresh, watchWords } = useStudio();
  const [prefs] = usePrefs();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const body = useRef(null);

  const wanted = useRef(id);
  wanted.current = id;
  const load = useCallback(async () => {
    setError('');
    const since = Date.now();
    try {
      const result = await getLibraryWord(id);
      result.item = wordChanges.withPending(result.item, since, id);
      if (wanted.current !== id) return;
      setDetail({ ...result, requestedId: id });
      onLoaded(id, result.item); // the list shows the same, newest state
    } catch (err) { if (wanted.current === id) setError(messageOf(err, 'This word could not be loaded.')); }
  }, [id, onLoaded]);
  useEffect(() => { load(); body.current?.scrollTo(0, 0); }, [load]);

  useEffect(() => watchWords(({ items, isLarge }) => { if (items?.[id] || isLarge) load(); }), [watchWords, id, load]);

  const full = detail?.requestedId === id ? detail : null;
  const word = listed ? { ...full?.item, ...listed } : full?.item;
  const name = word?.displayWord;
  useEffect(() => { if (prefs.autoPlay && name) say(name); }, [id, name, prefs.autoPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  const practise = (ids) => navigate('/english/vocabulary/practice?mode=Selected&start=1', { state: { wordIds: ids } });

  const nav = (
    <div className="vs-panel-nav">
      <IconButton icon="previous" label="Previous word (←)" disabled={!onPrevious} onClick={onPrevious} />
      <IconButton icon="next" label="Next word (→)" disabled={!onNext} onClick={onNext} />
      <span className="vs-muted vs-grow">{position >= 0 ? `${(position + 1).toLocaleString('en')} of ${total.toLocaleString('en')}` : ''}</span>
      {word && <IconButton icon="save" label={word.isSaved ? 'Remove from saved (S)' : 'Save (S)'} on={word.isSaved} onClick={() => actions.save(word, !word.isSaved).then(load)} />}
      <IconButton icon="close" label="Close (Esc)" onClick={onClose} />
    </div>
  );

  if (error && !word) return <aside className="vs-panel" aria-label="Word">{nav}<LoadError message={error} onRetry={load} /></aside>;
  if (!word) return <aside className="vs-panel" aria-label="Word" aria-busy="true">{nav}</aside>;

  const examples = full?.examples ?? (word.exampleText ? [{ englishText: word.exampleText, georgianTranslation: word.exampleGeorgian }] : []);
  // Some pairs stored as a family only share a topic, so those are called related instead.
  const related = (full?.relations ?? []).map((r) => (r.type === 'WordFamily' && !sharesBase(word.displayWord, r.otherWordDisplayWord) ? { ...r, type: 'Related' } : r));
  const progress = word.progress;
  const isMine = word.state !== 'Unseen';

  return (
    <aside className="vs-panel" aria-label={word.displayWord}>
      {nav}
      <div className="vs-panel-body" ref={body}>
        <header>
          <h2 lang="en">{word.displayWord}</h2>
          <p className="vs-muted">
            {[word.ipa, TYPES[word.partOfSpeech].toLowerCase(), word.level, full?.register?.toLowerCase(), word.isOwn ? 'added by you' : null].filter(Boolean).join(' · ')}
          </p>
          <div className="vs-row" style={{ marginTop: 10 }}>
            <button type="button" className="vs-btn" onClick={() => say(word.displayWord)}>Listen</button>
            <button type="button" className="vs-btn is-plain" onClick={() => say(word.displayWord, SLOW)}>Slowly</button>
          </div>
        </header>

        <StatusButtons status={word.status} onChange={(status) => actions.setStatus(word, status)} />

        <section>
          <p className="vs-ka vs-meaning" lang="ka" tabIndex={prefs.hideGeorgian ? 0 : undefined}>{word.georgian}</p>
          {word.definition && <p lang="en" style={{ marginTop: 6 }}>{word.definition}</p>}
          {full?.alsoExplained.map((e) => (
            <div key={e.definition + e.georgian} className="vs-also">
              {e.georgian !== word.georgian && <p className="vs-ka" lang="ka">{e.georgian}</p>}
              {e.definition !== word.definition && <p lang="en">{e.definition}</p>}
            </div>
          ))}
          {full?.pastSimple && <p className="vs-muted" style={{ marginTop: 6 }} lang="en">{word.displayWord}, {full.pastSimple}, {full.pastParticiple}</p>}
        </section>

        {examples.length > 0 && (
          <section>
            <h3>Examples</h3>
            <ul>
              {examples.map((e) => (
                <li key={e.englishText} className="vs-example">
                  <div className="vs-grow">
                    <p lang="en"><Highlight text={e.englishText} search={word.displayWord} /></p>
                    {e.georgianTranslation && <p className="vs-ka" lang="ka">{e.georgianTranslation}</p>}
                  </div>
                  <IconButton icon="sound" label="Say this sentence" onClick={() => say(e.englishText)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {full?.memoryTips.length > 0 && <section><h3>Memory tip</h3>{full.memoryTips.map((t) => <p key={t}>{t}</p>)}</section>}

        {RELATIONS.map(([type, title]) => {
          const words = related.filter((r) => r.type === type);
          return words.length > 0 && (
            <section key={type}>
              <h3>{title}</h3>
              <div className="vs-row">{words.map((r) => <button key={r.otherWordId} type="button" className="vs-link" lang="en" onClick={() => onOpenWord(r.otherWordId)} title={r.notes ?? undefined}>{r.otherWordDisplayWord}</button>)}</div>
              {type === 'ConfusedWith' && words.filter((r) => r.notes).map((r) => <p key={r.otherWordId} className="vs-muted" style={{ marginTop: 6 }}>{r.notes}</p>)}
            </section>
          );
        })}
        {full?.comparisons.length > 0 && <section><h3>Don’t mix it up</h3><div className="vs-row">{full.comparisons.map((key) => <Link key={key} className="vs-link" to={`/english/vocabulary/explore/compare/${key}`}>{key.split('-').join(' or ')}</Link>)}</div></section>}
        {full?.families.length > 0 && <section><h3>Words built from the same base</h3><div className="vs-row">{full.families.map((key) => <Link key={key} className="vs-link" to={`/english/vocabulary/explore/families/${key}`}>The family of “{key}”</Link>)}</div></section>}
        {[['Other meanings', full?.otherMeanings], ['In expressions', full?.inPhrases]].map(([title, words]) => words?.length > 0 && (
          <section key={title}>
            <h3>{title}</h3>
            <div className="vs-row">{words.map((w) => <button key={w.id} type="button" className="vs-link" onClick={() => onOpenWord(w.id)}><b lang="en">{w.displayWord}</b><span className="vs-ka" lang="ka">{w.georgian}</span></button>)}</div>
          </section>
        ))}

        {full && <Note key={`${id}-${progress?.personalNote ?? ''}`} word={word} onSaved={load} />}

        {full && <Knowledge word={word} knowledge={full.knowledge} history={full.history} />}

        {full && (
          <section>
            <div className="vs-row">
              <button type="button" className="vs-btn" onClick={() => setDialog('collections')}>Collections{full.collectionIds.length > 0 ? ` (${full.collectionIds.length})` : ''}</button>
              {related.length > 0 && <button type="button" className="vs-btn" onClick={() => practise([word.id, ...new Set(related.map((r) => r.otherWordId))])}>Practise with related words</button>}
              {isMine && <button type="button" className="vs-btn is-plain" onClick={() => actions.setPaused(word, word.state !== 'Paused')}>{word.state === 'Paused' ? 'Resume reviews' : 'Pause reviews'}</button>}
              {word.isOwn && <button type="button" className="vs-btn is-plain" onClick={() => setDialog('edit')}>Change</button>}
              {word.isOwn && <button type="button" className="vs-btn is-plain is-danger" onClick={() => setDialog('remove')}>Delete</button>}
            </div>
            {dialog === 'remove' && (
              <div className="vs-verdict" style={{ marginTop: 10 }}>
                <p>Delete “{word.displayWord}” from your words?</p>
                <div className="vs-row">
                  <button type="button" className="vs-btn is-danger" onClick={() => removeOwnWord(word.id).then(() => { notify('Word deleted'); refresh(); onClose(); onListChanged(); }).catch((err) => notify(messageOf(err, 'It wasn’t deleted. Please try again.')))}>Delete word</button>
                  <button type="button" className="vs-btn" onClick={() => setDialog(null)}>Keep it</button>
                </div>
              </div>
            )}
          </section>
        )}
        {word.topics.length > 0 && <p className="vs-muted">{word.topics.map(topicName).join(', ')}</p>}
        {error && <LoadError message={error} onRetry={load} />}
      </div>
      <div className="vs-panel-actions">
        <button type="button" className={`vs-btn${isMine ? '' : ' is-primary'}`} onClick={() => actions.toggleMine(word)}>{isMine ? 'Remove from My Words' : 'Add to My Words'}</button>
        <button type="button" className={`vs-btn${isMine ? ' is-primary' : ''}`} onClick={() => practise([word.id])}>Practise</button>
        <button type="button" className="vs-btn" onClick={() => setDialog('plan')}>Plan</button>
      </div>
      {dialog === 'plan' && <PlanDialog words={[{ id: word.id }]} title={`Plan “${word.displayWord}”`} onClose={() => setDialog(null)} />}
      {dialog === 'collections' && <CollectionDialog title={`Collections with “${word.displayWord}”`} wordIds={[word.id]} memberOf={full.collectionIds} onClose={() => setDialog(null)} onChanged={load} />}
      {dialog === 'edit' && <OwnWordDialog word={{ ...word, exampleText: examples[0]?.englishText }} onClose={() => setDialog(null)} onOpen={(w) => { setDialog(null); onOpenWord(w.id); }} onSaved={() => { setDialog(null); notify('Word saved'); load(); onListChanged(); }} />}
    </aside>
  );
}
