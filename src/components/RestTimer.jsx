import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { useNow } from './ui';
import { clock } from '../lib/format';
import { settings } from '../store';

export const rest = signal(null); // {end, total}

let audioCtx;
export function primeAudio() {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch {}
}
function beep() {
  try {
    primeAudio();
    const t = audioCtx.currentTime;
    [0, 0.25, 0.5].forEach((d) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
      o.start(t + d); o.stop(t + d + 0.2);
    });
  } catch {}
  navigator.vibrate?.([200, 100, 200]);
}

export function startRest(sec = settings.value.restSec) {
  primeAudio();
  rest.value = { end: Date.now() + sec * 1000, total: sec };
}

export function RestTimer() {
  const r = rest.value;
  const now = useNow(250);
  const left = r ? (r.end - now) / 1000 : 0;
  useEffect(() => {
    if (r && left <= 0) { beep(); rest.value = null; }
  }, [r, left <= 0]);
  if (!r || left <= 0) return null;
  const adj = (d) => (rest.value = { end: r.end + d * 1000, total: Math.max(5, r.total + d) });
  return (
    <div class="rest">
      <div class="rest-bar" style={{ width: `${Math.max(0, (left / r.total) * 100)}%` }} />
      <button class="rest-adj" onClick={() => adj(-15)}>−15</button>
      <div class="rest-mid"><div class="rest-t">{clock(Math.ceil(left))}</div><div class="rest-l">Pause</div></div>
      <button class="rest-adj" onClick={() => adj(15)}>+15</button>
      <button class="rest-skip" onClick={() => (rest.value = null)}>Überspringen</button>
    </div>
  );
}
