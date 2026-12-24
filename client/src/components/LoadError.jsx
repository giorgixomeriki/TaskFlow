import ErrorBox from './ErrorBox';

/** Shown instead of content that failed to load, so a failed request never looks like an endless spinner. */
export default function LoadError({ message = 'This could not be loaded. The server may still be waking up.', onRetry }) {
  return (
    <div role="alert" style={{ maxWidth: 480, margin: '40px auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <ErrorBox message={message} />
      <button type="button" className="btn-gradient" onClick={onRetry}>Try again</button>
    </div>
  );
}
