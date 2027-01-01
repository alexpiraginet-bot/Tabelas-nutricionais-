/* App: the five steps, the live preview and the editing run. */
'use strict';

const STAGES = [
  ['Recebido', 'Material conferido no painel'],
  ['Transcrição', 'Fala detectada e legenda sincronizada'],
  ['Composição / motion', 'Cortes, cenas, legendas e animações'],
  ['Prévia para conferir', 'Você confere antes do render'],
  ['Render', 'Vídeo em 1080×1920'],
  ['Mixagem de áudio', 'Voz tratada e efeitos'],
  ['Entrega', 'Arquivo pronto para baixar'],
];

const App = {
  view: 'studio',
  p: null,
  assets: { file: null, video: null, audio: null, speech: null, music: null, musicName: '', screens: [], screenNames: [], ref: null, photos: [], photoNames: [], dub: null },
  plan: null,
  out: null,
  run: null,      // {stage, pct, log, abort, busy, error}
  tab: 'script',
  adjust: null,   // {open, start, end, text, busy, note}
  player: null,
  projects: [],
};

const app = () => $('#app');

function toast(msg, ms = 4200) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, ms);
}

let saveTimer = null;
function touch() {
  if (!App.p) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => Store.save(App.p), 900);
}

/* ---------- plan & player ---------- */
function replan() {
  const p = App.p, v = App.assets.video, dub = App.assets.dub;
  if (!p) { App.plan = null; return null; }
  if (p.mode === 'scratch' && p.spec) { App.plan = compileScratch(p, dub); return App.plan; }
  if (!v) { App.plan = null; return null; }
  App.plan = compilePlan(p, { speech: App.assets.speech || [] }, v.duration);
  if (dub) dubCaptions(App.plan, dub);
  return App.plan;
}

/* a voice-over lives in output time, so its captions are laid out there */
function dubCaptions(plan, dub) {
  const p = plan.p;
  let words = dub.words || (p.script.trim() && p.captionSource !== 'none' ? alignScript(p.script, dub.speech, Math.min(dub.duration, plan.duration)) : null);
  if (!words) { if (p.dubMode !== 'mix') words = []; else return; }
  plan.words = words.filter(w => w.s < plan.duration);
  CAPTION_STYLES.forEach(c => { plan.groups[c.id] = groupWords(plan.words, c.id); });
}

class Player {
  constructor(canvas, onTime) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.v = App.plan?.mode === 'scratch' ? null : App.assets.video;
    this.onTime = onTime;
    this.t = 0;
    this.playing = false;
    this.raf = 0;
    this.sounds = [];
  }
  draw() {
    const plan = App.plan;
    if (!plan) return;
    const k = this.canvas.width / W;
    this.g.setTransform(k, 0, 0, k, 0, 0);
    const el = this.v?.el;
    renderFrame(this.g, clamp(this.t, 0, plan.duration - 0.001), plan, el && el.readyState >= 2 ? { src: el, w: el.videoWidth, h: el.videoHeight } : null, App.assets);
    this.onTime?.(this.t);
  }
  async seek(t) {
    if (!App.plan) return;
    this.t = clamp(t, 0, App.plan.duration);
    if (this.v) await seekVideo(this.v.el, App.plan.map.toSrc(this.t));
    this.draw();
  }
  /* soundtrack and voice-over, started from the current position */
  async sound(silent) {
    const p = App.p, dub = App.assets.dub;
    if (silent || (!dub && p.mood === 'none' && !App.assets.music)) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = (Player.ac ||= new AC());
    ac.resume?.();
    const music = App.assets.music || await synthMusic(p.mood, App.plan.duration);
    if (!this.playing) return;
    const start = (buffer, level, loop) => {
      if (!loop && this.t >= buffer.duration) return;
      const src = ac.createBufferSource(), gain = ac.createGain();
      src.buffer = buffer; src.loop = loop; gain.gain.value = level;
      src.connect(gain).connect(ac.destination);
      src.start(0, loop ? this.t % buffer.duration : this.t);
      this.sounds.push(src);
    };
    if (music) start(music, dub || this.v ? 0.16 : 0.5, true);
    if (dub) {
      const buf = ac.createBuffer(1, dub.channels[0].length, dub.sampleRate);
      buf.getChannelData(0).set(dub.channels[0]);
      start(buf, 1, false);
    }
  }
  async play({ silent = false } = {}) {
    if (!App.plan) return;
    if (this.t >= App.plan.duration - 0.1) await this.seek(0);
    const el = this.v?.el;
    if (el) {
      el.playbackRate = App.p.speed;
      el.muted = silent || (!!App.assets.dub && App.p.dubMode !== 'mix');
      el.volume = App.assets.dub && App.p.dubMode === 'mix' ? 0.2 : 1;
      try { await el.play(); } catch { el.muted = true; try { await el.play(); } catch { return; } }
    }
    this.playing = true;
    this.sound(silent);
    let seeking = false;
    const t0 = performance.now() - this.t * 1000;
    const loop = () => {
      if (!this.playing) return;
      const map = App.plan.map;
      if (!el) {
        this.t = (performance.now() - t0) / 1000;
        if (this.t >= map.outDur) { this.t = map.outDur; this.draw(); this.pause(); return; }
      } else if (!seeking) {
        const segs = map.segments, src = el.currentTime;
        const inside = segs.findIndex(s => src >= s.s - 0.06 && src < s.e);
        if (inside < 0) {
          const next = segs.find(s => s.s > src - 0.06);
          if (next) { seeking = true; seekVideo(el, next.s).then(() => { seeking = false; }); }
          else { this.t = map.outDur; this.pause(); this.draw(); return; }
        } else this.t = map.toOut(src);
        if (el.ended) { this.t = map.outDur; this.pause(); }
      }
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }
  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.v?.el.pause();
    this.sounds.forEach(x => { try { x.stop(); } catch { /* ended */ } });
    this.sounds = [];
    const b = $('[data-act="playpause"]');
    if (b) b.textContent = 'Tocar';
  }
}

function playerHTML(extra = '') {
  return `<div class="player">
    <canvas class="phone" id="pv" width="540" height="960" aria-label="Prévia do vídeo editado"></canvas>
    <div class="ctl"><button class="btn small" data-act="playpause">Tocar</button>
      <input type="range" id="scrub" min="0" max="1000" value="0" aria-label="Posição no vídeo">
      <span class="time-badge" id="tb">0:00,0</span></div>${extra}</div>`;
}

