/* Director: turns a request in plain Portuguese into a complete edit, checks it and changes it on request.
   Claude does it when the page can call it; otherwise the local director builds from the request itself. */
'use strict';

const DECK = { bg: '#F4F2EC', ink: '#0B1410', accent: '#6B8E4E' };
const SCENE_TYPES = ['hook', 'photo', 'list', 'steps', 'stat', 'quote', 'compare', 'text', 'cta'];
const OVERLAY_KINDS = ['keyword', 'list', 'stat', 'lower', 'quote', 'card'];

const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const cut = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? clamp(Number(v), a, b) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
const capital = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const items = v => (Array.isArray(v) ? v : []).map(x => cut(x, 48)).filter(Boolean).slice(0, 5);

function sanitizeSpec(raw, base) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const b = base || {};
  const colors = r.colors || b.colors || DECK;
  const cta = r.cta || b.cta || { type: 'none' };
  const spec = {
    mode: b.mode || pick(r.mode, ['footage', 'scratch'], 'footage'),
    title: cut(r.title ?? b.title, 64),
    handle: cut(r.handle ?? b.handle, 32),
    colors: { bg: hex(colors.bg, DECK.bg), ink: hex(colors.ink, DECK.ink), accent: hex(colors.accent, DECK.accent) },
    captionStyle: pick(r.captionStyle, ['karaoke', 'giant', 'box'], b.captionStyle || 'karaoke'),
    styles: (Array.isArray(r.styles) ? r.styles : b.styles || ['elements']).filter(s => STYLES.some(x => x.id === s)),
    cuts: pick(r.cuts, ['off', 'soft', 'medium', 'hard'], b.cuts || 'medium'),
    speed: num(r.speed, 1, 1.25, b.speed || 1),
    punch: typeof r.punch === 'boolean' ? r.punch : b.punch ?? true,
    transition: pick(r.transition, Object.keys(TRANSITIONS), b.transition || 'CrossZoom'),
    mood: pick(r.mood, Object.keys(MOODS), b.mood || 'none'),
    sfx: typeof r.sfx === 'boolean' ? r.sfx : b.sfx ?? true,
    voiceFx: typeof r.voiceFx === 'boolean' ? r.voiceFx : b.voiceFx ?? true,
    cta: { type: pick(cta.type, ['none', 'comment', 'button'], 'none'), word: cut(cta.word, 16), text: cut(cta.text, 40) },
    faceY: num(r.faceY, 0.2, 0.7, b.faceY ?? 0.36),
    overlays: [], scenes: [],
    notes: (Array.isArray(r.notes) ? r.notes : []).map(x => cut(x, 160)).filter(Boolean).slice(0, 5),
  };
  if (spec.cta.type === 'comment' && !spec.cta.word) spec.cta.type = 'none';
  if (spec.cta.type === 'button' && !spec.cta.text) spec.cta.type = 'none';
  if (spec.mode === 'footage') {
    spec.overlays = (Array.isArray(r.overlays) ? r.overlays : b.overlays || []).slice(0, 8).map(o => ({
      at: num(o?.at, 0, 0.98, 0.5), dur: num(o?.dur, 1.4, 5, 2.4), kind: pick(o?.kind, OVERLAY_KINDS, 'keyword'),
      text: cut(o?.text, 60), value: cut(o?.value, 12), items: items(o?.items),
    })).filter(o => o.text || o.value || o.items.length).sort((x, y) => x.at - y.at);
  } else {
    spec.scenes = (Array.isArray(r.scenes) ? r.scenes : b.scenes || []).slice(0, 14).map(s => ({
      type: pick(s?.type, SCENE_TYPES, 'text'), dur: num(s?.dur, 1.2, 12, 2.6),
      title: cut(s?.title, 70), text: cut(s?.text, 140), items: items(s?.items), value: cut(s?.value, 12),
      left: cut(s?.left, 60), right: cut(s?.right, 60), photo: Number.isInteger(s?.photo) ? s.photo : -1,
    })).filter(s => s.title || s.text || s.value || s.items.length || s.left || s.type === 'cta' || s.photo >= 0);
    if (!spec.scenes.length) spec.scenes = [{ type: 'hook', dur: 3, title: spec.title || 'Seu vídeo', text: '', items: [], value: '', left: '', right: '', photo: -1 }];
  }
  return spec;
}

