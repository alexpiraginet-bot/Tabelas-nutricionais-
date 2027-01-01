/* Audio: cut the voice with the same timeline, change speed without changing pitch, then mix. */
'use strict';

function concatSegments(audio, segments) {
  const sr = audio.sampleRate, fade = Math.round(sr * 0.03);
  const lens = segments.map(g => Math.max(0, Math.min(audio.channels[0].length, Math.round(g.e * sr)) - Math.round(g.s * sr)));
  const total = lens.reduce((a, b) => a + b, 0);
  return audio.channels.map(ch => {
    const out = new Float32Array(total);
    let off = 0;
    segments.forEach((g, k) => {
      const a = Math.round(g.s * sr), n = lens[k];
      for (let i = 0; i < n; i++) {
        const edge = Math.min(1, i / fade, (n - i) / fade);
        out[off + i] = ch[a + i] * edge;
      }
      off += n;
    });
    return out;
  });
}

/* WSOLA time stretch: plays `rate` times faster at the same pitch. */
function stretch(channels, rate, sr) {
  if (Math.abs(rate - 1) < 0.001) return channels;
  const win = Math.round(sr * 0.04), hop = win >> 1, seek = Math.round(sr * 0.01);
  const inLen = channels[0].length, outLen = Math.floor(inLen / rate);
  const out = channels.map(() => new Float32Array(outLen + win));
  const norm = new Float32Array(outLen + win);
  const hann = new Float32Array(win);
  for (let i = 0; i < win; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / win);
  const ref = channels[0];
  let prev = 0;
  for (let o = 0, k = 0; o < outLen; o += hop, k++) {
    const ideal = Math.round(o * rate);
    let best = ideal;
    if (k > 0) {
      const target = prev + hop;
      let bestScore = -Infinity;
      for (let d = -seek; d <= seek; d += 2) {
        const pos = ideal + d;
        if (pos < 0 || pos + hop >= inLen || target + hop >= inLen) continue;
        let score = 0;
        for (let i = 0; i < hop; i += 4) score += ref[pos + i] * ref[target + i];
        if (score > bestScore) { bestScore = score; best = pos; }
      }
    }
    for (let i = 0; i < win && best + i < inLen; i++) {
      for (let c = 0; c < channels.length; c++) out[c][o + i] += channels[c][best + i] * hann[i];
      norm[o + i] += hann[i];
    }
    prev = best;
  }
  return out.map(ch => {
    for (let i = 0; i < outLen; i++) if (norm[i] > 0.001) ch[i] /= norm[i];
    return ch.subarray(0, outLen);
  });
}

function sfxEvents(plan) {
  const ev = [];
  plan.scenes.forEach((sc, i) => {
    if (i > 0 && (plan.mode === 'scratch' ? plan.p.transition !== 'cut' : plan.scenes[i - 1].layout !== sc.layout || sc.fx && plan.p.transition !== 'cut')) ev.push({ t: Math.max(0, sc.s - 0.08), kind: 'whoosh' });
    if (plan.mode !== 'scratch' && !plan.p.spec && plan.p.styles.includes('elements') && sc.i % 2 === 1 && sc.keyword && (sc.layout === 'full' || sc.layout === 'card')) ev.push({ t: sc.s + 0.15, kind: 'pop' });
  });
  plan.overlays?.forEach(o => ev.push({ t: o.s, kind: 'pop' }));
  plan.ops.forEach(o => { if (o.type === 'element' || o.type === 'overlayText') ev.push({ t: o.s, kind: 'pop' }); if (o.type === 'sfx') ev.push({ t: o.s, kind: o.value }); });
  return ev;
}

function addWhoosh(ctx, dest, t) {
  const len = 0.34, sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.round(len * sr), sr);
  const d = buf.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4200, t + len);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.16, t + len * 0.55); gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(gain).connect(dest);
  src.start(t);
}

function addPop(ctx, dest, t) {
  const o = ctx.createOscillator(), gain = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(480, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.07);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.2, t + 0.012); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  o.connect(gain).connect(dest);
  o.start(t); o.stop(t + 0.13);
}

