import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Unchecked } from '../components/grammar/Explanation';
import { HOME } from '../components/grammar/grammar';
import { useGrammar } from '../components/grammar/GrammarStudio';
import SHEETS from '../components/grammar/sheets';
import { Table } from '../components/grammar/Visuals';
import Icon from '../components/vocab/Icon';
import { saveSheetPdf } from '../offline/exports';

export function Sheet({ sheet, notify, topicLink, titleOf }) {
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await saveSheetPdf(`grammar-${sheet.key}`, sheet); } catch { notify('The PDF couldn’t be made. Check the connection and try again.'); } setBusy(false); };
  return (
    <>
      <div className="vs-row"><div className="vs-grow"><h1 className="vs-title">{sheet.title}</h1><p className="vs-ka" lang="ka">{sheet.titleKa}</p></div><button type="button" className="vs-btn" disabled={busy} onClick={save}><Icon name="download" />{busy ? 'Making…' : 'Save as PDF'}</button></div>
      <div className="vs-card vs-stack gs-idea"><p>{sheet.about}</p><p lang="ka">{sheet.aboutKa}</p><Unchecked /></div>
      {sheet.blocks.map((b) => (
        <section key={b.title}><h2 className="vs-h2">{b.title}</h2>{b.ka && <p className="vs-muted" lang="ka">{b.ka}</p>}{b.rows ? <Table rows={b.rows} label={b.title} /> : <ul className="gs-points">{b.lines.map((l) => <li key={l}>{l}</li>)}</ul>}</section>
      ))}
      {topicLink && sheet.topics.length > 0 && <p>Learn and practise: {sheet.topics.map((t, i) => <span key={t}>{i > 0 && ', '}<Link className="vs-under" to={topicLink(t)}>{titleOf(t)}</Link></span>)}</p>}
    </>
  );
}

export default function GrammarSheetsPage() {
  const { key } = useParams();
  const { studio, notify } = useGrammar();
  const sheet = SHEETS.find((s) => s.key === key);
  return (
    <div className="vs-page" key={key ?? ''}>
      <div className="vs-stack">
        {sheet ? <><Link to={`${HOME}/sheets`} className="vs-muted vs-under">All cheat sheets</Link><Sheet key={key} sheet={sheet} notify={notify} topicLink={(t) => `${HOME}/topics/${t}`} titleOf={(t) => studio.topics.find((x) => x.slug === t)?.title ?? t} /></> : (
          <>
            <div><h1 className="vs-title">Cheat sheets</h1><p className="vs-muted">Short tables to look something up. Each can be saved as a PDF made for a phone.</p></div>
            <div className="vs-choices">{SHEETS.map((s) => <Link key={s.key} to={`${HOME}/sheets/${s.key}`} className="vs-option"><b>{s.title}</b><small lang="ka">{s.titleKa}</small></Link>)}</div>
          </>
        )}
      </div>
    </div>
  );
}
