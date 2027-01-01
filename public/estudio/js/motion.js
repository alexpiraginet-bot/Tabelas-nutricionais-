/* Motion: scenes made from nothing (title, photo, list, number...) and the elements laid over footage.
   Entrances decelerate, exits are shorter and accelerate, and everything travels the same way (leftwards). */
'use strict';

const outQuart = k => 1 - Math.pow(1 - k, 4);
const inQuart = k => k * k * k * k;
const backOut = k => 1 + 2.5 * Math.pow(k - 1, 3) + 1.5 * Math.pow(k - 1, 2);
const prog = (t, at, len) => clamp((t - at) / len, 0, 1);

/* slides in from the right, fading */
function enter(g, k, dist = 140) {
  const e = outQuart(k);
  g.translate((1 - e) * dist, 0);
  g.globalAlpha *= e;
}

/* shrinks the type until the text fits the box in the allowed lines */
function fitBlock(g, text, { weight = 800, size, family = HEAD, maxW, maxLines }) {
  for (; ; size = Math.floor(size * 0.9)) {
    g.font = `${weight} ${size}px ${family}`;
    const words = String(text).split(/\s+/).filter(Boolean);
    const widest = Math.max(0, ...words.map(w => g.measureText(w).width));
    const lines = wrapLines(g, text, maxW, 99);
    if ((lines.length <= maxLines && widest <= maxW) || size <= 30) return { size, lines: lines.slice(0, maxLines) };
  }
}

/* words appear one after the other; the last one sits on the accent colour */
function headline(g, text, { x, y, maxW = 880, size = 130, maxLines = 4, t, color, accent, onAccent, align = 'center', mark = true }) {
  if (!text) return 0;
  g.save();
  const f = fitBlock(g, text, { size, maxW, maxLines });
  const lh = f.size * 1.16, total = f.lines.length * lh;
  const words = f.lines.reduce((n, l) => n + l.split(' ').length, 0);
  const step = Math.min(0.09, 0.45 / Math.max(1, words - 1));
  const space = g.measureText(' ').width;
  let n = 0;
  g.textBaseline = 'middle'; g.textAlign = 'left';
  f.lines.forEach((line, li) => {
    const parts = line.split(' ');
    const width = g.measureText(line).width;
    let xx = align === 'center' ? x - width / 2 : x;
    const yy = y + li * lh + lh / 2;
    parts.forEach(word => {
      const ww = g.measureText(word).width;
      const last = mark && n === words - 1 && words > 1;
      g.save(); enter(g, prog(t, 0.05 + n * step, 0.5), 110);
      if (last) { rr(g, xx - 16, yy - f.size * 0.6, ww + 32, f.size * 1.18, 18); g.fillStyle = accent; g.fill(); }
      g.fillStyle = last ? onAccent : color;
      g.fillText(word, xx, yy + f.size * 0.04);
      g.restore();
      xx += ww + space; n++;
    });
  });
  g.restore();
  return total;
}

function paragraph(g, text, { x, y, maxW = 860, size = 52, maxLines = 5, color, align = 'center', weight = 500, t = 9, at = 0.3 }) {
  if (!text) return 0;
  g.save();
  const f = fitBlock(g, text, { weight, size, family: BODY, maxW, maxLines });
  enter(g, prog(t, at, 0.5), 90);
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
  f.lines.forEach((l, i) => g.fillText(l, x, y + i * f.size * 1.35 + f.size * 0.6));
  g.restore();
  return f.lines.length * f.size * 1.35;
}

