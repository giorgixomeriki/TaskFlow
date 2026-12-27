import { useEffect, useRef, useState } from 'react';

const canRecord = typeof window !== 'undefined' && !!window.MediaRecorder && !!navigator.mediaDevices?.getUserMedia;
const LONGEST_MS = 3 * 60 * 1000;

/** The learner's own voice, to compare with what they heard. It is never sent anywhere, and gone when the page is left. */
export default function Recorder({ onRecorded }) {
  const [url, setUrl] = useState('');
  const [state, setState] = useState(''); // recording, refused
  const recorder = useRef(null);
  const timer = useRef(null);
  const isGone = useRef(false);
  useEffect(() => { isGone.current = false; return () => { isGone.current = true; clearTimeout(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); }; }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (!canRecord) return null;
  const stop = () => { clearTimeout(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); };
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const close = () => stream.getTracks().forEach((t) => t.stop());
      if (isGone.current) { close(); return; }
      const parts = [];
      const made = new MediaRecorder(stream);
      made.ondataavailable = (e) => parts.push(e.data);
      made.onstop = () => { close(); if (isGone.current) return; setState(''); setUrl(URL.createObjectURL(new Blob(parts, { type: made.mimeType }))); onRecorded?.(); };
      recorder.current = made;
      made.start();
      timer.current = setTimeout(stop, LONGEST_MS);
      setUrl('');
      setState('recording');
    } catch { setState('refused'); }
  };
  return (
    <div className="vs-row">
      <button type="button" className={`vs-btn${state === 'recording' ? ' is-danger' : ''}`} onClick={state === 'recording' ? stop : start}>{state === 'recording' ? 'Stop recording' : url ? 'Record again' : 'Record my voice'}</button>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      {url && <audio controls src={url} aria-label="My recording" />}
      <span className="vs-muted" role="status">{state === 'refused' ? 'The browser didn’t allow the microphone. You can still speak along.' : state === 'recording' ? 'Recording…' : !url && 'Only you hear it. It isn’t saved.'}</span>
    </div>
  );
}
