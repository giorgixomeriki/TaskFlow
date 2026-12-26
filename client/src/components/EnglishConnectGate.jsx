import { useEnglishAuth } from '../context/EnglishAuthContext';
import OfflineHint from '../offline/OfflineHint';
import LoadingSpinner from './LoadingSpinner';

/**
 * Wraps any English-module page. There is no user-facing login here — a
 * TaskFlow login is the only login (see EnglishAuthContext). This only
 * distinguishes "still bootstrapping" from "the English backend itself is
 * down", which is a service-health problem, not an auth problem.
 */
export default function EnglishConnectGate({ children }) {
  const { status, unavailableReason, retry } = useEnglishAuth();

  if (status === 'checking') {
    return <><LoadingSpinner fullScreen /><OfflineHint /></>;
  }

  if (status === 'unavailable') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 24px' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 420,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            textAlign: 'center',
          }}
        >
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)' }}>
            English Coach is unavailable
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {unavailableReason || 'The English Coach service could not be reached. It may still be starting up.'}
          </p>
          <button type="button" className="btn-gradient" onClick={retry} style={{ marginTop: 4 }}>
            Try again
          </button>
          <OfflineHint isInline />
        </div>
      </div>
    );
  }

  return children;
}
