/* Studio: one request becomes an edit you can watch being made, talk to, dub and export. */
'use strict';

const S = { keyResult: '', busy: '', abort: null, script: '', prompt: '', note: '', chat: [], variants: null, cover: null, history: [], input: '', rec: null, dictating: '', say: '' };

const PRESETS = [
  ['Venda de produto', 'Reels de venda sobre [produto], animado, transição chicote, sabores: [um], [outro], [outro]. Comenta QUERO no final.'],
  ['Tutorial', 'Tutorial passo a passo sobre [assunto], calmo, passos: [primeiro]; [segundo]; [terceiro]. Chamada: salve para fazer depois.'],
  ['Lista de dicas', 'Vídeo animado sobre [assunto], dicas: [uma]; [outra]; [outra]. Comenta DICA no final.'],
  ['Bastidor', 'Bastidor elegante sobre [o que aparece], legenda em caixa, transição suave, chama no WhatsApp.'],
];
const REFINE_CHIPS = ['mais rápido', 'muda a transição para zoom cruzado', 'fundo escuro', 'destaque amarelo', 'trilha calma', 'sem trilha', 'legenda gigante'];

const Dictate = (() => {
  let cap = null, recog = null, active = null;
  const Native = window.SpeechRecognition || window.webkitSpeechRecognition;
  Cap.use('dictation').then(d => {
    cap = d;
    if (d) {
      d.onFinal(({ text }) => active?.(text));
      d.onState(({ state }) => { if (state === 'idle' && S.dictating) { S.dictating = ''; active = null; paintMics(); } });
    }
    if (d || App.view === 'studio' || App.view === 'result') render();
  });
  const paintMics = () => $$('[data-act="dictate"]').forEach(b => { const on = b.dataset.v === S.dictating; b.classList.toggle('on', on); b.textContent = on ? 'Parar de ouvir' : 'Falar'; });
  return {
    get available() { return !!cap || (GPT.standalone && !!Native); },
    toggle(target, onText) {
      const stop = () => { try { cap ? cap.stop() : recog?.stop(); } catch { /* idle */ } S.dictating = ''; active = null; paintMics(); };
      if (S.dictating) { const same = S.dictating === target; stop(); if (same) return; }
      active = onText; S.dictating = target;
      if (cap) {
        cap.start().catch(e => { S.dictating = ''; active = null; paintMics(); toast(e?.code === 'not_granted' ? 'Microfone não liberado: digite o pedido.' : 'Não consegui ouvir. Tente de novo ou digite.'); });
      } else {
        recog = new Native(); recog.lang = 'pt-BR'; recog.continuous = true;
        recog.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) active?.(e.results[i][0].transcript.trim()); };
        recog.onend = () => { if (S.dictating) { S.dictating = ''; active = null; paintMics(); } };
        try { recog.start(); } catch { stop(); }
      }
      paintMics();
    },
  };
})();

const micBtn = target => (Dictate.available ? `<button class="chip ${S.dictating === target ? 'on' : ''}" data-act="dictate" data-v="${target}">${S.dictating === target ? 'Parar de ouvir' : 'Falar'}</button>` : '');

/* ---------- who thinks: GPT in the own version with a key, Claude inside claude.ai, local otherwise ---------- */
async function brain() {
  if (GPT.ready) return { name: 'GPT', json: (t, o) => GPT.json(t, o), stream: (t, o) => GPT.stream(t, o) };
  const sample = await Cap.use('sample');
  if (!sample) return null;
  return {
    name: 'Claude',
    json: (t, o) => askClaude(sample, t, o),
    stream: async (t, { onText, signal }) => (await sample(t, { cache: false, signal, onText: ({ text }) => onText(text) })).text,
  };
}
const trouble = (e, b) => (b?.name === 'GPT' ? (e?.name === 'AbortError' ? '' : e.message + ' Montei com o diretor local.') : claudeTrouble(e));
const cancelled = e => e?.name === 'AbortError' || e?.code === 'cancelled';

/* ---------- the edit ---------- */
function applySpec(p, spec) {
  const footage = spec.mode === 'footage';
  Object.assign(p, {
    spec, mode: spec.mode, title: spec.title, handle: spec.handle, palette: 'custom', custom: { ...spec.colors },
    captionStyle: spec.captionStyle, styles: footage ? spec.styles : ['motion'], speed: footage ? spec.speed : 1,
    cuts: footage && skillOn(p, 'cut') ? spec.cuts : 'off', punch: spec.punch, transition: skillOn(p, 'shaders') ? spec.transition : 'cut',
    mood: skillOn(p, 'music') ? spec.mood : 'none', sfx: spec.sfx, voiceFx: spec.voiceFx, cta: spec.cta.type, ctaWord: spec.cta.word,
    ctaText: spec.cta.text, faceY: spec.faceY, overlays: spec.overlays,
  });
}

function remember() {
  if (!App.p?.spec) return;
  S.history.push(structuredClone(App.p.spec));
  if (S.history.length > 30) S.history.shift();
}

function logStep(text) {
  App.p.log = [...(App.p.log || []), text].slice(-40);
  const list = $('#dlog');
  if (list) { const li = document.createElement('li'); li.textContent = text; list.append(li); li.scrollIntoView({ block: 'nearest' }); }
}

