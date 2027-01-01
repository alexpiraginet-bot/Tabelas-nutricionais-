/* Timeline: which parts of the source stay, how source time maps to output time, and the scenes. */
'use strict';

function keepSegments(duration, speech, level, cutOps) {
  let keep = [{ s: 0, e: duration }];
  const cfg = CUT_LEVELS[level];
  if (cfg?.minSil && speech.length) {
    const merged = [];
    for (const r of speech) {
      const last = merged[merged.length - 1];
      if (last && r.s - last.e < cfg.minSil) last.e = r.e;
      else merged.push({ ...r });
    }
    keep = [];
    for (const r of merged) {
      const s = Math.max(0, r.s - 0.14), e = Math.min(duration, r.e + 0.18);
      const last = keep[keep.length - 1];
      if (last && s <= last.e) last.e = e; else keep.push({ s, e });
    }
  }
  for (const c of cutOps) {
    keep = keep.flatMap(k => {
      if (c.e <= k.s || c.s >= k.e) return [k];
      return [{ s: k.s, e: c.s }, { s: c.e, e: k.e }].filter(x => x.e - x.s > 0.08);
    });
  }
  return keep.length ? keep : [{ s: 0, e: duration }];
}

function timeMap(segments, speed) {
  const starts = []; let acc = 0;
  segments.forEach(g => { starts.push(acc); acc += (g.e - g.s) / speed; });
  const outDur = acc;
  return {
    segments, speed, outDur, starts,
    toSrc(t) {
      let i = segments.length - 1;
      while (i > 0 && t < starts[i]) i--;
      return clamp(segments[i].s + (t - starts[i]) * speed, segments[i].s, segments[i].e);
    },
    toOut(src) {
      for (let i = 0; i < segments.length; i++) {
        if (src < segments[i].s) return starts[i];
        if (src <= segments[i].e) return starts[i] + (src - segments[i].s) / speed;
      }
      return outDur;
    },
  };
}

function buildScenes(map, words, pace) {
  const marks = new Set(map.starts.slice(1));
  words.forEach(w => { if (/[.!?…]["”')]*$/.test(w.t)) marks.add(w.e); });
  const cand = [...marks].sort((a, b) => a - b);
  // short videos still need a few changes of scene
  pace = Math.min(pace, Math.max(2.2, map.outDur / 4));
  const min = Math.max(1.4, pace * 0.6), max = pace * 1.35;
  const scenes = []; let s = 0;
  while (s < map.outDur - 0.01) {
    let e = cand.find(c => c >= s + min && c <= s + max) ?? s + pace;
    if (map.outDur - e < min) e = map.outDur;
    scenes.push({ s, e: Math.min(e, map.outDur) });
    s = e;
  }
  return scenes;
}

function layoutPool(styles) {
  const extra = [];
  if (styles.includes('split')) extra.push('split');
  if (styles.includes('premium')) extra.push('card');
  if (styles.includes('motion')) extra.push('stage');
  if (!extra.length) return ['full'];
  if (extra.length === 1 && extra[0] === 'split') return ['split', 'split', 'full'];
  return ['full', ...extra];
}

function groupWords(words, style) {
  const maxWords = style === 'giant' ? 2 : style === 'box' ? 6 : 3;
  const maxChars = style === 'giant' ? 14 : style === 'box' ? 30 : 18;
  const groups = []; let cur = [];
  const push = () => { if (cur.length) groups.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  for (const w of words) {
    const len = cur.reduce((n, x) => n + x.t.length + 1, 0) + w.t.length;
    if (cur.length && (cur.length >= maxWords || len > maxChars || w.s - cur[cur.length - 1].e > 0.35)) push();
    cur.push(w);
    if (endsClause(w.t)) push();
  }
  push();
  // keep a caption on screen through short gaps
  groups.forEach((g, i) => { const next = groups[i + 1]; g.e = next ? Math.min(next.s, g.e + 0.6) : g.e + 0.4; });
  return groups;
}

/* Everything the renderer and the mixer need, in output time. */
function compilePlan(p, analysis, duration) {
  const speech = analysis?.speech || [];
  const cutOps = p.ops.filter(o => o.type === 'cut');
  const segments = keepSegments(duration, speech, p.cuts, cutOps);
  const map = timeMap(segments, p.speed);
  const inside = w => segments.some(g => (w.s + w.e) / 2 >= g.s && (w.s + w.e) / 2 <= g.e);
  const words = p.words.filter(inside).map(w => ({ t: w.t, k: w.k, s: map.toOut(w.s), e: map.toOut(w.e) })).filter(w => w.e > w.s);
  const ops = p.ops.filter(o => o.type !== 'cut').map(o => ({ ...o, s: map.toOut(o.s), e: map.toOut(o.e) })).filter(o => o.e > o.s);
  const scenes = buildScenes(map, words, p.pace || 4);
  const pool = layoutPool(p.styles);
  scenes.forEach((sc, i) => {
    sc.i = i;
    sc.layout = pool[i % pool.length];
    sc.zoom = p.punch === false ? 1 : i % 2 ? 1.13 : 1;
    // transitions stay rare: where the framing changes, or every third cut
    sc.fx = i > 0 && (sc.layout !== scenes[i - 1].layout || i % 3 === 0);
    const inScene = words.filter(w => w.s >= sc.s - 0.05 && w.s < sc.e);
    sc.keyword = (inScene.find(w => w.k)?.t || '').replace(/[.,!?;:…"”]+$/g, '');
  });
  const outDur = map.outDur;
  const overlays = (p.overlays || []).map(o => ({ ...o, s: o.at * outDur, e: Math.min(outDur, o.at * outDur + o.dur) }));
  const groups = {};
  CAPTION_STYLES.forEach(c => { groups[c.id] = groupWords(words, c.id); });
  return {
    p, map, words, ops, overlays, scenes, groups, colors: colorsOf(p), duration: map.outDur,
    removed: Math.max(0, duration - segments.reduce((n, g) => n + g.e - g.s, 0)),
    keywords: words.filter(w => w.k).map(w => w.t.replace(/[.,!?;:…"”]+$/g, '')),
  };
}