function mountPlayer(at = 0) {
  const canvas = $('#pv');
  if (!canvas || !replan()) return;
  App.player = new Player(canvas, t => {
    const s = $('#scrub'), b = $('#tb');
    if (s && document.activeElement !== s) s.value = Math.round(t / App.plan.duration * 1000);
    if (b) b.textContent = clock(t);
  });
  App.player.seek(at);
}

function previewTime() {
  const plan = App.plan;
  const w = plan?.words.find(x => x.k && x.s > 2.6) || plan?.words[1];
  return w ? w.s + 0.15 : Math.min(2.7, (plan?.duration || 1) / 2);
}

function refreshPreview() {
  if (!replan()) return;
  if (App.player && $('#pv')) App.player.draw();
}

/* ---------- views ---------- */
const LOGO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/></svg>';

function header(n, title) {
  return `<header class="top">${n ? `<div class="num">${n}</div>` : ''}<h1>${title}</h1>
    <button class="logo" data-act="home" aria-label="Voltar ao começo">${LOGO}</button></header>
    ${n ? `<div class="track" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
}
const substeps = n => `<div class="sub" aria-hidden="true">${['Estilo', 'Material', 'Briefing', 'Revisar'].map((s, i) => `<span class="${i < n ? 'on' : ''}">${i + 1}. ${s}</span>`).join('')}</div>`;
const head = (title, back) => `<div class="row between"><h2>${title}</h2><button class="btn ghost small" data-act="go" data-v="${back}">Voltar</button></div>`;

function viewStyle() {
  const p = App.p, ref = App.assets.ref;
  return `${header(1, 'Escolha o estilo')}
  <section class="card">${head('Passo a passo', 'studio')}${substeps(1)}
    <h3>Que estilo de vídeo você quer editar?</h3><p class="muted">Escolha um formato ou combine dois ou mais.</p>
    <div class="grid2" style="margin:12px 0">${STYLES.map(s => `<button class="style ${p.styles.includes(s.id) ? 'on' : ''}" data-act="style" data-v="${s.id}" aria-pressed="${p.styles.includes(s.id)}">
      <span class="mini ${s.dark ? 'dark' : ''} ${s.id === 'split' ? 'split' : ''}"></span><span class="txt"><b>${s.name}</b><small>${s.desc}</small></span><span class="sel">✓ Selecionado</span></button>`).join('')}</div>
    <label class="drop" data-drop="ref"><span class="ico">↑</span><span><b>Suba a referência aqui</b><small>vídeo ou imagem: copio as cores, o ritmo e o estilo</small></span>
      <input type="file" accept="video/*,image/*" data-file="ref" hidden></label>
    ${ref ? `<div class="file" style="margin-top:10px"><i></i><span>${esc(ref.name)}</span>${ref.busy ? '<b>Analisando…</b>' : '<b class="ok">✓ Estilo de referência</b>'}</div>` : ''}
    ${p.refNote ? `<p class="note" style="margin-top:10px">${esc(p.refNote)}</p>` : ''}
    <p class="muted" style="margin-top:10px">Link do Pinterest não abre dentro desta página: salve o pin no aparelho e envie o arquivo.</p>
    <div class="row" style="margin-top:16px"><button class="btn grow" data-act="go" data-v="material" ${p.styles.length ? '' : 'disabled'}>Continuar</button></div>
  </section>`;
}

function captionPanel() {
  const p = App.p, v = App.assets.video;
  const tabs = [['script', 'Colar roteiro'], ['srt', 'Arquivo SRT'], ['tap', 'Marcar no ritmo'], ['none', 'Sem legenda']];
  let body = '';
  if (App.tab === 'script') {
    body = `<textarea data-in="script" aria-label="Roteiro com o que é falado no vídeo" placeholder="Cole aqui o que é falado no vídeo, na ordem.">${esc(p.script)}</textarea>
      <p class="muted">A legenda é distribuída sobre os trechos de fala que eu detecto no áudio. Depois você confere e corrige.</p>`;
  } else if (App.tab === 'srt') {
    body = `<label class="drop"><span class="ico">↑</span><span><b>Importar .srt ou .vtt</b><small>legenda exportada de outro app, já com os tempos</small></span><input type="file" accept=".srt,.vtt,text/vtt,text/plain" data-file="srt" hidden></label>`;
  } else if (App.tab === 'tap') {
    const ph = phrasesOf(p.script);
    body = `${ph.length ? '' : '<textarea data-in="script" aria-label="Roteiro" placeholder="Cole o roteiro primeiro."></textarea>'}
      <p class="muted">Toque o vídeo e aperte “Marcar” quando cada frase começar a ser falada.</p>
      <video id="tapv" playsinline controls style="width:100%;max-height:300px;border-radius:12px;background:#000"></video>
      <p class="note" id="tapnext">${ph.length ? 'Próxima frase: ' + esc(ph[0].join(' ')) : 'Cole o roteiro e toque em “Marcar” para começar.'}</p>
      <div class="row"><button class="btn grow" data-act="tap">Marcar</button><button class="btn ghost" data-act="tapreset">Recomeçar</button></div>`;
  } else {
    body = '<p class="muted">O vídeo sai sem legenda. Cortes, composição e efeitos continuam valendo.</p>';
  }
  return `<div class="stack"><div><h3>Legenda</h3><p class="muted">Uma página como esta não transcreve áudio sozinha, então a fala entra por aqui.</p></div>
    <div class="row">${tabs.map(([id, n]) => `<button class="chip ${App.tab === id ? 'on' : ''}" data-act="tab" data-v="${id}">${n}</button>`).join('')}</div>
    ${body}
    <div id="capsbox" data-sig="${esc(capsSig())}">${capsBox()}</div>
    ${App.assets.speech && v && App.assets.audio ? `<p class="muted">${App.assets.speech.length ? `Detectei ${App.assets.speech.length} trecho(s) de fala em ${clock(v.duration)}.` : 'Não ouvi fala neste vídeo: a legenda fica distribuída pela duração toda e não há cortes de silêncio.'}</p>` : ''}
  </div>`;
}

/* rewrite the captions box only when the captions really changed, so taps inside it survive */
const capsSig = () => JSON.stringify(App.p.words.map(w => [w.t, Math.round(w.s * 10)]));
function updateCapsBox() {
  const box = $('#capsbox');
  if (!box) return;
  const sig = capsSig();
  if (box.dataset.sig === sig) return;
  const open = $('#caps')?.open;
  box.innerHTML = capsBox();
  box.dataset.sig = sig;
  if (open) $('#caps').open = true;
}

