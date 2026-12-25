import { STATUSES, STATUS_ORDER } from './words';

/** Every status has its own shape as well as its own colour. */
export function StatusIcon({ status }) {
  return (
    <svg className={`vs-dot is-${status}`} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray={status === 'NotAssessed' ? '2.4 2.5' : undefined} />
      {status === 'Known' && <circle cx="8" cy="8" r="6.2" fill="currentColor" />}
      {status === 'Familiar' && <path d="M8 1.8a6.2 6.2 0 0 1 0 12.4Z" fill="currentColor" />}
      {status === 'Learning' && <path d="M8 1.8A6.2 6.2 0 0 1 14.2 8H8Z" fill="currentColor" />}
      {status === 'Difficult' && <path d="M8 4.6v4M8 11v.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

/** The phone's or browser's own menu, behind a small coloured label. */
export function StatusSelect({ word, onChange }) {
  return (
    <label className="vs-status" title={`${STATUSES[word.status]}. Choose how well you know it.`}>
      <StatusIcon status={word.status} />
      <span>{word.status === 'NotAssessed' ? 'Assess' : STATUSES[word.status]}</span>
      <select aria-label={`How well you know ${word.displayWord}`} value={word.status} onChange={(e) => { onChange(e.target.value); e.target.blur(); }}>
        {[...STATUS_ORDER, 'NotAssessed'].map((s) => <option key={s} value={s}>{STATUSES[s]}</option>)}
      </select>
    </label>
  );
}

export function StatusButtons({ status, onChange }) {
  return (
    <div className="vs-statuses" role="group" aria-label="How well you know it">
      {STATUS_ORDER.map((s, i) => (
        <button key={s} type="button" className={status === s ? 'is-on' : ''} aria-pressed={status === s} title={`${STATUSES[s]} (${i + 1})`} onClick={() => onChange(status === s ? 'NotAssessed' : s)}>
          <StatusIcon status={s} />{STATUSES[s]}
        </button>
      ))}
    </div>
  );
}

/** Neighbouring colours in the bar must differ for colour-blind readers too, so its order isn't the buttons'. */
const BAR_ORDER = ['Known', 'Familiar', 'Learning', 'Unknown', 'Difficult'];

/** How much of a group has been assessed, and as what. */
export function StatusMeter({ statuses, total }) {
  const text = STATUS_ORDER.filter((s) => statuses[s]).map((s) => `${STATUSES[s]}: ${statuses[s]}`).join(', ') || 'None assessed yet';
  return (
    <div className="vs-meter" role="img" aria-label={text} title={text}>
      {BAR_ORDER.map((s) => statuses[s] > 0 && <i key={s} style={{ width: `${(100 * statuses[s]) / total}%`, minWidth: 3, background: `var(--status-${s})` }} />)}
    </div>
  );
}