/* Returns an AudioBuffer of exactly plan.duration seconds, or null when there is nothing to hear. */
async function mixAudio(plan, audio, music, dub) {
  const p = plan.p;
  if (!audio && !music && !dub && !p.sfx) return null;
  // with a voice-over the original voice is dropped, or kept far back
  const original = dub ? (p.dubMode === 'mix' ? 0.18 : 0) : 1;
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const length = Math.max(1, Math.round(plan.duration * SR));
  const ctx = new AC(2, length, SR);

  if (audio && original) {
    const voice = stretch(concatSegments(audio, plan.map.segments), p.speed, audio.sampleRate);
    const buf = ctx.createBuffer(2, Math.max(1, voice[0].length), audio.sampleRate);
    buf.getChannelData(0).set(voice[0]);
    buf.getChannelData(1).set(voice[1] || voice[0]);
    const src = ctx.createBufferSource(); src.buffer = buf;
    let node = src;
    if (p.voiceFx) {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
      const presence = ctx.createBiquadFilter(); presence.type = 'peaking'; presence.frequency.value = 3200; presence.Q.value = 0.9; presence.gain.value = 2.5;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.18;
      node.connect(hp); hp.connect(presence); presence.connect(comp); node = comp;
    }
    const level = ctx.createGain();
    level.gain.setValueAtTime(original, 0);
    plan.ops.filter(o => o.type === 'volume').forEach(o => {
      level.gain.setValueAtTime(o.value * original, o.s);
      level.gain.setValueAtTime(original, Math.min(o.e, plan.duration));
    });
    node.connect(level).connect(ctx.destination);
    src.start(0);
  }

  if (dub) {
    const buf = ctx.createBuffer(1, dub.channels[0].length, dub.sampleRate);
    buf.getChannelData(0).set(dub.channels[0]);
    const src = ctx.createBufferSource(); src.buffer = buf;
    let node = src;
    if (p.voiceFx) {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.18;
      node.connect(hp); hp.connect(comp); node = comp;
    }
    node.connect(ctx.destination);
    src.start(0);
  }

  if (music) {
    const src = ctx.createBufferSource(); src.buffer = music; src.loop = true;
    const gain = ctx.createGain();
    const bed = audio || dub ? 0.26 : 0.6;
    gain.gain.setValueAtTime(bed, 0);
    // lower the music while there is speech
    const talk = [];
    (dub ? dub.speech : plan.words).forEach(w => { const l = talk[talk.length - 1]; if (l && w.s - l.e < 0.6) l.e = w.e; else talk.push({ s: w.s, e: w.e }); });
    if (!talk.length && audio) talk.push({ s: 0, e: plan.duration });
    talk.forEach(r => {
      gain.gain.setTargetAtTime(0.08, Math.max(0, r.s - 0.15), 0.06);
      gain.gain.setTargetAtTime(bed, r.e + 0.1, 0.25);
    });
    gain.gain.setTargetAtTime(0.0001, Math.max(0, plan.duration - 1), 0.25);
    src.connect(gain).connect(ctx.destination);
    src.start(0);
  }

  if (p.sfx) sfxEvents(plan).forEach(e => { if (e.t < plan.duration - 0.05) (e.kind === 'whoosh' ? addWhoosh : addPop)(ctx, ctx.destination, e.t); });

  const out = await ctx.startRendering();
  // bring the whole mix to a level that works on a phone, without clipping
  let peak = 0, sum = 0, n = 0;
  for (let c = 0; c < out.numberOfChannels; c++) {
    const d = out.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]); if (a > peak) peak = a;
      if (a > 0.02) { sum += a * a; n++; }
    }
  }
  if (peak > 0.001) {
    const want = n ? 0.16 / Math.sqrt(sum / n) : 1;
    const gain = clamp(want, 0.3, 6);
    for (let c = 0; c < out.numberOfChannels; c++) {
      const d = out.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const v = d[i] * gain, a = Math.abs(v);
        d[i] = a <= 0.8 ? v : Math.sign(v) * (0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
      }
    }
  }
  return out;
}
