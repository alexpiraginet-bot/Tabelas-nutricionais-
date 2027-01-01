/* Tela de geração: pedido, melhorador de prompt, até 5 referências, formato, duração, qualidade,
   câmera, cenas, continuação e a galeria dos clipes desta sessão. O pedido ao modelo é de clips.js. */
'use strict';

const MAX_REFS = 5, MAX_SCENES = 6;
const CAMERAS = [
  ['zoom', 'Zoom lento', 'slow push-in camera'],
  ['orbit', 'Órbita', 'camera slowly orbiting around the subject'],
  ['macro', 'Macro', 'extreme macro close-up, shallow depth of field'],
  ['side', 'Travelling', 'smooth lateral tracking shot'],
  ['top', 'De cima', 'top-down overhead shot'],
  ['slow', 'Câmera lenta', 'slow motion'],
  ['still', 'Fixa', 'static locked-off camera'],
];
const RESOLUTIONS = ['480p', '720p'];

/* one instruction for both improvers (GPT with the viewer's key, or the open model in the Colab) */
function enhanceInstruction(idea, seconds, refs) {
  return `You write prompts for a text/image-to-video model (Wan). The request below is in Portuguese.
Turn it into a short storyboard. Each scene is ONE clip of ${seconds} seconds with ONE clear action.
If the request describes a process or several actions, use one scene per step, in the order given, at most ${MAX_SCENES}. If it is a single action, return one scene.
Rules: write "prompt" in English, 40 to 80 words: subject, action, camera, light, background, style. Repeat the same description of the product in every scene so it stays consistent.
Respect every detail and restriction of the request. Do not invent brands, text on screen, claims or ingredients.
${refs ? `There are ${refs} reference image(s): describe the product exactly as it looks in them (shape, colour, texture).` : ''}
Answer with JSON only: {"cenas":[{"resumo":"one short line in Portuguese","prompt":"..."}]}
Request: ${JSON.stringify(idea)}`;
}

function parseScenes(text) {
  const raw = String(text || ''), a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  let list = [];
  try { list = JSON.parse(raw.slice(a, b + 1)).cenas || []; } catch { /* not the asked shape */ }
  return list.filter(x => typeof x?.prompt === 'string' && x.prompt.trim()).slice(0, MAX_SCENES)
    .map(x => ({ resumo: String(x.resumo || '').slice(0, 140), prompt: x.prompt.trim().slice(0, 1800) }));
}

/* ---------- what the chosen model can really do ---------- */
const genModel = () => clipModel(Clips.state.model);
function genFormats() {
  const m = genModel();
  if (!m.own) return FAL_FORMATS;
  return Clips.can('format') ? m.formats : ['9:16'];   // the first notebook only makes vertical
}
const usesReferences = () => genModel().own && Clips.can('refs');

function clipOptions() {
  const c = Clips.state, m = genModel();
  const seconds = m.durations.includes(c.seconds) ? c.seconds : m.durations[1] ?? m.durations[0];
  const format = genFormats().includes(c.format) ? c.format : '9:16';
  return { prompt: (c.prompt || S.prompt).trim(), seconds, format, resolution: c.resolution, sound: m.sound && c.sound };
}

/* prompt with the camera move, and the images the model will actually receive */
function requestFor(text, previousFrame) {
  const c = Clips.state, o = clipOptions(), cam = CAMERAS.find(x => x[0] === c.camera);
  o.prompt = [text, cam?.[2]].filter(Boolean).join('. ').slice(0, 2000);
  const refs = c.refs.map(r => r.url);
  if (usesReferences()) {
    if (previousFrame) { o.image = previousFrame; o.references = refs; }
    else if (refs.length && c.firstFrame) { o.image = refs[0]; o.references = refs.slice(1); }
    else o.references = refs;
  } else if (previousFrame || refs.length) o.image = previousFrame || refs[0];
  return o;
}

function clipEstimate() {
  const c = Clips.state, m = genModel(), o = clipOptions(), r = m.rate(o), n = Math.max(1, c.scenes.length);
  if (m.own) return `Sem cobrança por clipe, só as unidades do seu Colab${n > 1 ? `. ${n} cenas rodam uma depois da outra` : ''}.`;
  const live = c.prices[c.refs.length ? m.i2v : m.t2v];
  return `Estimativa: ${usd(clipCost(m, o) * n)}${n > 1 ? ` por ${n} cenas` : ''} (${usdRate(r.value)} por ${r.per === 'video' ? 'vídeo' : 'segundo'}, ${r.note}; preço de tabela de 01/01/2027).` +
    (live ? ` Preço base na sua conta: ${usdRate(live.unit_price)} por ${UNITS[live.unit] || live.unit}.` : '');
}

