/* Original soundtrack synthesised on the device: nothing to license, nothing to download. */
'use strict';

const MOODS = {
  none: { name: 'Sem trilha' },
  animado: { name: 'Animado', bpm: 118, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], kick: [0, 1, 2, 3], snare: [1, 3], hat: 0.5, stab: true },
  intenso: { name: 'Intenso', bpm: 140, chords: [[52, 55, 59], [52, 55, 59], [48, 52, 55], [50, 54, 57]], kick: [0, 1, 1.75, 2, 3], snare: [1, 3], hat: 0.25, stab: true },
  elegante: { name: 'Elegante', bpm: 94, chords: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [45, 48, 52, 55]], kick: [0, 2.5], snare: [1, 3], hat: 0.5, stab: false },
  calmo: { name: 'Calmo', bpm: 78, chords: [[48, 52, 55, 59], [45, 48, 52, 55], [53, 57, 60, 64], [55, 59, 62, 64]], kick: [0], snare: [], hat: 1, stab: false },
};

const beatOf = mood => (MOODS[mood]?.bpm ? 60 / MOODS[mood].bpm : 0);
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);

function tone(ctx, dest, { type = 'sine', freq, at, len, peak, attack = 0.008, cutoff }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  let node = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(g); g.connect(dest);
  o.start(at); o.stop(at + len + 0.02);
}

function noiseBuffer(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 11;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  return buf;
}

function noiseHit(ctx, dest, buf, { at, len, peak, type, freq }) {
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(at); s.stop(at + len + 0.02);
}

const musicCache = new Map();

async function synthMusic(mood, duration) {
  const m = MOODS[mood];
  if (!m?.bpm || !(duration > 0)) return null;
  const key = mood + ':' + duration.toFixed(1);
  if (musicCache.has(key)) return musicCache.get(key);
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new AC(2, Math.ceil((duration + 0.2) * SR), SR);
  const master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  const noise = noiseBuffer(ctx);
  const beat = 60 / m.bpm, bar = beat * 4;
  for (let n = 0, t0 = 0; t0 < duration; n++, t0 = n * bar) {
    const chord = m.chords[n % m.chords.length];
    chord.forEach(note => tone(ctx, master, { type: 'triangle', freq: midiHz(note + 12), at: t0, len: bar * 0.98, peak: 0.055, attack: 0.18 }));
    for (let b = 0; b < 4; b++) tone(ctx, master, { type: 'triangle', freq: midiHz(chord[0] - 12), at: t0 + b * beat, len: beat * 0.8, peak: b ? 0.16 : 0.24, cutoff: 600 });
    m.kick.forEach(b => tone(ctx, master, { freq: 110, at: t0 + b * beat, len: 0.2, peak: 0.55, attack: 0.003 }));
    m.kick.forEach(b => tone(ctx, master, { freq: 52, at: t0 + b * beat, len: 0.24, peak: 0.45, attack: 0.004 }));
    m.snare.forEach(b => noiseHit(ctx, master, noise, { at: t0 + b * beat, len: 0.14, peak: 0.16, type: 'bandpass', freq: 1900 }));
    for (let h = 0; h < 4; h += m.hat) noiseHit(ctx, master, noise, { at: t0 + h * beat, len: 0.05, peak: h % 1 ? 0.05 : 0.08, type: 'highpass', freq: 7500 });
    if (m.stab) [1.5, 3.5].forEach(b => chord.forEach(note => tone(ctx, master, { type: 'sawtooth', freq: midiHz(note + 12), at: t0 + b * beat, len: beat * 0.35, peak: 0.03, cutoff: 2400 })));
  }
  const out = await ctx.startRendering();
  if (musicCache.size > 4) musicCache.clear();
  musicCache.set(key, out);
  return out;
}