/* ---------- reading a request without Claude ---------- */
function parsePrompt(prompt) {
  let raw = String(prompt || '').trim();
  let script = '';
  const m = raw.match(/\b(roteiro|fala|narra[cç][aã]o)\s*:\s*/i);
  if (m) { script = raw.slice(m.index + m[0].length).trim(); raw = raw.slice(0, m.index).trim(); }
  const t = plain(raw);
  const out = { script, notes: [] };
  out.handle = raw.match(/@[\w.]{2,30}/)?.[0] || '';
  out.seconds = Number(t.match(/\b(\d{1,3})\s*(s|seg|segundos?)\b/)?.[1]) || 0;

  const comment = raw.match(/coment(?:a|e|ar)\s+(?:a\s+palavra\s+)?["“']?([\p{L}\p{N}]{2,16})["”']?/iu);
  const button = raw.match(/(chama(?:r)? no whats\w*|pe[çc]a (?:pelo|no) \p{L}+|link na bio|pe[çc]a agora|garanta o seu|reserve agora|venha provar)/iu);
  out.cta = comment ? { type: 'comment', word: comment[1].toUpperCase(), text: '' } : button ? { type: 'button', word: '', text: capital(button[1]) } : { type: 'none', word: '', text: '' };

  const listed = raw.match(/\b(itens|sabores|passos|lista|motivos|erros|dicas|benef[íi]cios|op[çc][õo]es)\s*:\s*([^\n]+?)(?=\.(?:\s|$)|\n|$)/i);
  let list = listed ? listed[2].split(/[;,|]|\s+e\s+/).map(x => x.replace(/\.$/, '').trim()).filter(Boolean) : [];
  if (!list.length) list = raw.split('\n').map(l => l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.+)/)?.[1]).filter(Boolean);
  out.items = list.map(x => capital(cut(x, 48))).slice(0, 10);
  out.listName = listed ? capital(listed[1]) : '';

  const quoted = [...raw.matchAll(/["“]([^"”]{2,70})["”]/g)].map(q => q[1]);
  const about = raw.match(/\bsobre\s+(?:o\s+|a\s+|os\s+|as\s+)?([^,.;:\n]{3,60}?)(?=\s+com\s|\s+para\s|[,.;:\n]|$)/i);
  const titled = raw.match(/\b(?:t[íi]tulo|gancho|tema)\s*:\s*([^\n]{2,64})/i);
  const firstLine = raw.split('\n')[0].replace(/[.!]+$/, '');
  const isOrder = /^(fa[çc]a|faz|crie|cria|monte|monta|quero|gere|gera|preciso|edit[ae]|deixa|transforma)\b/i.test(firstLine);
  out.title = cut(titled?.[1] || quoted[0] || (about ? capital(about[1]) : '') || (!isOrder && firstLine.length <= 64 ? firstLine : ''), 64);

  const value = raw.match(/(\d[\d.,]*\s?%|R\$\s?\d[\d.,]*|\d[\d.,]*\s+(?:lojas|anos|sabores|unidades|clientes|dias|meses))(?:\s+([^,.;\n]{0,40}))?/i);
  out.stat = value ? { value: cut(value[1], 12), label: cut(value[2] || '', 60) } : null;

  out.mood = /sem (trilha|musica)/.test(t) ? 'none' : /animad|energi|alegre/.test(t) ? 'animado' : /elegan|premium|sofisticad/.test(t) ? 'elegante'
    : /calm|tranquil|relax/.test(t) ? 'calmo' : /intens|urgent|impact/.test(t) ? 'intenso' : '';
  const color = Object.keys(NAMED_COLORS).find(k => new RegExp(`\\b${k}\\b`).test(t));
  out.colors = /bent[oô]/.test(t) ? { ...DECK } : null;
  if (color) out.colors = { ...(out.colors || DECK), accent: NAMED_COLORS[color] };
  out.captionStyle = /karaoke/.test(t) ? 'karaoke' : /gigante/.test(t) ? 'giant' : /caixa/.test(t) ? 'box' : '';
  out.transition = transitionFrom(t);
  out.format = /tutorial|passo a passo|como fazer|receita/.test(t) ? 'steps' : /antes e depois|\bvs\.?\b|compar/.test(t) ? 'compare' : 'list';
  return out;
}

function transitionFrom(t) {
  const map = [[/chicote|whip/, 'WhipPan'], [/zoom cruzado|cross ?zoom/, 'CrossZoom'], [/flash/, 'FlashFade'], [/queima|filme/, 'FilmBurn'], [/glitch/, 'GlitchMemories'],
    [/porta/, 'Doorway'], [/circulo/, 'CircleOpen'], [/dobra/, 'CrossWarp'], [/sonho|suave/, 'Dreamy'], [/lente/, 'LensPush'], [/corte seco|sem transi/, 'cut']];
  return map.find(([re]) => re.test(t))?.[1] || '';
}

/* ctx = {mode, duration, photos, handle} */
function localDirect(prompt, ctx) {
  const q = parsePrompt(prompt);
  const base = {
    mode: ctx.mode, title: q.title, handle: q.handle || ctx.handle || '', colors: q.colors || DECK,
    captionStyle: q.captionStyle || 'karaoke', cta: q.cta,
    transition: q.transition || (ctx.mode === 'scratch' ? 'WhipPan' : 'CrossZoom'),
    mood: q.mood || (ctx.mode === 'scratch' ? 'animado' : 'none'),
    notes: ['Montado pelo diretor local: uso só o que você escreveu, sem criar texto novo.'],
  };
  if (ctx.mode === 'footage') {
    const overlays = [];
    if (q.items.length) overlays.push({ at: 0.35, dur: 4, kind: 'list', text: q.listName || q.title, items: q.items.slice(0, 4) });
    if (q.stat) overlays.push({ at: 0.62, dur: 2.6, kind: 'stat', value: q.stat.value, text: q.stat.label });
    return { spec: sanitizeSpec({ ...base, styles: ['elements', 'premium'], overlays }), script: q.script };
  }
  const scenes = [{ type: 'hook', title: q.title, dur: 2.6, photo: ctx.photos ? 0 : -1 }];
  const photos = Array.from({ length: ctx.photos }, (_, i) => i);
  const captionItems = photos.length && q.items.length === photos.length;
  photos.forEach(i => scenes.push({ type: 'photo', photo: i, dur: 2.4, title: captionItems ? q.items[i] : '' }));
  if (q.items.length && !captionItems) {
    for (let i = 0; i < q.items.length; i += 4) {
      scenes.push({ type: q.format === 'steps' ? 'steps' : 'list', title: i ? '' : q.listName || q.title, items: q.items.slice(i, i + 4), dur: 3.6 });
    }
  }
  if (q.stat) scenes.push({ type: 'stat', value: q.stat.value, text: q.stat.label, dur: 2.6 });
  q.script.split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(Boolean).slice(0, 6)
    .forEach(line => scenes.push({ type: 'text', title: line, dur: 2.6 }));
  if (q.cta.type !== 'none' || base.handle) scenes.push({ type: 'cta', title: q.title, dur: 2.8 });
  if (q.seconds) {
    // the hook keeps its pace: the rest absorbs the requested length
    const rest = scenes.slice(1), total = rest.reduce((n, s) => n + s.dur, 0), k = clamp((q.seconds - scenes[0].dur) / total, 0.6, 2.5);
    rest.forEach(s => { s.dur *= k; });
  }
  if (scenes.length < 3 && !q.items.length) base.notes.push('Para um vídeo maior sem o Claude, escreva os itens (ex.: "sabores: pistache, ninho, brownie") ou envie fotos.');
  return { spec: sanitizeSpec({ ...base, scenes }), script: q.script };
}

/* ---------- with Claude ---------- */
const FOOTAGE_SHAPE = '{"title":"gancho de até 8 palavras","handle":"","colors":{"bg":"#RRGGBB","ink":"#RRGGBB","accent":"#RRGGBB"},"captionStyle":"karaoke|giant|box","styles":["premium|motion|split|elements"],"cuts":"off|soft|medium|hard","speed":1,"punch":true,"transition":"nome","mood":"none|animado|intenso|elegante|calmo","cta":{"type":"none|comment|button","word":"","text":""},"faceY":0.36,"overlays":[{"at":0.3,"dur":2.5,"kind":"keyword|list|stat|lower|quote|card","text":"","value":"","items":[]}],"notes":["o que você fez e por quê, em frases curtas"]}';
const SCRATCH_SHAPE = '{"title":"","handle":"","colors":{"bg":"#RRGGBB","ink":"#RRGGBB","accent":"#RRGGBB"},"transition":"nome","mood":"animado|intenso|elegante|calmo|none","cta":{"type":"none|comment|button","word":"","text":""},"scenes":[{"type":"hook|photo|list|steps|stat|quote|compare|text|cta","dur":2.6,"title":"","text":"","items":[],"value":"","left":"","right":"","photo":-1}],"notes":["frases curtas"]}';

function directorPrompt(p, prompt, ctx) {
  const footage = ctx.mode === 'footage';
  return [
    'Você é o diretor e editor de um vídeo vertical 9:16 para Reels. Decida a edição inteira, sem perguntar nada.',
    'Regras das habilidades ligadas:', skillRules(p),
    `Marca padrão quando o pedido não disser cores: fundo ${DECK.bg}, texto ${DECK.ink}, destaque ${DECK.accent}.`,
    footage
      ? `Há um vídeo gravado de ${nf(ctx.duration)} s. "at" é a posição de cada elemento como fração da duração (0 a 0.98). Os primeiros 2,5 s são do título (gancho) e os últimos 3 s da chamada: não ponha elementos ali. "faceY" é a altura do rosto nas imagens, de 0 (topo) a 1.`
      : `Não há vídeo: você cria as cenas do zero (motion com texto e fotos). Há ${ctx.photos} foto(s); use o índice em "photo" (0 a ${Math.max(0, ctx.photos - 1)}), -1 sem foto. ${ctx.seconds ? 'Duração alvo: ' + ctx.seconds + ' s.' : 'Duração alvo: 12 a 25 s.'} Cada cena com um só ponto de foco e texto curto.`,
    ctx.words ? 'Fala do vídeo, com o tempo em segundos: ' + ctx.words : footage ? 'Não há transcrição: não presuma o que é dito.' : '',
    ctx.sheet ? 'A imagem anexa tem quadros ' + (footage ? 'do vídeo, em ordem.' : 'das fotos, com o índice de cada uma.') : '',
    'Responda só com JSON neste formato: ' + (footage ? FOOTAGE_SHAPE : SCRATCH_SHAPE),
    'Pedido do usuário: ' + JSON.stringify(prompt),
  ].filter(Boolean).join('\n');
}

async function askClaude(sample, text, { sheet, signal } = {}) {
  const opts = { modelTier: 'default', cache: false, signal };
  if (sheet) {
    const limits = await sample.limits().catch(() => null);
    if (limits?.images) opts.images = [sheet];
  }
  return sample.json(text, opts);
}

/* what to tell the viewer when Claude cannot answer */
function claudeTrouble(e) {
  if (e?.code === 'cancelled') return '';
  if (e?.reason === 'usage_limit') return 'Seu limite de uso do Claude acabou: montei com o diretor local.';
  if (e?.code === 'not_granted') return 'Sem permissão para chamar o Claude: montei com o diretor local.';
  if (e?.code === 'rate_limited') return 'Muitos pedidos agora: montei com o diretor local. Tente o Claude daqui a pouco.';
  return 'O Claude não respondeu: montei com o diretor local.';
}

/* ---------- checks that run on every edit ---------- */
function reviewSpec(spec, duration) {
  const fixes = [];
  if (spec.mode === 'scratch') {
    let grew = 0;
    spec.scenes.forEach(s => {
      const words = [s.title, s.text, s.left, s.right, ...s.items].join(' ').split(/\s+/).filter(Boolean).length;
      const need = Math.min(9, 0.9 + words / 2.8 + (s.items.length ? 0.4 : 0));
      if (s.dur < need - 0.05) { s.dur = need; grew++; }
    });
    if (grew) fixes.push(`Dei mais tempo de leitura a ${grew} cena(s)`);
    if (spec.scenes[0] && spec.scenes[0].type !== 'hook' && spec.title) {
      spec.scenes.unshift({ type: 'hook', title: spec.title, text: '', items: [], value: '', left: '', right: '', photo: -1, dur: 2.4 });
      fixes.push('Pus o gancho na abertura');
    }
    if (spec.cta.type !== 'none' && !spec.scenes.some(s => s.type === 'cta')) {
      spec.scenes.push({ type: 'cta', title: spec.title, text: '', items: [], value: '', left: '', right: '', photo: -1, dur: 2.8 });
      fixes.push('Pus a chamada no final');
    }
    const total = spec.scenes.reduce((n, s) => n + s.dur, 0);
    if (total > 90) { spec.scenes.forEach(s => { s.dur *= 90 / total; }); fixes.push('Encurtei para caber em 90 s'); }
  } else if (duration > 0) {
    const start = Math.min(2.6, duration * 0.25), end = duration - (spec.cta.type !== 'none' ? Math.min(3, duration * 0.4) : 0.3);
    let free = start, moved = 0;
    const kept = [];
    for (const o of spec.overlays) {
      let s = Math.max(o.at * duration, free);
      const d = Math.min(o.dur, end - s);
      if (d < 1.4) continue;
      if (Math.abs(s - o.at * duration) > 0.05) moved++;
      kept.push({ ...o, at: s / duration, dur: d });
      free = s + d + 0.25;
    }
    if (kept.length < spec.overlays.length) fixes.push(`Tirei ${spec.overlays.length - kept.length} elemento(s) que não cabiam`);
    if (moved) fixes.push(`Afastei ${moved} elemento(s) do gancho, da chamada ou de outro elemento`);
    spec.overlays = kept;
  }
  if (spec.title.split(/\s+/).length > 12) fixes.push('O título ficou longo: vale encurtar');
  return fixes;
}

/* ---------- changing an edit by text, without Claude ---------- */
function localRefine(spec, text) {
  const parts = String(text).split(/(?:[,;]| e )(?=(?:[^"“”]*["“”][^"“”]*["“”])*[^"“”]*$)/).map(x => x.trim()).filter(Boolean);
  let out = { spec, done: [] };
  for (const part of parts.length ? parts : [String(text)]) {
    const next = refineOne(out.spec, part);
    out = { spec: next.spec, done: [...out.done, ...next.done] };
  }
  return out;
}

function refineOne(spec, text) {
  const s = structuredClone(spec);
  const t = plain(text);
  const done = [];
  const quoted = String(text).match(/["“']([^"”']{1,80})["”']/)?.[1];
  const faster = /mais (rapido|agil|dinamico|curto)|acelera/.test(t), slower = /mais (lento|devagar|calmo|longo)|desacelera/.test(t);
  if (faster && !/musica|trilha/.test(t)) {
    if (s.mode === 'scratch') s.scenes.forEach(c => { c.dur *= 0.82; });
    else { s.speed = Math.min(1.2, s.speed + 0.1); s.cuts = 'hard'; }
    done.push('ritmo mais rápido');
  }
  if (slower && !/musica|trilha/.test(t)) {
    if (s.mode === 'scratch') s.scenes.forEach(c => { c.dur *= 1.2; });
    else { s.speed = 1; s.cuts = 'soft'; }
    done.push('ritmo mais calmo');
  }
  const tr = transitionFrom(t);
  if (tr) { s.transition = tr; done.push('transição: ' + TRANSITIONS[tr]); }
  if (/sem (trilha|musica)|tira a (trilha|musica)/.test(t)) { s.mood = 'none'; done.push('sem trilha'); }
  else if (/trilha|musica/.test(t)) {
    const mood = /animad/.test(t) ? 'animado' : /calm/.test(t) ? 'calmo' : /elegan/.test(t) ? 'elegante' : /intens/.test(t) ? 'intenso' : s.mood === 'none' ? 'animado' : s.mood;
    s.mood = mood; done.push('trilha: ' + MOODS[mood].name.toLowerCase());
  }
  if (/karaoke/.test(t)) { s.captionStyle = 'karaoke'; done.push('legenda karaokê'); }
  if (/gigante/.test(t)) { s.captionStyle = 'giant'; done.push('legenda gigante'); }
  if (/legenda.*caixa|caixa.*legenda/.test(t)) { s.captionStyle = 'box'; done.push('legenda em caixa'); }
  const color = Object.keys(NAMED_COLORS).find(k => new RegExp(`\\b${k}\\b`).test(t));
  if (color) { s.colors.accent = NAMED_COLORS[color]; done.push('destaque ' + color); }
  if (/fundo (escuro|preto)|modo escuro/.test(t)) { s.colors = { ...s.colors, bg: DECK.ink, ink: '#F7F7F5' }; done.push('fundo escuro'); }
  if (/fundo (claro|branco)|modo claro/.test(t)) { s.colors = { ...s.colors, bg: DECK.bg, ink: DECK.ink }; done.push('fundo claro'); }
  const comment = String(text).match(/coment(?:a|e|ar)\s+["“']?([\p{L}\p{N}]{2,16})/iu);
  if (/sem (cta|chamada)|tira a chamada/.test(t)) { s.cta = { type: 'none', word: '', text: '' }; s.scenes = s.scenes.filter(c => c.type !== 'cta'); done.push('sem chamada'); }
  else if (comment) { s.cta = { type: 'comment', word: comment[1].toUpperCase(), text: '' }; done.push('chamada: comenta ' + s.cta.word); }
  if (quoted && /gancho|titulo/.test(t)) {
    s.title = cut(quoted, 64);
    const hook = s.scenes.find(c => c.type === 'hook'); if (hook) hook.title = s.title;
    done.push('novo gancho');
  } else if (quoted && /(adiciona|coloca|bota|inclui|poe|cena|texto)/.test(t)) {
    if (s.mode === 'scratch') {
      const at = s.scenes.findIndex(c => c.type === 'cta');
      s.scenes.splice(at < 0 ? s.scenes.length : at, 0, { type: 'text', title: cut(quoted, 70), text: '', items: [], value: '', left: '', right: '', photo: -1, dur: 2.6 });
    } else s.overlays.push({ at: 0.5, dur: 2.6, kind: 'keyword', text: cut(quoted, 60), value: '', items: [] });
    done.push('texto incluído');
  }
  return { spec: sanitizeSpec(s, { mode: spec.mode }), done };
}

/* three directions from the same material */
function localVariants(spec) {
  const make = (name, over) => ({ name, spec: sanitizeSpec({ ...structuredClone(spec), ...over }, { mode: spec.mode }) });
  return [
    make('Energia', { transition: 'WhipPan', mood: 'animado', captionStyle: 'giant', colors: { ...spec.colors, bg: DECK.ink, ink: '#F7F7F5' } }),
    make('Elegante', { transition: 'Dreamy', mood: 'elegante', captionStyle: 'box', colors: { ...spec.colors, bg: DECK.bg, ink: DECK.ink } }),
    make('Direto', { transition: 'cut', mood: 'none', captionStyle: 'karaoke' }),
  ];
}

/* ---------- images for Claude: a sheet of labelled frames ---------- */
function sheetOf(tiles) {
  const cols = Math.min(3, tiles.length), rows = Math.ceil(tiles.length / cols);
  const c = document.createElement('canvas'); c.width = cols * 360; c.height = rows * 640;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  tiles.forEach((tile, i) => {
    const x = (i % cols) * 360, y = Math.floor(i / cols) * 640;
    const s = Math.min(360 / tile.w, 640 / tile.h);
    g.drawImage(tile.src, x + (360 - tile.w * s) / 2, y + (640 - tile.h * s) / 2, tile.w * s, tile.h * s);
    g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x + 8, y + 8, g.measureText(tile.label).width * 2.6 + 20, 34);
    g.fillStyle = '#fff'; g.font = '700 22px sans-serif'; g.fillText(tile.label, x + 16, y + 33);
  });
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.75));
}

async function footageSheet(video) {
  const tiles = [];
  for (let i = 0; i < 6; i++) {
    const t = video.duration * (i + 0.5) / 6;
    await seekVideo(video.el, t);
    const c = document.createElement('canvas'); c.width = 360; c.height = Math.round(360 * video.h / video.w);
    c.getContext('2d').drawImage(video.el, 0, 0, c.width, c.height);
    tiles.push({ src: c, w: c.width, h: c.height, label: clock(t) });
  }
  return sheetOf(tiles);
}

const photoSheet = photos => sheetOf(photos.slice(0, 9).map((img, i) => ({ src: img, w: img.width, h: img.height, label: 'foto ' + i })));
