// Subtle synthesized sound effects (Web Audio). No audio files required, works offline.
// Respects the in-game mute setting.

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** iOS requires audio to be unlocked inside a user gesture. */
export function unlockAudio() {
  const c = ac();
  if (!c) return;
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; delay?: number; slideTo?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (opts.delay ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.08, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, opts: { gain?: number; delay?: number; hp?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (opts.delay ?? 0);
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = opts.hp ?? 1800;
  const g = c.createGain();
  g.gain.value = opts.gain ?? 0.12;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  tap: () => tone(520, 0.05, { type: 'triangle', gain: 0.03 }),
  tear: () => {
    noise(0.35, { gain: 0.16, hp: 1400 });
    noise(0.2, { gain: 0.1, hp: 3000, delay: 0.12 });
  },
  flip: () => {
    noise(0.06, { gain: 0.08, hp: 2500 });
    tone(340, 0.08, { type: 'triangle', gain: 0.04, slideTo: 520 });
  },
  silver: () => {
    tone(880, 0.25, { gain: 0.05 });
    tone(1320, 0.3, { gain: 0.035, delay: 0.06 });
  },
  holo: () => [784, 988, 1318].forEach((f, i) => tone(f, 0.35, { gain: 0.045, delay: i * 0.07 })),
  gold: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { gain: 0.06, delay: i * 0.09, type: 'triangle' })),
  auto: () => {
    [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, { gain: 0.06, delay: i * 0.08, type: 'triangle' }));
    tone(130, 0.8, { gain: 0.08, type: 'sine' });
  },
  mythic: () => {
    tone(65, 1.6, { gain: 0.12, slideTo: 98 });
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 1.0, { gain: 0.06, delay: 0.5 + i * 0.1, type: 'triangle' }));
  },
  coin: () => {
    tone(988, 0.08, { type: 'square', gain: 0.025 });
    tone(1318, 0.18, { type: 'square', gain: 0.025, delay: 0.07 });
  },
  error: () => tone(180, 0.18, { type: 'sawtooth', gain: 0.03 }),
  grade: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.4, { gain: 0.05, delay: i * 0.12 })),
};

let hapticsOn = true;
export function setHapticsEnabled(v: boolean) {
  hapticsOn = v;
}

export function haptic(ms = 10) {
  if (!hapticsOn) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported (iOS) */
  }
}
