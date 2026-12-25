import { useCallback, useEffect, useRef, useState } from 'react';

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

// Apple ships joke and very robotic voices as ordinary en-US ones; none is a good model of English.
const NOVELTY_VOICES = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;

// Downloaded "enhanced" voices sound most natural; on-device ones are more dependable than online ones.
const quality = (voice) => (/premium|enhanced|natural/i.test(voice.name) ? 2 : 0) + (voice.localService ? 1 : 0);

/** @param {'US'|'GB'} [accent] preferred, if this device has such a voice */
export function englishVoices(accent) {
  const voices = window.speechSynthesis.getVoices()
    .filter((v) => v.lang.replace('_', '-').startsWith('en') && !NOVELTY_VOICES.test(v.name));
  // On-device voices don't cut off after 15 seconds the way Chrome's online ones do.
  const local = voices.filter((v) => v.localService);
  const pool = local.length ? local : voices;
  const preferred = accent ? voices.filter((v) => v.lang.replace('_', '-') === `en-${accent}`) : [];
  if (preferred.length) return preferred.sort((a, b) => quality(b) - quality(a));
  const main = pool.filter((v) => /en-(US|GB)/.test(v.lang.replace('_', '-')));
  return main.length ? main : pool;
}

/**
 * Reads English aloud with the browser's built-in voices: free, no account,
 * nothing recorded. Must be started by a tap — phones block it otherwise.
 */
export default function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const runRef = useRef(0);

  const stop = useCallback(() => {
    runRef.current += 1;
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  /** @param {string|Array<{text: string, speaker?: string}>} input one sentence, or a dialogue's lines in order */
  const speak = useCallback((input, { rate = 0.95, accent } = {}) => {
    if (!supported) return;
    stop();
    const run = runRef.current;
    const lines = (typeof input === 'string' ? [{ text: input }] : input).filter((l) => l.text);
    if (!lines.length) return;

    const voices = englishVoices(accent);
    const speakers = [...new Set(lines.map((l) => l.speaker))];
    setSpeaking(true);
    lines.forEach((line, i) => {
      const utterance = new SpeechSynthesisUtterance(line.text);
      const who = speakers.indexOf(line.speaker);
      utterance.lang = `en-${accent ?? 'US'}`;
      if (voices.length) utterance.voice = voices[who % voices.length];
      utterance.pitch = who % 2 ? 0.85 : 1;
      utterance.rate = rate;
      const finish = () => { if (runRef.current === run) setSpeaking(false); };
      if (i === lines.length - 1) utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { supported, speaking, speak, stop };
}
