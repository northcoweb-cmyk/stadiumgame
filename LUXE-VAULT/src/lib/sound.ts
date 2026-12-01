/** Tiny synthesized sound effects (Web Audio) — no audio files, works offline. */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ac(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, gain = 0.08, type: OscillatorType = 'sine') {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const sfx = {
  tap() {
    tone(1800, 0, 0.04, 0.02, 'triangle');
  },
  tick() {
    tone(2600, 0, 0.025, 0.02, 'square');
  },
  purchase() {
    tone(660, 0, 0.12, 0.045);
    tone(990, 0.06, 0.18, 0.035);
  },
  unlock() {
    tone(196, 0, 0.3, 0.06, 'triangle');
    tone(294, 0.09, 0.35, 0.05, 'triangle');
  },
  reveal(tier: number) {
    const base = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.5];
    const n = Math.min(6, 2 + tier);
    for (let i = 0; i < n; i++) tone(base[i], i * 0.08, 0.7 + i * 0.06, 0.04, 'sine');
    if (tier >= 4) {
      tone(130.81, 0, 1.8, 0.06, 'triangle');
      tone(196, 0.1, 1.6, 0.04, 'triangle');
    }
  },
  coin() {
    tone(1318.5, 0, 0.09, 0.035, 'square');
    tone(1760, 0.07, 0.2, 0.03, 'square');
  },
  error() {
    tone(180, 0, 0.18, 0.05, 'sawtooth');
  },
};
