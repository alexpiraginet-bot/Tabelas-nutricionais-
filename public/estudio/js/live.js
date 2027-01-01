/* Editing while you watch: changes arrive one by one and the preview moves to each of them.
   Also the microphone: recording a voice-over and talking to the editor. */
'use strict';

const blankScene = () => ({ type: 'text', dur: 2.6, title: '', text: '', items: [], value: '', left: '', right: '', photo: -1 });

/* One change to the current edit. Unknown keys are ignored by sanitizeSpec. */
function applyPatch(spec, patch) {
  const s = structuredClone(spec);
  const p = patch && typeof patch === 'object' ? patch : {};
  const list = s.mode === 'scratch' ? s.scenes : s.overlays;
  for (const k of ['title', 'handle', 'captionStyle', 'cuts', 'speed', 'punch', 'transition', 'mood', 'sfx', 'voiceFx', 'styles', 'faceY', 'scenes', 'overlays']) {
    if (p[k] !== undefined) s[k] = p[k];
  }
  if (p.colors) s.colors = { ...s.colors, ...p.colors };
  if (p.cta) s.cta = { ...s.cta, ...p.cta };
  let touched = null;
  const at = v => (Number.isInteger(v) && v >= 0 && v < list.length ? v : null);
  if (p.scene && at(p.scene.i) !== null && s.mode === 'scratch') { Object.assign(list[p.scene.i], p.scene); touched = p.scene.i; }
  if (p.overlay && at(p.overlay.i) !== null && s.mode === 'footage') { Object.assign(list[p.overlay.i], p.overlay); touched = p.overlay.i; }
  if (p.add_scene && s.mode === 'scratch') {
    const where = Number.isInteger(p.add_scene.after) ? clamp(p.add_scene.after + 1, 0, list.length) : Math.max(0, list.length - 1);
    list.splice(where, 0, { ...blankScene(), ...p.add_scene });
    touched = where;
  }
  if (p.add_overlay && s.mode === 'footage') { list.push({ at: 0.5, dur: 2.5, kind: 'keyword', text: '', value: '', items: [], ...p.add_overlay }); touched = list.length - 1; }
  if (at(p.remove_scene) !== null && s.mode === 'scratch') list.splice(p.remove_scene, 1);
  if (at(p.remove_overlay) !== null && s.mode === 'footage') list.splice(p.remove_overlay, 1);
  return { spec: sanitizeSpec(s, { mode: spec.mode }), touched };
}

const PATCH_HELP = 'Chaves permitidas em "change": title, handle, colors{bg,ink,accent}, captionStyle (karaoke|giant|box), cuts (off|soft|medium|hard), speed (1 a 1.25), punch, transition, mood (none|animado|intenso|elegante|calmo), sfx, voiceFx, cta{type,word,text}. '
  + 'Cenas (vídeo criado do zero): scene{i,...campos}, add_scene{after,type,title,text,items,value,left,right,photo,dur}, remove_scene (índice). '
  + 'Elementos (vídeo gravado): overlay{i,...campos}, add_overlay{at,dur,kind,text,value,items}, remove_overlay (índice).';

function refinePrompt(p, spec, text, context) {
  return [
    'Você é o editor de um vídeo vertical. Mude a edição atual conforme o pedido, em passos pequenos, para a pessoa ver cada um acontecendo.',
    'Regras das habilidades ligadas:', skillRules(p),
    'Responda com uma linha por passo, cada linha um objeto JSON completo, sem nenhum outro texto: {"say":"o que está mudando, em até 10 palavras","change":{...}}',
    PATCH_HELP,
    'Se o pedido não couber nessas chaves, responda uma única linha com "change" vazio e explique em "say".',
    context ? 'Contexto: ' + context : '',
    'Edição atual: ' + JSON.stringify({ ...spec, notes: undefined }),
    'Pedido: ' + JSON.stringify(text),
  ].filter(Boolean).join('\n');
}

/* feeds complete lines of a growing answer to onStep, once each */
function lineReader(onStep) {
  let used = 0;
  const read = line => {
    const t = line.trim().replace(/^```\w*|```$/g, '').replace(/,$/, '');
    if (!t.startsWith('{')) return;
    try { onStep(JSON.parse(t)); } catch { /* half a line or prose */ }
  };
  return {
    push(text) {
      let nl;
      while ((nl = text.indexOf('\n', used)) >= 0) { read(text.slice(used, nl)); used = nl + 1; }
    },
    end(text) { this.push(text); read(text.slice(used)); used = text.length; },
  };
}

