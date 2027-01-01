/* Captions: split a script, fit it to the detected speech, read SRT/VTT, pick keywords. */
'use strict';

const STOPWORDS = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas por para pra pro com sem sob sobre entre até ' +
  'e ou mas que se como quando onde porque pois então já só não sim é são foi ser estar está estão tem têm ter vai vou você vocês ' +
  'eu ele ela eles elas nós meu minha seu sua dele dela isso isto esse essa este esta aquele aquela muito mais menos bem aqui ali ' +
  'lá agora depois antes também ainda cada todo toda todos todas qual quais quem ao aos à às pelo pela pelos pelas num numa tudo nada ' +
  'fazer faz gente coisa aí né ta tá').split(/\s+/));

const bare = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const endsClause = w => /[.!?;:,…]["”')]*$/.test(w);

function syllables(word) {
  const w = bare(word);
  if (!w) return 0.5;
  if (/^\d+$/.test(w)) return w.length * 2;
  const m = w.match(/[aeiouáéíóúâêôãõàü]+/g);
  return Math.max(1, m ? m.length : 1);
}

const splitWords = text => text.replace(/\[[^\]]*\]|<[^>]*>/g, ' ').split(/\s+/).filter(w => bare(w));

function markKeywords(words) {
  let clause = [];
  const flush = () => {
    const best = clause.filter(w => bare(w.t).length >= 4 && !STOPWORDS.has(bare(w.t)))
      .sort((a, b) => bare(b.t).length - bare(a.t).length)[0];
    if (best) best.k = true;
    clause = [];
  };
  words.forEach((w, i) => {
    w.k = false; clause.push(w);
    if (endsClause(w.t) || clause.length >= 6 || i === words.length - 1) flush();
  });
  return words;
}

/* Spread the script over the speech intervals; clause ends snap to real pauses. */
function alignScript(text, speech, duration) {
  const toks = splitWords(text);
  if (!toks.length) return [];
  const iv = speech.length ? speech : [{ s: 0, e: duration }];
  const pauses = []; let T = 0;
  iv.forEach(r => { T += r.e - r.s; pauses.push(T); });
  const weights = toks.map(syllables);
  const total = weights.reduce((a, b) => a + b, 0);
  const cum = [0];
  weights.forEach(w => cum.push(cum[cum.length - 1] + w));

  // anchors: [word boundary index, position in speech seconds]
  const anchors = [[0, 0]];
  const used = new Set();
  toks.forEach((w, i) => {
    if (i === toks.length - 1 || !endsClause(w)) return;
    const [pi, pp] = anchors[anchors.length - 1];
    const expected = pp + (cum[i + 1] - cum[pi]) / (total - cum[pi]) * (T - pp);
    let best = null;
    pauses.forEach((p, k) => {
      if (k === pauses.length - 1 || used.has(k) || p <= pp + 0.15) return;
      if (Math.abs(p - expected) < 0.9 && (best === null || Math.abs(p - expected) < Math.abs(pauses[best] - expected))) best = k;
    });
    if (best !== null) { used.add(best); anchors.push([i + 1, pauses[best]]); }
  });
  anchors.push([toks.length, T]);

  const toSource = (pos, isEnd) => {
    let acc = 0;
    for (let k = 0; k < iv.length; k++) {
      const len = iv[k].e - iv[k].s;
      if (pos < acc + len - 1e-6 || (isEnd && pos <= acc + len + 1e-6) || k === iv.length - 1) return iv[k].s + clamp(pos - acc, 0, len);
      acc += len;
    }
    return duration;
  };

  const out = [];
  for (let a = 0; a < anchors.length - 1; a++) {
    const [i0, p0] = anchors[a], [i1, p1] = anchors[a + 1];
    const span = cum[i1] - cum[i0];
    for (let i = i0; i < i1; i++) {
      const s = p0 + (cum[i] - cum[i0]) / span * (p1 - p0);
      const e = p0 + (cum[i + 1] - cum[i0]) / span * (p1 - p0);
      out.push({ t: toks[i], s: toSource(s, false), e: toSource(e, true) });
    }
  }
  return markKeywords(out);
}

function parseSubtitles(text) {
  const time = s => {
    const m = s.trim().match(/(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/);
    return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000 : null;
  };
  const words = [];
  for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n');
    const i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const s = time(a), e = time(b);
    if (s === null || e === null || e <= s) continue;
    const toks = splitWords(lines.slice(i + 1).join(' '));
    const weights = toks.map(syllables), total = weights.reduce((x, y) => x + y, 0);
    let acc = s;
    toks.forEach((t, k) => { const d = (e - s) * weights[k] / total; words.push({ t, s: acc, e: acc + d }); acc += d; });
  }
  return markKeywords(words.sort((x, y) => x.s - y.s));
}

/* Phrases used by the tap-to-sync mode. */
function phrasesOf(text) {
  const out = []; let cur = [];
  splitWords(text).forEach(w => {
    cur.push(w);
    if (endsClause(w) || cur.length >= 5) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out;
}

function wordsFromTaps(phrases, taps, speech, duration) {
  const words = [];
  phrases.slice(0, taps.length).forEach((ph, i) => {
    const s = taps[i];
    let limit = i + 1 < taps.length ? taps[i + 1] : Math.min(duration, s + ph.length * 0.45);
    // stop at the first real pause inside the phrase window
    const iv = speech.find(r => s >= r.s - 0.3 && s < r.e);
    if (iv && iv.e < limit && iv.e - s > ph.length * 0.15) limit = iv.e;
    const weights = ph.map(syllables), total = weights.reduce((x, y) => x + y, 0);
    let acc = s;
    ph.forEach((t, k) => { const d = (limit - s) * weights[k] / total; words.push({ t, s: acc, e: acc + d }); acc += d; });
  });
  return markKeywords(words);
}