function referenceNote() {
  const c = Clips.state;
  if (usesReferences()) return c.refs.length ? 'O modelo usa todas como referência (Wan 2.1 VACE).' : 'Até 5: produto, embalagem, cenário, estilo.';
  if (genModel().own) return 'O caderno que está rodando usa só a 1ª imagem, como primeiro quadro. Para usar as 5, rode o caderno novo.';
  return 'Neste modelo só a 1ª imagem é usada, como primeiro quadro.';
}

/* ---------- screen ---------- */
function clipCard() {
  if (!Clips.standalone) {
    return `<section class="card stack"><details><summary><b>Gerar vídeo com IA</b></summary>
      <p class="muted" style="margin-top:10px">Dentro do Claude a página não tem acesso à internet. A geração de vídeo fica na versão própria do editor, aberta fora do Claude. Um clipe gerado lá pode ser enviado aqui no botão Vídeo.</p></details></section>`;
  }
  const c = Clips.state, m = genModel(), o = clipOptions(), n = c.scenes.length;
  const chip = (on, act, value, label) => `<button class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-act="${act}" data-v="${value}">${label}</button>`;
  const slots = c.refs.map((r, i) => `<figure class="ref"><img src="${r.url}" alt="Referência ${i + 1}"><figcaption>@${i + 1}</figcaption><button data-act="refdel" data-v="${i}" aria-label="Tirar a referência ${i + 1}">×</button></figure>`).join('') +
    (c.refs.length < MAX_REFS ? `<label class="ref add" aria-label="Adicionar referência">+<input type="file" accept="image/*" multiple data-ref hidden></label>` : '');
  const access = m.own ? `<div><label class="f" for="f-colab">Link do Colab</label><input type="password" id="f-colab" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${Clips.hasColab ? 'link guardado (cole outro para trocar)' : 'https://….trycloudflare.com#…'}"></div>
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="f-colabkeep" ${Clips.colabKeep ? 'checked' : ''}><span class="muted">Lembrar neste aparelho</span></label>
      <div class="row"><button class="btn small" data-act="colabsave">Testar Colab</button>${Clips.hasColab ? '<button class="btn ghost small" data-act="colabforget">Apagar link do aparelho</button>' : ''}</div>`
    : `<div><label class="f" for="f-falkey">Chave da fal.ai</label><input type="password" id="f-falkey" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${Clips.hasKey ? 'chave guardada (cole outra para trocar)' : 'crie em fal.ai, em API Keys'}"></div>
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="f-falkeep" ${Clips.remember ? 'checked' : ''}><span class="muted">Lembrar neste aparelho</span></label>
      <div class="row"><button class="btn small" data-act="falsave">Usar esta chave</button>${Clips.hasKey ? '<button class="btn ghost small" data-act="faltest">Testar chave</button><button class="btn ghost small" data-act="falforget">Apagar chave do aparelho</button>' : ''}</div>`;
  const engines = [['gpt', 'GPT (sua chave)'], ...(m.own && Clips.can('enhance') ? [['colab', 'IA no Colab']] : [])];
  if (!engines.some(e => e[0] === c.enhancer)) c.enhancer = 'gpt';
  const scenes = n ? `<div class="stack scenes"><b>${n > 1 ? `Roteiro em ${n} cenas` : 'Prompt melhorado'}</b>
      ${c.scenes.map((x, i) => `<div class="scene"><div class="row between"><label class="f" for="f-scene${i}">${n > 1 ? `Cena ${i + 1}` : 'Revise antes de gerar'}${x.resumo ? `: ${esc(x.resumo)}` : ''}</label><button class="link" data-act="scenedel" data-v="${i}" aria-label="Tirar a cena ${i + 1}">Tirar</button></div>
        <textarea id="f-scene${i}" data-scene="${i}">${esc(x.prompt)}</textarea></div>`).join('')}
      ${n > 1 ? `<label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="chain" ${c.chain ? 'checked' : ''}><span class="muted">Cada cena começa de onde a anterior parou</span></label>` : ''}
    </div>` : '';
  const gallery = c.gallery.length ? `<div class="stack"><b>Seus clipes</b><div class="shots">${c.gallery.map((g, i) => `<figure class="shot">
      <video src="${g.url}" controls muted playsinline preload="metadata"></video><figcaption>${esc(g.label)}</figcaption>
      <div class="row">
        <button class="btn small" data-act="gopen" data-v="${i}" ${c.busy ? 'disabled' : ''}>Editar</button>
        <button class="btn ghost small" data-act="gmore" data-v="${i}" ${c.busy ? 'disabled' : ''}>Continuar</button>
        <button class="btn ghost small" data-act="gsave" data-v="${i}">Baixar</button>
      </div></figure>`).join('')}</div>
    <p class="muted">Continuar usa o último quadro e o texto acima para gerar o trecho seguinte e juntar os dois. Os clipes somem ao fechar a página: baixe os que quiser guardar.</p></div>` : '';
  return `<section class="card stack gen"><details data-gen ${c.open ?? !!(c.busy || c.result || c.gallery.length || Clips.job) ? 'open' : ''}><summary><b>Gerar vídeo com IA</b> <span class="muted">${Clips.hasColab || Clips.hasKey ? 'ligado' : 'seu Colab, Wan, Kling, Seedance, MiniMax'}</span></summary>
    <div class="stack" style="margin-top:12px">
      <div><span class="f">Referências (${c.refs.length} de ${MAX_REFS})</span><div class="refs">${slots}</div>
        <small class="muted">${referenceNote()}</small>
        ${usesReferences() && c.refs.length ? `<label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="firstFrame" ${c.firstFrame ? 'checked' : ''}><span class="muted">Começar o vídeo exatamente na imagem @1</span></label>` : ''}</div>
      <div><label class="f" for="f-clipprompt">Seu pedido</label><textarea id="f-clipprompt" data-clip="prompt" placeholder="Ex.: picolé saindo da forma, banho de chocolate e a primeira mordida. Vazio usa o pedido de cima.">${esc(c.prompt)}</textarea></div>
      <div class="row"><button class="btn ghost small" data-act="enhance" ${c.enhancing ? 'disabled' : ''}>✦ Melhorar prompt</button>
        ${engines.length > 1 ? engines.map(e => chip(c.enhancer === e[0], 'engine', e[0], e[1])).join('') : `<span class="muted">com o GPT, pela sua chave</span>`}</div>
      <p class="note" id="enhancestatus" role="status" ${c.enhancing ? '' : 'hidden'}>${esc(c.enhancing)}</p>
      ${scenes}
      <div><span class="f">Formato</span><div class="row">${genFormats().map(f => chip(o.format === f, 'fmt', f, f)).join('')}</div></div>
      <div><span class="f">Duração ${n > 1 ? 'de cada cena' : ''}</span><div class="row">${m.durations.map(d => chip(o.seconds === d, 'clipdur', d, d + ' s')).join('')}</div></div>
      ${m.own && Clips.can('resolution') ? `<div><span class="f">Qualidade</span><div class="row">${RESOLUTIONS.map(r => chip(c.resolution === r, 'res', r, r === '480p' ? '480p (mais rápido)' : '720p')).join('')}</div></div>` : ''}
      <div><span class="f">Câmera</span><div class="row">${CAMERAS.map(x => chip(c.camera === x[0], 'cam', x[0], x[1])).join('')}</div></div>
      <div><label class="f" for="f-clipmodel">Modelo</label><select id="f-clipmodel" data-clip="model">${CLIP_MODELS.map(x => `<option value="${x.id}" ${x.id === c.model ? 'selected' : ''}>${x.name} (${x.maker})</option>`).join('')}</select>
        <small class="muted">${esc(m.license)}</small></div>
      ${m.sound ? `<label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="sound" ${c.sound ? 'checked' : ''}><span class="muted">Com som gerado pelo modelo</span></label>` : ''}
      ${access}
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="auto" ${c.auto ? 'checked' : ''}><span class="muted">Quando ficar pronto, editar com o pedido de cima</span></label>
      <p class="muted" id="clipcost">${esc(clipEstimate())}</p>
      <div class="row">${c.busy ? '<button class="btn ghost grow" data-act="clipcancel">Cancelar geração</button>' : `<button class="btn grow" data-act="clipgo">${n > 1 ? `Gerar ${n} cenas` : 'Gerar'}</button>`}
        ${Clips.job && !c.busy ? '<button class="btn ghost small" data-act="clipresume">Retomar clipe em andamento</button>' : ''}</div>
      <p class="note" id="clipstatus" role="status" ${c.status || c.result ? '' : 'hidden'}>${esc(c.status || c.result)}</p>
      <span class="ok" id="clipmsg"></span>
      ${gallery}
      <p class="muted">${m.own ? 'Pedido e imagens vão direto deste aparelho para o seu Colab, por um endereço temporário protegido por senha.' : 'Cada clipe é cobrado na sua conta fal. A chave passa pelo servidor desta página só para chegar à fal, sem ser guardada nem registrada.'}</p>
    </div></details></section>`;
}

