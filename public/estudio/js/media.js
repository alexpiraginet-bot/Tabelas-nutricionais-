/* Media: open the video, decode its audio, find speech, read a reference file. */
'use strict';

function once(el, ok, fail = 'error', ms = 20000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => done(new Error('timeout')), ms);
    const good = () => done();
    const bad = () => done(new Error('media error'));
    function done(err) {
      clearTimeout(t); el.removeEventListener(ok, good); el.removeEventListener(fail, bad);
      err ? reject(err) : resolve();
    }
    el.addEventListener(ok, good); el.addEventListener(fail, bad);
  });
}

async function openVideo(file) {
  const url = URL.createObjectURL(file);
  const el = document.createElement('video');
  el.playsInline = true; el.setAttribute('playsinline', ''); el.preload = 'auto'; el.src = url;
  try {
    await once(el, 'loadedmetadata');
    if (!el.videoWidth) throw new Error('no video track');
    if (!Number.isFinite(el.duration)) {
      // some recordings carry no duration until the end is reached
      el.currentTime = 1e7; await once(el, 'seeked'); el.currentTime = 0;
    }
  } catch (e) {
    URL.revokeObjectURL(url);
    throw new Error('Este navegador não consegue abrir esse vídeo. Tente um arquivo MP4 (H.264).');
  }
  return { el, url, w: el.videoWidth, h: el.videoHeight, duration: el.duration, name: file.name, size: file.size };
}

async function seekVideo(el, t) {
  t = clamp(t, 0, Math.max(0, el.duration - 0.05));
  if (Math.abs(el.currentTime - t) < 0.001 && el.readyState >= 2) return;
  const p = once(el, 'seeked', 'error', 8000);
  el.currentTime = t;
  await p.catch(() => {});
}

/* Returns {channels: [Float32Array], sampleRate} in source time, or null when there is no audio. */
async function decodeAudio(file) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  try {
    const ctx = new AC(2, 1, SR);
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const channels = [];
    for (let i = 0; i < Math.min(2, buf.numberOfChannels); i++) channels.push(buf.getChannelData(i).slice());
    return { channels, sampleRate: buf.sampleRate };
  } catch (e) {
    return decodeAudioWithMediabunny(file);
  }
}

async function decodeAudioWithMediabunny(file) {
  try {
    const { Input, BlobSource, ALL_FORMATS, AudioBufferSink } = Mediabunny;
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return null;
    const dur = await input.computeDuration();
    const parts = [];
    let rate = SR;
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers()) { rate = buffer.sampleRate; parts.push({ buffer, timestamp }); }
    if (!parts.length) return null;
    const n = Math.ceil(dur * rate);
    const chans = [new Float32Array(n), new Float32Array(n)];
    for (const { buffer, timestamp } of parts) {
      const off = Math.round(timestamp * rate);
      for (let c = 0; c < 2; c++) {
        const src = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
        for (let i = Math.max(0, -off); i < src.length && off + i < n; i++) chans[c][off + i] = src[i];
      }
    }
    return { channels: chans, sampleRate: rate };
  } catch (e) {
    console.warn('audio decode failed', e);
    return null;
  }
}

/* Loudness every 20 ms, in dB. */
function envelope(audio) {
  const hop = Math.round(audio.sampleRate * 0.02);
  const a = audio.channels[0], b = audio.channels[1] || a;
  const out = new Float32Array(Math.ceil(a.length / hop));
  for (let k = 0; k < out.length; k++) {
    let sum = 0, n = 0;
    for (let i = k * hop; i < Math.min(a.length, (k + 1) * hop); i++) { const v = (a[i] + b[i]) / 2; sum += v * v; n++; }
    out[k] = 10 * Math.log10(sum / Math.max(1, n) + 1e-10);
  }
  return { db: out, step: hop / audio.sampleRate };
}