function setBusy(text) {
  S.busy = text;
  const el = $('#busy');
  if (el) { el.hidden = !text; $('#busytext').textContent = text; }
  $$('[data-needs-idle]').forEach(b => { b.disabled = !!text; });
}

/* move the preview to where the change is */
function showChange(touched) {
  replan();
  if (!App.player || !App.plan) return;
  const plan = App.plan;
  let t = App.player.t;
  if (touched !== null && touched !== undefined) {
    const sc = plan.mode === 'scratch' ? plan.scenes[touched] : plan.overlays[touched];
    if (sc) t = Math.min(sc.e - 0.05, sc.s + 1.1);
  }
  App.player.pause();
  App.player.seek(clamp(t, 0, plan.duration - 0.05));
}

const pause = ms => new Promise(r => setTimeout(r, ms));

/* the first edit goes on screen piece by piece */
async function reveal(spec) {
  const p = App.p, footage = spec.mode === 'footage';
  const parts = footage ? spec.overlays : spec.scenes;
  const start = { ...structuredClone(spec), [footage ? 'overlays' : 'scenes']: footage ? [] : parts.slice(0, 1) };
  applySpec(p, start);
  if (App.view !== 'result') go('result'); else render();
  logStep(`Gancho: “${spec.title || 'sem título'}”, cores e legenda`);
  showChange(footage ? null : 0);
  if (footage && App.plan?.removed > 0.2) logStep(`Cortes: ${nf(App.plan.removed)} s de silêncio fora`);
  await pause(500);
  for (let i = footage ? 0 : 1; i < parts.length; i++) {
    if (App.p !== p) return;
    const part = footage ? { ...p.spec, overlays: parts.slice(0, i + 1) } : { ...p.spec, scenes: parts.slice(0, i + 1) };
    applySpec(p, part);
    const o = parts[i];
    logStep(footage ? `Elemento: ${o.text || o.value || o.items.join(', ')}` : `Cena ${i + 1}: ${o.title || o.value || o.items.join(', ') || o.type}`);
    showChange(i);
    await pause(450);
  }
  applySpec(p, spec);
  if (p.transition !== 'cut') logStep('Transição: ' + TRANSITIONS[p.transition]);
  if (p.mood !== 'none') logStep('Trilha original: ' + MOODS[p.mood].name.toLowerCase());
  showChange(null);
}

function spokenWords() {
  const words = App.plan?.words || [];
  const rows = phrasesFromWords(words);
  return rows.map(r => `[${nf(r.s)}] ${r.words.map(w => w.t).join(' ')}`).join(' ').slice(0, 6000);
}

async function create() {
  const p = App.p, a = App.assets;
  const prompt = S.prompt.trim();
  if (S.busy) return;
  if (!prompt && !a.video && !a.photos.length) { S.note = 'Escreva o que você quer, ou envie um vídeo ou fotos.'; return render(); }
  if (a.loading) { toast('Espere o vídeo terminar de abrir.'); return; }
  const mode = a.video ? 'footage' : 'scratch';
  p.prompt = prompt; p.mode = mode; p.log = []; p.ops = [];
  S.note = ''; S.history = []; S.chat = []; S.variants = null; S.cover = null; App.out = null;
  S.abort = new AbortController();
  setBusy('Lendo o pedido…'); render();
  try {
    const seed = localDirect(prompt, { mode, duration: a.video?.duration || 0, photos: a.photos.length, handle: p.handle });
    const script = S.script.trim() || seed.script;
    if (script) { p.script = script; p.captionSource = 'script'; }
    let words = '';
    if (mode === 'footage') {
      if (!script && GPT.ready && a.audio) await autoCaption({ quiet: true });
      syncCaptions();
      App.plan = compilePlan({ ...p, cuts: 'medium', speed: 1, overlays: [] }, { speech: a.speech || [] }, a.video.duration);
      words = spokenWords();
    }
    let spec = seed.spec;
    const b = await brain();
    if (b) {
      setBusy(`${b.name} dirigindo a edição…`);
      try {
        const sheet = mode === 'footage' ? await footageSheet(a.video) : a.photos.length ? await photoSheet(a.photos) : null;
        const raw = await b.json(directorPrompt(p, prompt, { mode, duration: a.video?.duration, photos: a.photos.length, seconds: parsePrompt(prompt).seconds, words, sheet }), { sheet, signal: S.abort.signal });
        spec = sanitizeSpec(raw, { mode });
      } catch (e) {
        if (cancelled(e)) { setBusy(''); render(); return; }
        console.warn('director', e?.code || e?.message);
        S.note = trouble(e, b);
      }
    } else S.note = 'Sem Claude nem GPT nesta visualização: montei com o diretor local.';
    const fixes = skillOn(p, 'review') ? reviewSpec(spec, mode === 'footage' ? a.video.duration / spec.speed : 0) : [];
    setBusy('Editando na sua frente…');
    await reveal(spec);
    spec.notes.forEach(logStep);
    fixes.forEach(f => logStep('Revisão: ' + f));
    if (b && !S.note && skillOn(p, 'review')) await lookAndFix(b);
    p.status = 'editing';
    p.progress = 60;
  } catch (e) {
    console.error(e);
    S.note = 'A edição parou: ' + (e?.message || e);
  }
  setBusy('');
  render();
  touch();
}

