/* Gerar clipe: modelos de vídeo chineses pela fila da fal.ai, só na versão própria do editor.
   A chave é digitada por quem usa, fica na memória e só vai para o aparelho se ela pedir. Na página
   hospedada o pedido passa pelo relay /api/estudio-video (a fal pede que o navegador não fale direto).
   Esquemas e preços de tabela lidos das páginas de cada modelo na fal.ai em 01/01/2027. */
'use strict';

const CLIP_MODELS = [
  {
    id: 'colab', name: 'Wan 2.2 no meu Colab', maker: 'sua GPU', license: 'Apache-2.0, roda na sua GPU pelo caderno do Colab', own: true,
    t2v: 'colab', i2v: 'colab', durations: [3, 5], sound: false,
    rate: () => ({ value: 0, per: 'video', note: '' }),
    input: o => ({ prompt: o.prompt, seconds: o.seconds, ...(o.image ? { image: o.image } : {}) }),
  },
  {
    id: 'wan30', name: 'Wan 3.0', maker: 'Alibaba', license: 'API paga, pesos fechados',
    t2v: 'alibaba/wan-3.0/text-to-video', i2v: 'alibaba/wan-3.0/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: () => ({ value: 0.10, per: 'second', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: '9:16', duration: o.seconds, audio: o.sound, ...(o.image ? { start_image_url: o.image } : {}) }),
  },
  {
    id: 'wan22', name: 'Wan 2.2 5B', maker: 'Alibaba', license: 'Apache-2.0, código e pesos no GitHub',
    t2v: 'fal-ai/wan/v2.2-5b/text-to-video', i2v: 'fal-ai/wan/v2.2-5b/image-to-video', durations: [3, 5, 6], sound: false,
    rate: () => ({ value: 0.15, per: 'video', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: '9:16', frames_per_second: 24, num_frames: Math.min(161, o.seconds * 24 + 1), enable_safety_checker: true, ...(o.image ? { image_url: o.image } : {}) }),
  },
  {
    id: 'kling3', name: 'Kling 3.0 Standard', maker: 'Kuaishou', license: 'API paga, pesos fechados',
    t2v: 'fal-ai/kling-video/v3/standard/text-to-video', i2v: 'fal-ai/kling-video/v3/standard/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: o => ({ value: o.sound ? 0.126 : 0.084, per: 'second', note: o.sound ? 'com som' : 'sem som' }),
    input: o => ({ prompt: o.prompt, duration: String(o.seconds), generate_audio: o.sound, ...(o.image ? { start_image_url: o.image } : { aspect_ratio: '9:16' }) }),
  },
  {
    id: 'seedance2', name: 'Seedance 2.0 Fast', maker: 'ByteDance', license: 'API paga, pesos fechados',
    t2v: 'bytedance/seedance-2.0/fast/text-to-video', i2v: 'bytedance/seedance-2.0/fast/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: () => ({ value: 0.2419, per: 'second', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: '9:16', duration: String(o.seconds), generate_audio: o.sound, ...(o.image ? { image_url: o.image } : {}) }),
  },
  {
    id: 'h3', name: 'MiniMax H3', maker: 'MiniMax', license: 'pesos abertos, licença MiniMax H3 Community',
    t2v: 'minimax/h3/text-to-video', i2v: 'minimax/h3/image-to-video', durations: [5, 8, 10, 15], sound: false,
    rate: () => ({ value: 0.06, per: 'second', note: '768p, sempre com som' }),
    input: o => ({ prompt: o.prompt, duration: o.seconds, resolution: '768P', ...(o.image ? { image_url: o.image } : { aspect_ratio: '9:16' }) }),
  },
];

const clipModel = id => CLIP_MODELS.find(m => m.id === id) || CLIP_MODELS[1];
const clipCost = (model, opts) => { const r = model.rate(opts); return r.per === 'video' ? r.value : r.value * opts.seconds; };
const usd = v => 'US$ ' + nf(v, 2);
const usdRate = v => 'US$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const UNITS = { second: 'segundo', seconds: 'segundo', video: 'vídeo', videos: 'vídeo' };