/* ---------- images ---------- */
/* sent small enough for the request */
function photoDataUrl(img, max = 1280) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

async function addReferences(files) {
  for (const f of files) {
    if (Clips.state.refs.length >= MAX_REFS) { toast(`São no máximo ${MAX_REFS} referências.`); break; }
    try { Clips.state.refs.push({ url: photoDataUrl(await createImageBitmap(f), 1024) }); }
    catch { toast('Não consegui ler essa imagem.'); }
  }
  render();
}

async function lastFrame(file) {
  const MB = Mediabunny;
  const track = await new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS }).getPrimaryVideoTrack();
  const end = await track.computeDuration();
  const sink = new MB.CanvasSink(track);
  const found = await sink.getCanvas(Math.max(0, end - 0.001)) || await sink.getCanvas(await track.getFirstTimestamp());
  if (!found) throw new Error('Não consegui ler o último quadro.');
  return found.canvas.toDataURL('image/jpeg', 0.92);
}

/* joins clips into one MP4 at the size of the first (re-encoded, so any mix of models works; no sound) */
async function joinClips(files) {
  const MB = Mediabunny;
  const tracks = [];
  for (const f of files) tracks.push(await new MB.Input({ source: new MB.BlobSource(f), formats: MB.ALL_FORMATS }).getPrimaryVideoTrack());
  const canvas = document.createElement('canvas');
  canvas.width = tracks[0].displayWidth; canvas.height = tracks[0].displayHeight;
  const g = canvas.getContext('2d', { alpha: false });
  const codecs = await pickCodecs(false);
  const output = new MB.Output({ format: codecs.container === 'mp4' ? new MB.Mp4OutputFormat({ fastStart: 'in-memory' }) : new MB.WebMOutputFormat(), target: new MB.BufferTarget() });
  const source = new MB.CanvasSource(canvas, { codec: codecs.video, bitrate: 8e6, keyFrameInterval: 2 });
  output.addVideoTrack(source);
  await output.start();
  let offset = 0;
  for (const track of tracks) {
    const first = await track.getFirstTimestamp();
    let end = 0;
    for await (const { canvas: frame, timestamp, duration } of new MB.CanvasSink(track, { width: canvas.width, height: canvas.height, fit: 'cover' }).canvases()) {
      g.drawImage(frame, 0, 0);
      await source.add(offset + timestamp - first, duration);
      end = timestamp - first + duration;
    }
    offset += end;
  }
  source.close();
  await output.finalize();
  return new File([output.target.buffer], `clipes-juntos.${codecs.container}`, { type: 'video/' + codecs.container });
}