/* one pass of looking at the frames and correcting what is wrong */
async function lookAndFix(b) {
  const p = App.p;
  replan();
  const plan = App.plan;
  if (!plan) return;
  setBusy(`${b.name} conferindo os quadros…`);
  const marks = (plan.mode === 'scratch' ? plan.scenes : [{ s: 0.2, e: 2.2 }, ...plan.overlays, { s: plan.duration - 2, e: plan.duration }]).slice(0, 9);
  const tiles = [];
  for (let i = 0; i < marks.length; i++) {
    const t = clamp(marks[i].s + (marks[i].e - marks[i].s) * 0.75, 0, plan.duration - 0.05);
    const c = document.createElement('canvas'); c.width = 360; c.height = 640;
    const g = c.getContext('2d'); g.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0);
    if (plan.mode === 'footage') await seekVideo(App.assets.video.el, plan.map.toSrc(t));
    const el = App.assets.video?.el;
    renderFrame(g, t, plan, plan.mode === 'footage' ? { src: el, w: el.videoWidth, h: el.videoHeight } : null, App.assets);
    tiles.push({ src: c, w: 360, h: 640, label: plan.mode === 'scratch' ? 'cena ' + i : nf(t) + ' s' });
  }
  try {
    const sheet = await sheetOf(tiles);
    const answer = await b.json([
      'A imagem mostra quadros do vídeo que você editou. Procure só problemas reais: texto cortado, ilegível ou sobre o rosto, coisa sobreposta, cena vazia, erro de português.',
      'Responda só com JSON: {"steps":[{"say":"problema e correção, curto","change":{...}}]}. Sem problema, "steps" vazio. No máximo 4.',
      PATCH_HELP,
      'Edição atual: ' + JSON.stringify({ ...p.spec, notes: undefined }),
    ].join('\n'), { sheet, signal: S.abort.signal });
    const steps = (Array.isArray(answer?.steps) ? answer.steps : []).slice(0, 4);
    if (!steps.length) logStep('Revisão visual: nada a corrigir');
    for (const step of steps) { applyStep(step, 'Revisão visual: '); await pause(500); }
  } catch (e) { if (!cancelled(e)) logStep('Revisão visual não rodou desta vez'); }
  showChange(null);
}

function applyStep(step, prefix = '') {
  const p = App.p;
  let done = false, touched = null;
  if (step?.change && Object.keys(step.change).length) {
    const out = applyPatch(p.spec, step.change);
    applySpec(p, out.spec); touched = out.touched; done = true;
  }
  if (step?.say) logStep(prefix + String(step.say).slice(0, 120));
  if (done) showChange(touched);
  return done;
}

/* ---------- talking to the editor by text ---------- */
async function refine(text) {
  const p = App.p;
  text = String(text || '').trim();
  if (!text || S.busy || !p?.spec) return;
  S.input = '';
  S.chat.push({ who: 'Você', text });
  S.abort = new AbortController();
  remember();
  setBusy('Editando…'); render();
  const before = JSON.stringify(p.spec);
  let said = [];
  const b = await brain();
  let failed = '';
  if (b) {
    const reader = lineReader(step => { applyStep(step); if (step.say) said.push(step.say); });
    try {
      const context = p.spec.mode === 'footage' ? 'Duração do vídeo: ' + nf(App.plan?.duration || 0) + ' s.' : `${App.assets.photos.length} foto(s) disponíveis.`;
      reader.end(await b.stream(refinePrompt(p, p.spec, text, context), { onText: x => reader.push(x), signal: S.abort.signal }));
    } catch (e) {
      if (!cancelled(e)) { failed = trouble(e, b); console.warn('refine', e?.code || e?.message); }
    }
  }
  if ((!b || failed) && JSON.stringify(p.spec) === before) {
    const out = localRefine(p.spec, text);
    if (out.done.length) { applySpec(p, out.spec); out.done.forEach(logStep); said = out.done; showChange(null); }
  }
  if (JSON.stringify(p.spec) === before) {
    S.history.pop();
    if (!said.length) said = ['Não entendi. Tente “mais rápido”, “fundo escuro”, “trilha calma”, “gancho "novo texto"” ou “adiciona "texto"”.'];
  }
  S.chat.push({ who: 'Editor', text: (failed && !b ? failed + ' ' : failed ? failed.replace('Montei', 'Usei') + ' ' : '') + said.join('. ') });
  S.chat = S.chat.slice(-16);
  setBusy(''); render(); touch();
}

function talkInstructions() {
  return [
    'Você é o editor de um vídeo vertical e conversa em português do Brasil, com frases curtas.',
    'Quando a pessoa pedir uma mudança, chame a função editar_video na hora e depois diga em uma frase o que mudou.',
    'Regras das habilidades ligadas:', skillRules(App.p),
    'Edição atual: ' + JSON.stringify({ ...App.p.spec, notes: undefined }),
  ].join('\n');
}

