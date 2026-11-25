/* ===================== ARENA AUDIO (synthesized, Web Audio) ===================== */
(function (root) {
'use strict';
function create() {
  let ctx = null, master, crowdGain, crowdFilt, roarGain, started = false, vol = 0.6, muted = false;
  const noiseBuf = () => {
    const len = ctx.sampleRate * 3, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.08; } }
    return b;
  };
  function start() {
    if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); started = true;
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    master.comp = comp;
    // crowd bed: brown noise through a band-pass, slowly modulated murmur
    const nb = noiseBuf();
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    crowdFilt = ctx.createBiquadFilter(); crowdFilt.type = 'bandpass'; crowdFilt.frequency.value = 700; crowdFilt.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.12;
    src.connect(crowdFilt); crowdFilt.connect(crowdGain); crowdGain.connect(comp); src.start();
    // chatter layer
    const src2 = ctx.createBufferSource(); src2.buffer = nb; src2.loop = true; src2.playbackRate.value = 1.7;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1500; f2.Q.value = 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.05; src2.connect(f2); f2.connect(g2); g2.connect(comp); src2.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.23; const lg = ctx.createGain(); lg.gain.value = 0.025; lfo.connect(lg); lg.connect(g2.gain); lfo.start();
    // roar layer (excitement)
    const src3 = ctx.createBufferSource(); src3.buffer = nb; src3.loop = true; src3.playbackRate.value = 1.2;
    const f3 = ctx.createBiquadFilter(); f3.type = 'lowpass'; f3.frequency.value = 2400;
    roarGain = ctx.createGain(); roarGain.gain.value = 0; src3.connect(f3); f3.connect(roarGain); roarGain.connect(comp); src3.start();
  }
  const now = () => ctx.currentTime;
  function env(g, t0, a, peak, d, end = 0.0001) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(end, t0 + a + d); }
  function noiseBurst(dur, type, freq, q, peak, at = 0) {
    if (!ctx) return;
    const t0 = now() + at;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur)), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t0, 0.003, peak, dur);
    s.connect(f); f.connect(g); g.connect(master.comp); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function tone(freq, dur, type = 'sine', peak = 0.2, at = 0, slide = 0) {
    if (!ctx) return;
    const t0 = now() + at;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
    const g = ctx.createGain(); env(g, t0, 0.01, peak, dur);
    o.connect(g); g.connect(master.comp); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  const api = {
    start, get ctx() { return ctx; },
    setVolume(v) { vol = v; if (master) master.gain.value = muted ? 0 : v; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : vol; },
    get muted() { return muted; },
    crowd(level, roar) {   // 0..1
      if (!ctx) return;
      crowdGain.gain.setTargetAtTime(0.06 + level * 0.22, now(), 0.4);
      crowdFilt.frequency.setTargetAtTime(500 + level * 700, now(), 0.5);
      roarGain.gain.setTargetAtTime(roar * 0.5, now(), roar > 0.3 ? 0.15 : 0.8);
    },
    shot(power = 1) { noiseBurst(0.06, 'highpass', 1800, 0.7, 0.35 * power); tone(180, 0.05, 'triangle', 0.15 * power); },
    pass() { noiseBurst(0.035, 'bandpass', 2400, 1.2, 0.08); },
    boards(power = 1) { noiseBurst(0.18, 'lowpass', 260, 0.8, Math.min(0.5, 0.12 * power)); noiseBurst(0.05, 'bandpass', 900, 1, 0.05 * power); },
    glass(power = 1) { noiseBurst(0.22, 'bandpass', 1300, 3, Math.min(0.35, 0.08 * power)); tone(520, 0.2, 'triangle', 0.05); },
    hit(power = 1) { noiseBurst(0.25, 'lowpass', 180, 0.7, Math.min(0.7, 0.14 * power)); noiseBurst(0.08, 'bandpass', 600, 1.5, 0.12); },
    post() { tone(1480, 0.9, 'sine', 0.22); tone(2210, 0.6, 'sine', 0.1); tone(990, 0.7, 'triangle', 0.06); },
    save() { noiseBurst(0.08, 'lowpass', 500, 0.6, 0.18); },
    whistle() {
      if (!ctx) return; const t0 = now();
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 2950;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 28; const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.03); g.gain.setValueAtTime(0.14, t0 + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
      o.connect(g); g.connect(master.comp); o.start(t0); lfo.start(t0); o.stop(t0 + 0.65); lfo.stop(t0 + 0.65);
    },
    horn(dur = 3.2) {
      if (!ctx) return; const t0 = now();
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.08); g.gain.setValueAtTime(0.22, t0 + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(g); g.connect(master.comp);
      for (const fr of [110, 138.6, 164.8, 220]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = (Math.random() - .5) * 12; o.connect(f); o.start(t0); o.stop(t0 + dur); }
    },
    periodHorn() { this.horn(2.2); },
    organ(kind = 'charge') {
      if (!ctx) return;
      const seqs = { charge: [[392, .18], [523, .18], [659, .18], [784, .36], [659, .18], [784, .6]], letsgo: [[523, .25], [523, .25], [0, .1], [659, .2], [659, .2], [523, .4]], tension: [[262, .3], [277, .3], [262, .3], [277, .3], [294, .3], [311, .5]] };
      let t = 0;
      for (const [f, d] of seqs[kind] || seqs.charge) { if (f) { tone(f, d * 0.95, 'square', 0.05, t); tone(f * 2, d * 0.9, 'sine', 0.04, t); tone(f / 2, d * 0.95, 'triangle', 0.04, t); } t += d; }
    },
    stinger() { // broadcast transition whoosh
      noiseBurst(0.5, 'bandpass', 900, 0.8, 0.12); tone(220, 0.5, 'sine', 0.08, 0, 2.2); tone(330, 0.35, 'triangle', 0.05, 0.12, 1.8);
    },
    breakJingle() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.12)); },
    blip() { tone(1200, 0.07, 'sine', 0.06); },
  };
  return api;
}
root.ArenaAudio = { create };
})(typeof window !== 'undefined' ? window : globalThis);
