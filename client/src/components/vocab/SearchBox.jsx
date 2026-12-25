import { useEffect, useRef, useState } from 'react';
import Highlight from './Highlight';
import Icon, { IconButton } from './Icon';
import { useRecentSearches } from './usePrefs';
import { shortGeorgian } from './words';

const TYPING_PAUSE_MS = 180;
const MAX_SUGGESTIONS = 6;

/**
 * Searches while typing. Below it: recent searches when empty, otherwise the
 * best matches, so the arrow keys and Enter can open a word straight away.
 */
export default function SearchBox({ value, items, isStale, onSearch, onOpen, inputRef }) {
  const [text, setText] = useState(value);
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, addRecent, clearRecent] = useRecentSearches();
  const sent = useRef(value);

  useEffect(() => { // changed from outside: back button, a removed filter
    if (value !== sent.current) { sent.current = value; setText(value); }
  }, [value]);

  useEffect(() => {
    if (text.trim() === sent.current) return undefined;
    const timer = setTimeout(() => { sent.current = text.trim(); onSearch(text.trim()); }, TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, onSearch]);

  const isEmpty = !text.trim();
  const isCurrent = !isStale && text.trim() === value;
  const options = isEmpty ? recent.map((r) => ({ key: r, search: r })) : isCurrent ? items.slice(0, MAX_SUGGESTIONS).map((w) => ({ key: w.id, word: w })) : [];

  const choose = (option) => {
    setOpen(false);
    setActive(-1);
    if (option.word) { addRecent(text); onOpen(option.word); } else { setText(option.search); }
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (options.length) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + options.length + (a < 0 && e.key === 'ArrowUp' ? 1 : 0)) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (options[active]) choose(options[active]);
      else { addRecent(text); sent.current = text.trim(); onSearch(text.trim()); setOpen(false); }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (isOpen && options.length) setOpen(false); else if (!isEmpty) setText(''); else e.target.blur();
    }
  };

  return (
    <div className="vs-search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); addRecent(text); } }}>
      <Icon name="search" />
      <input
        ref={inputRef} type="text" role="combobox" aria-label="Search in English or Georgian" placeholder="Search in English or ქართულად" autoComplete="off" autoCapitalize="none" spellCheck="false" enterKeyHint="search" maxLength={100}
        aria-expanded={isOpen && options.length > 0} aria-controls="vs-suggestions" aria-activedescendant={active >= 0 ? `vs-suggestion-${active}` : undefined}
        value={text} onChange={(e) => { setText(e.target.value); setActive(-1); setOpen(true); }} onFocus={() => setOpen(isEmpty)} onKeyDown={onKeyDown}
      />
      {isEmpty ? <kbd aria-hidden="true">/</kbd> : <IconButton icon="close" label="Clear search" onClick={() => { setText(''); inputRef.current?.focus(); }} />}
      {isOpen && options.length > 0 && (
        <div className="vs-suggest">
          {isEmpty && <header><span className="vs-muted">Recent searches</span><button type="button" className="vs-btn is-plain" onClick={clearRecent}>Clear</button></header>}
          <div id="vs-suggestions" role="listbox" aria-label={isEmpty ? 'Recent searches' : 'Best matches'}>
            {options.map((o, i) => (
              <button key={o.key} id={`vs-suggestion-${i}`} type="button" role="option" aria-selected={i === active} tabIndex={-1} className={`vs-choice${i === active ? ' is-on' : ''}`}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}>
                {o.word
                  ? <><span><b><Highlight text={o.word.displayWord} search={text} /></b></span><span className="vs-count" lang="ka">{shortGeorgian(o.word.georgian).slice(0, 34)}</span></>
                  : <span>{o.search}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