/* ---------- microphone ---------- */
const Mic = (() => {
  let stream = null, rec = null, chunks = [];
  const stopTracks = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
  const open = async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('unavailable'), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    return stream;
  };
  return {
    get recording() { return rec?.state === 'recording'; },
    async start() {
      await open();
      chunks = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.start();
    },
    async stop() {
      if (!rec) return null;
      const done = new Promise(ok => { rec.onstop = ok; });
      rec.stop();
      await done;
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      rec = null;
      stopTracks();
      return blob;
    },
    cancel() { try { rec?.stop(); } catch { /* not recording */ } rec = null; stopTracks(); },
    open, close: stopTracks,
    failure: e => (e?.name === 'NotFoundError' ? 'Não achei microfone neste aparelho.'
      : window.claude?.use ? 'O microfone não respondeu. Se você acabou de permitir, a página recarregou: toque em gravar de novo. No app do Claude no celular não há microfone: grave no app de voz e envie o arquivo.'
        : 'O microfone não está disponível aqui. Grave no app de voz do celular e envie o arquivo.'),
  };
})();

/* ---------- talking to the editor (own version only): GPT realtime over a WebSocket ---------- */
const Voice = (() => {
  let ws = null, ac = null, node = null, source = null, playAt = 0, handlers = null;
  const playing = new Set();

  const stop = () => {
    const h = handlers;
    handlers = null;
    try { node?.disconnect(); source?.disconnect(); } catch { /* gone */ }
    playing.forEach(s => { try { s.stop(); } catch { /* ended */ } });
    playing.clear();
    Mic.close();
    try { ws?.close(); } catch { /* closed */ }
    try { ac?.close(); } catch { /* closed */ }
    ws = ac = node = source = null;
    h?.onEnd?.();
  };

  const b64 = floats => {
    let bin = '';
    for (const f of floats) { const v = Math.round(clamp(f, -1, 1) * 32767); bin += String.fromCharCode(v & 255, (v >> 8) & 255); }
    return btoa(bin);
  };

  const play = samples => {
    if (!ac) return;
    const buf = ac.createBuffer(1, samples.length, 24000);
    buf.getChannelData(0).set(samples);
    const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
    playAt = Math.max(playAt, ac.currentTime + 0.05);
    src.start(playAt);
    playAt += buf.duration;
    playing.add(src);
    src.onended = () => playing.delete(src);
  };

  async function start({ instructions, onEdit, onStatus, onSay, onEnd, onError }) {
    stop();
    handlers = { onEnd };
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      await ac.resume();
      const stream = await Mic.open();
      ws = GPT.socket(GPT.models.live);
      const socket = ws;
      const send = m => { if (socket.readyState === 1) socket.send(JSON.stringify(m)); };
      socket.onopen = () => {
        send({ type: 'session.update', session: {
          type: 'realtime', output_modalities: ['audio'], instructions: instructions(),
          audio: { input: { format: { type: 'audio/pcm', rate: 24000 }, turn_detection: { type: 'server_vad' } }, output: { format: { type: 'audio/pcm', rate: 24000 }, voice: 'marin' } },
          tools: [{ type: 'function', name: 'editar_video', description: 'Muda a edição do vídeo. ' + PATCH_HELP,
            parameters: { type: 'object', properties: { say: { type: 'string', description: 'o que está mudando, curto' }, change: { type: 'object' } }, required: ['change'] } }],
          tool_choice: 'auto',
        } });
        source = ac.createMediaStreamSource(stream);
        node = ac.createScriptProcessor(4096, 1, 1);
        const ratio = ac.sampleRate / 24000;
        node.onaudioprocess = e => {
          const input = e.inputBuffer.getChannelData(0), out = new Float32Array(Math.floor(input.length / ratio));
          for (let i = 0; i < out.length; i++) out[i] = input[Math.floor(i * ratio)];
          send({ type: 'input_audio_buffer.append', audio: b64(out) });
        };
        source.connect(node);
        node.connect(ac.destination);
        onStatus?.('Ouvindo. Diga o que mudar.');
      };
      socket.onmessage = ev => {
        const m = JSON.parse(ev.data);
        if (m.type === 'response.output_audio.delta') play(GPT.pcmFromBase64(m.delta));
        else if (m.type === 'response.output_audio_transcript.done') onSay?.(m.transcript);
        else if (m.type === 'input_audio_buffer.speech_started') { playing.forEach(s => { try { s.stop(); } catch { /* ended */ } }); playing.clear(); playAt = 0; }
        else if (m.type === 'response.done') {
          const calls = (m.response?.output || []).filter(o => o.type === 'function_call' && o.name === 'editar_video');
          if (!calls.length) return;
          calls.forEach(c => {
            let result;
            try { result = onEdit(JSON.parse(c.arguments)); } catch { result = { ok: false, erro: 'argumentos inválidos' }; }
            send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(result) } });
          });
          send({ type: 'response.create' });
        } else if (m.type === 'error') onError?.(GPT.explain(0, m.error?.code));
      };
      socket.onerror = () => onError?.('A conversa por voz caiu. Confira a chave e o modelo em Ajustes do GPT.');
      socket.onclose = () => { if (ws === socket) stop(); };
    } catch (e) {
      stop();
      onError?.(e.name === 'NotAllowedError' || e.name === 'NotFoundError' ? Mic.failure(e) : e.message);
    }
  }

  return { start, stop, get on() { return !!handlers; } };
})();