/* Intervals that hold sound above the noise floor. Gaps shorter than minGap are joined. */
function speechIntervals(env, minGap = 0.18) {
  const sorted = [...env.db].sort((x, y) => x - y);
  const q = f => sorted[Math.floor(f * (sorted.length - 1))];
  const floor = q(0.08), loud = q(0.92);
  if (loud < -55) return [];
  const thr = clamp(floor + (loud - floor) * 0.35, loud - 32, loud - 8);
  const raw = [];
  let start = null;
  for (let i = 0; i <= env.db.length; i++) {
    const voiced = i < env.db.length && env.db[i] > thr;
    if (voiced && start === null) start = i * env.step;
    else if (!voiced && start !== null) { raw.push({ s: start, e: i * env.step }); start = null; }
  }
  const out = [];
  for (const r of raw) {
    const last = out[out.length - 1];
    if (last && r.s - last.e < minGap) last.e = r.e;
    else out.push({ ...r });
  }
  return out.filter(r => r.e - r.s > 0.08);
}

/* ---------- reference file: dominant colours and editing pace ---------- */
async function analyzeReference(file) {
  const c = document.createElement('canvas'); c.width = 90; c.height = 160;
  const g = c.getContext('2d', { willReadFrequently: true });
  const frames = [], thumbs = [];
  let pace = null;
  const grab = (src, sw, sh) => {
    const s = Math.max(90 / sw, 160 / sh);
    g.drawImage(src, (90 - sw * s) / 2, (160 - sh * s) / 2, sw * s, sh * s);
    return g.getImageData(0, 0, 90, 160).data.slice();
  };
  const thumb = (src, sw, sh) => new Promise(res => {
    const t = document.createElement('canvas'), s = Math.min(1, 640 / Math.max(sw, sh));
    t.width = Math.round(sw * s); t.height = Math.round(sh * s);
    t.getContext('2d').drawImage(src, 0, 0, t.width, t.height);
    t.toBlob(res, 'image/jpeg', 0.8);
  });
  if (file.type.startsWith('image/')) {
    const img = await createImageBitmap(file);
    frames.push(grab(img, img.width, img.height));
    thumbs.push(await thumb(img, img.width, img.height));
  } else {
    const v = await openVideo(file);
    const dur = Math.min(v.duration, 40), step = 0.5;
    let prev = null, cuts = 0, count = 0;
    for (let t = 0.1; t < dur; t += step) {
      await seekVideo(v.el, t);
      const d = grab(v.el, v.w, v.h);
      if (prev) {
        let diff = 0;
        for (let i = 0; i < d.length; i += 16) diff += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]);
        if (diff / (d.length / 16) > 60) cuts++;
      }
      if (count % Math.max(1, Math.floor(dur / step / 6)) === 0 && thumbs.length < 6) {
        frames.push(d); thumbs.push(await thumb(v.el, v.w, v.h));
      }
      prev = d; count++;
    }
    pace = clamp(dur / (cuts + 1), 2, 6);
    URL.revokeObjectURL(v.url);
  }
  // quantise colours
  const bins = new Map();
  for (const d of frames) {
    for (let i = 0; i < d.length; i += 4) {
      const key = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
      const b = bins.get(key) || [0, 0, 0, 0];
      b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2];
      bins.set(key, b);
    }
  }
  const cols = [...bins.values()].map(([n, r, gg, b]) => {
    const rgb = [r / n, gg / n, b / n].map(Math.round);
    const max = Math.max(...rgb), min = Math.min(...rgb);
    return { n, hex: '#' + rgb.map(x => x.toString(16).padStart(2, '0')).join(''), sat: max ? (max - min) / max : 0, val: max / 255 };
  }).sort((a, b) => b.n - a.n);
  const bg = cols[0];
  const accent = cols.filter(x => x.sat > 0.45 && x.val > 0.45).sort((a, b) => b.n * b.sat - a.n * a.sat)[0];
  const lightBg = luminance(bg.hex) > 0.5;
  return {
    colors: { bg: bg.hex, ink: lightBg ? '#121110' : '#F7F7F5', accent: accent ? accent.hex : (lightBg ? '#121212' : '#FFFFFF') },
    pace, thumbs: thumbs.filter(Boolean),
  };
}