/* ---------- running ---------- */
function keepClip(file, label) {
  const c = Clips.state;
  c.gallery.unshift({ file, url: URL.createObjectURL(file), label });
  while (c.gallery.length > 12) URL.revokeObjectURL(c.gallery.pop().url);
}
const clipStatus = text => { Clips.state.status = text; const el = $('#clipstatus'); if (el) { el.hidden = false; el.textContent = text; } };

async function openInEditor(file, prompt) {
  const c = Clips.state;
  App.p.spec = null;
  await loadFile('video', [file]);
  if (c.auto && App.assets.video) {
    if (!S.prompt.trim()) S.prompt = prompt;
    App.view = 'studio';
    await create();
  }
}

/* one run: resume a job, one clip, a list of scenes, or the continuation of a clip */
async function runClip(resume, timing, after) {
  const c = Clips.state;
  if (c.busy) return;
  const o = clipOptions(), list = after ? [o.prompt] : c.scenes.length ? c.scenes.map(x => x.prompt.trim()).filter(Boolean) : [o.prompt];
  if (!resume) {
    if (genModel().own) { if (!Clips.hasColab) return toast('Cole o link do Colab e toque em Testar Colab.'); }
    else if (!Clips.hasKey) return toast('Cole a chave da fal primeiro.');
    if (!list[0]) return toast('Descreva o que aparece no clipe.');
  }
  c.busy = true; c.stop = false; c.result = ''; c.status = resume ? 'Retomando…' : 'Preparando…';
  render();
  const made = [];
  try {
    if (resume) made.push(await Clips.follow(clipStatus, timing));
    else for (let i = 0; i < list.length; i++) {
      const previous = made.length ? (c.chain ? made[made.length - 1] : null) : after;
      const request = requestFor(list[i], previous ? await lastFrame(previous) : null);
      if (c.stop) break;
      const say = list.length > 1 ? text => clipStatus(`Cena ${i + 1} de ${list.length}: ${text}`) : clipStatus;
      made.push(await Clips.start(request, say, timing));
      if (list.length > 1) { keepClip(made[i], `Cena ${i + 1}: ${(c.scenes[i]?.resumo || '').slice(0, 60)}`); render(); }
      if (c.stop) break;
    }
  } catch (e) {
    if (e.name !== 'AbortError') c.result = '✗ ' + e.message;
  }
  if (!made.length) { c.busy = false; c.status = ''; return render(); }
  let final = made[made.length - 1];
  try {
    const parts = after ? [after, ...made] : made;
    if (parts.length > 1) { clipStatus('Juntando os trechos…'); final = await joinClips(parts); keepClip(final, after ? 'Continuação juntada' : `Vídeo com ${made.length} cenas`); }
    else if (list.length === 1) keepClip(final, list[0] ? list[0].slice(0, 70) : 'Clipe retomado');
    if (!c.result) c.result = made.length < list.length && !resume ? `✓ ${made.length} de ${list.length} cenas prontas.` : '✓ Clipe pronto.';
  } catch (e) {
    console.warn(e);
    c.result = '✗ Os trechos ficaram prontos, mas não consegui juntar. Eles estão em Seus clipes.';
    if (after) keepClip(final, 'Trecho novo');
  }
  c.busy = false; c.status = '';
  const complete = !c.result.startsWith('✗') && (resume || made.length === list.length);
  if (complete && c.auto) await openInEditor(final, o.prompt);
  render();
}

