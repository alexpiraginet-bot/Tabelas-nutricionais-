/* Compositor: draws the 1080x1920 frame at output time t. Preview and export share this code. */
'use strict';

const HEAD = '"Bricolage", "DMSans", system-ui, sans-serif';
const BODY = '"DMSans", system-ui, sans-serif';

const RECTS = {
  full: { x: 0, y: 0, w: W, h: H, r: 0, b: 0 },
  card: { x: 70, y: 320, w: 940, h: 1300, r: 56, b: 7 },
  stage: { x: 150, y: 640, w: 780, h: 1000, r: 44, b: 7 },
  split: { x: 40, y: 940, w: 1000, h: 930, r: 44, b: 7 },
};

function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fitFont(g, text, weight, size, family, maxW) {
  g.font = `${weight} ${size}px ${family}`;
  const w = g.measureText(text).width;
  if (w > maxW) { size = Math.floor(size * maxW / w); g.font = `${weight} ${size}px ${family}`; }
  return size;
}

function wrapLines(g, text, maxW, maxLines = 3) {
  const lines = []; let cur = '';
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && g.measureText(next).width > maxW) { lines.push(cur); cur = word; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += '…'; }
  return lines;
}

function hardCard(g, x, y, w, h, r, fill, ink, off = 12) {
  rr(g, x + off, y + off, w, h, r); g.fillStyle = ink === '#F7F7F5' ? '#000000' : '#121110'; g.fill();
  rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill();
  g.lineWidth = 5; g.strokeStyle = '#121110'; g.stroke();
}

