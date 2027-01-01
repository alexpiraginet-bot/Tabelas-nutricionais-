/* OpenAI, only in the page's own version (outside claude.ai, where the network is open).
   The key is typed by the viewer, kept in memory, and saved on this device only if they ask. It is
   sent to api.openai.com and nowhere else: never to a project, a database or a log. */
'use strict';

const GPT = (() => {
  const API = 'https://api.openai.com/v1';
  const STORE = 'editor.openai';
  const standalone = !window.claude?.use;
  const DEFAULTS = { text: 'gpt-6.2-sol', image: 'gpt-image-2.6-flare', live: 'gpt-realtime-2.1', narrate: 'gpt-realtime-2.1-mini', stt: 'whisper-1' };
  let key = '', remember = false, models = { ...DEFAULTS };

  if (standalone) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (saved) { key = saved.key || ''; remember = !!key; models = { ...DEFAULTS, ...saved.models }; }
    } catch { /* storage blocked: memory only */ }
  }

  const persist = () => {
    try {
      if (remember && key) localStorage.setItem(STORE, JSON.stringify({ key, models }));
      else localStorage.removeItem(STORE);
    } catch { /* memory only */ }
  };

  const explain = (status, code) => {
    if (status === 401) return 'A OpenAI recusou a chave. Confira e cole de novo.';
    if (status === 429) return code === 'insufficient_quota' ? 'Sua conta OpenAI está sem saldo.' : 'A OpenAI pediu para esperar um pouco (limite de uso).';
    if (status === 404 || code === 'model_not_found') return 'Esse modelo não existe na sua conta. Troque o nome em Ajustes do GPT.';
    if (status === 403) return 'Sua chave não tem permissão para isso.';
    return `A OpenAI respondeu com erro ${status || ''}.`.trim();
  };

  async function call(path, { json, form, signal }) {
    if (!key) throw new Error('Cole a chave da OpenAI primeiro.');
    let res;
    try {
      res = await fetch(API + path, {
        method: 'POST', signal,
        headers: { Authorization: 'Bearer ' + key, ...(json ? { 'Content-Type': 'application/json' } : {}) },
        body: json ? JSON.stringify(json) : form,
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Não consegui falar com a OpenAI. Confira a internet.');
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const err = new Error(explain(res.status, body?.error?.code));
      err.status = res.status;
      throw err;
    }
    return res;
  }

  const readDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });

  const messages = async (prompt, sheet, images = []) => {
    const urls = [...(sheet ? [await readDataURL(sheet)] : []), ...images];
    return [{ role: 'user', content: urls.length ? [{ type: 'text', text: prompt }, ...urls.map(url => ({ type: 'image_url', image_url: { url } }))] : prompt }];
  };

  async function json(prompt, { sheet, images, signal } = {}) {
    const res = await call('/chat/completions', { json: { model: models.text, messages: await messages(prompt, sheet, images), response_format: { type: 'json_object' } }, signal });
    const out = await res.json();
    return JSON.parse(out.choices?.[0]?.message?.content || '{}');
  }

  /* calls onText with the whole answer so far, as it is written */
  async function stream(prompt, { onText, signal } = {}) {
    const res = await call('/chat/completions', { json: { model: models.text, messages: await messages(prompt), stream: true }, signal });
    const reader = res.body.getReader(), dec = new TextDecoder();
    let pending = '', text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += dec.decode(value, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
        try { text += JSON.parse(line.slice(5)).choices?.[0]?.delta?.content || ''; } catch { continue; }
        onText?.(text);
      }
    }
    return text;
  }

  async function image(prompt, { signal } = {}) {
    const res = await call('/images/generations', { json: { model: models.image, prompt, size: '1024x1536', quality: 'medium', output_format: 'jpeg' }, signal });
    const out = await res.json();
    const b64 = out.data?.[0]?.b64_json;
    if (!b64) throw new Error('A OpenAI não devolveu imagem.');
    const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
    return new Blob([bytes], { type: 'image/jpeg' });
  }

  /* the cheapest check there is: listing models costs nothing and proves the key works */
  async function test({ signal } = {}) {
    if (!key) throw new Error('Cole a chave primeiro.');
    let res;
    try { res = await fetch(API + '/models', { headers: { Authorization: 'Bearer ' + key }, signal }); }
    catch { throw new Error('Não consegui falar com a OpenAI. Confira a internet.'); }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(`${explain(res.status, body?.error?.code)} (código ${res.status}${body?.error?.code ? ', ' + String(body.error.code).slice(0, 40) : ''})`);
    }
    const ids = new Set(((await res.json()).data || []).map(m => m.id));
    return { count: ids.size, missing: Object.entries(models).filter(([, id]) => ids.size && !ids.has(id)).map(([, id]) => id) };
  }

  function socket(model) {
    if (!key) throw new Error('Cole a chave da OpenAI primeiro.');
    // the documented way for a browser holding the viewer's own key
    return new WebSocket(`wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`, ['realtime', 'openai-insecure-api-key.' + key]);
  }

  const pcmFromBase64 = b64 => {
    const bin = atob(b64), out = new Float32Array(bin.length / 2);
    for (let i = 0; i < out.length; i++) {
      let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
      if (v >= 32768) v -= 65536;
      out[i] = v / 32768;
    }
    return out;
  };

  /* Reads a script aloud through the Realtime API and returns the audio. */
  function narrate(text, { voice = 'marin', style = '', signal } = {}) {
    return new Promise((resolve, reject) => {
      let ws;
      try { ws = socket(models.narrate); } catch (e) { return reject(e); }
      const parts = [];
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { ws.close(); } catch { /* already closed */ }
        if (err) return reject(err);
        const n = parts.reduce((a, p) => a + p.length, 0);
        if (!n) return reject(new Error('A OpenAI não devolveu áudio.'));
        const all = new Float32Array(n);
        parts.reduce((off, p) => { all.set(p, off); return off + p.length; }, 0);
        resolve({ channels: [all], sampleRate: 24000 });
      };
      const timer = setTimeout(() => finish(new Error('A narração demorou demais.')), 120000);
      signal?.addEventListener('abort', () => finish(Object.assign(new Error('cancelado'), { name: 'AbortError' })));
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'session.update', session: { type: 'realtime', output_modalities: ['audio'], audio: { output: { format: { type: 'audio/pcm', rate: 24000 }, voice } },
          instructions: 'Você é um locutor. Leia em voz alta exatamente o texto recebido, em português do Brasil, sem acrescentar, cortar ou comentar nada. ' + style } }));
        ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }));
        ws.send(JSON.stringify({ type: 'response.create' }));
      };
      ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        if (m.type === 'response.output_audio.delta') parts.push(pcmFromBase64(m.delta));
        else if (m.type === 'response.done') finish(m.response?.status === 'completed' ? null : new Error('A narração não terminou.'));
        else if (m.type === 'error') finish(new Error(explain(0, m.error?.code)));
      };
      ws.onerror = () => finish(new Error('A conexão de voz falhou. Confira a chave e o modelo em Ajustes do GPT.'));
      ws.onclose = () => finish(parts.length ? null : new Error('A OpenAI fechou a conexão de voz. Confira a chave e o modelo.'));
    });
  }

  function wav(channels, rate, outRate = 16000) {
    const src = channels[0], other = channels[1] || src;
    const n = Math.floor(src.length * outRate / rate);
    const buf = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, s) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true);
    buf.setUint16(20, 1, true); buf.setUint16(22, 1, true); buf.setUint32(24, outRate, true);
    buf.setUint32(28, outRate * 2, true); buf.setUint16(32, 2, true); buf.setUint16(34, 16, true); str(36, 'data'); buf.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i * rate / outRate);
      buf.setInt16(44 + i * 2, clamp((src[k] + other[k]) / 2, -1, 1) * 32767, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  /* Words with times when the model gives them; otherwise plain text to be aligned to the speech. */
  async function transcribe(audio, { signal } = {}) {
    const file = wav(audio.channels, audio.sampleRate);
    if (file.size > 25e6) throw new Error('Áudio longo demais para transcrever de uma vez (limite de 25 MB).');
    const form = (model, timed) => {
      const f = new FormData();
      f.append('file', file, 'fala.wav');
      f.append('model', model);
      f.append('language', 'pt');
      if (timed) { f.append('response_format', 'verbose_json'); f.append('timestamp_granularities[]', 'word'); }
      return f;
    };
    if (models.stt === 'whisper-1') {
      try {
        const out = await (await call('/audio/transcriptions', { form: form('whisper-1', true), signal })).json();
        const words = (out.words || []).map(w => ({ t: String(w.word).trim(), s: w.start, e: w.end })).filter(w => w.t);
        if (words.length) return { words: markKeywords(words), text: out.text || '' };
        return { words: [], text: out.text || '' };
      } catch (e) { if (e.status !== 404 && e.status !== 400) throw e; }
    }
    const out = await (await call('/audio/transcriptions', { form: form(models.stt === 'whisper-1' ? 'gpt-transcribe' : models.stt, false), signal })).json();
    return { words: [], text: out.text || '' };
  }

  return {
    standalone, DEFAULTS,
    get ready() { return standalone && !!key; },
    get hasKey() { return !!key; },
    get remember() { return remember; },
    get models() { return models; },
    setKey(k, keep) { key = String(k || '').trim(); remember = !!keep; persist(); },
    setModel(name, value) { if (name in DEFAULTS) { models[name] = String(value || '').trim() || DEFAULTS[name]; persist(); } },
    setKeep(keep) { remember = !!keep; persist(); },
    forget() { key = ''; remember = false; persist(); },
    json, stream, image, narrate, transcribe, socket, pcmFromBase64, explain, test,
  };
})();
