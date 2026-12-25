import { useCallback, useEffect, useRef, useState } from 'react';
import { englishVoices } from '../../hooks/useSpeech';
import { listenSteps } from './sessions';

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
const georgianVoice = () => (supported ? window.speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ka')) : undefined);

/** Voices arrive some time after the page. */
export function useGeorgianVoice() {
  const [voice, setVoice] = useState(georgianVoice);
  useEffect(() => {
    if (!supported) return undefined;
    const update = () => setVoice(georgianVoice());
    update();
    window.speechSynthesis.addEventListener?.('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', update);
  }, []);
  return voice;
}

/**
 * Reads words one after another. Speech is the browser's own, so it plays only
 * while the page is open; the screen is kept on where the browser allows it.
 * @param {{words: object[], settings: object, accent: string, start: number, onAt: (at: number) => void}} options
 */
export default function useListening({ words, settings, accent, start, onAt }) {
  const voice = useGeorgianVoice();
  const [at, setAt] = useState(start);
  const [shown, setShown] = useState('word');
  const [playing, setPlaying] = useState(false);
  const run = useRef(0);
  const lock = useRef(null);
  const latest = useRef({});
  latest.current = { words, settings, accent, voice, onAt };

  const halt = useCallback(() => { run.current += 1; if (supported) window.speechSynthesis.cancel(); }, []);
  const keepAwake = useCallback(async (on) => {
    if (!on) { lock.current?.release().catch(() => {}); lock.current = null; return; }
    try { lock.current = await navigator.wakeLock?.request('screen'); } catch { /* not allowed, for example on low battery */ }
  }, []);

  const playFrom = useCallback(async (from) => {
    halt();
    const id = run.current;
    const on = () => run.current === id;
    const speak = (text, lang) => new Promise((resolve) => {
      const { settings: s, accent: a, voice: v } = latest.current;
      const u = new SpeechSynthesisUtterance(text);
      const chosen = lang === 'ka' ? v : englishVoices(a)[0];
      u.lang = lang === 'ka' ? 'ka-GE' : `en-${a}`;
      if (chosen) u.voice = chosen;
      u.rate = s.rate;
      // Some browsers never report the end, for example after the phone was locked.
      const guard = setTimeout(resolve, 4000 + (text.length * 130) / s.rate);
      u.onend = u.onerror = () => { clearTimeout(guard); resolve(); };
      window.speechSynthesis.speak(u);
    });
    const rest = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

    setPlaying(true);
    for (let i = from; on();) {
      const { words: all, settings: s, voice: v } = latest.current;
      setAt(i);
      latest.current.onAt(i);
      for (const step of listenSteps(all[i], { ...s, hasGeorgianVoice: !!v })) {
        setShown(step.show);
        if (step.say) await speak(step.say, step.lang);
        if (!on()) return;
        await rest(step.wait);
        if (!on()) return;
      }
      if (i + 1 < all.length) i += 1;
      else if (latest.current.settings.loop) i = 0;
      else { setPlaying(false); keepAwake(false); latest.current.onAt(0); setAt(0); setShown('word'); return; }
    }
  }, [halt, keepAwake]);

  const play = () => { keepAwake(true); playFrom(at); };
  const pause = useCallback(() => { halt(); setPlaying(false); keepAwake(false); }, [halt, keepAwake]);
  const go = (to) => { const next = (to + words.length) % words.length; if (playing) playFrom(next); else { setAt(next); setShown('example'); onAt(next); } };

  useEffect(() => {
    const back = () => { if (playing && document.visibilityState === 'visible') keepAwake(true); }; // the browser drops the lock when the page is hidden
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [playing, keepAwake]);
  useEffect(() => () => { halt(); keepAwake(false); }, [halt, keepAwake]);
  return { supported, at, shown, playing, play, pause, go, hasGeorgianVoice: !!voice };
}