function capsBox() {
  const p = App.p;
  if (App.tab === 'none') return '';
  App.capRows = phrasesFromWords(p.words);
  return `<details id="caps"><summary><b>Conferir e corrigir legendas</b> <span class="muted">(${p.words.length} palavras)</span></summary>
    ${App.capRows.length ? '' : '<p class="muted">Ainda não há legenda.</p>'}
    ${App.capRows.map((r, i) => `<div class="cap-row"><input class="time" style="width:78px" value="${clock(r.s)}" data-cap="time" data-i="${i}" aria-label="Início da frase ${i + 1}"><input type="text" value="${esc(r.words.map(w => w.t).join(' '))}" data-cap="text" data-i="${i}" aria-label="Texto da frase ${i + 1}"></div>`).join('')}</details>`;
}

/* phrases as editable rows, in source time */
function phrasesFromWords(words) {
  const rows = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || endsClause(w.t) || cur.length >= 6 || next.s - w.e > 0.35) { rows.push({ words: cur, s: cur[0].s, e: w.e }); cur = []; }
  });
  return rows;
}

function viewMaterial() {
  const p = App.p, a = App.assets, v = a.video;
  return `${header(1, 'Envie o material')}
  <section class="card stack">${head('Material', 'style')}${substeps(2)}
    <div><h3>Vídeo bruto</h3><p class="muted">O vídeo de você falando. Até uns 3 minutos funciona melhor no celular.</p></div>
    <label class="drop" data-drop="video"><span class="ico">↑</span><span><b>${v ? 'Trocar o vídeo' : 'Escolher vídeo'}</b><small>MP4 ou MOV, de preferência vertical</small></span><input type="file" accept="video/*" data-file="video" hidden></label>
    ${a.loading ? `<p class="muted" role="status">${esc(a.loading)}</p>` : ''}
    ${v ? `<div class="file"><i></i><span>${esc(v.name)}</span><b>${v.w}×${v.h} · ${clock(v.duration)}</b></div>` : p.video ? `<p class="note">Este projeto usava “${esc(p.video.name)}”. Escolha o arquivo de novo para continuar.</p>` : ''}
    ${v && !a.audio && !a.loading ? '<p class="bad">Não encontrei áudio neste vídeo: sem cortes por silêncio nem voz na mixagem.</p>' : ''}
  </section>
  ${v ? `<section class="card">${captionPanel()}</section>
  <section class="card stack">
    ${p.styles.includes('split') ? `<div><h3>A tela</h3><p class="muted">Prints ou fotos para a parte de cima da tela dividida. Sem imagem, monto um quadro com os pontos do vídeo.</p></div>
      <label class="drop"><span class="ico">↑</span><span><b>Adicionar imagens da tela</b><small>${a.screenNames.length ? esc(a.screenNames.join(', ')) : 'opcional'}</small></span><input type="file" accept="image/*" multiple data-file="screens" hidden></label>` : ''}
    <div><h3>Música de fundo</h3><p class="muted">Opcional. Ela baixa sozinha enquanto você fala. Use só música que você pode usar.</p></div>
    <label class="drop"><span class="ico">↑</span><span><b>${a.musicName ? esc(a.musicName) : 'Adicionar música'}</b><small>MP3, M4A ou WAV</small></span><input type="file" accept="audio/*" data-file="music" hidden></label>
    <div><h3>Cortar os silêncios</h3><div class="row" style="margin-top:8px">${Object.entries(CUT_LEVELS).map(([id, c]) => `<button class="chip ${p.cuts === id ? 'on' : ''}" data-act="set" data-k="cuts" data-v="${id}">${c.name}</button>`).join('')}</div></div>
    <div class="row"><button class="chip ${p.sfx ? 'on' : ''}" data-act="flip" data-k="sfx" aria-pressed="${p.sfx}">Efeitos sonoros</button><button class="chip ${p.voiceFx ? 'on' : ''}" data-act="flip" data-k="voiceFx" aria-pressed="${p.voiceFx}">Tratar a voz</button></div>
    <div class="row"><button class="btn grow" data-act="go" data-v="identity">Continuar</button></div>
  </section>` : ''}`;
}

function viewIdentity() {
  const p = App.p;
  return `${header(2, 'Sua identidade')}
  <div class="cols"><section class="card stack">${head('Identidade visual', 'material')}${substeps(3)}
    <p class="muted">Cores e formato de legenda. A prévia muda junto.</p>
    <h3>Cores</h3>
    <div class="pal">${Object.entries(PALETTES).map(([id, c]) => {
      const cc = id === 'custom' ? p.custom : c;
      return `<button class="${p.palette === id ? 'on' : ''}" data-act="palette" data-v="${id}" aria-pressed="${p.palette === id}"><span class="dots"><i style="background:${esc(cc.bg)}"></i><i style="background:${esc(cc.accent)}"></i><i style="background:${esc(cc.ink)}"></i></span>${c.name}</button>`;
    }).join('')}</div>
    ${p.palette === 'custom' ? `<div class="row">${[['bg', 'Fundo'], ['accent', 'Destaque'], ['ink', 'Texto']].map(([k, n]) => `<label class="row" style="gap:6px"><input type="color" data-color="${k}" value="${esc(p.custom[k])}">${n}</label>`).join('')}</div>` : ''}
    <h3>Formato de legenda</h3>
    <div class="list">${CAPTION_STYLES.map(c => `<button class="${p.captionStyle === c.id ? 'on' : ''}" data-act="set" data-k="captionStyle" data-v="${c.id}">${c.name}</button>`).join('')}</div>
    <div class="row"><button class="btn grow" data-act="go" data-v="briefing">Continuar</button></div>
  </section>
  <aside class="side">${playerHTML('<p class="muted">Prévia com o seu vídeo</p>')}</aside></div>`;
}

