import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBox from '../ErrorBox';
import { messageFrom, startLearnSession } from '../../services/englishLearnService';

/** Asks before ending an unfinished session. */
export function ReplaceSession({ busy, onReplace, onKeep }) {
  return (
    <div className="en-confirm" role="alertdialog" aria-label="End the unfinished session?" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <p>This ends your unfinished session. Everything you’ve answered stays saved.</p>
      <div className="en-row">
        <button type="button" className="btn-gradient" disabled={busy} onClick={onReplace}>End it and start new</button>
        <button type="button" className="en-ghost" onClick={onKeep}>Keep it</button>
      </div>
    </div>
  );
}

/** One button that starts a given kind of session from any page. */
/** @param {{options: object, label: React.ReactNode, hasActive?: boolean, className?: string, disabled?: boolean}} props hasActive: there is an unfinished session, so ask at once */
export default function StartPractice({ options, label, hasActive = false, className = 'btn-gradient', disabled = false }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const start = async (replace) => {
    setBusy(true);
    setError('');
    try {
      const session = await startLearnSession({ ...options, replace });
      // Without `replace` the server returns the unfinished session, whatever kind it is.
      if (session.mode === options.mode) navigate(`/english/learn/${session.id}`, { state: { from: `${pathname}${search}` } });
      else setAsking(true);
    } catch (err) {
      setError(messageFrom(err, 'The session could not be started. Please try again.'));
      setAsking(false);
    }
    setBusy(false);
  };

  return (
    <div className="en-stack">
      {asking
        ? <ReplaceSession busy={busy} onReplace={() => start(true)} onKeep={() => setAsking(false)} />
        : <button type="button" className={className} disabled={busy || disabled} onClick={() => (hasActive ? setAsking(true) : start(false))}>{busy ? 'Preparing…' : label}</button>}
      {error && <ErrorBox message={error} />}
    </div>
  );
}
