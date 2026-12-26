import { useRef } from 'react';

const TAP = 10;
const FAR = 90;
const FLICK = 40;
const FAST = 0.5; // px a millisecond
const CONTROLS = 'button, a, summary, details, select, input';

/**
 * Drags an element sideways with a finger or the mouse. Up and down still
 * scrolls the page. Moves the element itself, so nothing renders while dragging.
 * @param {{onTap: () => void, onSwipe: (side: 'left'|'right') => void}} handlers
 */
export default function useSwipe({ onTap, onSwipe }) {
  const drag = useRef(null);
  const element = useRef(null);
  const place = (x) => { const { style } = element.current ?? {}; if (!style) return; style.transform = x ? `translateX(${x}px) rotate(${x / 40}deg)` : ''; style.setProperty('--swipe', Math.max(-1, Math.min(1, x / FAR))); };
  const reset = () => { drag.current = null; place(0); };
  return {
    reset,
    props: {
      ref: element,
      onPointerDown: (e) => { if (e.button === 0 && e.isPrimary && !e.target.closest(CONTROLS)) drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, isMoving: false }; },
      onPointerMove: (e) => {
        const d = drag.current;
        if (!d) return;
        const x = e.clientX - d.x;
        if (!d.isMoving) {
          if (Math.abs(x) < TAP || Math.abs(x) < Math.abs(e.clientY - d.y)) return;
          d.isMoving = true;
          element.current.setPointerCapture(e.pointerId);
        }
        place(x);
      },
      onPointerUp: (e) => {
        const d = drag.current;
        if (!d) return;
        const x = e.clientX - d.x;
        drag.current = null;
        if (d.isMoving && (Math.abs(x) >= FAR || (Math.abs(x) >= FLICK && Math.abs(x) / (e.timeStamp - d.at) >= FAST))) onSwipe(x < 0 ? 'left' : 'right');
        else { place(0); if (!d.isMoving && Math.abs(e.clientY - d.y) < TAP) onTap(); }
      },
      onPointerCancel: reset,
    },
  };
}
