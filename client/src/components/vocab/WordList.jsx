import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Highlight from './Highlight';
import { IconButton } from './Icon';
import { StatusSelect } from './Status';
import { useStudio } from './VocabularyStudio';
import { STATES, TYPES, shortGeorgian, topicName, whenText } from './words';

const ROW_HEIGHT = { compact: 54, detailed: 166 };
const PHONE_ROW_HEIGHT = { compact: 68, detailed: 176 };
const EXTRA_ROWS = 6;

function stateText(word) {
  if (word.isDue) return ['Due', 'is-due'];
  if (word.stage === 'Retained') return ['Mastered', 'is-mastered'];
  if (word.state === 'Unseen') return ['', ''];
  return [word.state === 'Paused' ? 'Paused' : whenText(word.progress?.nextReviewAt), ''];
}

function Row({ word, search, view, isOpen, selection, actions, style }) {
  const { say } = useStudio();
  const [state, tone] = stateText(word);
  const detailed = view === 'detailed';
  const isPicked = selection?.has(word.id);
  const add = word.state === 'Unseen'
    ? <IconButton icon="plus" label={`Add ${word.displayWord} to My Words`} onClick={() => actions.toggleMine(word)} />
    : <IconButton icon="check" className="is-mine" label={`Remove ${word.displayWord} from My Words`} on filled={false} onClick={() => actions.toggleMine(word)} />;
  return (
    <div className={`vs-item${isOpen ? ' is-open' : ''}${detailed ? ' is-detailed' : ''}`} style={style} data-id={word.id} role="listitem">
      {selection && <label className="vs-pick"><input type="checkbox" checked={isPicked} onChange={(e) => actions.pick(word.id, e.nativeEvent.shiftKey)} aria-label={`Select ${word.displayWord}`} /></label>}
      <button type="button" className="vs-open" onClick={(e) => (selection ? actions.pick(word.id, e.shiftKey) : actions.open(word))} aria-current={isOpen || undefined}>
        <span className="vs-word" lang="en" style={{ display: 'block' }}>
          <b><Highlight text={word.displayWord} search={search} /></b>
          <small>{detailed && word.ipa ? `${word.ipa} · ` : ''}{TYPES[word.partOfSpeech].toLowerCase()}{word.isOwn ? ' · added by you' : ''}</small>
        </span>
        <span className="vs-ka" lang="ka" style={{ display: 'block' }}><Highlight text={detailed ? word.georgian : shortGeorgian(word.georgian)} search={search} /></span>
        {detailed && <span className="vs-clamp" lang="en">{word.definition}</span>}
        {detailed && word.exampleText && <span className="vs-clamp is-example" lang="en">“<Highlight text={word.exampleText} search={search || word.displayWord} />”</span>}
        <span className="vs-meta">
          <span className="vs-level">{word.level}</span>
          {detailed && <span>{word.topics.slice(0, 2).map(topicName).join(', ')}</span>}
          <span className={`vs-state ${tone}`}>{detailed && !state ? STATES.Unseen : state}</span>
        </span>
      </button>
      <span className="vs-row vs-wide" style={{ gap: 0 }}>
        <IconButton icon="sound" label={`Say ${word.displayWord}`} onClick={() => say(word.displayWord)} />
        <IconButton icon="save" label={word.isSaved ? `Remove ${word.displayWord} from saved` : `Save ${word.displayWord}`} on={word.isSaved} onClick={() => actions.save(word, !word.isSaved)} />
      </span>
      {!selection && <StatusSelect word={word} onChange={(status) => actions.setStatus(word, status)} />}
      {add}
    </div>
  );
}

const savedPlaces = new Map(); // scroll position per filter, so Back returns to the same word

/** Only the rows on screen exist in the page, however long the list is. */
export default function WordList({ library, search, view, openId, selection, actions, keepPlace, listRef }) {
  const own = useRef(null);
  const ref = listRef ?? own;
  const [box, setBox] = useState({ top: 0, height: 700, narrow: false });
  const height = (box.narrow ? PHONE_ROW_HEIGHT : ROW_HEIGHT)[view];
  const { key, total, isStale, itemAt, showRange, startIndex } = library;

  const measure = useCallback(() => {
    const el = ref.current;
    if (el) setBox({ top: el.scrollTop, height: el.clientHeight, narrow: el.clientWidth <= 720 });
  }, [ref]);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [measure, ref]);

  // A different list starts at the top, at the linked word, or where it was left.
  const placed = useRef(null);
  useLayoutEffect(() => {
    if (key === null || placed.current === key) return;
    placed.current = key;
    ref.current.scrollTop = startIndex != null ? Math.max(0, (startIndex - 2) * height) : keepPlace ? (savedPlaces.get(key) ?? 0) * height : 0;
    measure();
  }, [key, startIndex, height, keepPlace, measure, ref]);

  // Changing the row height keeps the same word at the top.
  const lastHeight = useRef(height);
  useLayoutEffect(() => {
    if (lastHeight.current !== height) {
      ref.current.scrollTop = (ref.current.scrollTop / lastHeight.current) * height;
      lastHeight.current = height;
      measure();
    }
  }, [height, measure, ref]);

  const from = Math.max(0, Math.floor(box.top / height) - EXTRA_ROWS);
  const to = Math.min(total, Math.ceil((box.top + box.height) / height) + EXTRA_ROWS);
  useEffect(() => { if (!isStale && total) showRange(from, to); }, [from, to, total, isStale, showRange]);

  const openIndex = openId ? library.indexOf(openId) : -1;

  // Opening a word narrows the list, which can move it. Closing puts it back, unless the learner has scrolled or moved on.
  const before = useRef(null);
  const wasOpen = useRef({ id: null, index: -1 });
  useLayoutEffect(() => {
    const el = ref.current;
    const last = wasOpen.current;
    if (openId && !last.id) before.current = { key, row: el.scrollTop / height, rows: el.clientHeight / height };
    if (!openId && last.id && before.current?.key === key) {
      const { row, rows } = before.current;
      if (last.index >= Math.floor(row) && last.index < row + rows) el.scrollTop = row * height;
      before.current = null;
    }
    wasOpen.current = { id: openId, index: openId ? openIndex : -1 };
  }, [openId, openIndex, key, height, ref]);
  const forget = () => { before.current = null; };

  // The open word stays in view while moving through the list with the keyboard.
  useEffect(() => {
    const el = ref.current;
    if (openIndex < 0 || !el) return;
    const top = openIndex * height;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + height > el.scrollTop + el.clientHeight) el.scrollTop = top + height - el.clientHeight;
  }, [openIndex, height, ref]);

  const onScroll = () => { measure(); if (placed.current === key) savedPlaces.set(key, ref.current.scrollTop / height); };

  return (
    <div ref={ref} className={`vs-list${isStale ? ' is-stale' : ''}`} onScroll={onScroll} onWheel={forget} onTouchMove={forget} onPointerDown={(e) => { if (e.target === e.currentTarget) forget(); }} role="list" aria-label="Words" aria-busy={isStale} tabIndex={-1}>
      <div style={{ height: total * height }} />
      {Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i).map((index) => {
        const word = itemAt(index);
        const style = { top: index * height, height };
        return word
          ? <Row key={word.id} word={word} search={search} view={view} isOpen={word.id === openId} selection={selection} actions={actions} style={style} />
          : <div key={index} className="vs-item" style={style}><span className="vs-ghost" /></div>;
      })}
    </div>
  );
}
