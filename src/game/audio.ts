import { useSettings } from './settings';

type Note = { f: number; t: number; d: number; type: OscillatorType; g: number; jitter?: number };
const SFX: Record<string, Note[]> = {
  tap: [{ f: 1700, t: 0, d: 0.035, type: 'square', g: 0.05, jitter: 500 }],
  crit: [{ f: 900, t: 0, d: 0.05, type: 'square', g: 0.07 }, { f: 1400, t: 0.05, d: 0.08, type: 'square', g: 0.07 }],
  commit: [{ f: 523, t: 0, d: 0.07, type: 'triangle', g: 0.09 }, { f: 659, t: 0.055, d: 0.07, type: 'triangle', g: 0.09 }, { f: 784, t: 0.11, d: 0.1, type: 'triangle', g: 0.09 }],
  buy: [{ f: 1250, t: 0, d: 0.04, type: 'square', g: 0.06 }, { f: 1870, t: 0.05, d: 0.07, type: 'square', g: 0.06 }],
  orderOk: [{ f: 523, t: 0, d: 0.09, type: 'sine', g: 0.1 }, { f: 659, t: 0.09, d: 0.09, type: 'sine', g: 0.1 }, { f: 784, t: 0.18, d: 0.09, type: 'sine', g: 0.1 }, { f: 1046, t: 0.27, d: 0.16, type: 'sine', g: 0.1 }],
  orderFail: [{ f: 392, t: 0, d: 0.12, type: 'sawtooth', g: 0.06 }, { f: 311, t: 0.12, d: 0.12, type: 'sawtooth', g: 0.06 }, { f: 233, t: 0.24, d: 0.2, type: 'sawtooth', g: 0.06 }],
  achievement: [{ f: 1318, t: 0, d: 0.14, type: 'sine', g: 0.09 }, { f: 1568, t: 0.12, d: 0.26, type: 'sine', g: 0.09 }],
  levelUp: [{ f: 659, t: 0, d: 0.1, type: 'triangle', g: 0.1 }, { f: 880, t: 0.1, d: 0.1, type: 'triangle', g: 0.1 }, { f: 1108, t: 0.2, d: 0.1, type: 'triangle', g: 0.1 }, { f: 1318, t: 0.3, d: 0.3, type: 'triangle', g: 0.11 }],
  event: [{ f: 880, t: 0, d: 0.12, type: 'sine', g: 0.07 }],
  energy: [{ f: 130, t: 0, d: 0.1, type: 'square', g: 0.07 }],
};
const THROTTLE: Record<string, number> = { tap: 45, buy: 60 };
const last = new Map<string, number>();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let voices = 0;

function ac() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const C = window.AudioContext ?? (window as any).webkitAudioContext;
  if (!C) return null;
  try { ctx = new C(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { ctx = null; }
  return ctx;
}
export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  syncMusic();
}

export function play(name: keyof typeof SFX) {
  if (!useSettings.getState().sound) return;
  const th = THROTTLE[name];
  if (th) { const now = Date.now(); if (now - (last.get(name) ?? 0) < th) return; last.set(name, now); }
  const c = ac();
  if (!c || !master || c.state === 'suspended') return;
  const notes = SFX[name];
  if (!notes || voices > 24) return;
  const t0 = c.currentTime;
  for (const n of notes) {
    try {
      const o = c.createOscillator(), g = c.createGain();
      o.type = n.type;
      o.frequency.setValueAtTime(Math.max(30, n.jitter ? n.f + (Math.random() * 2 - 1) * n.jitter : n.f), t0 + n.t);
      g.gain.setValueAtTime(0, t0 + n.t);
      g.gain.linearRampToValueAtTime(n.g, t0 + n.t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + n.t + n.d);
      o.connect(g); g.connect(master);
      o.start(t0 + n.t); o.stop(t0 + n.t + n.d + 0.02);
      voices += 1; o.onended = () => { voices -= 1; };
    } catch { /* ignore */ }
  }
}

// ── Фоновый эмбиент: два детюненных синуса + медленный LFO ─────────
let music: { gain: GainNode; nodes: AudioNode[] } | null = null;
function startMusic() {
  const c = ac();
  if (!c || !master || music) return;
  try {
    const gain = c.createGain(); gain.gain.value = 0;
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 520;
    const nodes: AudioNode[] = [gain, filt];
    const chord = [110, 164.81, 220, 277.18];
    chord.forEach((f, i) => {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = i * 4 - 6;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + i * 0.013;
      const lg = c.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(o.frequency);
      const og = c.createGain(); og.gain.value = 0.08 / (i + 1);
      o.connect(og); og.connect(filt); o.start(); lfo.start();
      nodes.push(o, lfo, lg, og);
    });
    filt.connect(gain); gain.connect(master);
    gain.gain.linearRampToValueAtTime(0.6, c.currentTime + 2.5);
    music = { gain, nodes };
  } catch { music = null; }
}
function stopMusic() {
  const c = ctx;
  if (!c || !music) return;
  const m = music; music = null;
  try {
    m.gain.gain.cancelScheduledValues(c.currentTime);
    m.gain.gain.setValueAtTime(m.gain.gain.value, c.currentTime);
    m.gain.gain.linearRampToValueAtTime(0, c.currentTime + 1.2);
    setTimeout(() => m.nodes.forEach((n) => { try { (n as OscillatorNode).stop?.(); n.disconnect(); } catch { /* ignore */ } }), 1400);
  } catch { /* ignore */ }
}
export function syncMusic() {
  const on = useSettings.getState().music;
  const c = ctx;
  if (on && c && c.state === 'running' && !document.hidden) startMusic();
  else stopMusic();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => syncMusic());
useSettings.subscribe((s, p) => { if (s.music !== p.music) syncMusic(); });
