import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { englishVoices } from '../../hooks/useSpeech';
import { lineAt } from './listening';

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const TICK_MS = 40;

/**
 * Plays a lesson line by line: the recording if there is one, otherwise the device's own English voice.
 * Both can start and stop at any sentence, which the exercises need.
 * @param {{lines: object[], audio?: string}} lesson
 * @param {{audio?: ArrayBuffer, rate: number, accent?: 'US'|'GB'}} options audio: the downloaded recording
 */
export default function useNarrator(lesson, { audio, rate, accent }) {
  const { lines } = lesson;
  const [line, setLine] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLost, setIsLost] = useState(false); // the recording couldn't be loaded
  const isRecording = !!lesson.audio && !isLost;
  const element = useRef(null);
  const until = useRef(null);
  const run = useRef(0);
  const latest = useRef({});
  latest.current = { line, rate, accent, isPlaying };

  useEffect(() => {
    if (!isRecording) return undefined;
    const url = audio ? URL.createObjectURL(new Blob([audio], { type: 'audio/mpeg' })) : lesson.audio;
    const player = new Audio();
    player.preload = 'metadata';
    const onError = () => { setIsPlaying(false); setIsLost(true); };
    const onEnded = () => setIsPlaying(false);
    player.addEventListener('error', onError);
    player.addEventListener('ended', onEnded);
    player.src = url;
    element.current = player;
    return () => { player.removeEventListener('error', onError); player.removeEventListener('ended', onEnded); player.pause(); player.removeAttribute('src'); element.current = null; if (audio) URL.revokeObjectURL(url); };
  }, [isRecording, lesson.audio, audio]);

  const pause = useCallback(() => {
    run.current += 1;
    element.current?.pause();
    if (canSpeak) window.speechSynthesis.cancel();
    setIsPlaying(false);
  }, []);

  const speak = useCallback((from, to) => {
    const mine = run.current;
    const speakers = [...new Set(lines.map((l) => l.speaker))];
    const say = (at) => {
      if (run.current !== mine) return;
      if (at > to) { setIsPlaying(false); return; }
      setLine(at);
      const { rate: speed, accent: wanted } = latest.current;
      const voices = englishVoices(wanted);
      const who = speakers.indexOf(lines[at].speaker);
      const u = new SpeechSynthesisUtterance(lines[at].text);
      u.lang = `en-${wanted ?? 'US'}`;
      if (voices.length) u.voice = voices[who % voices.length];
      u.pitch = who % 2 ? 0.85 : 1;
      u.rate = speed;
      u.onend = () => say(at + 1);
      u.onerror = () => { if (run.current === mine) setIsPlaying(false); };
      window.speechSynthesis.speak(u);
    };
    say(from);
  }, [lines]);

  /** @param {number} [from] a line @param {number} [to] the last line to play; to the end without it */
  const play = useCallback((from = latest.current.line, to = lines.length - 1) => {
    pause();
    setLine(from);
    if (!isRecording && !canSpeak) return;
    setIsPlaying(true);
    if (!isRecording) { speak(from, to); return; }
    const player = element.current;
    until.current = to < lines.length - 1 || from === to ? lines[to].end : null;
    player.playbackRate = latest.current.rate;
    player.currentTime = from === 0 && to === lines.length - 1 ? 0 : lines[from].start;
    const mine = run.current;
    player.play().catch((err) => { if (run.current !== mine || err.name === 'AbortError') return; setIsPlaying(false); if (err.name === 'NotSupportedError') setIsLost(true); });
  }, [isRecording, lines, pause, speak]);

  useEffect(() => {
    if (!isPlaying || !isRecording) return undefined;
    const timer = setInterval(() => {
      const now = element.current.currentTime;
      if (until.current !== null && now >= until.current) { pause(); return; }
      setLine(lineAt(lines, now));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [isPlaying, isRecording, lines, pause]);

  // Another speed counts at once. The device's voice can only change between sentences, so it starts the sentence again.
  useEffect(() => {
    if (element.current) element.current.playbackRate = rate;
    if (latest.current.isPlaying && !isRecording) play(latest.current.line);
  }, [rate]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => pause, [pause]);

  return useMemo(() => ({
    line, isPlaying, isRecording, isLost, isSupported: isRecording || canSpeak, play, pause,
    toggle: () => (latest.current.isPlaying ? pause() : play(latest.current.line === lines.length - 1 ? 0 : latest.current.line)),
    /** Seconds into the recording, or a guess from the line for a voice that has no clock. */
    seconds: () => Math.round(isRecording && element.current ? element.current.currentTime : latest.current.line * 4),
  }), [line, isPlaying, isRecording, isLost, play, pause, lines.length]);
}