async function runEnhance() {
  const c = Clips.state, o = clipOptions();
  if (!o.prompt) return toast('Escreva o seu pedido primeiro.');
  if (c.enhancer === 'gpt' && !GPT.ready) return toast('Cole a chave da OpenAI no cartão GPT, mais abaixo.');
  const say = text => { c.enhancing = text; const el = $('#enhancestatus'); if (el) { el.hidden = false; el.textContent = text; } };
  c.enhancing = 'Melhorando o pedido…'; c.result = ''; render();
  const images = c.refs.map(r => r.url);
  try {
    const instruction = enhanceInstruction(o.prompt, o.seconds, images.length);
    const text = c.enhancer === 'colab' ? await Clips.enhance(instruction, images, say) : JSON.stringify(await GPT.json(instruction, { images }));
    const scenes = parseScenes(text);
    if (!scenes.length) throw new Error('A IA não devolveu um roteiro. Tente de novo.');
    c.scenes = scenes;
  } catch (e) { c.result = '✗ ' + e.message; }
  c.enhancing = '';
  render();
}

const pickChip = (key, value) => () => { Clips.state[key] = value; render(); };

Object.assign(ACT, {
  colabsave: async () => {
    const c = Clips.state, link = $('#f-colab').value.trim();
    if (!Clips.setColab(link, $('#f-colabkeep').checked)) { c.result = '✗ Esse não é o link do caderno. Copie a linha inteira, que termina com a senha depois do #.'; return render(); }
    c.result = 'Testando…'; render();
    try { const h = await Clips.testColab(); c.result = `✓ Colab ligado${h.gpu ? ': ' + h.gpu : ''}.`; }
    catch (e) { c.result = '✗ ' + e.message; }
    c.result += ' ' + new Date().toLocaleTimeString('pt-BR');
    render();
  },
  colabforget: () => { Clips.forgetColab(); Clips.state.result = 'Link apagado deste aparelho.'; render(); },
  falsave: () => {
    const k = $('#f-falkey').value.trim(), keep = $('#f-falkeep').checked;
    if (k) Clips.setKey(k, keep); else Clips.setKeep(keep);
    if (!Clips.hasKey) return toast('Cole a chave primeiro.');
    toast('Chave em uso neste aparelho.');
    Clips.state.result = '';
    render();
  },
  faltest: async () => {
    const c = Clips.state;
    c.result = 'Testando…'; render();
    try { const n = await Clips.test(); c.result = `✓ A chave funciona (preço de ${n} modelos lido na conta, teste sem custo).`; }
    catch (e) { c.result = '✗ ' + e.message; }
    c.result += ' ' + new Date().toLocaleTimeString('pt-BR');
    render();
  },
  falforget: () => { Clips.forget(); Clips.state.result = 'Chave apagada deste aparelho.'; render(); },
  clipdur: b => pickChip('seconds', Number(b.dataset.v))(),
  fmt: b => pickChip('format', b.dataset.v)(),
  res: b => pickChip('resolution', b.dataset.v)(),
  cam: b => pickChip('camera', Clips.state.camera === b.dataset.v ? '' : b.dataset.v)(),
  engine: b => pickChip('enhancer', b.dataset.v)(),
  enhance: () => runEnhance(),
  refdel: b => { Clips.state.refs.splice(Number(b.dataset.v), 1); render(); },
  scenedel: b => { Clips.state.scenes.splice(Number(b.dataset.v), 1); render(); },
  clipgo: () => runClip(false),
  clipresume: () => runClip(true),
  clipcancel: async () => {
    const c = Clips.state;
    c.stop = true;
    try { c.result = await Clips.cancel() || 'Geração cancelada.'; } catch (e) { c.result = '✗ ' + e.message; }
    render();
  },
  gopen: b => openInEditor(Clips.state.gallery[Number(b.dataset.v)].file, clipOptions().prompt),
  gmore: b => runClip(false, undefined, Clips.state.gallery[Number(b.dataset.v)].file),
  gsave: b => { const g = Clips.state.gallery[Number(b.dataset.v)]; saveFile(g.file, g.file.name, $('#clipmsg')); },
});

