import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { browseLibrary, getLibraryItems, pickPracticeWords } from '../../services/vocabularyStudioService';
import { CollectionDialog, OwnWordDialog } from '../vocab/Dialogs';
import { buildPractice } from '../vocab/exercises';
import Icon, { IconButton } from '../vocab/Icon';
import { preview } from '../vocab/outbox';
import PlanDialog from '../vocab/PlanDialog';
import QuickPlay from '../vocab/QuickPlay';
import { StatusSelect } from '../vocab/Status';
import { useStudio } from '../vocab/VocabularyStudio';
import { STATUSES, messageOf, plain, plural, shortGeorgian } from '../vocab/words';
import { heardWords, keepWords } from './stores';

const NEAR = 4;
const MAX_AT_ONCE = 20;

/** Words from a text box: one a line, or separated by commas. */
const split = (text) => [...new Map(text.split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean).map((t) => [plain(t), t])).values()].slice(0, MAX_AT_ONCE);

async function lookUp(text) {
  const { items } = await browseLibrary(new URLSearchParams({ search: text }).toString(), { page: 1, pageSize: 20 });
  const same = items.filter((i) => plain(i.displayWord) === plain(text));
  return same.length ? { text, item: same[0] } : { text, near: items.slice(0, NEAR) };
}

/**
 * New words from what was heard: look them up in the library, say how well one knows them, plan and practise them.
 * Everything is saved in the vocabulary; only the list itself belongs to this lesson or video.
 * @param {{resourceKey: string, title: string, words?: {text: string, meaning: string, id?: string}[], asked?: {text: string, at: number}}} props words: those a lesson brings along; asked: a word that was tapped in the text
 */