function viewBriefing() {
  const p = App.p;
  return `${header(2, 'Sua identidade')}
  <div class="cols"><section class="card stack">${head('Briefing rápido', 'identity')}${substeps(3)}
    <div><label class="f" for="f-title">Título ou tema do vídeo</label><input type="text" id="f-title" data-in="title" value="${esc(p.title)}" maxlength="70" placeholder="Ex.: 3 erros na hora de treinar"></div>
    <div><label class="f" for="f-handle">Seu @ para a assinatura</label><input type="text" id="f-handle" data-in="handle" value="${esc(p.handle)}" maxlength="32" placeholder="@seuperfil" autocapitalize="none"></div>
    <div><span class="f" style="font-weight:700;font-size:13.5px">Chamada no final</span>
      <div class="row" style="margin-top:6px"><button class="chip ${p.cta === 'none' ? 'on' : ''}" data-act="set" data-k="cta" data-v="none">Sem CTA</button><button class="chip ${p.cta === 'comment' ? 'on' : ''}" data-act="set" data-k="cta" data-v="comment">Palavra de comentário</button>
      ${p.cta === 'comment' ? `<input type="text" data-in="ctaWord" value="${esc(p.ctaWord)}" maxlength="16" placeholder="PALAVRA" aria-label="Palavra para comentar" style="width:140px">` : ''}</div></div>
    <div><span class="f" style="font-weight:700;font-size:13.5px">Velocidade da fala</span>
      <div class="row" style="margin-top:6px">${[[1, '1x'], [1.1, '1,10x'], [1.2, '1,20x']].map(([v, n]) => `<button class="chip ${p.speed === v ? 'on' : ''}" data-act="set" data-k="speed" data-v="${v}" data-num="1">${n}</button>`).join('')}</div></div>
    <div><span class="f" style="font-weight:700;font-size:13.5px">Legenda</span>
      <div class="row" style="margin-top:6px">${CAPTION_STYLES.map(c => `<button class="chip ${p.captionStyle === c.id ? 'on' : ''}" data-act="set" data-k="captionStyle" data-v="${c.id}">${c.short}</button>`).join('')}</div></div>
    <div class="row"><button class="btn ghost" data-act="go" data-v="identity">Voltar</button><button class="btn grow" data-act="go" data-v="review">Revisar</button></div>
  </section>
  <aside class="side">${playerHTML()}</aside></div>`;
}

function viewReview() {
  const p = App.p, v = App.assets.video, plan = replan();
  const rows = [
    ['Formatos', STYLES.filter(s => p.styles.includes(s.id)).map(s => s.name).join(' + ')],
    ['Título', p.title || 'Sem título'],
    ['Assinatura', p.handle || 'Sem assinatura'],
    ['Cores', PALETTES[p.palette].name],
    ['Legenda', p.words.length || p.script.trim() ? CAPTION_STYLES.find(c => c.id === p.captionStyle).name : 'Sem legenda'],
    ['CTA', p.cta === 'comment' && p.ctaWord ? 'Comenta ' + p.ctaWord.toUpperCase() : 'Sem CTA'],
    ['Velocidade', nf(p.speed, 2) + 'x'],
    ['Cortes', CUT_LEVELS[p.cuts].name + (plan?.removed > 0.2 ? ` (saem ${nf(plan.removed)} s)` : '')],
    ['Vídeo bruto', v?.name || ''],
    ['Duração final', plan ? clock(plan.duration) : ''],
  ];
  return `${header(3, 'Um botão')}
  <section class="card stack">${head('Confira antes de criar', 'briefing')}${substeps(4)}
    <dl class="review">${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>
    <p class="muted">Ao criar, a edição começa sozinha e para na prévia para você aprovar.</p>
    <div class="row"><button class="btn ghost" data-act="go" data-v="briefing">Voltar</button><button class="btn grow" data-act="create">▶ Criar e começar edição</button></div>
  </section>`;
}

function stagesHTML() {
  const r = App.run;
  return `<div class="row between"><h3>Andamento da edição</h3><b id="pct">${Math.round(r.pct)}%</b></div>
    <div class="bar" style="margin-top:8px"><i id="pbar" style="width:${r.pct}%"></i></div>
    <ol class="stages">${STAGES.map(([n, d], i) => {
      const cls = i < r.stage ? 'done' : i === r.stage ? 'now' : '';
      return `<li class="${cls}"><span class="n">${i + 1}</span><span><b>${n}${i === r.stage && r.stage < 7 ? '<span class="now-tag">agora</span>' : ''}</b><small>${d}</small></span></li>`;
    }).join('')}</ol>`;
}

