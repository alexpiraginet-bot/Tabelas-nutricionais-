/* Gerar clipe: modelos de vídeo chineses pela fila da fal.ai, só na versão própria do editor.
   A chave é digitada por quem usa, fica na memória e só vai para o aparelho se ela pedir. Na página
   hospedada o pedido passa pelo relay /api/estudio-video (a fal pede que o navegador não fale direto).
   Esquemas e preços de tabela lidos das páginas de cada modelo na fal.ai em 01/01/2027. */
'use strict';

const CLIP_MODELS = [
  {
    id: 'colab', name: 'Wan 2.2 no meu Colab', maker: 'sua GPU', license: 'Apache-2.0, roda na sua GPU pelo caderno do Colab', own: true,
    t2v: 'colab', i2v: 'colab', durations: [3, 5], sound: false, formats: ['9:16', '4:5', '1:1', '16:9'],
    rate: () => ({ value: 0, per: 'video', note: '' }),
    input: o => ({ prompt: o.prompt, seconds: o.seconds, format: o.format, resolution: o.resolution, ...(o.image ? { image: o.image } : {}), ...(o.references?.length ? { references: o.references } : {}) }),
  },
  {
    id: 'wan30', name: 'Wan 3.0', maker: 'Alibaba', license: 'API paga, pesos fechados',
    t2v: 'alibaba/wan-3.0/text-to-video', i2v: 'alibaba/wan-3.0/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: () => ({ value: 0.10, per: 'second', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: o.format, duration: o.seconds, audio: o.sound, ...(o.image ? { start_image_url: o.image } : {}) }),
  },
  {
    id: 'wan22', name: 'Wan 2.2 5B', maker: 'Alibaba', license: 'Apache-2.0, código e pesos no GitHub',
    t2v: 'fal-ai/wan/v2.2-5b/text-to-video', i2v: 'fal-ai/wan/v2.2-5b/image-to-video', durations: [3, 5, 6], sound: false,
    rate: () => ({ value: 0.15, per: 'video', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: o.format, frames_per_second: 24, num_frames: Math.min(161, o.seconds * 24 + 1), enable_safety_checker: true, ...(o.image ? { image_url: o.image } : {}) }),
  },
  {
    id: 'kling3', name: 'Kling 3.0 Standard', maker: 'Kuaishou', license: 'API paga, pesos fechados',
    t2v: 'fal-ai/kling-video/v3/standard/text-to-video', i2v: 'fal-ai/kling-video/v3/standard/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: o => ({ value: o.sound ? 0.126 : 0.084, per: 'second', note: o.sound ? 'com som' : 'sem som' }),
    input: o => ({ prompt: o.prompt, duration: String(o.seconds), generate_audio: o.sound, ...(o.image ? { start_image_url: o.image } : { aspect_ratio: o.format }) }),
  },
  {
    id: 'seedance2', name: 'Seedance 2.0 Fast', maker: 'ByteDance', license: 'API paga, pesos fechados',
    t2v: 'bytedance/seedance-2.0/fast/text-to-video', i2v: 'bytedance/seedance-2.0/fast/image-to-video', durations: [5, 8, 10, 15], sound: true,
    rate: () => ({ value: 0.2419, per: 'second', note: '720p' }),
    input: o => ({ prompt: o.prompt, resolution: '720p', aspect_ratio: o.format, duration: String(o.seconds), generate_audio: o.sound, ...(o.image ? { image_url: o.image } : {}) }),
  },
  {
    id: 'h3', name: 'MiniMax H3', maker: 'MiniMax', license: 'pesos abertos, licença MiniMax H3 Community',
    t2v: 'minimax/h3/text-to-video', i2v: 'minimax/h3/image-to-video', durations: [5, 8, 10, 15], sound: false,
    rate: () => ({ value: 0.06, per: 'second', note: '768p, sempre com som' }),
    input: o => ({ prompt: o.prompt, duration: o.seconds, resolution: '768P', ...(o.image ? { image_url: o.image } : { aspect_ratio: o.format }) }),
  },
];

const clipModel = id => CLIP_MODELS.find(m => m.id === id) || CLIP_MODELS[1];
const FAL_FORMATS = ['9:16', '1:1', '16:9'];
const clipCost = (model, opts) => { const r = model.rate(opts); return r.per === 'video' ? r.value : r.value * opts.seconds; };
const usd = v => 'US$ ' + nf(v, 2);
const usdRate = v => 'US$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const UNITS = { second: 'segundo', seconds: 'segundo', video: 'vídeo', videos: 'vídeo' };

const Clips = (() => {
  const RELAY = '/api/estudio-video';
  const STORE = 'editor.fal', JOB = 'editor.fal.job', COLAB = 'editor.colab';
  const state = { model: 'wan30', seconds: 5, prompt: '', sound: false, auto: true, busy: false, status: '', result: '', prices: {},
    format: '9:16', resolution: '720p', camera: '', refs: [], firstFrame: false, scenes: [], chain: true, enhancer: 'gpt', enhancing: '', gallery: [], colab: null };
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
    const file = new File([blob], name, { type: 'video/mp4' });
    forgetJob();
    return file;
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
    forgetColab() { colab = null; colabKeep = false; state.colab = null; write(COLAB, null); },
    /* what the notebook that is running can do: the first version answers without a version */
    async testColab() {
      const h = await colabCall('/health');
      state.colab = { gpu: h.gpu || '', features: h.features || [] };
      return h;
    },
    can: feature => !!state.colab?.features.includes(feature),
    /* prompt improvement by the open model next to the GPU; it is a job because the first one downloads it */
    async enhance(instruction, images, onStatus, signal) {
      const sent = await colabCall('/enhance', { body: { instruction, images }, signal });
      const started = Date.now();
      for (;;) {
        const s = await colabCall('/status/' + sent.request_id, { signal });
        if (s.status === 'COMPLETED') return s.texto || '';
        if (s.status === 'ERROR' || s.status === 'CANCELLED') throw new Error('A IA do Colab não conseguiu: ' + String(s.error || '').slice(0, 200));
        const secs = Math.round((Date.now() - started) / 1000);
        onStatus(s.status === 'IN_QUEUE' ? `Esperando o clipe atual no Colab (${secs} s)` : `${s.fase || 'Pensando'} (${secs} s)`);
        if (Date.now() - started > 1200000) throw new Error('A IA do Colab demorou demais.');
        await wait(2500, signal || new AbortController().signal);
      }
    },
    get standalone() { return !window.claude?.use; },
    get hasKey() { return !!key; },
    get remember() { return remember; },
    get job() { return job; },
    setKey(k, keep) { key = k; remember = keep; write(STORE, keep && key ? { key } : null); },
    setKeep(keep) { remember = keep; write(STORE, keep && key ? { key } : null); },
    forget() { key = ''; remember = false; state.prices = {}; write(STORE, null); },
  };
})();