function toggleVoice() {
  if (Voice.on) { Voice.stop(); return; }
  App.player?.pause();
  remember();
  S.say = 'Conectando…'; render();
  Voice.start({
    instructions: talkInstructions,
    onStatus: t => { S.say = t; const el = $('#say'); if (el) el.textContent = t; },
    onSay: t => { S.chat.push({ who: 'Editor', text: t }); S.chat = S.chat.slice(-16); const el = $('#say'); if (el) el.textContent = t; },
    onEdit: args => {
      const ok = applyStep({ say: args.say, change: args.change });
      touch();
      return ok ? { ok: true, edicao: { title: App.p.spec.title, cenas: App.p.spec.scenes.length, elementos: App.p.spec.overlays.length } } : { ok: false, erro: 'nada mudou' };
    },
    onEnd: () => { S.say = ''; if (App.view === 'result') render(); },
    onError: m => { toast(m, 6000); Voice.stop(); },
  });
  render();
}

/* ---------- variants ---------- */
async function variants() {
  const p = App.p;
  if (S.busy) return;
  S.abort = new AbortController();
  setBusy('Criando 3 versões…'); render();
  let list = localVariants(p.spec);
  const b = await brain();
  if (b) {
    try {
      const raw = await b.json([
        'Crie 3 versões bem diferentes da edição abaixo: outro gancho, outra ordem ou estrutura, outro visual. Mantenha os mesmos fatos, sem inventar nada.',
        'Regras:', skillRules(p),
        'Responda só com JSON {"versoes":[{"nome":"2 palavras","spec":{...}}]} no formato ' + (p.spec.mode === 'footage' ? FOOTAGE_SHAPE : SCRATCH_SHAPE),
        'Pedido original: ' + JSON.stringify(p.prompt),
        'Edição atual: ' + JSON.stringify({ ...p.spec, notes: undefined }),
      ].join('\n'), { signal: S.abort.signal });
      const got = (raw?.versoes || []).slice(0, 3).map((v, i) => ({ name: cut(v?.nome, 24) || 'Versão ' + (i + 1), spec: sanitizeSpec(v?.spec, { ...p.spec }) }));
      if (got.length) list = got;
    } catch (e) { if (!cancelled(e)) toast(trouble(e, b), 6000); }
  }
  const current = p.spec;
  for (const v of list) {
    applySpec(p, v.spec);
    const plan = replan();
    const c = document.createElement('canvas'); c.width = 270; c.height = 480;
    const g = c.getContext('2d'); g.setTransform(0.25, 0, 0, 0.25, 0, 0);
    const el = App.assets.video?.el;
    if (plan) renderFrame(g, Math.min(1.5, plan.duration / 2), plan, plan.mode === 'footage' ? { src: el, w: el.videoWidth, h: el.videoHeight } : null, App.assets);
    v.thumb = c.toDataURL('image/jpeg', 0.75);
  }
  applySpec(p, current);
  S.variants = list;
  setBusy(''); render();
}

/* ---------- voice-over ---------- */
async function setDub(audio, name) {
  const a = App.assets;
  a.dub = { ...audio, name, speech: speechIntervals(envelope(audio)), duration: audio.channels[0].length / audio.sampleRate };
  logStep(`Narração no vídeo: ${name} (${nf(a.dub.duration)} s)`);
  replan(); render();
}

async function recordDub() {
  if (Mic.recording) {
    App.player?.pause();
    const blob = await Mic.stop();
    S.rec = null;
    const audio = blob && blob.size ? await decodeAudio(new File([blob], 'narracao', { type: blob.type })) : null;
    if (!audio) { toast('Não consegui ler a gravação.'); return render(); }
    return setDub(audio, 'sua gravação');
  }
  try {
    await Mic.start();
  } catch (e) { toast(Mic.failure(e), 6000); return render(); }
  App.assets.dub = null;
  S.rec = true; render();
  if (App.player) { await App.player.seek(0); App.player.play({ silent: true }); }
}

async function narrateDub() {
  const text = S.script.trim() || App.p.script.trim();
  if (!text) return toast('Escreva o texto da narração primeiro.');
  S.abort = new AbortController();
  setBusy('GPT gravando a narração…'); render();
  try {
    const audio = await GPT.narrate(text, { voice: S.voice || 'marin', signal: S.abort.signal });
    setBusy('');
    S.script = text; App.p.script = text; App.p.captionSource = 'script';
    await setDub(audio, 'voz do GPT');
  } catch (e) { setBusy(''); if (!cancelled(e)) toast(e.message, 6000); render(); }
}

/* captions from the sound itself (own version with a key) */
async function autoCaption({ quiet } = {}) {
  const a = App.assets, p = App.p;
  const source = a.dub || a.audio;
  if (!source) { if (!quiet) toast('Não há áudio para transcrever.'); return; }
  S.abort ||= new AbortController();
  setBusy('GPT transcrevendo a fala…');
  try {
    const out = await GPT.transcribe(source, { signal: S.abort.signal });
    const text = out.text.trim();
    if (!text) throw new Error('Não ouvi fala no áudio.');
    S.script = text; p.script = text;
    if (out.words.length && !a.dub) { p.words = out.words; p.captionSource = 'tap'; } else p.captionSource = 'script';
    if (a.dub && out.words.length) a.dub.words = out.words;
    logStep('Legenda transcrita pelo GPT');
  } catch (e) { if (!cancelled(e)) toast(e.message, 6000); }
  if (!quiet) { setBusy(''); replan(); render(); }
}