export default function Words({ resourceKey, title, words = [], asked }) {
  const { change, watchWords, notify, refresh, say } = useStudio();
  const [entries, setEntries] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null); // plan, collection or own
  const [practice, setPractice] = useState(null);
  const input = useRef(null);

  useEffect(() => {
    const own = (heardWords.get()[resourceKey] ?? []).filter((o) => !words.some((w) => w.id === o.id));
    const all = [...own, ...words];
    const ids = [...new Set(all.map((w) => w.id).filter(Boolean))];
    const fill = (items) => setEntries(all.map((w) => ({ ...w, item: items.find((i) => i.id === w.id) })).filter((e) => e.item || e.meaning));
    if (ids.length) getLibraryItems(ids).then(fill).catch(() => fill([])); else fill([]);
  }, [resourceKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => watchWords(({ changes, items }) => setEntries((list) => list?.map((e) => {
    if (!e.item) return e;
    const edit = changes?.find((c) => c.id === e.item.id);
    return { ...e, item: { ...(edit ? preview(e.item, edit) : e.item), ...items?.[e.item.id] } };
  }))), [watchWords]);

  const put = useCallback((found) => setEntries((list) => {
    const isSame = (a, b) => plain(a.text) === plain(b.text) || (a.item && a.item.id === b.item?.id);
    const next = [...found, ...(list ?? []).filter((e) => !found.some((f) => isSame(e, f)))];
    keepWords(resourceKey, next.filter((e) => e.item && !e.meaning).map((e) => ({ text: e.text, id: e.item.id })));
    return next;
  }), [resourceKey]);
  const find = useCallback(async (list) => {
    setBusy(true);
    try { put(await Promise.all(list.map(lookUp))); setText(''); } catch (err) { notify(messageOf(err, 'The library couldn’t be searched. Please try again.')); }
    setBusy(false);
  }, [put, notify]);
  useEffect(() => { if (asked) find([asked.text]); }, [asked, find]);

  const drop = (entry) => setEntries((list) => { const next = list.filter((e) => e !== entry); keepWords(resourceKey, next.filter((e) => e.item && !e.meaning).map((e) => ({ text: e.text, id: e.item.id }))); return next; });
  const items = [...new Map((entries ?? []).filter((e) => e.item).map((e) => [e.item.id, e.item])).values()];
  const fresh = items.filter((i) => i.state === 'Unseen');
  const add = (list) => change(list, { inMyWords: true }, list.length === 1 ? `${list[0].displayWord} is in My Words` : `${plural(list.length, 'word')} are in My Words`);
  const practise = async () => {
    setBusy(true);
    try {
      const set = await pickPracticeWords({ mode: 'Selected', wordIds: items.map((i) => i.id), size: items.length, relation: null, filter: {} });
      const { questions } = buildPractice('battle', set, set.words.length);
      if (questions.length) setPractice(() => () => buildPractice('battle', set, set.words.length).questions); else notify('There are no exercises for these words yet.');
    } catch (err) { notify(messageOf(err, 'The exercises couldn’t be made. Please try again.')); }
    setBusy(false);
  };

  if (practice) return <div className="ls-play"><QuickPlay name={`Words from ${title}`} make={practice} onClose={() => { setPractice(null); refresh(); }} doneLabel="Back to the list" /></div>;
  return (
    <section className="vs-stack ls-words">
      <form className="vs-row" onSubmit={(e) => { e.preventDefault(); const list = split(text); if (list.length) find(list); }}>
        <input ref={input} className="vs-input vs-inline vs-grow" lang="en" aria-label="Words you didn’t know" placeholder="Words you didn’t know, separated by commas" autoComplete="off" autoCapitalize="none" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="vs-btn is-primary" disabled={busy || !text.trim()}>{busy ? 'Looking…' : 'Look up'}</button>
      </form>
      {entries?.length > 0 && (
        <ul className="ls-found">
          {entries.map((e) => (
            <li key={e.item?.id ?? e.text}>
              <IconButton icon="sound" label={`Listen to ${e.text}`} onClick={() => say(e.text)} />
              <span className="vs-grow">
                {e.item ? <Link to={`/english/vocabulary/${e.item.id}`} target="_blank"><b lang="en">{e.item.displayWord}</b></Link> : <b lang="en">{e.text}</b>}
                {e.item && <span className="vs-ka" lang="ka">{shortGeorgian(e.item.georgian)}</span>}
                <span className="vs-muted" lang="en">{e.meaning ?? e.item?.definition ?? (e.near.length ? 'Not in the library. Did you mean one of these?' : 'Not in the library yet.')}</span>
                {e.near && (
                  <span className="vs-row">
                    {e.near.map((n) => <button key={n.id} type="button" className="vs-chip" onClick={() => { drop(e); put([{ text: n.displayWord, item: n }]); }}>{n.displayWord}</button>)}
                    <button type="button" className="vs-chip" onClick={() => setDialog({ kind: 'own', entry: e })}><Icon name="plus" />Add “{e.text}” myself</button>
                  </span>
                )}
              </span>
              {e.item && (e.item.state === 'Unseen'
                ? <button type="button" className="vs-btn" onClick={() => add([e.item])}><Icon name="plus" />My Words</button>
                : <span className="vs-good ls-mine"><Icon name="check" />My Words</span>)}
              {e.item && <StatusSelect word={e.item} onChange={(status) => change([e.item], { status }, `${e.item.displayWord}: ${STATUSES[status].toLowerCase()}`)} />}
              {!e.meaning && <IconButton icon="close" label={`Take ${e.text} off this list`} onClick={() => drop(e)} />}
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <div className="gs-actions">
          {fresh.length > 1 && <button type="button" className="vs-btn" onClick={() => add(fresh)}>Add {fresh.length === items.length ? 'all' : `the other ${fresh.length}`} to My Words</button>}
          <button type="button" className="vs-btn" onClick={() => setDialog({ kind: 'plan' })}><Icon name="calendar" />Plan for a day</button>
          <button type="button" className="vs-btn" disabled={busy} onClick={practise}><Icon name="play" />Practise now</button>
          <button type="button" className="vs-btn is-plain" onClick={() => setDialog({ kind: 'collection' })}>Add to a collection</button>
        </div>
      )}
      {dialog?.kind === 'plan' && <PlanDialog words={items.map((i) => ({ id: i.id }))} title={`Plan ${plural(items.length, 'word')}`} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'collection' && <CollectionDialog wordIds={items.map((i) => i.id)} title={`${plural(items.length, 'word')} from “${title}”`} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'own' && (
        <OwnWordDialog
          text={dialog.entry.text} onClose={() => setDialog(null)}
          onOpen={(item) => { drop(dialog.entry); put([{ text: item.displayWord, item }]); setDialog(null); }}
          onSaved={(saved) => { drop(dialog.entry); find([saved.displayWord ?? dialog.entry.text]); refresh(); setDialog(null); }}
        />
      )}
    </section>
  );
}