function listRows(g, plan, rows, { x, y, w, t, numbered, steps, rowH = 150, at = 0.35 }) {
  const c = plan.colors;
  const step = Math.min(0.14, 0.5 / Math.max(1, rows.length - 1));
  rows.forEach((row, i) => {
    const yy = y + i * (rowH + 26);
    g.save(); enter(g, prog(t, at + i * step, 0.55), 220);
    if (steps && i < rows.length - 1) { g.fillStyle = c.accent; g.fillRect(x + 66, yy + rowH - 10, 10, 46); }
    hardCard(g, x, yy, w, rowH, 30, '#FFFFFF', c.ink, 10);
    const badge = 82, by = yy + (rowH - badge) / 2;
    rr(g, x + 30, by, badge, badge, steps ? badge / 2 : 20); g.fillStyle = c.accent; g.fill();
    g.fillStyle = c.onAccent; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (numbered) { g.font = `800 46px ${HEAD}`; g.fillText(String(i + 1), x + 30 + badge / 2, by + badge / 2 + 3); }
    else { g.strokeStyle = c.onAccent; g.lineWidth = 10; g.beginPath(); g.moveTo(x + 52, by + 42); g.lineTo(x + 66, by + 56); g.lineTo(x + 92, by + 28); g.stroke(); }
    const f = fitBlock(g, row, { weight: 700, size: 52, family: BODY, maxW: w - badge - 100, maxLines: 2 });
    g.fillStyle = '#121110'; g.textAlign = 'left';
    f.lines.forEach((l, k) => g.fillText(l, x + badge + 62, yy + rowH / 2 + (k - (f.lines.length - 1) / 2) * f.size * 1.15 + 3));
    g.restore();
  });
}

/* counts up to a number written by the viewer, keeping its prefix, unit and decimals */
function counting(value, k) {
  const m = String(value).match(/^(\D*?)(\d[\d.]*)(,\d+)?(.*)$/);
  if (!m) return value;
  const target = Number(m[2].replace(/\./g, '') + (m[3] ? m[3].replace(',', '.') : ''));
  if (!Number.isFinite(target) || k >= 1) return value;
  const dec = m[3] ? m[3].length - 1 : 0;
  return m[1] + nf(target * outQuart(k), dec) + m[4];
}

function photoCover(g, img, x, y, w, h, k) {
  const s = Math.max(w / img.width, h / img.height) * (1 + 0.08 * k);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  g.restore();
}

function commentCard(g, plan, local, word) {
  const c = plan.colors;
  const x = 110, y = 620, w = 860;
  g.save(); enter(g, prog(local, 0.05, 0.5), 300);
  hardCard(g, x, y, w, 420, 40, '#FFFFFF', c.ink);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#121110';
  g.font = `800 52px ${HEAD}`; g.fillText('Comentários', x + 48, y + 72);
  g.fillStyle = '#E8E5DF'; g.fillRect(x + 40, y + 126, w - 80, 4);
  const typed = word.slice(0, Math.floor(prog(local, 0.35, 0.9) * word.length));
  const posted = local > 1.4;
  if (posted) {
    g.beginPath(); g.arc(x + 88, y + 204, 38, 0, Math.PI * 2); g.fillStyle = c.accent; g.fill();
    g.fillStyle = '#121110'; fitFont(g, word, 800, 56, HEAD, w - 220); g.fillText(word, x + 148, y + 206);
  }
  rr(g, x + 40, y + 290, w - 80, 92, 46); g.lineWidth = 4; g.strokeStyle = '#D9D5CD'; g.stroke();
  g.font = `500 40px ${BODY}`; g.fillStyle = posted || !typed ? '#9A958D' : '#121110';
  g.fillText(posted || !typed ? 'Adicione um comentário' : typed, x + 76, y + 338);
  g.restore();
}