const Clips = (() => {
  const RELAY = '/api/estudio-video';
  const STORE = 'editor.fal', JOB = 'editor.fal.job', COLAB = 'editor.colab';
  const state = { model: 'wan30', seconds: 5, prompt: '', photo: '', sound: false, auto: true, busy: false, status: '', result: '', file: null, prices: {} };
  let key = '', remember = false, relay = null, abort = null, job = null;

  let colab = null, colabKeep = false;
  const read = name => { try { return JSON.parse(localStorage.getItem(name) || 'null'); } catch { return null; } };
  const write = (name, value) => { try { value ? localStorage.setItem(name, JSON.stringify(value)) : localStorage.removeItem(name); } catch { /* memory only */ } };
  if (!window.claude?.use) {
    const saved = read(STORE);
    if (saved?.key) { key = saved.key; remember = true; }
    job = read(JOB);
    colab = parseColab(read(COLAB)?.link);
    if (colab) { colabKeep = true; state.model = 'colab'; }
  }

  /* the link printed by the notebook: address and password together. Only the tunnel's own domain is
     accepted, so the password and photos never go anywhere else by a wrong paste */
  function parseColab(link) {
    try {
      const u = new URL(String(link || '').trim());
      const token = u.hash.slice(1);
      if (u.protocol !== 'https:' || !u.hostname.endsWith('.trycloudflare.com') || u.username || u.port || !/^[\w-]{16,80}$/.test(token)) return null;
      return { link: u.origin + '#' + token, base: u.origin, token };
    } catch { return null; }
  }

  async function colabCall(path, { body, signal } = {}) {
    if (!colab) throw new Error('Cole o link do Colab primeiro.');
    let res;
    try {
      res = await fetch(colab.base + path, { method: body ? 'POST' : 'GET', signal, cache: 'no-store',
        headers: { 'x-colab-token': colab.token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Não achei o Colab. Ele está rodando? Se reiniciou, cole o link novo.');
    }
    if (!res.ok) {
      const err = new Error(res.status === 401 ? 'O Colab recusou a senha: cole o link novo, inteiro.'
        : res.status === 404 ? 'O Colab não conhece este pedido (ele foi reiniciado).' : `O Colab respondeu com erro ${res.status}.`);
      err.status = res.status;
      throw err;
    }
    return path.startsWith('/video/') ? res.blob() : res.json();
  }

  async function colabStatus(signal) {
    const s = await colabCall('/status/' + job.id, { signal });
    if (s.status === 'ERROR') { forgetJob(); throw new Error('O Colab não conseguiu gerar: ' + String(s.error || '').slice(0, 200)); }
    if (s.status === 'CANCELLED') { forgetJob(); throw new DOMException('cancelado', 'AbortError'); }
    return s;
  }

  async function hasRelay() {
    if (relay === null) {
      try {
        const res = await fetch(RELAY, { cache: 'no-store' });
        relay = res.ok && (await res.json()).relay === 'estudio-video';
      } catch { relay = false; }
    }
    return relay;
  }

  const explain = (status, body) => {
    const detail = typeof body?.detail === 'string' ? body.detail : typeof body?.error?.message === 'string' ? body.error.message : '';
    if (/balance|locked/i.test(detail)) return 'Sua conta fal está sem saldo.';
    if (status === 401 || status === 403) return 'A fal recusou a chave. Confira e cole de novo.';
    if (status === 422) return 'A fal não aceitou o pedido deste modelo. ' + detail.slice(0, 160);
    if (status === 429) return 'A fal pediu para esperar um pouco (limite de uso).';
    return `A fal respondeu com erro ${status}. ${detail.slice(0, 160)}`.trim();
  };

  async function call(op, { model, input, url } = {}, signal) {
    if (!key) throw new Error('Cole a chave da fal primeiro.');
    let res;
    try {
      if (await hasRelay()) {
        res = await fetch(RELAY, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-fal-key': key }, body: JSON.stringify({ op, model, input, url }) });
      } else {
        const headers = { Authorization: 'Key ' + key };
        if (op === 'submit') res = await fetch('https://queue.fal.run/' + model, { method: 'POST', signal, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
        else if (op === 'price') res = await fetch('https://api.fal.ai/v1/models/pricing?endpoint_id=' + CLIP_MODELS.flatMap(m => [m.t2v, m.i2v]).map(encodeURIComponent).join(','), { signal, headers });
        else res = await fetch(url, { method: op === 'cancel' ? 'PUT' : 'GET', signal, headers });
      }
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Não consegui falar com a fal. Confira a internet.');
    }
    const body = await res.json().catch(() => null);
    if (!res.ok && !(op === 'cancel' && res.status === 400)) { const err = new Error(explain(res.status, body)); err.status = res.status; throw err; }
    return body || {};
  }

  /* free: lists prices, so it proves the key without generating anything */
  async function test() {
    const out = await call('price');
    state.prices = Object.fromEntries((out.prices || []).map(p => [p.endpoint_id, p]));
    return Object.keys(state.prices).length;
  }

  async function download(url) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.blob();
    } catch { /* the CDN may refuse the page: go through the relay */ }
    if (!(await hasRelay())) throw new Error('Não consegui baixar o clipe pronto.');
    const res = await fetch(RELAY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'file', url }) });
    if (!res.ok) throw new Error('Não consegui baixar o clipe pronto.');
    return res.blob();
  }

  const wait = (ms, signal) => new Promise((ok, no) => {
    const t = setTimeout(ok, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('parado', 'AbortError')); }, { once: true });
  });

  /* follows a job already paid for until the video is here; the job is kept so a reload can resume it */
  async function follow(onStatus, { every = 4000, limit = 900000 } = {}) {
    abort = new AbortController();
    const started = Date.now();
    const own = job.model === 'colab';
    if (own && job.base !== colab?.base) { forgetJob(); throw new Error('Esse pedido era de outro link do Colab e se perdeu.'); }
    if (own) limit = Math.max(limit, 2700000);   // the first run downloads the model
    for (;;) {
      const s = own ? await colabStatus(abort.signal) : await call('status', { url: job.status_url }, abort.signal);
      if (s.status === 'COMPLETED') break;
      const secs = Math.round((Date.now() - started) / 1000);
      if (own) onStatus(s.status === 'IN_QUEUE' ? `Na fila do seu Colab (${secs} s)` : `${s.fase || 'Gerando o vídeo'} (${secs} s)`);
      else onStatus(s.status === 'IN_QUEUE' ? `Na fila da fal${s.queue_position ? `, posição ${s.queue_position}` : ''} (${secs} s)` : `Gerando o vídeo (${secs} s)`);
      if (Date.now() - started > limit) throw new Error(`A geração passou de ${Math.round(limit / 60000)} minutos. Toque em Retomar mais tarde.`);
      await wait(every, abort.signal);
    }
    onStatus('Baixando o vídeo…');
    if (own) return keep(await colabCall('/video/' + job.id, { signal: abort.signal }));
    let out;
    try { out = await call('result', { url: job.response_url }, abort.signal); }
    catch (e) { if (e.status === 422 || e.status >= 500) forgetJob(); throw e; }
    if (!out.video?.url) { forgetJob(); throw new Error('A fal terminou sem devolver vídeo.'); }
    return keep(await download(out.video.url));
  }

  function keep(blob) {
    const name = `clipe-${job.model}-${new Date(job.at).toISOString().slice(0, 10)}.mp4`;
    state.file = new File([blob], name, { type: 'video/mp4' });
    forgetJob();
    return state.file;
  }

  const forgetJob = () => { job = null; write(JOB, null); };

  async function start(opts, onStatus, timing) {
    const model = clipModel(state.model);
    onStatus('Enviando o pedido…');
    if (model.own) {
      const sent = await colabCall('/submit', { body: model.input(opts) });
      job = { model: 'colab', id: sent.request_id, base: colab.base, at: Date.now() };
      write(JOB, job);
      return follow(onStatus, timing);
    }
    const out = await call('submit', { model: opts.image ? model.i2v : model.t2v, input: model.input(opts) });
    if (!out.status_url || !out.response_url) throw new Error('A fal não devolveu o acompanhamento do pedido.');
    job = { model: model.id, status_url: out.status_url, response_url: out.response_url, cancel_url: out.cancel_url, at: Date.now() };
    write(JOB, job);
    return follow(onStatus, timing);
  }

  async function cancel() {
    const current = job;
    abort?.abort();
    if (current?.model === 'colab') {
      await colabCall('/cancel/' + current.id, { body: {} });
      forgetJob();
      return 'Pedido cancelado no seu Colab.';
    }
    if (!current?.cancel_url) return '';
    const out = await call('cancel', { url: current.cancel_url });
    forgetJob();
    if (out.status === 'ALREADY_COMPLETED') return 'O clipe já tinha ficado pronto: a fal pode cobrar por ele.';
    return 'Pedido de cancelamento enviado. Se já estava gerando, a fal ainda pode cobrar.';
  }

  return {
    state, test, start, follow, cancel,
    get hasColab() { return !!colab; },
    get colabKeep() { return colabKeep; },
    setColab(link, keepIt) {
      const next = link ? parseColab(link) : colab;
      if (!next) return false;
      colab = next; colabKeep = keepIt;
      write(COLAB, keepIt ? { link: colab.link } : null);
      return true;
    },
    forgetColab() { colab = null; colabKeep = false; write(COLAB, null); },
    testColab: () => colabCall('/health'),
    get standalone() { return !window.claude?.use; },
    get hasKey() { return !!key; },
    get remember() { return remember; },
    get job() { return job; },
    setKey(k, keep) { key = k; remember = keep; write(STORE, keep && key ? { key } : null); },
    setKeep(keep) { remember = keep; write(STORE, keep && key ? { key } : null); },
    forget() { key = ''; remember = false; state.prices = {}; write(STORE, null); },
  };
})();

