import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Icon from '../vocab/Icon';

const PATIENCE_MS = 12000;
let api = null;

/** YouTube's own player script, loaded the first time a video is opened. */
function loadApi() {
  api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) { resolve(window.YT); return; }
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { before?.(); resolve(window.YT); };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => { api = null; script.remove(); reject(new Error('YouTube could not be reached')); };
    document.head.append(script);
  });
  return api;
}

export const watchUrl = (id, seconds) => `https://www.youtube.com/watch?v=${id}${seconds ? `&t=${Math.floor(seconds)}s` : ''}`;

/**
 * An embedded video in YouTube's privacy mode. If it can't be played here, there is always the link to YouTube.
 * @param {{id: string, title: string, start?: number, subtitles?: boolean, rate?: number, onPlaying: (isPlaying: boolean) => void, onTime: (seconds: number, duration: number) => void, onEnd: () => void}} props
 * subtitles: switches YouTube's English subtitles on; without it they are switched off, as far as YouTube lets a page do that
 */
export default forwardRef(function YouTube({ id, title, start = 0, subtitles, rate = 1, onPlaying, onTime, onEnd }, ref) {
  const box = useRef(null);
  const player = useRef(null);
  const time = useRef(start);
  const latest = useRef(null);
  latest.current = { rate, onPlaying, onTime, onEnd };
  const [problem, setProblem] = useState('');
  const wasPlaying = useRef(false);

  useEffect(() => {
    let isGone = false;
    let ticker = null;
    let patience = null;
    setProblem('');
    const frame = document.createElement('div');
    box.current.replaceChildren(frame);
    const fail = (text) => { if (!isGone) setProblem(text); };
    const tick = () => { const now = player.current?.getCurrentTime?.(); if (now === undefined) return; time.current = now; latest.current.onTime(now, player.current.getDuration()); };
    loadApi().then((YT) => {
      if (isGone) return;
      patience = setTimeout(() => fail('The player hasn’t answered.'), PATIENCE_MS);
      const made = new YT.Player(frame, {
        host: 'https://www.youtube-nocookie.com', videoId: id, width: '100%', height: '100%',
        playerVars: { start: Math.floor(time.current), rel: 0, playsinline: 1, hl: 'en', origin: window.location.origin, ...(subtitles && { cc_load_policy: 1, cc_lang_pref: 'en' }), ...(wasPlaying.current && { autoplay: 1 }) },
        events: {
          onReady: () => { clearTimeout(patience); if (isGone) return; setProblem(''); player.current = made; made.getIframe().title = title; made.setPlaybackRate(latest.current.rate); },
          onStateChange: ({ data }) => {
            if (isGone) return;
            clearInterval(ticker);
            wasPlaying.current = data === YT.PlayerState.PLAYING;
            if (wasPlaying.current) { setProblem(''); ticker = setInterval(tick, 250); }
            if (data === YT.PlayerState.PAUSED || data === YT.PlayerState.ENDED) tick();
            if (wasPlaying.current && !subtitles) { try { made.unloadModule('captions'); } catch { /* not promised by YouTube; the CC button does the same */ } }
            if (data !== YT.PlayerState.BUFFERING) latest.current.onPlaying(wasPlaying.current);
            if (data === YT.PlayerState.ENDED) latest.current.onEnd();
          },
          onError: ({ data }) => { clearTimeout(patience); fail(data === 100 ? 'This video is no longer on YouTube.' : 'The publisher doesn’t let this video play here.'); },
        },
      });
    }).catch(() => fail('YouTube can’t be reached. Videos need an internet connection.'));
    return () => { isGone = true; clearInterval(ticker); clearTimeout(patience); player.current?.destroy(); player.current = null; };
  }, [id, title, subtitles]);
  useEffect(() => { player.current?.setPlaybackRate(rate); }, [rate]);

  useImperativeHandle(ref, () => ({
    play: () => player.current?.playVideo(),
    pause: () => player.current?.pauseVideo(),
    seek: (seconds) => { time.current = Math.max(0, seconds); player.current?.seekTo(time.current, true); },
    time: () => time.current,
    isReady: () => !!player.current,
  }), []);

  return (
    <div className="ls-video">
      <div ref={box} className="ls-frame" />
      {problem && <div className="ls-problem" role="alert"><p>{problem}</p><a className="vs-btn is-primary" href={watchUrl(id, time.current)} target="_blank" rel="noreferrer"><Icon name="external" />Watch on YouTube</a></div>}
    </div>
  );
});