function pill(g, plan, text, y, t, at = 0.35) {
  if (!text) return;
  const c = plan.colors;
  g.save();
  const size = fitFont(g, text, 800, 60, HEAD, 760);
  const w = g.measureText(text).width + 100;
  const k = prog(t, at, 0.45);
  g.globalAlpha *= k;
  g.translate(W / 2, y + 62); g.scale(0.7 + 0.3 * backOut(k), 0.7 + 0.3 * backOut(k));
  rr(g, -w / 2, -62, w, 124, 62); g.fillStyle = c.accent; g.fill(); g.lineWidth = 5; g.strokeStyle = '#121110'; g.stroke();
  g.fillStyle = c.onAccent; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px ${HEAD}`; g.fillText(text, 0, 4);
  g.restore();
}

function drawSceneContent(g, plan, sc, t, assets) {
  const c = plan.colors, d = sc.data, p = plan.p;
  const img = d.photo >= 0 ? assets?.photos?.[d.photo] : null;
  const dur = sc.e - sc.s;
  const common = { color: c.ink, accent: c.accent, onAccent: c.onAccent, t };
  if (d.type === 'photo') {
    if (img) photoCover(g, img, 0, 0, W, H, prog(t, 0, dur));
    if (d.title) {
      g.save(); enter(g, prog(t, 0.2, 0.5));
      const f = fitBlock(g, d.title, { size: 74, maxW: 820, maxLines: 3 });
      const h = f.lines.length * f.size * 1.2 + 70;
      hardCard(g, 80, 1500 - h, 920, h, 34, c.bg, c.ink);
      g.fillStyle = c.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      f.lines.forEach((l, i) => g.fillText(l, W / 2, 1500 - h + 35 + (i + 0.5) * f.size * 1.2));
      g.restore();
    }
    return;
  }
  if (d.type === 'hook' && img) {
    photoCover(g, img, 0, 0, W, 1120, prog(t, 0, dur));
    g.fillStyle = c.bg; g.fillRect(0, 1120, W, H - 1120);
    g.fillStyle = c.accent; g.fillRect(0, 1106, W * outQuart(prog(t, 0.1, 0.6)), 16);
    headline(g, d.title, { ...common, x: W / 2, y: 1180, size: 118, maxLines: 3 });
    return;
  }
  if (d.type === 'hook') {
    g.font = `800 140px ${HEAD}`;
    const f = fitBlock(g, d.title, { size: 150, maxW: 880, maxLines: 4 });
    const total = f.lines.length * f.size * 1.16;
    headline(g, d.title, { ...common, x: W / 2, y: 900 - total / 2, size: 150 });
    g.fillStyle = c.accent; g.fillRect(W / 2 - 160, 900 + total / 2 + 44, 320 * outQuart(prog(t, 0.4, 0.5)), 14);
    paragraph(g, d.text, { x: W / 2, y: 900 + total / 2 + 100, color: c.ink, t, at: 0.5 });
    return;
  }
  if (d.type === 'list' || d.type === 'steps') {
    const h = headline(g, d.title, { ...common, x: W / 2, y: 260, size: 92, maxLines: 3, mark: true });
    const n = Math.max(1, d.items.length);
    const rowH = Math.min(170, Math.floor((1200 - (h || 0)) / n) - 26);
    listRows(g, plan, d.items, { x: 80, y: 300 + Math.max(h, 40) + 60, w: 920, t, rowH, numbered: true, steps: d.type === 'steps' });
    return;
  }
  if (d.type === 'stat') {
    const value = counting(d.value || d.title, prog(t, 0.1, 1));
    g.save(); enter(g, prog(t, 0, 0.5));
    const size = fitFont(g, d.value || d.title, 800, 340, HEAD, 900);
    g.fillStyle = c.accent; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${size}px ${HEAD}`; g.fillText(value, W / 2, 800);
    g.restore();
    paragraph(g, d.text || (d.value ? d.title : ''), { x: W / 2, y: 1040, size: 72, color: c.ink, weight: 700, t });
    return;
  }
  if (d.type === 'quote') {
    g.save(); enter(g, prog(t, 0, 0.5)); g.fillStyle = c.accent; g.font = `800 380px ${HEAD}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('“', 90, 640); g.restore();
    const h = headline(g, d.title || d.text, { ...common, x: 110, y: 660, maxW: 860, size: 92, maxLines: 6, align: 'left', mark: false });
    if (d.title) paragraph(g, d.text, { x: 110, y: 700 + h, color: c.ink, align: 'left', t, at: 0.6 });
    return;
  }
  if (d.type === 'compare') {
    headline(g, d.title, { ...common, x: W / 2, y: 260, size: 88, maxLines: 2 });
    [[d.left, '#FFFFFF', '#121110', 620, 0.35], [d.right, c.accent, c.onAccent, 1060, 0.65]].forEach(([text, fill, ink, y, at]) => {
      g.save(); enter(g, prog(t, at, 0.55), 220);
      hardCard(g, 80, y, 920, 360, 40, fill, c.ink);
      const f = fitBlock(g, text || '', { size: 76, maxW: 820, maxLines: 3 });
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      f.lines.forEach((l, i) => g.fillText(l, W / 2, y + 180 + (i - (f.lines.length - 1) / 2) * f.size * 1.2));
      g.restore();
    });
    return;
  }
  if (d.type === 'cta') {
    const cta = plan.cta;
    if (cta.type === 'comment') {
      headline(g, d.title, { ...common, x: W / 2, y: 260, size: 84, maxLines: 3 });
      commentCard(g, plan, t, cta.word);
      pill(g, plan, 'comenta ' + cta.word, 1120, t, 0.9);
    } else {
      const h = headline(g, d.title, { ...common, x: W / 2, y: 520, size: 130, maxLines: 4 });
      pill(g, plan, cta.type === 'button' ? cta.text : '', 600 + h, t, 0.5);
    }
    if (p.handle) paragraph(g, p.handle, { x: W / 2, y: 1420, size: 54, color: c.ink, weight: 700, t, at: 0.6 });
    return;
  }
  const f = fitBlock(g, d.title, { size: 124, maxW: 880, maxLines: 5 });
  const total = f.lines.length * f.size * 1.16;
  headline(g, d.title, { ...common, x: W / 2, y: 860 - total / 2, size: 124, maxLines: 5 });
  paragraph(g, d.text, { x: W / 2, y: 900 + total / 2, color: c.ink, t, at: 0.45 });
}

function drawScene(g, plan, sc, t, assets, leaving) {
  drawBackground(g, t + sc.s, plan, false);
  g.save();
  // a slow push gives the still moments a camera
  const zoom = 1 + 0.025 * prog(t, 0, sc.e - sc.s);
  if (sc.data.type !== 'photo' && !(sc.data.type === 'hook' && sc.data.photo >= 0)) { g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2); }
  if (leaving) {
    const k = inQuart(prog(t, sc.e - sc.s - 0.3, 0.3));
    g.translate(-220 * k, 0); g.globalAlpha = 1 - k;
  }
  drawSceneContent(g, plan, sc, t, assets);
  g.restore();
}

function renderScratch(g, t, plan, assets) {
  const sc = currentScene(plan, t), local = t - sc.s;
  const name = plan.p.transition;
  const last = sc.i === plan.scenes.length - 1;
  if (sc.i > 0 && name !== 'cut' && local < TRANSITION_LEN) {
    const prev = plan.scenes[sc.i - 1];
    drawTransition(g, name, local / TRANSITION_LEN,
      cg => drawScene(cg, plan, prev, prev.e - prev.s, assets, false),
      cg => drawScene(cg, plan, sc, local, assets, false));
  } else drawScene(g, plan, sc, local, assets, name === 'cut' && !last);
  if (plan.words.length && sc.data.type !== 'cta') drawCaption(g, plan, t, 'stage', { captionPosition: sc.data.type === 'hook' || sc.data.type === 'photo' ? 'top' : 'bottom' });
  if (plan.p.handle && sc.data.type !== 'cta') drawHandleChip(g, plan, W - 50, 70, 'right');
}

/* elements the director lays over recorded footage */
function drawOverlay(g, plan, o, t) {
  const c = plan.colors;
  const local = t - o.s, left = o.e - t;
  if (local < 0 || left <= 0) return;
  const high = (plan.p.faceY ?? 0.36) < 0.3;
  const y = high ? 1000 : 190;
  g.save();
  const out = inQuart(1 - prog(left, 0, 0.3));
  g.translate(-260 * out, 0); g.globalAlpha = 1 - out;
  if (o.kind === 'list') {
    if (o.text) { g.save(); enter(g, prog(local, 0, 0.4)); pill(g, plan, o.text, y, 9, 0); g.restore(); }
    listRows(g, plan, o.items, { x: 90, y: y + (o.text ? 170 : 0), w: 900, t: local, rowH: 108, numbered: true, at: 0.15 });
  } else if (o.kind === 'stat') {
    g.save(); enter(g, prog(local, 0, 0.45));
    hardCard(g, 140, y, 800, 330, 40, '#FFFFFF', c.ink);
    const value = counting(o.value || o.text, prog(local, 0.1, 0.9));
    fitFont(g, o.value || o.text, 800, 190, HEAD, 720);
    g.fillStyle = '#121110'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(value, W / 2, y + 130);
    if (o.value) { fitFont(g, o.text, 700, 54, BODY, 720); g.fillText(o.text, W / 2, y + 260); }
    g.restore();
  } else if (o.kind === 'lower') {
    g.save(); enter(g, prog(local, 0, 0.45), 260);
    const ly = 1130;
    g.font = `800 60px ${HEAD}`;
    const w = Math.min(920, g.measureText(o.text).width + 110);
    hardCard(g, 60, ly, w, 130, 24, '#FFFFFF', c.ink);
    g.fillStyle = c.accent; g.fillRect(84, ly + 30, 12, 70);
    fitFont(g, o.text, 800, 60, HEAD, w - 100);
    g.fillStyle = '#121110'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(o.text, 116, ly + 68);
    g.restore();
  } else if (o.kind === 'quote') {
    g.save(); enter(g, prog(local, 0, 0.45));
    const f = fitBlock(g, '“' + o.text + '”', { size: 66, maxW: 780, maxLines: 4 });
    const h = f.lines.length * f.size * 1.22 + 80;
    hardCard(g, 100, y, 880, h, 36, c.accent, c.ink);
    g.fillStyle = c.onAccent; g.textAlign = 'center'; g.textBaseline = 'middle';
    f.lines.forEach((l, i) => g.fillText(l, W / 2, y + 40 + (i + 0.5) * f.size * 1.22));
    g.restore();
  } else if (o.kind === 'card') {
    g.save(); enter(g, prog(local, 0, 0.45));
    g.font = `800 52px ${HEAD}`;
    const size = fitFont(g, o.text, 800, 52, HEAD, 640);
    const w = Math.max(420, g.measureText(o.text).width + 210), x = (W - w) / 2;
    hardCard(g, x, y, w, 132, 30, '#FFFFFF', c.ink, 10);
    rr(g, x + 28, y + 28, 76, 76, 18); g.fillStyle = c.accent; g.fill();
    g.strokeStyle = c.onAccent; g.lineWidth = 9; g.beginPath(); g.moveTo(x + 48, y + 68); g.lineTo(x + 61, y + 81); g.lineTo(x + 86, y + 53); g.stroke();
    g.fillStyle = '#121110'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 ${size}px ${HEAD}`; g.fillText(o.text, x + 132, y + 70);
    g.restore();
  } else {
    const text = o.value || o.text;
    const k = prog(local, 0, 0.4);
    const size = fitFont(g, text, 800, 150, HEAD, 900);
    const w = g.measureText(text).width;
    g.translate(W / 2, y + 140); g.scale(0.7 + 0.3 * backOut(k), 0.7 + 0.3 * backOut(k));
    g.globalAlpha *= k;
    hardCard(g, -w / 2 - 40, -size * 0.65, w + 80, size * 1.3, 28, c.accent, c.ink);
    g.fillStyle = c.onAccent; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 8);
  }
  g.restore();
}

/* scenes made from nothing: durations snap to the beat of the soundtrack */
function compileScratch(p, dub) {
  const spec = p.spec;
  const beat = beatOf(p.mood);
  const planned = spec.scenes.reduce((n, s) => n + s.dur, 0);
  const stretch = dub ? Math.max(1, (dub.duration + 0.6) / planned) : 1;
  let at = 0;
  const scenes = spec.scenes.map((data, i) => {
    const dur = beat ? Math.max(2, Math.round(data.dur * stretch / beat)) * beat : data.dur * stretch;
    const sc = { i, s: at, e: at + dur, data, layout: data.type, keyword: data.title };
    at += dur;
    return sc;
  });
  const map = { segments: [], starts: [0], speed: 1, outDur: at, toSrc: () => 0, toOut: x => x };
  const words = dub && p.captionSource !== 'none' ? dub.words || (p.script.trim() ? alignScript(p.script, dub.speech, dub.duration) : []) : [];
  const groups = {};
  CAPTION_STYLES.forEach(c => { groups[c.id] = groupWords(words, c.id); });
  return { mode: 'scratch', p, map, words, ops: [], overlays: [], scenes, groups, colors: colorsOf(p), cta: spec.cta, duration: at, removed: 0, keywords: [] };
}