function drawBackground(g, t, plan, moving) {
  const c = plan.colors;
  g.fillStyle = c.bg; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.07; g.strokeStyle = c.ink; g.lineWidth = 2;
  g.beginPath();
  for (let x = 30; x < W; x += 60) { g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = 30; y < H; y += 60) { g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke(); g.restore();
  if (!moving) return;
  // flat shapes drifting behind the video
  g.save();
  const shapes = [[120, 500, 90, 0], [960, 420, 60, 1], [80, 1500, 70, 2], [1000, 1720, 110, 0], [930, 1060, 45, 2], [170, 1840, 50, 1]];
  shapes.forEach(([x, y, s, kind], i) => {
    const dx = Math.sin(t * 0.9 + i * 1.7) * 28, dy = Math.cos(t * 0.7 + i) * 36;
    g.save(); g.translate(x + dx, y + dy); g.rotate(t * 0.35 * (i % 2 ? 1 : -1) + i);
    g.fillStyle = i % 3 === 0 ? c.accent : c.ink; g.strokeStyle = c.accent; g.lineWidth = 14;
    g.globalAlpha = i % 3 === 0 ? 0.9 : 0.16;
    if (kind === 0) { g.beginPath(); g.arc(0, 0, s / 2, 0, Math.PI * 2); g.fill(); }
    else if (kind === 1) { rr(g, -s / 2, -s / 2, s, s, 12); g.fill(); }
    else { g.beginPath(); g.moveTo(-s, 0); g.lineTo(-s / 3, -s / 2); g.lineTo(s / 3, s / 2); g.lineTo(s, 0); g.stroke(); }
    g.restore();
  });
  g.restore();
}

function drawCover(g, src, sw, sh, x, y, w, h, zoom, fy) {
  const s = Math.max(w / sw, h / sh) * zoom;
  const dw = sw * s, dh = sh * s;
  g.drawImage(src, x + (w - dw) / 2, y + (h - dh) * fy, dw, dh);
}

function drawVideo(g, frame, rect, zoom, filter, plan) {
  const { x, y, w, h, r, b } = rect;
  if (b > 0.5) { rr(g, x + 16, y + 16, w, h, r); g.fillStyle = '#121110'; g.fill(); }
  g.save(); rr(g, x, y, w, h, r); g.clip();
  g.fillStyle = '#000'; g.fillRect(x, y, w, h);
  if (frame) drawCover(g, frame.src, frame.w, frame.h, x, y, w, h, zoom, plan.p.faceY ?? 0.36);
  if (filter === 'bw') { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(x, y, w, h); }
  if (filter === 'warm') { g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#FF8A2A'; g.fillRect(x, y, w, h); }
  if (filter === 'contrast') { g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.28; drawCover(g, frame.src, frame.w, frame.h, x, y, w, h, zoom, plan.p.faceY ?? 0.36); }
  g.restore();
  if (b > 0.5) { rr(g, x, y, w, h, r); g.lineWidth = b; g.strokeStyle = '#121110'; g.stroke(); }
}

function currentScene(plan, t) {
  const sc = plan.scenes;
  let i = 0;
  while (i < sc.length - 1 && t >= sc[i].e) i++;
  return sc[i];
}

function activeOps(plan, t) {
  const o = {};
  for (const op of plan.ops) {
    if (t < op.s || t >= op.e) continue;
    if (op.type === 'overlayText' || op.type === 'element') (o[op.type] ||= []).push(op);
    else o[op.type] = op.value;
  }
  return o;
}

function rectAt(plan, sc, t, layout) {
  const target = RECTS[layout] || RECTS.full;
  const prev = sc.i > 0 ? RECTS[plan.scenes[sc.i - 1].layout] : target;
  const k = clamp((t - sc.s) / 0.42, 0, 1);
  if (k >= 1 || prev === target) return target;
  const e = easeInOut(k), out = {};
  for (const key of ['x', 'y', 'w', 'h', 'r', 'b']) out[key] = lerp(prev[key], target[key], e);
  return out;
}

function drawTitleBlock(g, plan, t, y) {
  const title = plan.p.title.trim();
  if (!title) return;
  const c = plan.colors;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 76px ${HEAD}`;
  const lines = wrapLines(g, title, 880, 2);
  lines.forEach((ln, i) => {
    const size = fitFont(g, ln, 800, 76, HEAD, 900);
    const yy = y + i * (size + 16);
    g.fillStyle = c.ink; g.fillText(ln, W / 2, yy);
  });
  g.restore();
}

function drawStageExtras(g, plan, sc, t) {
  const c = plan.colors;
  const word = sc.keyword || plan.p.title.trim();
  if (!word) return;
  const k = clamp((t - sc.s) / 0.35, 0, 1);
  g.save(); g.translate(W / 2, 380); g.scale(0.6 + 0.4 * easeOutBack(k), 0.6 + 0.4 * easeOutBack(k)); g.rotate(-0.035);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = fitFont(g, word, 800, 210, HEAD, 960);
  const w = g.measureText(word).width;
  rr(g, -w / 2 - 34, -size * 0.62, w + 68, size * 1.24, 28); g.fillStyle = c.accent; g.fill();
  g.fillStyle = c.onAccent; g.fillText(word, 0, size * 0.04);
  g.restore();
}

function drawScreenPanel(g, plan, sc, t, images) {
  const c = plan.colors;
  const x = 60, y = 90, w = 960, h = 780;
  const k = easeInOut(clamp((t - sc.s) / 0.4, 0, 1));
  g.save(); g.translate(0, (1 - k) * -60); g.globalAlpha = 0.35 + 0.65 * k;
  hardCard(g, x, y, w, h, 40, '#FFFFFF', c.ink);
  g.save(); rr(g, x + 4, y + 4, w - 8, h - 8, 36); g.clip();
  g.fillStyle = '#F4F2EE'; g.fillRect(x, y, w, 76);
  ['#E0605A', '#E7B13C', '#4CAF66'].forEach((col, i) => { g.beginPath(); g.arc(x + 48 + i * 42, y + 40, 13, 0, Math.PI * 2); g.fillStyle = col; g.fill(); });
  if (images?.length) {
    const img = images[sc.i % images.length];
    const s = Math.min(w / img.width, (h - 76) / img.height);
    const cover = Math.max(w / img.width, (h - 76) / img.height);
    const use = cover / s < 1.35 ? cover : s;
    const zoom = 1 + 0.04 * clamp((t - sc.s) / (sc.e - sc.s), 0, 1);
    g.drawImage(img, x + (w - img.width * use * zoom) / 2, y + 76 + (h - 76 - img.height * use * zoom) / 2, img.width * use * zoom, img.height * use * zoom);
  } else {
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#121110';
    g.font = `800 64px ${HEAD}`;
    const lines = wrapLines(g, plan.p.title.trim() || 'Pontos do vídeo', w - 120, 2);
    lines.forEach((ln, i) => g.fillText(ln, x + 60, y + 160 + i * 76));
    const done = plan.words.filter(wd => wd.k && wd.s <= t).slice(-4);
    done.forEach((wd, i) => {
      const yy = y + 340 + i * 108;
      const appear = easeOutBack(clamp((t - wd.s) / 0.3, 0, 1));
      g.save(); g.translate(x + 92, yy); g.scale(appear, appear);
      g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.fillStyle = c.accent; g.fill();
      g.strokeStyle = c.onAccent; g.lineWidth = 8; g.beginPath(); g.moveTo(-13, 1); g.lineTo(-3, 11); g.lineTo(15, -10); g.stroke();
      g.restore();
      const label = wd.t.replace(/[.,!?;:…"”]+$/g, '');
      fitFont(g, label, 700, 52, BODY, w - 220);
      g.fillStyle = '#121110'; g.fillText(label, x + 152, yy + 2);
    });
  }
  g.restore(); g.restore();
}

function drawPopCard(g, plan, local, text, y) {
  const c = plan.colors;
  const inK = easeOutBack(clamp(local / 0.35, 0, 1));
  const outK = clamp((local - 2.0) / 0.25, 0, 1);
  if (outK >= 1 || local < 0) return;
  g.save(); g.globalAlpha = 1 - outK;
  g.translate(0, (1 - inK) * -220);
  g.font = `800 52px ${HEAD}`;
  const size = fitFont(g, text, 800, 52, HEAD, 640);
  const w = Math.max(420, g.measureText(text).width + 210);
  const x = (W - w) / 2;
  hardCard(g, x, y, w, 132, 30, '#FFFFFF', c.ink, 10);
  rr(g, x + 28, y + 28, 76, 76, 18); g.fillStyle = c.accent; g.fill();
  g.strokeStyle = c.onAccent; g.lineWidth = 9; g.beginPath(); g.moveTo(x + 48, y + 68); g.lineTo(x + 61, y + 81); g.lineTo(x + 86, y + 53); g.stroke();
  g.fillStyle = '#121110'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `800 ${size}px ${HEAD}`; g.fillText(text, x + 132, y + 70);
  g.restore();
}

function drawHandleChip(g, plan, x, y, align = 'left') {
  const handle = plan.p.handle.trim();
  if (!handle) return;
  g.save(); g.font = `700 36px ${BODY}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  const w = g.measureText(handle).width + 48;
  const xx = align === 'right' ? x - w : x;
  rr(g, xx, y, w, 66, 33); g.fillStyle = 'rgba(18,17,16,.62)'; g.fill();
  g.fillStyle = '#FFFFFF'; g.fillText(handle, xx + 24, y + 35);
  g.restore();
}

/* seconds since the closing card started, or -1 while it is not on screen */
function ctaTime(plan, t) {
  const p = plan.p;
  const button = p.cta === 'button' && p.ctaText;
  if (!button && (p.cta !== 'comment' || !p.ctaWord.trim())) return -1;
  const local = t - (plan.duration - Math.min(2.8, plan.duration * 0.4));
  return local < 0 ? -1 : local;
}

function drawCTA(g, plan, t) {
  const p = plan.p;
  const local = ctaTime(plan, t);
  if (local < 0) return false;
  const c = plan.colors, word = String(p.ctaWord || '').trim().toUpperCase();
  if (p.cta === 'button') {
    g.save(); g.globalAlpha = clamp(local / 0.25, 0, 1) * 0.35; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore();
    pill(g, plan, p.ctaText, 900, local, 0.05);
    if (p.handle.trim()) drawHandleChip(g, plan, 60, 1080);
    return true;
  }
  const k = backOut(clamp(local / 0.4, 0, 1));
  g.save(); g.globalAlpha = clamp(local / 0.25, 0, 1) * 0.35; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore();
  g.save(); g.translate(0, (1 - k) * 500);
  const x = 110, y = 620, w = 860;
  hardCard(g, x, y, w, 420, 40, '#FFFFFF', c.ink);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#121110';
  g.font = `800 52px ${HEAD}`; g.fillText('Comentários', x + 48, y + 72);
  g.fillStyle = '#E8E5DF'; g.fillRect(x + 40, y + 126, w - 80, 4);
  const typed = word.slice(0, Math.floor(clamp((local - 0.35) / 0.9, 0, 1) * word.length));
  const posted = local > 1.5;
  if (posted) {
    g.beginPath(); g.arc(x + 88, y + 204, 38, 0, Math.PI * 2); g.fillStyle = c.accent; g.fill();
    g.fillStyle = '#121110'; fitFont(g, word, 800, 56, HEAD, w - 220); g.fillText(word, x + 148, y + 206);
  }
  rr(g, x + 40, y + 290, w - 80, 92, 46); g.lineWidth = 4; g.strokeStyle = '#D9D5CD'; g.stroke();
  g.font = `500 40px ${BODY}`; g.fillStyle = posted || !typed ? '#9A958D' : '#121110';
  g.fillText(posted || !typed ? 'Adicione um comentário' : typed, x + 76, y + 338);
  g.textAlign = 'right'; g.font = `700 40px ${BODY}`; g.fillStyle = c.accent === '#FFFFFF' ? '#121110' : c.accent; g.fillText('Publicar', x + w - 76, y + 338);
  g.textAlign = 'center';
  const label = 'comenta ' + word;
  fitFont(g, label, 800, 60, HEAD, 760);
  const lw = g.measureText(label).width + 90;
  rr(g, (W - lw) / 2, y + 480, lw, 116, 58); g.fillStyle = c.accent; g.fill(); g.lineWidth = 5; g.strokeStyle = '#121110'; g.stroke();
  g.fillStyle = c.onAccent; g.fillText(label, W / 2, y + 540);
  const handle = p.handle.trim();
  if (handle) {
    g.font = `700 44px ${BODY}`;
    const hw = g.measureText(handle).width + 60;
    rr(g, (W - hw) / 2, y + 640, hw, 80, 40); g.fillStyle = 'rgba(18,17,16,.75)'; g.fill();
    g.fillStyle = '#FFFFFF'; g.fillText(handle, W / 2, y + 682);
  }
  g.restore();
  return true;
}

function drawCaption(g, plan, t, layout, ops) {
  if (ops.hideCaptions) return;
  const style = ops.captionStyle || plan.p.captionStyle;
  const group = plan.groups[style].find(gr => t >= gr.s && t < gr.e);
  const custom = ops.captionText;
  if (!group && !custom) return;
  const c = plan.colors;
  const accent = ops.captionColor || c.accent;
  const onAccent = onColor(accent);
  const scale = ops.captionSize || 1;
  const posY = { top: 380, middle: 960, bottom: 1560 }[ops.captionPosition];
  const y = posY ?? ({ full: 1420, card: 1500, stage: 1530, split: 930 }[layout] || 1420);
  const words = custom ? custom.split(/\s+/).map(x => ({ t: x, s: 0, e: 1e9 })) : group.words;
  const active = custom ? -1 : words.reduce((a, w, i) => (t >= w.s ? i : a), 0);
  const pop = custom ? 1 : 0.86 + 0.14 * easeOutBack(clamp((t - group.s) / 0.16, 0, 1));
  g.save(); g.translate(W / 2, y); g.scale(pop, pop);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round';

  if (style === 'giant' && !custom) {
    const w = words[active] || words[0];
    const text = w.t.replace(/[.,!?;:…"”]+$/g, '');
    const size = fitFont(g, text, 800, 190 * scale, HEAD, 960);
    g.textAlign = 'center';
    if (w.k) {
      const tw = g.measureText(text).width;
      rr(g, -tw / 2 - 30, -size * 0.62, tw + 60, size * 1.24, 30); g.fillStyle = accent; g.fill();
      g.fillStyle = onAccent; g.fillText(text, 0, 6);
    } else {
      g.lineWidth = 22; g.strokeStyle = '#121110'; g.strokeText(text, 0, 0);
      g.fillStyle = '#FFFFFF'; g.fillText(text, 0, 0);
    }
    g.restore(); return;
  }

  const size = (style === 'box' ? 66 : 86) * scale;
  g.font = `800 ${size}px ${HEAD}`;
  const space = g.measureText(' ').width * 1.15;
  const lines = [[]]; let lw = 0;
  words.forEach((w, i) => {
    const ww = g.measureText(w.t).width;
    if (lines[lines.length - 1].length && lw + space + ww > 900) { lines.push([]); lw = 0; }
    lines[lines.length - 1].push({ ...w, i, ww });
    lw += (lines[lines.length - 1].length > 1 ? space : 0) + ww;
  });
  const lh = size * 1.28;
  lines.forEach((line, li) => {
    const total = line.reduce((n, w) => n + w.ww, 0) + space * (line.length - 1);
    let x = -total / 2;
    const yy = (li - (lines.length - 1) / 2) * lh;
    if (style === 'box') {
      rr(g, x - 30, yy - lh / 2, total + 60, lh + 2, 22); g.fillStyle = accent; g.fill();
    }
    line.forEach(w => {
      if (style === 'karaoke') {
        if (w.i === active) {
          rr(g, x - 14, yy - size * 0.6, w.ww + 28, size * 1.2, 20); g.fillStyle = accent; g.fill();
          g.fillStyle = onAccent; g.fillText(w.t, x, yy + 4);
        } else {
          g.lineWidth = size * 0.17; g.strokeStyle = 'rgba(18,17,16,.92)'; g.strokeText(w.t, x, yy + 4);
          g.fillStyle = '#FFFFFF'; g.fillText(w.t, x, yy + 4);
        }
      } else if (style === 'box') {
        g.fillStyle = onAccent; g.globalAlpha = custom || w.i <= active ? 1 : 0.45; g.fillText(w.t, x, yy + 3); g.globalAlpha = 1;
      } else {
        g.lineWidth = size * 0.17; g.strokeStyle = 'rgba(18,17,16,.92)'; g.strokeText(w.t, x, yy);
        g.fillStyle = '#FFFFFF'; g.fillText(w.t, x, yy);
      }
      x += w.ww + space;
    });
  });
  g.restore();
}

/* the picture of one scene: background, video and what is attached to its framing */
function composeScene(g, t, plan, frame, assets, sc, ops) {
  const p = plan.p;
  const layout = ops.layout || sc.layout;
  const motion = p.styles.includes('motion');
  const rect = ops.layout || sc.fx && p.transition !== 'cut' ? (RECTS[layout] || RECTS.full) : rectAt(plan, sc, t, layout);
  drawBackground(g, t, plan, motion);
  let zoom = (ops.zoom || sc.zoom) + 0.035 * clamp((t - sc.s) / Math.max(0.1, sc.e - sc.s), 0, 1);
  if (layout === 'split') zoom = ops.zoom || 1;
  const closing = ctaTime(plan, t) >= 0;
  if (layout === 'card' || (layout === 'stage' && !motion)) drawTitleBlock(g, plan, t, 160);
  if (layout === 'stage' && motion && !closing) drawStageExtras(g, plan, sc, t);
  if (layout === 'split') drawScreenPanel(g, plan, sc, t, assets?.screens);
  drawVideo(g, frame, rect, zoom, ops.filter, plan);
}

/* frame = {src, w, h} is the source picture for this instant. */
function renderFrame(g, t, plan, frame, assets) {
  if (plan.mode === 'scratch') {
    g.save(); g.textBaseline = 'alphabetic'; renderScratch(g, t, plan, assets); g.restore();
    return;
  }
  const p = plan.p;
  const sc = currentScene(plan, t);
  const ops = activeOps(plan, t);
  const layout = ops.layout || sc.layout;

  g.save();
  g.textBaseline = 'alphabetic';
  if (sc.fx && p.transition !== 'cut' && !ops.layout && t - sc.s < TRANSITION_LEN) {
    const prev = plan.scenes[sc.i - 1];
    drawTransition(g, p.transition, (t - sc.s) / TRANSITION_LEN,
      cg => composeScene(cg, prev.e - 0.001, plan, frame, assets, prev, ops),
      cg => composeScene(cg, t, plan, frame, assets, sc, ops));
  } else composeScene(g, t, plan, frame, assets, sc, ops);

  const closing = ctaTime(plan, t) >= 0;
  const overlay = !closing && plan.overlays.find(o => t >= o.s && t < o.e);

  // opening hook
  const title = p.title.trim();
  if (title && !overlay && layout === 'full' && ops.captionPosition !== 'top' && t < Math.min(2.4, plan.duration * 0.4)) {
    const k = backOut(clamp(t / 0.4, 0, 1));
    g.save(); g.translate(W / 2, 330); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 84px ${HEAD}`;
    const lines = wrapLines(g, title, 820, 3);
    const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 90, bh = lines.length * 100 + 50;
    hardCard(g, -bw / 2, -bh / 2, bw, bh, 30, '#FFFFFF', plan.colors.ink);
    g.fillStyle = '#121110';
    lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * 100 + 4));
    g.restore();
  }

  if (p.styles.includes('elements')) {
    if (!closing && !overlay && !p.spec && sc.i > 0 && sc.i % 2 === 1 && sc.keyword && layout !== 'split' && layout !== 'stage') {
      drawPopCard(g, plan, t - sc.s - 0.15, sc.keyword, layout === 'card' ? 250 : 190);
    }
    g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, 60, 44, W - 120, 12, 6); g.fill();
    g.fillStyle = plan.colors.accent; rr(g, 60, 44, Math.max(12, (W - 120) * t / plan.duration), 12, 6); g.fill();
    if (layout === 'full' && !overlay) drawHandleChip(g, plan, 60, 84);
  }

  if (overlay) drawOverlay(g, plan, overlay, t);
  const inCta = drawCTA(g, plan, t);
  if (!inCta) drawCaption(g, plan, t, layout, ops);
  if (!inCta && !p.styles.includes('elements') && p.handle.trim()) drawHandleChip(g, plan, W - 50, 70, 'right');

  for (const el of ops.element || []) drawPopCard(g, plan, t - el.s, el.value, 200);
  for (const o of ops.overlayText || []) {
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = fitFont(g, o.value, 800, 96, HEAD, 900);
    const tw = g.measureText(o.value).width;
    const k = backOut(clamp((t - o.s) / 0.3, 0, 1));
    g.translate(W / 2, 560); g.scale(k, k);
    hardCard(g, -tw / 2 - 40, -size * 0.75, tw + 80, size * 1.5, 26, plan.colors.accent, plan.colors.ink);
    g.fillStyle = plan.colors.onAccent; g.fillText(o.value, 0, 6);
    g.restore();
  }
  g.restore();
}