/* ---------- pictures ---------- */
async function generatePhotos() {
  const p = App.p, a = App.assets;
  const wanted = p.spec.scenes.map((s, i) => [s, i]).filter(([s]) => (s.type === 'hook' || s.type === 'photo') && s.photo < 0).slice(0, 3);
  if (!wanted.length) return toast('Todas as cenas de foto já têm imagem.');
  S.abort = new AbortController();
  remember();
  render();
  for (const [scene, i] of wanted) {
    setBusy(`GPT criando a imagem da cena ${i + 1}…`);
    try {
      const blob = await GPT.image(`Foto vertical realista, luz natural, sem nenhum texto, letra ou logotipo. Assunto: ${scene.title || p.spec.title || p.prompt}. Contexto do vídeo: ${p.prompt.slice(0, 400)}`, { signal: S.abort.signal });
      a.photos.push(await createImageBitmap(blob)); a.photoNames.push('GPT ' + (i + 1));
      applyStep({ say: `Imagem na cena ${i + 1}`, change: { scene: { i, photo: a.photos.length - 1 } } });
    } catch (e) { if (!cancelled(e)) toast(e.message, 6000); break; }
  }
  setBusy(''); render(); touch();
}

async function makeCover(withGpt) {
  const p = App.p, a = App.assets;
  replan();
  const plan = App.plan;
  if (!plan) return;
  let picture = null;
  if (withGpt) {
    S.abort = new AbortController();
    setBusy('GPT criando a imagem da capa…'); render();
    try {
      const blob = await GPT.image(`Imagem vertical para capa de Reels, realista e apetitosa, com espaço livre embaixo para um título, sem nenhum texto, letra ou logotipo. Tema: ${p.title || p.prompt}. Contexto: ${p.prompt.slice(0, 400)}`, { signal: S.abort.signal });
      picture = await createImageBitmap(blob);
    } catch (e) { setBusy(''); if (!cancelled(e)) toast(e.message, 6000); return render(); }
    setBusy('');
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  await document.fonts.ready;
  if (!picture && a.video) { await seekVideo(a.video.el, a.video.duration * 0.3); picture = a.video.el; }
  if (!picture) picture = a.photos[0] || null;
  const colors = plan.colors;
  if (picture) {
    const pw = picture.videoWidth || picture.width, ph = picture.videoHeight || picture.height;
    drawCover(g, picture, pw, ph, 0, 0, W, H, 1, 0.4);
  } else drawBackground(g, 1, plan, true);
  const title = (p.title || p.prompt || 'Seu vídeo').trim();
  const f = fitBlock(g, title, { size: 132, maxW: 860, maxLines: 4 });
  const h = f.lines.length * f.size * 1.16 + 90;
  // Instagram crops the grid to 4:5, so the title stays in the middle band
  const y = Math.min(1500 - h, 1080);
  hardCard(g, 60, y, 960, h, 40, colors.bg, colors.ink, 16);
  g.fillStyle = colors.accent; g.fillRect(110, y + 30, 160, 14);
  g.fillStyle = colors.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${f.size}px ${HEAD}`;
  f.lines.forEach((l, i) => g.fillText(l, W / 2, y + 60 + (i + 0.5) * f.size * 1.16));
  drawHandleChip(g, plan, 60, y + h + 30);
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.92));
  if (S.cover) URL.revokeObjectURL(S.cover.url);
  S.cover = { blob, url: URL.createObjectURL(blob) };
  render();
  $('#cover')?.scrollIntoView({ block: 'center' });
}

async function saveFile(blob, filename, msgEl) {
  const dl = await Cap.use('downloads');
  if (dl) {
    try { await dl.save({ filename, data: blob }); msgEl.textContent = '✓ Salvo'; }
    catch (e) { msgEl.textContent = e?.code === 'declined' ? 'Download não confirmado.' : 'Não foi possível salvar aqui.'; }
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  msgEl.textContent = '✓ Download iniciado';
}

/* ---------- attachments ---------- */
async function addPhotos(files) {
  const a = App.assets;
  for (const f of files.slice(0, 9 - a.photos.length)) {
    try { a.photos.push(await createImageBitmap(f)); a.photoNames.push(f.name); }
    catch { toast('Não consegui abrir ' + f.name); }
  }
  render();
}

async function addDubFile(file) {
  const audio = await decodeAudio(file);
  if (!audio) return toast('Não consegui ler esse áudio.');
  await setDub(audio, file.name);
}

/* ---------- views ---------- */
function skillsCard() {
  const p = App.p;
  const on = SKILLS.filter(s => skillOn(p, s.id)).length;
  return `<section class="card stack"><details><summary><b>Habilidades ligadas</b> <span class="muted">(${on} de ${SKILLS.length})</span></summary>
    <div class="stack" style="margin-top:12px">${SKILLS.map(s => `<label class="skill"><input type="checkbox" data-skill="${s.id}" ${skillOn(p, s.id) ? 'checked' : ''}>
      <span><b>${esc(s.name)}</b><small>${esc(s.does)}</small><small class="src">${esc(s.from)} · ${esc(s.license)}</small></span></label>`).join('')}
    <div><b style="font-size:13.5px">Bibliotecas dentro da página</b>${CREDITS.map(([n, l]) => `<small class="src" style="display:block">${esc(n)} · ${esc(l)}</small>`).join('')}
    <small class="muted" style="display:block;margin-top:6px">As habilidades são as regras dessas fontes reescritas e o código delas onde há. Endereços em “Créditos”.</small>
    <small class="src" style="display:block;overflow-wrap:anywhere">Créditos: ${[...new Set([...SKILLS.map(s => s.url), ...CREDITS.map(c => c[2])].filter(Boolean))].map(esc).join(' · ')}</small></div></div>
  </details></section>`;
}

function gptCard() {
  if (!GPT.standalone) {
    return `<section class="card stack"><details><summary><b>GPT: imagens, capa, voz e conversa falada</b></summary>
      <p class="muted" style="margin-top:10px">Dentro do Claude a página não tem acesso à internet, então a chave da OpenAI não funcionaria aqui. Esses recursos ficam na versão própria do editor, aberta fora do Claude. Aqui já valem: conversa com o Claude, ditado, gravação da sua voz e capa.</p></details></section>`;
  }
  const m = GPT.models;
  return `<section class="card stack"><details ${GPT.hasKey && !S.keyResult ? '' : 'open'}><summary><b>GPT</b> <span class="muted">${GPT.hasKey ? 'ligado' : 'cole sua chave'}</span></summary>
    <div class="stack" style="margin-top:12px">
      <div><label class="f" for="f-key">Chave da API da OpenAI</label><input type="password" id="f-key" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${GPT.hasKey ? 'chave guardada (cole outra para trocar)' : 'sk-…'}"></div>
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="f-keep" ${GPT.remember ? 'checked' : ''}><span class="muted">Lembrar neste aparelho</span></label>
      <div class="row"><button class="btn small" data-act="savekey">Usar esta chave</button>${GPT.hasKey ? '<button class="btn ghost small" data-act="testkey">Testar chave</button><button class="btn ghost small" data-act="forgetkey">Apagar chave do aparelho</button>' : ''}</div>
      ${S.keyResult ? `<p class="note" role="status">${esc(S.keyResult)}</p>` : ''}
      <p class="muted">A chave só vai do seu aparelho para a OpenAI. Cada imagem, voz ou transcrição gasta crédito da sua conta. Use uma chave nova, com limite de gasto.</p>
      <details><summary class="muted">Modelos</summary>${[['text', 'Texto'], ['image', 'Imagem'], ['live', 'Conversa'], ['narrate', 'Narração'], ['stt', 'Transcrição']].map(([k, n]) => `<div style="margin-top:8px"><label class="f" for="m-${k}">${n}</label><input type="text" id="m-${k}" data-model="${k}" value="${esc(m[k])}" autocapitalize="none" spellcheck="false"></div>`).join('')}</details>
    </div></details></section>`;
}

function viewStudio() {
  const p = App.p, a = App.assets, v = a.video;
  const list = App.projects.map(x => `<div class="row" style="flex-wrap:nowrap"><button class="proj" data-act="open" data-id="${esc(x.id)}">
      <div class="row between" style="flex-wrap:nowrap"><b>${esc(x.title || x.video?.name || 'Sem título')}</b><span class="tag ${x.status === 'done' ? '' : 'or'}">${x.status === 'done' ? 'Concluído' : x.status === 'editing' ? 'Em edição' : 'Rascunho'}</span></div></button>
      <button class="btn ghost small" data-act="del" data-id="${esc(x.id)}" aria-label="Apagar projeto ${esc(x.title || '')}">Apagar</button></div>`).join('');
  return `${header(0, 'Diretor de Vídeo')}
  <section class="card stack">
    <div><label class="big" for="f-prompt">Que vídeo você quer?</label><p class="muted">Escreva ou fale. Com vídeo, eu edito. Sem vídeo, eu crio do zero.</p></div>
    <textarea id="f-prompt" data-s="prompt" placeholder="Ex.: Reels animado sobre os picolés novos, sabores: pistache, ninho, brownie. Comenta QUERO no final.">${esc(S.prompt)}</textarea>
    <div class="row">${micBtn('prompt')}${PRESETS.map(([n], i) => `<button class="chip" data-act="preset" data-v="${i}">${n}</button>`).join('')}</div>
    <div class="grid2">
      <label class="drop" data-drop="video"><span class="ico">↑</span><span><b>${v ? 'Trocar vídeo' : 'Vídeo'}</b><small>${v ? esc(v.name) + ' · ' + clock(v.duration) : 'opcional'}</small></span><input type="file" accept="video/*" data-file="video" hidden></label>
      <label class="drop"><span class="ico">↑</span><span><b>Fotos</b><small>${a.photoNames.length ? a.photoNames.length + ' foto(s)' : 'opcional'}</small></span><input type="file" accept="image/*" multiple data-file="photos" hidden></label>
    </div>
    ${a.loading ? `<p class="muted" role="status">${esc(a.loading)}</p>` : ''}
    <details><summary class="muted">O que é falado (para a legenda) e música própria</summary>
      <textarea data-s="script" aria-label="O que é falado no vídeo" placeholder="Cole aqui a fala, na ordem.">${esc(S.script)}</textarea>
      <div class="row" style="margin-top:8px">${micBtn('script')}</div>
      <label class="drop" style="margin-top:8px"><span class="ico">↑</span><span><b>${a.musicName ? esc(a.musicName) : 'Minha música'}</b><small>se não enviar, eu componho uma na hora</small></span><input type="file" accept="audio/*" data-file="music" hidden></label>
    </details>
    ${S.note ? `<p class="note" role="status">${esc(S.note)}</p>` : ''}
    <div id="busy" class="row between" ${S.busy ? '' : 'hidden'}><b id="busytext" role="status">${esc(S.busy)}</b><button class="btn ghost small" data-act="stop">Parar</button></div>
    <button class="btn" data-act="create" data-needs-idle ${S.busy ? 'disabled' : ''}>Criar vídeo</button>
  </section>
  ${clipCard()}
  ${skillsCard()}
  ${gptCard()}
  <section class="card stack"><h3>Meus projetos</h3>
    ${list || '<p class="muted">Nenhum projeto ainda.</p>'}
    <button class="btn ghost" data-act="new">Prefiro passo a passo (5 telas)</button>
    <p class="muted">${Store.persistent ? 'Pedidos e legendas ficam salvos só para você. Vídeo e fotos precisam ser escolhidos de novo ao reabrir.' : 'Nesta visualização os projetos ficam só até fechar a página.'}</p>
  </section>`;
}

function viewResult() {
  const p = App.p, a = App.assets;
  const footage = p.spec.mode === 'footage';
  const missing = footage && !a.video;
  const needPhotos = !footage && p.spec.scenes.some(s => s.photo >= a.photos.length);
  const idle = S.busy ? 'disabled' : '';
  return `${header(0, 'Editor ao vivo')}
  <div class="cols"><div>
  <section class="card stack">
    <div id="busy" class="row between" ${S.busy ? '' : 'hidden'}><b id="busytext" role="status">${esc(S.busy)}</b><button class="btn ghost small" data-act="stop">Parar</button></div>
    ${S.note ? `<p class="note" role="status">${esc(S.note)}</p>` : ''}
    <h3>Converse com o editor</h3>
    <div class="chat" id="chat">${S.chat.map(m => `<p class="${m.who === 'Você' ? 'me' : ''}"><b>${m.who}:</b> ${esc(m.text)}</p>`).join('') || '<p class="muted">Peça uma mudança e veja a prévia mudar.</p>'}</div>
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="f-chat" data-s="input" value="${esc(S.input)}" placeholder="ex.: mais rápido e gancho &quot;3 sabores novos&quot;" aria-label="Pedido de mudança"><button class="btn small" data-act="send" data-needs-idle ${idle}>Enviar</button></div>
    <div class="row">${micBtn('input')}${GPT.ready ? `<button class="chip ${Voice.on ? 'on' : ''}" data-act="voice">${Voice.on ? 'Encerrar conversa' : 'Conversa por voz (GPT)'}</button>` : ''}
      <button class="chip" data-act="undospec" ${S.history.length ? '' : 'disabled'}>Desfazer</button></div>
    ${Voice.on ? `<p class="note" id="say" role="status">${esc(S.say)}</p>` : ''}
    <div class="row">${REFINE_CHIPS.map(q => `<button class="chip" data-act="say" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
  </section>
  <section class="card stack">
    <div class="row between"><h3>Versões</h3><button class="btn ghost small" data-act="variants" data-needs-idle ${idle}>Criar 3 versões</button></div>
    ${S.variants ? `<div class="thumbs">${S.variants.map((v, i) => `<button data-act="usevariant" data-v="${i}"><img src="${v.thumb}" alt="Versão ${esc(v.name)}"><b>${esc(v.name)}</b></button>`).join('')}</div>` : ''}
  </section>
  <section class="card stack">
    <h3>Narração</h3>
    <div class="row"><button class="btn small ${S.rec ? '' : 'ghost'}" data-act="record">${S.rec ? '■ Parar gravação' : '● Gravar minha voz'}</button>
      <label class="btn ghost small">Enviar áudio<input type="file" accept="audio/*" data-file="dub" hidden></label>
      ${GPT.ready ? `<button class="btn ghost small" data-act="narrate" data-needs-idle ${idle}>Voz do GPT</button>` : ''}</div>
    <textarea data-s="script" aria-label="Texto da narração e da legenda" placeholder="Texto falado (vira a legenda; o GPT lê este texto)">${esc(S.script || p.script)}</textarea>
    <div class="row">${footage ? `<button class="chip" data-act="usescript">Legendar com este texto</button>` : ''}${GPT.ready && (a.audio || a.dub) ? `<button class="chip" data-act="autocap" data-needs-idle ${idle}>Transcrever a fala (GPT)</button>` : ''}</div>
    ${a.dub ? `<div class="file"><i></i><span>${esc(a.dub.name)} · ${nf(a.dub.duration)} s</span><button class="btn ghost small" data-act="nodub">Tirar</button></div>
      ${footage && a.audio ? `<div class="row"><span class="muted">Voz original:</span>${[['replace', 'tirar'], ['mix', 'baixa']].map(([id, n]) => `<button class="chip ${(p.dubMode || 'replace') === id ? 'on' : ''}" data-act="dubmode" data-v="${id}">${n}</button>`).join('')}</div>` : ''}` : ''}
  </section>
  <section class="card stack">
    <h3>Capa</h3>
    <div class="row"><button class="btn ghost small" data-act="cover">Criar capa</button>${GPT.ready ? `<button class="btn ghost small" data-act="covergpt" data-needs-idle ${idle}>Capa com imagem do GPT</button>${!footage ? `<button class="btn ghost small" data-act="genphotos" data-needs-idle ${idle}>Imagens das cenas (GPT)</button>` : ''}` : ''}</div>
    ${S.cover ? `<div class="stack final" id="cover"><img src="${S.cover.url}" alt="Capa do vídeo"><div class="row"><button class="btn small" data-act="savecover">Baixar capa</button><span class="ok" id="covermsg"></span></div></div>` : ''}
  </section>
  <section class="card"><details ${S.busy ? 'open' : ''}><summary><b>O que o editor fez</b></summary><ul class="log" id="dlog">${(p.log || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></section>
  </div>
  <aside class="side">
    ${missing ? `<label class="drop"><span class="ico">↑</span><span><b>Escolher o vídeo de novo</b><small>${esc(p.video?.name || '')}</small></span><input type="file" accept="video/*" data-file="video" hidden></label>` : playerHTML()}
    ${needPhotos ? '<p class="muted">As fotos deste projeto precisam ser enviadas de novo.</p><label class="btn ghost small">Enviar fotos<input type="file" accept="image/*" multiple data-file="photos" hidden></label>' : ''}
    <button class="btn" style="width:100%;margin-top:10px" data-act="export" data-needs-idle ${S.busy || missing ? 'disabled' : ''}>Exportar 1080×1920</button>
    <div class="row" style="margin-top:8px"><button class="btn ghost small grow" data-act="home">Novo pedido</button>${footage && a.video ? '<button class="btn ghost small grow" data-act="go" data-v="adjust">Ajustar um trecho</button>' : ''}</div>
  </aside></div>`;
}

/* ---------- actions ---------- */
Object.assign(ACT, {
  create: () => (App.view === 'studio' ? create() : startRun()),
  stop: () => { S.abort?.abort(); setBusy(''); },
  preset: b => { S.prompt = PRESETS[Number(b.dataset.v)][1]; $('#f-prompt').value = S.prompt; $('#f-prompt').focus(); },
  dictate: b => {
    const target = b.dataset.v;
    Dictate.toggle(target, text => {
      if (target === 'input') { S.input = text; const el = $('#f-chat'); if (el) el.value = text; refine(text); return; }
      S[target] = (S[target] ? S[target] + ' ' : '') + text;
      const el = $(`[data-s="${target}"]`); if (el) el.value = S[target];
    });
  },
  send: () => refine(S.input),
  say: b => refine(b.dataset.v),
  voice: toggleVoice,
  undospec: () => { const prev = S.history.pop(); if (!prev) return; applySpec(App.p, prev); logStep('Desfeito'); showChange(null); render(); touch(); },
  variants,
  usevariant: b => { remember(); const v = S.variants[Number(b.dataset.v)]; applySpec(App.p, v.spec); logStep('Versão: ' + v.name); render(); touch(); },
  record: recordDub,
  narrate: narrateDub,
  nodub: () => { App.assets.dub = null; replan(); render(); },
  dubmode: b => { App.p.dubMode = b.dataset.v; render(); touch(); },
  usescript: () => { const p = App.p; p.script = (S.script || p.script).trim(); p.captionSource = p.script ? 'script' : 'none'; syncCaptions(); logStep('Legenda a partir do texto'); render(); touch(); },
  autocap: () => { S.abort = new AbortController(); autoCaption(); },
  cover: () => makeCover(false),
  covergpt: () => makeCover(true),
  genphotos: generatePhotos,
  savecover: () => saveFile(S.cover.blob, 'capa-reels.jpg', $('#covermsg')),
  export: () => {
    Voice.stop();
    App.run = { stage: 3, pct: 32, log: [], busy: false, error: '' };
    App.view = 'agent';
    doRender();
  },
  savekey: () => {
    const k = $('#f-key').value.trim(), keep = $('#f-keep').checked;
    if (k) GPT.setKey(k, keep); else GPT.setKeep(keep);
    if (!GPT.hasKey) return toast('Cole a chave primeiro.');
    S.keyResult = '';
    toast('Chave em uso neste aparelho.');
    render();
  },
  testkey: async () => {
    S.keyResult = 'Testando…'; render();
    try {
      const out = await GPT.test();
      S.keyResult = `✓ A chave funciona (${out.count} modelos na conta, teste sem custo).` + (out.missing.length ? ` Não apareceram na conta: ${out.missing.join(', ')}. Troque em Modelos.` : ' Todos os modelos do editor estão na conta.');
    } catch (e) { S.keyResult = '✗ ' + e.message; }
    S.keyResult += ' ' + new Date().toLocaleTimeString('pt-BR');
    render();
  },
  forgetkey: () => { GPT.forget(); S.keyResult = 'Chave apagada deste aparelho.'; render(); },
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.s) S[t.dataset.s] = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.skill) {
    const p = App.p, id = t.dataset.skill;
    p.skillsOff = t.checked ? (p.skillsOff || []).filter(x => x !== id) : [...(p.skillsOff || []), id];
    if (p.spec) { applySpec(p, p.spec); replan(); }
  }
  if (t.dataset.model) GPT.setModel(t.dataset.model, t.value);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'f-chat') { e.preventDefault(); refine(e.target.value); } });