/* ---------- screen ---------- */
const clipOptions = () => {
  const c = Clips.state, m = clipModel(c.model);
  const seconds = m.durations.includes(c.seconds) ? c.seconds : m.durations[1] ?? m.durations[0];
  return { prompt: (c.prompt || S.prompt).trim(), seconds, sound: m.sound && c.sound };
};

function clipEstimate() {
  const c = Clips.state, m = clipModel(c.model), o = clipOptions(), r = m.rate(o);
  if (m.own) return 'Sem cobrança por clipe, só as unidades do seu Colab. O primeiro clipe baixa o modelo (cerca de 126 GB) e demora bem mais.';
  const live = Clips.state.prices[c.photo !== '' ? m.i2v : m.t2v];
  return `Estimativa: ${usd(clipCost(m, o))} (${usdRate(r.value)} por ${r.per === 'video' ? 'vídeo' : 'segundo'}, ${r.note}; preço de tabela de 01/01/2027).` +
    (live ? ` Preço base na sua conta: ${usdRate(live.unit_price)} por ${UNITS[live.unit] || live.unit}.` : '');
}

function clipCard() {
  if (!Clips.standalone) {
    return `<section class="card stack"><details><summary><b>Gerar clipe com IA (Wan, Kling, Seedance, MiniMax)</b></summary>
      <p class="muted" style="margin-top:10px">Dentro do Claude a página não tem acesso à internet. A geração de vídeo fica na versão própria do editor, aberta fora do Claude. Um clipe gerado lá pode ser enviado aqui no botão Vídeo.</p></details></section>`;
  }
  const c = Clips.state, m = clipModel(c.model), o = clipOptions(), photos = App.assets.photoNames;
  if (c.photo !== '' && Number(c.photo) >= photos.length) c.photo = '';
  const label = m.own ? 'Gerar clipe no meu Colab' : `Gerar clipe (cerca de ${usd(clipCost(m, o))})`;
  const modelPick = `<div><label class="f" for="f-clipmodel">Modelo</label><select id="f-clipmodel" data-clip="model">${CLIP_MODELS.map(x => `<option value="${x.id}" ${x.id === c.model ? 'selected' : ''}>${x.name} (${x.maker})</option>`).join('')}</select>
        <small class="muted">${esc(m.license)}</small></div>`;
  const access = m.own ? `<div><label class="f" for="f-colab">Link do Colab</label><input type="password" id="f-colab" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${Clips.hasColab ? 'link guardado (cole outro para trocar)' : 'https://….trycloudflare.com#…'}"></div>
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="f-colabkeep" ${Clips.colabKeep ? 'checked' : ''}><span class="muted">Lembrar neste aparelho</span></label>
      <div class="row"><button class="btn small" data-act="colabsave">Testar Colab</button>${Clips.hasColab ? '<button class="btn ghost small" data-act="colabforget">Apagar link do aparelho</button>' : ''}</div>`
    : `<div><label class="f" for="f-falkey">Chave da fal.ai</label><input type="password" id="f-falkey" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${Clips.hasKey ? 'chave guardada (cole outra para trocar)' : 'crie em fal.ai, em API Keys'}"></div>
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="f-falkeep" ${Clips.remember ? 'checked' : ''}><span class="muted">Lembrar neste aparelho</span></label>
      <div class="row"><button class="btn small" data-act="falsave">Usar esta chave</button>${Clips.hasKey ? '<button class="btn ghost small" data-act="faltest">Testar chave</button><button class="btn ghost small" data-act="falforget">Apagar chave do aparelho</button>' : ''}</div>`;
  return `<section class="card stack"><details ${c.busy || c.result || Clips.job ? 'open' : ''}><summary><b>Gerar clipe com IA</b> <span class="muted">${Clips.hasColab || Clips.hasKey ? 'ligado' : 'seu Colab, Wan, Kling, Seedance, MiniMax'}</span></summary>
    <div class="stack" style="margin-top:12px">
      ${modelPick}
      ${access}
      <div><label class="f" for="f-clipprompt">O que aparece no clipe</label><textarea id="f-clipprompt" data-clip="prompt" placeholder="Ex.: picolé de pistache girando devagar, fundo claro, luz de estúdio. Vazio usa o pedido acima.">${esc(c.prompt)}</textarea></div>
      <div class="row">${m.durations.map(d => `<button class="chip ${o.seconds === d ? 'on' : ''}" data-act="clipdur" data-v="${d}">${d} s</button>`).join('')}</div>
      ${photos.length ? `<div><label class="f" for="f-clipphoto">Começar de uma foto sua</label><select id="f-clipphoto" data-clip="photo"><option value="">Não, só o texto</option>${photos.map((n, i) => `<option value="${i}" ${String(i) === c.photo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>` : '<p class="muted">Para animar uma foto sua, envie em Fotos acima.</p>'}
      ${m.sound ? `<label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="sound" ${c.sound ? 'checked' : ''}><span class="muted">Com som gerado pelo modelo</span></label>` : ''}
      <label class="row" style="flex-wrap:nowrap"><input type="checkbox" data-clip="auto" ${c.auto ? 'checked' : ''}><span class="muted">Quando ficar pronto, editar com o pedido acima</span></label>
      <p class="muted" id="clipcost">${esc(clipEstimate())}</p>
      <div class="row">${c.busy ? '<button class="btn ghost small" data-act="clipcancel">Cancelar geração</button>' : `<button class="btn small" data-act="clipgo">${label}</button>`}
        ${Clips.job && !c.busy ? '<button class="btn ghost small" data-act="clipresume">Retomar clipe em andamento</button>' : ''}
        ${c.file && !c.busy ? '<button class="btn ghost small" data-act="clipsave">Baixar o clipe gerado</button>' : ''}</div>
      <p class="note" id="clipstatus" role="status" ${c.status || c.result ? '' : 'hidden'}>${esc(c.status || c.result)}</p>
      <span class="ok" id="clipmsg"></span>
      <p class="muted">${m.own ? 'O vídeo vai do seu Colab direto para este aparelho, por um endereço temporário protegido por senha.</p>' : ''}
      <p class="muted" ${m.own ? 'hidden' : ''}>Cada clipe é cobrado na sua conta fal. Os modelos do GitHub precisam de placa de vídeo forte, por isso rodam no serviço e não dentro da página. A chave passa pelo servidor desta página só para chegar à fal, sem ser guardada nem registrada.</p>
    </div></details></section>`;
}

/* the model takes a photo as the first frame, sent small enough for the request */
function photoDataUrl(img, max = 1280) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

async function runClip(resume, timing) {
  const c = Clips.state;
  if (c.busy) return;
  const o = clipOptions();
  if (!resume) {
    if (clipModel(c.model).own) { if (!Clips.hasColab) return toast('Cole o link do Colab e toque em Testar Colab.'); }
    else if (!Clips.hasKey) return toast('Cole a chave da fal primeiro.');
    if (!o.prompt) return toast('Descreva o que aparece no clipe.');
    if (c.photo !== '') o.image = photoDataUrl(App.assets.photos[Number(c.photo)]);
  }
  c.busy = true; c.status = resume ? 'Retomando…' : 'Enviando o pedido…'; c.result = ''; c.file = null;
  render();
  const onStatus = text => { c.status = text; const el = $('#clipstatus'); if (el) { el.hidden = false; el.textContent = text; } };
  try {
    const file = resume ? await Clips.follow(onStatus, timing) : await Clips.start(o, onStatus, timing);
    c.busy = false; c.status = '';
    c.result = '✓ Clipe pronto e aberto como o vídeo do projeto.';
    App.p.spec = null;
    await loadFile('video', [file]);
    if (c.auto && App.assets.video) {
      if (!S.prompt.trim()) S.prompt = o.prompt;
      App.view = 'studio';
      await create();
    }
  } catch (e) {
    c.busy = false; c.status = '';
    if (e.name !== 'AbortError') c.result = '✗ ' + e.message;
  }
  render();
}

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
  clipdur: b => { Clips.state.seconds = Number(b.dataset.v); render(); },
  clipgo: () => runClip(false),
  clipresume: () => runClip(true),
  clipcancel: async () => {
    const c = Clips.state;
    try { c.result = await Clips.cancel(); } catch (e) { c.result = '✗ ' + e.message; }
    render();
  },
  clipsave: () => saveFile(Clips.state.file, Clips.state.file.name, $('#clipmsg')),
});

document.addEventListener('input', e => {
  if (e.target.dataset.clip === 'prompt') Clips.state.prompt = e.target.value;
});
document.addEventListener('change', e => {
  const t = e.target, name = t.dataset.clip;
  if (!name || name === 'prompt') return;
  Clips.state[name] = t.type === 'checkbox' ? t.checked : t.value;
  render();
});
