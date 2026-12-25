import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import { OwnWordDialog } from '../components/vocab/Dialogs';
import Highlight from '../components/vocab/Highlight';
import { IconButton } from '../components/vocab/Icon';
import QuickPlay from '../components/vocab/QuickPlay';
import { formQuestions } from '../components/vocab/sessions';
import useWordContent from '../components/vocab/useWordContent';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { TYPES, plural, shortGeorgian, shuffle } from '../components/vocab/words';
import { getFamilies } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const LIST = `${HOME}/explore/families`;

function Family({ family, itemOf, onAdd, onReload }) {
  const navigate = useNavigate();
  const { say, notify, refresh } = useStudio();
  const [picked, setPicked] = useState(() => new Set());
  const [playing, setPlaying] = useState(false);
  const [own, setOwn] = useState(null);
  const members = family.members.map((m) => ({ ...m, item: itemOf(m) }));
  const inLibrary = members.filter((m) => m.item);
  const canAdd = inLibrary.filter((m) => m.item.state === 'Unseen');
  const chosen = canAdd.filter((m) => picked.has(m.item.id));
  const toggle = (id) => setPicked((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });

  if (playing) return <QuickPlay name="Word forms" make={() => shuffle(formQuestions(family))} onClose={() => setPlaying(false)} doneLabel="Back to the family" />;
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <Link to={LIST} className="vs-muted vs-under">All word families</Link>
        <h1 className="vs-title" lang="en">{family.members.map((m) => m.text).slice(0, 3).join(', ')}{family.members.length > 3 ? '…' : ''}</h1>
        <div className="vs-card vs-forms">
          {members.map((m) => (
            <div key={m.text + m.type} className="vs-form-row">
              {canAdd.includes(m) && <input type="checkbox" aria-label={`Choose ${m.text}`} checked={picked.has(m.item.id)} onChange={() => toggle(m.item.id)} />}
              <div className="vs-grow">
                <p><b lang="en">{m.text}</b> <span className="vs-muted">{TYPES[m.type].toLowerCase()}{m.item ? `, ${m.item.level}` : ''}{m.item && m.item.state !== 'Unseen' ? ', in My Words' : ''}</span></p>
                {m.item ? <p lang="ka">{shortGeorgian(m.item.georgian)}</p>
                  : <p className="vs-muted">No checked Georgian yet. <button type="button" className="vs-under" onClick={() => setOwn(m)}>Add it with your own translation</button></p>}
                <p className="vs-muted" lang="en"><Highlight text={m.example} search={m.text} /></p>
              </div>
              <IconButton icon="sound" label={`Listen to ${m.text}`} onClick={() => say([{ text: m.text }, { text: m.example }])} />
            </div>
          ))}
        </div>
        <div className="vs-row">
          <button type="button" className="vs-btn is-primary is-large" onClick={() => setPlaying(true)}>Practise the forms</button>
          {inLibrary.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => navigate(`${HOME}/today?start=1`, { state: { wordIds: inLibrary.map((m) => m.item.id) } })}>Study {inLibrary.length === members.length ? 'the family' : `the ${plural(inLibrary.length, 'word')} with a translation`}</button>}
          {chosen.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => { onAdd(chosen.map((m) => m.item)); setPicked(new Set()); }}>Add {chosen.length} to My Words</button>}
        </div>
      </div>
      {own && <OwnWordDialog text={own.text} type={own.type} example={own.example} onClose={() => setOwn(null)} onOpen={(w) => navigate(`${HOME}/${w.id}`)} onSaved={(w) => { setOwn(null); notify(`${w.displayWord} is in My Words`); refresh(); onReload(); }} />}
    </div>
  );
}

export default function WordFamiliesPage() {
  const { key } = useParams();
  const { data, error, reload, add } = useWordContent(getFamilies);
  const [search, setSearch] = useState('');
  const itemOf = (m) => data.items[`${m.text}|${m.type}`];
  const shown = useMemo(() => data?.content.filter((f) => f.members.some((m) => m.text.includes(search.trim().toLowerCase()))).sort((a, b) => a.key.localeCompare(b.key)), [data, search]);

  if (error) return <div className="vs-page"><LoadError message="The word families could not be loaded. The server may still be waking up." onRetry={reload} /></div>;
  if (!data) return <div className="vs-page"><LoadingSpinner /></div>;
  const family = data.content.find((f) => f.key === key);
  if (family) return <Family key={key} family={family} itemOf={itemOf} onAdd={add} onReload={reload} />;
  return (
    <div className="vs-page is-wide">
      <div className="vs-stack">
        <Link to={`${HOME}/explore`} className="vs-muted vs-under">Explore</Link>
        <h1 className="vs-title">Word families</h1>
        <input className="vs-input" style={{ maxWidth: 340 }} type="search" aria-label="Find a word" placeholder="Find a word" value={search} onChange={(e) => setSearch(e.target.value)} />
        {shown.length === 0 && <p className="vs-muted">No family has this word yet.</p>}
        <div className="vs-choices">
          {shown.map((f) => {
            const mine = f.members.filter((m) => itemOf(m) && itemOf(m).state !== 'Unseen').length;
            return <Link key={f.key} to={`${LIST}/${f.key}`} className="vs-option"><b lang="en">{f.key}</b><small lang="en">{f.members.slice(1).map((m) => m.text).join(', ')}</small>{mine > 0 && <small>{mine} in My Words</small>}</Link>;
          })}
        </div>
      </div>
    </div>
  );
}