function viewAgent() {
  const p = App.p, r = App.run, out = App.out;
  return `${header(4, 'O agente edita')}
  <section class="card stack">
    ${p.spec ? '<button class="btn ghost small" data-act="go" data-v="result">← Voltar ao editor</button>' : '<button class="btn ghost small" data-act="home">← Projetos</button>'}
    <h2>${esc(p.title || App.assets.video?.name || 'Seu vídeo')}</h2>
    <div class="row"><span class="tag light">${p.mode === 'scratch' ? 'Criado do zero' : STYLES.filter(s => p.styles.includes(s.id)).map(s => s.name).join(' + ')}</span><span class="tag or">${r.stage >= 7 ? 'Pronto' : r.error ? 'Parado' : 'Em edição'}</span></div>
    <div id="stages">${stagesHTML()}</div>
    ${r.error ? `<p class="bad" role="alert">${esc(r.error)}</p><button class="btn" data-act="retry">Tentar de novo</button>` : ''}
    ${r.busy ? '<p class="muted">Deixe esta tela aberta e o aparelho desbloqueado até terminar.</p><button class="btn ghost" data-act="cancel">Cancelar</button>' : ''}
  </section>
  ${r.stage === 3 && !r.busy && !r.error ? `<section class="card stack" id="previa"><h3>Prévia para conferir</h3>${playerHTML()}
      <div class="row"><button class="btn ghost" data-act="go" data-v="${p.spec ? 'result' : 'identity'}">Mudar algo</button><button class="btn grow" data-act="render">Aprovar e renderizar</button></div></section>` : ''}
  ${out && r.stage >= 7 ? finalHTML() : ''}
  <section class="card"><div class="row between"><h3>Histórico</h3><span class="muted">cada etapa fica registrada</span></div>
    <ul class="log" id="log">${r.log.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
}

function finalHTML() {
  const o = App.out;
  return `<section class="card stack final"><h3>Vídeo final</h3>
    <video controls playsinline src="${o.url}" poster="${o.poster}"></video>
    <p class="muted">Reels final · 1080×1920 · ${clock(o.duration)} · ${nf(o.blob.size / 1e6)} MB · ${o.ext.toUpperCase()} (${o.codecs.video === 'avc' ? 'H.264' : o.codecs.video.toUpperCase()}${o.codecs.audio ? ' + ' + o.codecs.audio.toUpperCase() : ', sem áudio'})</p>
    ${o.ext !== 'mp4' || o.codecs.audio === 'opus' ? '<p class="note">Este navegador não gera o formato que o Instagram prefere (H.264 com AAC). Renderize no Safari do iPhone ou no Chrome para postar.</p>' : ''}
    <div class="row"><button class="btn grow" data-act="download">Baixar vídeo final</button><button class="btn ghost" data-act="go" data-v="${App.p.mode === 'scratch' ? 'result' : 'adjust'}">${App.p.mode === 'scratch' ? 'Voltar ao editor' : 'Ajustar um trecho'}</button></div>
    <p class="ok" id="dlmsg" role="status"></p></section>`;
}

const QUICK = ['troca a cor da legenda', 'legenda no topo', 'aumenta a legenda', 'dá um zoom', 'preto e branco', 'tela cheia', 'corta esse trecho'];

function viewAdjust() {
  const p = App.p, j = App.adjust;
  const ops = p.ops.map(o => `<li>${esc(clock(o.sOut ?? o.s))} a ${esc(clock(o.eOut ?? o.e))}: ${esc(OP_TYPES[o.type](o.value))} <button class="btn ghost small" data-act="undo" data-id="${esc(o.id)}">Desfazer</button></li>`).join('');
  return `${header(5, 'Ajuste um trecho')}
  <div class="cols"><section class="card stack">
    <div><h2 style="font-size:20px">Precisa mudar algo neste vídeo?</h2><p class="muted">Marque o momento exato, explique o ajuste e salve.</p></div>
    ${j.open ? `<div class="adj stack">
        <h3>Ajuste ${p.ops.length + 1}</h3>
        <div class="row"><label class="row" style="gap:6px">Momento<input class="time" data-adj="start" value="${clock(j.start)}"></label><label class="row" style="gap:6px">Fim<input class="time" data-adj="end" value="${clock(j.end)}"></label>
          <button class="btn small" data-act="usenow">● Usar momento atual</button></div>
        <div><label class="f" for="f-adj">O que precisa mudar aqui?</label><input type="text" id="f-adj" data-adj="text" value="${esc(j.text)}" placeholder="troca a cor da legenda neste trecho"></div>
        <div class="row">${QUICK.map(q => `<button class="chip" data-act="quick" data-v="${q}">${q}</button>`).join('')}</div>
      </div>
      ${j.note ? `<p class="note" role="status">${esc(j.note)}</p>` : ''}
      <div class="row"><button class="btn grow" data-act="applyadj" ${j.busy ? 'disabled' : ''}>${j.busy ? 'Ajustando o trecho…' : 'Salvar ajuste'}</button><button class="btn ghost" data-act="closeadj">Cancelar</button></div>`
    : '<button class="btn" data-act="openadj">Solicitar ajustes</button>'}
    ${p.ops.length ? `<div><h3>Ajustes salvos</h3><ul class="log">${ops}</ul></div>` : ''}
    <div class="row"><button class="btn grow" data-act="rerender">Salvar e re-renderizar</button><button class="btn ghost" data-act="go" data-v="agent">Voltar ao vídeo final</button></div>
  </section>
  <aside class="side">${playerHTML()}</aside></div>`;
}

const VIEWS = { studio: () => viewStudio(), result: () => viewResult(), style: viewStyle, material: viewMaterial, identity: viewIdentity, briefing: viewBriefing, review: viewReview, agent: viewAgent, adjust: viewAdjust };
const WIDE = new Set(['identity', 'briefing', 'adjust', 'result']);

function render() {
  const keepTime = App.player?.t;
  const sameView = render.last === App.view;
  App.player?.pause();
  App.player = null;
  const y = window.scrollY;
  const open = $('#caps')?.open;
  app().className = WIDE.has(App.view) ? 'wide' : '';
  app().innerHTML = VIEWS[App.view]();
  if (open && $('#caps')) $('#caps').open = true;
  window.scrollTo(0, sameView ? y : 0);
  render.last = App.view;
  const tapv = $('#tapv');
  if (tapv && App.assets.video) tapv.src = App.assets.video.url;
  const chat = $('#chat');
  if (chat) chat.scrollTop = chat.scrollHeight;
  if ($('#pv') && replan()) {
    mountPlayer(sameView && keepTime != null ? keepTime : App.view === 'adjust' || App.view === 'agent' ? 0 : App.view === 'result' ? Math.min(1.5, App.plan.duration / 2) : previewTime());
  }
}

function go(view) {
  const needsVideo = ['identity', 'briefing', 'review', 'agent', 'adjust'];
  if (needsVideo.includes(view) && !App.assets.video && !(view === 'agent' && App.p.mode === 'scratch')) view = App.p.spec ? 'result' : 'material';
  if (view === 'home') view = 'studio';
  if (view === 'agent' && !App.run) view = 'review';
  if (view === 'adjust') App.adjust ||= { open: false, start: 0, end: 3, text: '', note: '', busy: false };
  if (['identity', 'briefing', 'review'].includes(view)) syncCaptions();
  App.view = view;
  render();
  touch();
}

/* ---------- material ---------- */
function syncCaptions() {
  const p = App.p, v = App.assets.video;
  if (!v) return;
  if (p.captionSource === 'script') p.words = alignScript(p.script, App.assets.speech || [], v.duration);
  if (p.captionSource === 'none') p.words = [];
}

async function loadVideo(file) {
  const a = App.assets, p = App.p;
  a.loading = 'Abrindo o vídeo…'; render();
  try {
    const v = await openVideo(file);
    if (v.duration > 300) toast('Vídeo longo: a edição no celular pode demorar ou ficar sem memória. Até uns 3 minutos é o mais seguro.', 7000);
    if (a.video) { a.video.el.remove(); URL.revokeObjectURL(a.video.url); }
    $('#bin').append(v.el);
    // iOS only decodes frames after the element has played once
    v.el.muted = true;
    try { await v.el.play(); v.el.pause(); } catch { /* not needed everywhere */ }
    await seekVideo(v.el, 0.1);
    const replaced = p.video && (p.video.name !== v.name || p.video.size !== v.size);
    if (p.spec && p.mode === 'footage' && replaced) { p.ops = []; }
    a.video = v; a.file = file; a.audio = null; a.speech = null;
    if (replaced) { p.words = p.captionSource === 'script' ? [] : p.words; p.ops = []; App.out = null; }
    p.video = { name: v.name, size: v.size, duration: v.duration, w: v.w, h: v.h };
    a.loading = 'Ouvindo o áudio para achar a fala…'; render();
    a.audio = await decodeAudio(file);
    a.speech = a.audio ? speechIntervals(envelope(a.audio)) : [];
    syncCaptions();
  } catch (e) {
    toast(e.message || 'Não consegui abrir o vídeo.');
  }
  a.loading = '';
  render(); touch();
}

async function loadReference(file) {
  const p = App.p;
  App.assets.ref = { name: file.name, busy: true };
  p.refNote = ''; render();
  try {
    const r = await analyzeReference(file);
    p.custom = r.colors; p.palette = 'custom';
    let note = 'Copiei as cores da referência';
    if (r.pace) { p.pace = r.pace; note += ` e o ritmo (uma troca de cena a cada ${nf(r.pace)} s)`; }
    note += '.';
    const sample = await Cap.use('sample');
    const limits = sample ? await sample.limits().catch(() => null) : null;
    if (limits?.images && r.thumbs.length) {
      try {
        const out = await sample.json(
          'Estes são quadros de um vídeo de referência. Responda só com JSON: {"styles":[um ou mais de "premium" (vídeo dentro de cartão que muda de forma),"motion" (motion 2D e tipografia grande),"split" (tela dividida),"elements" (cartões e legenda sobre o vídeo)],"captionStyle":"karaoke"|"giant"|"box","nota":"uma frase em português sobre o estilo"}',
          { images: r.thumbs.slice(0, limits.images.maxCount || 4), cache: false });
        const styles = (out?.styles || []).filter(s => STYLES.some(x => x.id === s));
        if (styles.length) p.styles = styles;
        if (CAPTION_STYLES.some(c => c.id === out?.captionStyle)) p.captionStyle = out.captionStyle;
        note += ' O Claude escolheu o formato e a legenda mais parecidos. ' + String(out?.nota || '');
      } catch (e) { console.warn('sample', e?.code || e); }
    }
    p.refNote = note;
    App.assets.ref = { name: file.name };
  } catch (e) {
    App.assets.ref = null;
    toast('Não consegui ler essa referência.');
  }
  render(); touch();
}

async function loadFile(kind, files) {
  const f = files[0];
  if (!f) return;
  const a = App.assets, p = App.p;
  try {
    if (kind === 'video') return loadVideo(f);
    if (kind === 'photos') return addPhotos([...files]);
    if (kind === 'dub') return addDubFile(f);
    if (kind === 'ref') return loadReference(f);
    if (kind === 'srt') {
      const words = parseSubtitles(await f.text());
      if (!words.length) return toast('Não achei falas com tempo nesse arquivo.');
      p.words = words; p.captionSource = 'srt';
      toast(`${words.length} palavras importadas.`);
    }
    if (kind === 'screens') {
      a.screens = await Promise.all([...files].map(x => createImageBitmap(x)));
      a.screenNames = [...files].map(x => x.name);
    }
    if (kind === 'music') {
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      a.music = await new AC(2, 1, SR).decodeAudioData(await f.arrayBuffer());
      a.musicName = f.name;
    }
  } catch (e) {
    console.warn(e);
    toast('Não consegui ler esse arquivo.');
  }
  render(); touch();
}

/* ---------- the editing run ---------- */
function setRun(stage, pct, msg) {
  const r = App.run;
  r.stage = stage; r.pct = pct;
  if (msg) r.log.push(msg);
  App.p.progress = Math.round(pct);
  if (App.view === 'agent') {
    const s = $('#stages'), l = $('#log');
    if (s) s.innerHTML = stagesHTML();
    if (l && msg) { const li = document.createElement('li'); li.textContent = msg; l.append(li); }
  }
}

async function pickKeywords() {
  const p = App.p;
  if (p.words.length < 6) return false;
  const sample = await Cap.use('sample');
  if (!sample) return false;
  try {
    const list = p.words.map((w, i) => i + ':' + w.t).join(' ');
    const out = await sample.json(
      'Abaixo vai a fala de um vídeo curto, cada palavra com o seu índice. Escolha as palavras que merecem destaque na tela (no máximo uma a cada seis, só palavras de conteúdo). Responda só com JSON {"k":[índices]}.\n' + list,
      { modelTier: 'quick' });
    const idx = new Set((out?.k || []).map(Number).filter(i => i >= 0 && i < p.words.length));
    if (!idx.size) return false;
    p.words.forEach((w, i) => { w.k = idx.has(i); });
    return true;
  } catch (e) { console.warn('sample', e?.code || e); return false; }
}

async function startRun() {
  const p = App.p, v = App.assets.video;
  if (!v) return go('result');
  App.run = { stage: 0, pct: 2, log: [], busy: true, error: '' };
  App.out = null;
  p.status = 'editing';
  go('agent');
  try {
    setRun(0, 6, `Vídeo recebido: ${v.w}×${v.h}, ${clock(v.duration)}`);
    await tick();
    setRun(1, 12);
    syncCaptions();
    const speech = App.assets.speech || [];
    setRun(1, 20, App.assets.audio ? `Fala detectada em ${speech.length} trecho(s)` : 'Vídeo sem áudio: sem detecção de fala');
    setRun(1, 22, p.words.length ? `Legenda sincronizada: ${p.words.length} palavras (${{ script: 'do seu roteiro', srt: 'do arquivo SRT', tap: 'marcada por você' }[p.captionSource] || 'salva no projeto'})` : 'Sem legenda neste vídeo');
    setRun(2, 24);
    if (await pickKeywords()) setRun(2, 27, 'Claude escolheu as palavras de destaque');
    const plan = replan();
    setRun(2, 29, plan.removed > 0.2 ? `Cortes: ${nf(plan.removed)} s de silêncio removidos` : 'Cortes: nenhum silêncio removido');
    if (p.speed !== 1) setRun(2, 29, `Narração acelerada para ${nf(p.speed, 2)}x, no mesmo tom de voz`);
    setRun(2, 30, `Motion: ${plan.scenes.length} cena(s), ${plan.scenes.filter((s, i) => i && s.layout !== plan.scenes[i - 1].layout).length} transição(ões)`);
    App.run.busy = false;
    setRun(3, 32, 'Prévia pronta para você conferir');
    render();
    $('#previa')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    Store.save(p);
  } catch (e) { failRun(e); }
}

function failRun(e) {
  if (!(e instanceof Cancelled)) console.error(e);
  const r = App.run;
  r.busy = false;
  if (e instanceof Cancelled) { r.stage = 3; r.pct = 32; r.log.push('Render cancelado por você'); }
  else r.error = 'A edição parou: ' + (e?.message || e);
  render();
}

async function doRender() {
  const p = App.p, r = App.run;
  App.player?.pause();
  const plan = replan();
  const abort = new AbortController();
  Object.assign(r, { busy: true, error: '', abort });
  App.out = null;
  p.status = 'editing';
  setRun(4, 34);
  render();
  let lock = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here */ }
  const t0 = performance.now();
  try {
    await document.fonts.ready;
    const out = await exportVideo({
      file: App.assets.file, video: plan.mode === 'scratch' ? null : App.assets.video, plan, audio: plan.mode === 'scratch' ? null : App.assets.audio, assets: App.assets, signal: abort.signal,
      onStage: s => { if (s === 'mix') setRun(5, 90, `Render concluído: ${Math.round(plan.duration * FPS)} quadros`); },
      onProgress: k => setRun(4, 34 + k * 55),
    });
    out.url = URL.createObjectURL(out.blob);
    App.out = out;
    const ev = sfxEvents(plan).length;
    setRun(5, 96, out.codecs.audio ? `Áudio mixado${p.voiceFx && (App.assets.audio || App.assets.dub) ? ', voz tratada' : ''}${App.assets.dub ? ', narração' : ''}${App.assets.music || p.mood !== 'none' ? ', trilha' : ''}${p.sfx && ev ? `, ${ev} efeito(s)` : ''}` : 'Vídeo sem faixa de áudio');
    setRun(7, 100, `Arquivo pronto: ${nf(out.blob.size / 1e6)} MB em ${nf((performance.now() - t0) / 1000, 0)} s`);
    p.status = 'done';
    r.busy = false;
    render();
    Store.save(p);
  } catch (e) { failRun(e); }
  finally { try { await lock?.release(); } catch { /* released */ } }
}

async function download() {
  const o = App.out;
  if (!o) return;
  const slug = (App.p.title || 'reels').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'reels';
  const filename = `${slug}-1080x1920.${o.ext}`;
  const msg = $('#dlmsg');
  const dl = await Cap.use('downloads');
  if (dl) {
    try { await dl.save({ filename, data: o.blob }); msg.textContent = '✓ Download concluído'; }
    catch (e) {
      msg.textContent = e?.code === 'declined' ? 'Download não confirmado. Toque de novo quando quiser.' : `Não foi possível salvar aqui (${e?.code || 'erro'}). Abra a página no navegador.`;
    }
    return;
  }
  if (window.claude?.use) { msg.textContent = 'Este app não permite salvar daqui. Abra a página no Safari ou no Chrome.'; return; }
  const a = document.createElement('a');
  a.href = o.url; a.download = filename; a.click();
  msg.textContent = '✓ Download iniciado';
}

/* ---------- adjustments ---------- */
async function applyAdjust() {
  const j = App.adjust, p = App.p;
  const text = j.text.trim();
  if (!text) { j.note = 'Escreva o que precisa mudar.'; return render(); }
  if (!(j.end > j.start)) { j.note = 'O fim precisa ser depois do momento inicial.'; return render(); }
  replan();
  const map = App.plan.map;
  const words = App.plan.words.filter(w => w.e > j.start && w.s < j.end).map(w => w.t).join(' ');
  const color = [...p.ops].reverse().find(o => o.type === 'captionColor')?.value || colorsOf(p).accent;
  const style = p.captionStyle;
  let ops = parseRequest(text, color), note = '';
  j.busy = true; j.note = ''; render();
  const sample = await Cap.use('sample');
  if (sample) {
    try {
      const r = await claudeOps(sample, text, { words, color, style });
      if (r.ops.length || r.note) { ops = r.ops; note = r.note; }
    } catch (e) { console.warn('sample', e?.code || e); }
  }
  j.busy = false;
  if (!ops.length) {
    j.note = note || 'Não entendi esse pedido. Tente algo como “legenda no topo”, “troca a cor da legenda”, “dá um zoom” ou “corta esse trecho”.';
    return render();
  }
  const s = map.toSrc(j.start), e = map.toSrc(j.end);
  ops.forEach(o => p.ops.push({ id: uid(), type: o.type, value: o.value, s, e, sOut: j.start, eOut: j.end }));
  j.note = 'Aplicado na prévia: ' + ops.map(o => OP_TYPES[o.type](o.value)).join(', ') + '. Toque para conferir e depois re-renderize.';
  j.text = '';
  replan();
  const at = clamp(j.start + 0.2, 0, App.plan.duration);
  render();
  App.player?.seek(at);
  touch();
}

/* ---------- events ---------- */
const ACT = {
  home: async () => { App.run?.abort?.abort(); Voice.stop(); openStudio(); App.projects = await Store.list(); if (App.view === 'studio') render(); },
  new: () => { resetAssets(); App.p = newProject(); App.tab = 'script'; S.script = ''; App.run = null; App.out = null; App.adjust = null; go('style'); },
  open: b => {
    const p = App.projects.find(x => x.id === b.dataset.id);
    if (!p) return;
    const same = App.p && App.p.id === p.id;
    if (!same) { resetAssets(); App.run = null; App.out = null; App.adjust = null; }
    App.p = p; App.tab = p.captionSource === 'none' ? 'none' : p.captionSource === 'srt' ? 'srt' : p.captionSource === 'tap' ? 'tap' : 'script';
    if (p.spec) { S.script = p.script; S.prompt = p.prompt; S.chat = []; S.history = []; S.variants = null; S.note = ''; return go('result'); }
    go(same && App.out ? 'agent' : App.assets.video ? 'review' : 'material');
  },
  del: async b => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Confirmar'; return; }
    await Store.remove(b.dataset.id);
    if (App.p?.id === b.dataset.id) App.p = null;
    App.projects = await Store.list(); render();
  },
  go: b => go(b.dataset.v),
  style: b => {
    const s = App.p.styles, v = b.dataset.v;
    App.p.styles = s.includes(v) ? s.filter(x => x !== v) : [...s, v];
    render(); touch();
  },
  set: b => { App.p[b.dataset.k] = b.dataset.num ? Number(b.dataset.v) : b.dataset.v; render(); touch(); },
  flip: b => { App.p[b.dataset.k] = !App.p[b.dataset.k]; render(); touch(); },
  palette: b => { App.p.palette = b.dataset.v; render(); touch(); },
  tab: b => {
    App.tab = b.dataset.v;
    const p = App.p;
    if (App.tab === 'none') p.captionSource = 'none';
    // switching tabs never overwrites captions that were already made or corrected
    else if (p.captionSource === 'none' || !p.words.length) p.captionSource = App.tab === 'script' && p.script.trim() ? 'script' : App.tab;
    syncCaptions(); render(); touch();
  },
  tap: () => {
    const p = App.p, v = $('#tapv'), ph = phrasesOf(p.script);
    if (!ph.length) { render(); return toast('Cole o roteiro primeiro.'); }
    if (v.paused) { v.play(); $('#tapnext').textContent = 'Aperte “Marcar” quando ouvir: ' + ph[(App.taps ||= []).length]?.join(' '); return; }
    App.taps ||= [];
    App.taps.push(v.currentTime);
    p.words = wordsFromTaps(ph, App.taps, App.assets.speech || [], App.assets.video.duration);
    p.captionSource = 'tap';
    const next = ph[App.taps.length];
    $('#tapnext').textContent = next ? 'Próxima frase: ' + next.join(' ') : 'Todas as frases marcadas.';
    if (!next) { v.pause(); render(); }
    touch();
  },
  tapreset: () => { App.taps = []; App.p.words = []; App.p.captionSource = 'tap'; render(); },
  playpause: b => {
    if (!App.player) return;
    if (App.player.playing) App.player.pause();
    else { App.player.play(); b.textContent = 'Pausar'; }
  },
  create: () => startRun(),
  render: () => doRender(),
  retry: () => (App.run.stage >= 4 ? doRender() : startRun()),
  cancel: () => App.run?.abort?.abort(),
  download,
  openadj: () => { const t = App.player?.t || 0; Object.assign(App.adjust, { open: true, start: t, end: Math.min(App.plan.duration, t + 3), note: '' }); render(); },
  closeadj: () => { Object.assign(App.adjust, { open: false, text: '', note: '' }); render(); },
  usenow: () => {
    const t = App.player?.t || 0;
    Object.assign(App.adjust, { start: t, end: Math.min(App.plan.duration, t + 3) });
    $('[data-adj="start"]').value = clock(App.adjust.start);
    $('[data-adj="end"]').value = clock(App.adjust.end);
  },
  quick: b => { App.adjust.text = b.dataset.v; $('#f-adj').value = b.dataset.v; },
  applyadj: applyAdjust,
  undo: b => { App.p.ops = App.p.ops.filter(o => o.id !== b.dataset.id); App.adjust.note = 'Ajuste desfeito.'; render(); touch(); },
  rerender: () => {
    if (!App.run) App.run = { stage: 3, pct: 32, log: [], busy: false, error: '' };
    if (App.p.ops.length) App.run.log.push(`Refazendo com ${App.p.ops.length} ajuste(s)`);
    App.view = 'agent';
    doRender();
  },
};

function resetAssets() {
  const a = App.assets;
  if (a.video) { a.video.el.remove(); URL.revokeObjectURL(a.video.url); }
  if (App.out) URL.revokeObjectURL(App.out.url);
  App.assets = { file: null, video: null, audio: null, speech: null, music: null, musicName: '', screens: [], screenNames: [], ref: null, photos: [], photoNames: [], dub: null };
  S.cover = null; S.variants = null; Voice.stop(); Mic.cancel(); S.rec = null;
  App.taps = [];
  App.plan = null;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  ACT[b.dataset.act]?.(b, e);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.in) {
    App.p[t.dataset.in] = t.value;
    if (t.dataset.in === 'script') App.p.captionSource = App.tab === 'tap' ? 'tap' : t.value.trim() ? 'script' : 'none';
    refreshPreview(); touch();
    if (t.dataset.in === 'script' && App.view === 'material' && App.tab === 'script') {
      clearTimeout(updateCapsBox.t);
      updateCapsBox.t = setTimeout(() => { syncCaptions(); updateCapsBox(); }, 350);
    }
  }
  if (t.dataset.color) { App.p.custom[t.dataset.color] = t.value; refreshPreview(); touch(); }
  if (t.id === 'scrub' && App.plan) { App.player.pause(); App.player.seek(t.value / 1000 * App.plan.duration); }
  if (t.dataset.adj === 'text') App.adjust.text = t.value;
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.file) { loadFile(t.dataset.file, t.files); return; }
  if (t.dataset.in === 'script' && App.view === 'material') {
    if (App.tab === 'tap') render();
    else { syncCaptions(); updateCapsBox(); }
  }
  if (t.dataset.adj === 'start' || t.dataset.adj === 'end') {
    const v = parseClock(t.value);
    if (v !== null) App.adjust[t.dataset.adj] = v;
    t.value = clock(App.adjust[t.dataset.adj]);
  }
  if (t.dataset.cap) {
    // edit the model only: the rows stay where they are, so focus and taps are not lost
    const p = App.p, row = App.capRows?.[Number(t.dataset.i)];
    if (!row) return;
    // find the row by its start time: a script sync may have rebuilt the word objects
    const first = p.words.findIndex(w => Math.abs(w.s - row.s) < 0.02);
    if (first < 0) return;
    let from = row.s, to = row.e, toks = row.words.map(w => w.t);
    if (t.dataset.cap === 'time') {
      const v = parseClock(t.value);
      if (v === null) { t.value = clock(row.s); return; }
      to += v - from; from = v;
      t.value = clock(from);
    } else toks = splitWords(t.value);
    const weights = toks.map(syllables), total = weights.reduce((a, b) => a + b, 0);
    let acc = from;
    const fresh = toks.map((tk, i) => { const d = (to - from) * weights[i] / total; const w = { t: tk, s: acc, e: acc + d, k: false }; acc += d; return w; });
    markKeywords(fresh);
    p.words.splice(first, row.words.length, ...fresh);
    p.words.sort((a, b) => a.s - b.s);
    // an emptied row keeps a zero-length anchor so it can be typed again
    Object.assign(row, { words: fresh.length ? fresh : [], s: from, e: to });
    // hand-edited captions must survive the next script sync
    if (p.captionSource === 'script') p.captionSource = 'tap';
    refreshPreview(); touch();
  }
});

for (const type of ['dragover', 'dragleave', 'drop']) {
  document.addEventListener(type, e => {
    const zone = e.target.closest?.('[data-drop]');
    if (!zone) return;
    e.preventDefault();
    zone.classList.toggle('over', type === 'dragover');
    if (type === 'drop') loadFile(zone.dataset.drop, e.dataset?.files || e.dataTransfer.files);
  });
}

/* a new version of the page reloads it: keep the project and come back to it */
window.claude?.hot?.snapshot?.(() => (App.p ? { p: App.p, tab: App.tab } : {}));
function restore(data) {
  if (!data?.p?.id) return;
  App.p = data.p; App.tab = data.tab || 'script';
  S.prompt = data.p.prompt || ''; S.script = data.p.script || '';
  go(data.p.spec ? 'result' : 'material');
}

/* a fresh request: a new draft project, keeping nothing from the last one */
function openStudio() {
  resetAssets();
  const off = App.p?.skillsOff || [], handle = App.p?.handle || '';
  App.p = Object.assign(newProject(), { skillsOff: off, handle });
  App.tab = 'script'; App.run = null; App.out = null; App.adjust = null;
  Object.assign(S, { prompt: '', script: '', note: '', chat: [], history: [], input: '', busy: '' });
  App.view = 'studio';
  render();
}

async function boot() {
  openStudio();
  if (window.claude?.hot?.ready) window.claude.hot.ready(restore);
  else restore(window.claude?.hot?.data);
  await Store.init();
  App.projects = await Store.list();
  if (App.view === 'studio') render();
  document.fonts?.load(`800 40px ${HEAD}`).then(() => App.player?.draw()).catch(() => {});
}