document.addEventListener('input', e => {
  if (e.target.dataset.clip === 'prompt') Clips.state.prompt = e.target.value;
  if (e.target.dataset.scene !== undefined) Clips.state.scenes[Number(e.target.dataset.scene)].prompt = e.target.value;
});
document.addEventListener('change', e => {
  const t = e.target, name = t.dataset.clip;
  if (t.dataset.ref !== undefined) return addReferences([...t.files]);
  if (!name || name === 'prompt') return;
  Clips.state[name] = t.type === 'checkbox' ? t.checked : t.value;
  render();
});

document.addEventListener('toggle', e => { if (e.target.dataset?.gen !== undefined) Clips.state.open = e.target.open; }, true);

/* The notebook prints a link to this page with its address and password after "#colab=". The part after # never
   reaches a server: it is read here, kept on this device and taken out of the address bar right away. */
function colabFromAddress() {
  const found = /^#colab=(.+)$/.exec(location.hash);
  if (!found) return false;
  history.replaceState(null, '', location.pathname + location.search);
  let link = '';
  try { link = decodeURIComponent(found[1]); } catch { /* cut in half: refused below */ }
  const c = Clips.state, ok = Clips.standalone && Clips.setColab(link, true);
  c.open = true;
  if (ok) c.model = 'colab';
  c.result = ok ? 'Ligando ao seu Colab…' : '✗ Esse link não trouxe o endereço do Colab inteiro. Abra de novo pelo caderno.';
  return ok;
}

/* a tunnel just opened can take a few seconds to answer, so a link from the notebook is tried a few times */
async function connectColab(fromLink) {
  const c = Clips.state;
  for (let i = 0; ; i++) {
    try {
      const h = await Clips.testColab();
      if (fromLink) c.result = `✓ Colab ligado${h.gpu ? ': ' + h.gpu : ''}.`;
      break;
    } catch (e) {
      if (!fromLink) break;
      if (e.status || i >= 4) { c.result = '✗ ' + e.message; break; }
      await new Promise(r => setTimeout(r, 2500));
    }
  }
  render();
  if (fromLink) $('[data-gen]')?.scrollIntoView({ block: 'start' });
}

window.addEventListener('hashchange', () => { if (colabFromAddress()) connectColab(true); else if (Clips.state.open) render(); });

/* a saved Colab link: ask once what that notebook can do (a plain question, it does not disturb a running job) */
const openedFromNotebook = colabFromAddress();
if (Clips.hasColab) setTimeout(() => connectColab(openedFromNotebook), 0);
