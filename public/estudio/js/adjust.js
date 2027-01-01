/* Adjustments: turn "troca a cor da legenda" into edit operations on a time range. */
'use strict';

const OP_TYPES = {
  captionColor: v => `Cor da legenda: ${Object.keys(NAMED_COLORS).find(k => NAMED_COLORS[k].toLowerCase() === String(v).toLowerCase()) || v}`,
  captionStyle: v => `Legenda: ${CAPTION_STYLES.find(c => c.id === v)?.short}`,
  captionSize: v => (v > 1 ? 'Legenda maior' : 'Legenda menor'),
  captionPosition: v => `Legenda ${{ top: 'no topo', middle: 'no meio', bottom: 'embaixo' }[v]}`,
  captionText: v => `Texto da legenda: “${v}”`,
  hideCaptions: () => 'Sem legenda',
  layout: v => `Enquadramento: ${{ full: 'tela cheia', card: 'cartão', stage: 'cartão menor', split: 'tela dividida' }[v]}`,
  zoom: v => (v > 1 ? `Zoom ${nf(v, 2)}x` : 'Sem zoom'),
  filter: v => `Filtro: ${{ bw: 'preto e branco', warm: 'quente', contrast: 'contraste', none: 'nenhum' }[v]}`,
  overlayText: v => `Texto na tela: “${v}”`,
  element: v => `Cartão: “${v}”`,
  volume: v => (v === 0 ? 'Sem som' : v > 1 ? 'Voz mais alta' : 'Voz mais baixa'),
  sfx: v => (v === 'whoosh' ? 'Efeito de transição' : 'Efeito de clique'),
  cut: () => 'Trecho cortado',
};

function validOp(o) {
  if (!o || !OP_TYPES[o.type]) return null;
  const v = o.value;
  const oneOf = (...list) => (list.includes(v) ? v : undefined);
  const value = {
    captionColor: () => (NAMED_COLORS[v] || (/^#[0-9a-f]{6}$/i.test(v) ? v : undefined)),
    captionStyle: () => oneOf('karaoke', 'giant', 'box'),
    captionSize: () => (Number(v) > 0 ? clamp(Number(v), 0.6, 1.6) : undefined),
    captionPosition: () => oneOf('top', 'middle', 'bottom'),
    captionText: () => (v ? String(v).slice(0, 120) : undefined),
    hideCaptions: () => true,
    layout: () => oneOf('full', 'card', 'stage', 'split'),
    zoom: () => (Number(v) > 0 ? clamp(Number(v), 1, 1.8) : undefined),
    filter: () => oneOf('bw', 'warm', 'contrast', 'none'),
    overlayText: () => (v ? String(v).slice(0, 40) : undefined),
    element: () => (v ? String(v).slice(0, 30) : undefined),
    volume: () => (Number.isFinite(Number(v)) ? clamp(Number(v), 0, 2) : undefined),
    sfx: () => oneOf('whoosh', 'pop'),
    cut: () => true,
  }[o.type]();
  return value === undefined ? null : { type: o.type, value };
}

/* Offline reading of common requests in Portuguese. */
function parseRequest(text, currentColor) {
  const raw = String(text).trim();
  const t = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ops = [];
  const add = (type, value) => { const o = validOp({ type, value }); if (o) ops.push(o); };
  const color = Object.keys(NAMED_COLORS).find(k => new RegExp(`\\b${k}\\b`).test(t));
  const quoted = raw.match(/["“'‘]([^"”'’]+)["”'’]/)?.[1];
  const caption = /legenda/.test(t);

  if (/\b(corta|cortar|remove|remover|tira|tirar|apaga|apagar|exclui)\b.*\b(trecho|parte|pedaco|isso)\b/.test(t)) add('cut', true);
  else if (/(sem|tira|tirar|remove|remover|esconde|apaga).{0,12}legenda/.test(t)) add('hideCaptions', true);

  if (/\bcor\b/.test(t) && !/filtro/.test(t) || (caption && color)) {
    const order = ['amarelo', 'azul', 'verde', 'rosa', 'laranja'];
    const next = order.find(k => NAMED_COLORS[k].toLowerCase() !== String(currentColor).toLowerCase());
    add('captionColor', color || next);
  }
  if (/karaoke/.test(t)) add('captionStyle', 'karaoke');
  if (/gigante/.test(t)) add('captionStyle', 'giant');
  if (/caixa/.test(t)) add('captionStyle', 'box');
  if (caption && /(maior|aumenta|grande)/.test(t)) add('captionSize', 1.3);
  if (caption && /(menor|diminui|pequen)/.test(t)) add('captionSize', 0.78);
  if (caption && /(topo|em cima|acima|sobe)/.test(t)) add('captionPosition', 'top');
  if (caption && /(meio|centro)/.test(t)) add('captionPosition', 'middle');
  if (caption && /(embaixo|abaixo|baixo|desce|rodape)/.test(t)) add('captionPosition', 'bottom');
  if (caption && quoted && /(escrev|texto|troca|muda|corrig)/.test(t)) add('captionText', quoted);

  if (/tela cheia/.test(t)) add('layout', 'full');
  else if (/tela dividida|divide a tela/.test(t)) add('layout', 'split');
  else if (/cartao|moldura/.test(t) && !quoted) add('layout', 'card');
  if (/zoom|aproxima/.test(t)) add('zoom', /(sem|tira|remove).{0,8}zoom/.test(t) ? 1 : 1.35);
  if (/preto e branco|p&b|\bpb\b/.test(t)) add('filter', 'bw');
  else if (/quente|esquenta/.test(t)) add('filter', 'warm');
  else if (/contraste/.test(t)) add('filter', 'contrast');
  if (quoted && !caption) add(/cartao|aviso|notifica/.test(t) ? 'element' : 'overlayText', quoted);
  if (/(sem som|muta|silencia|tira o (som|audio))/.test(t)) add('volume', 0);
  else if (/(mais alto|aumenta o (som|audio|volume))/.test(t)) add('volume', 1.5);
  else if (/(mais baixo|abaixa o (som|audio|volume)|diminui o (som|audio|volume))/.test(t)) add('volume', 0.5);
  if (/efeito.*(transicao|whoosh)|whoosh/.test(t)) add('sfx', 'whoosh');
  if (/\bpop\b|efeito.*clique/.test(t)) add('sfx', 'pop');
  return ops;
}

async function claudeOps(sample, text, context) {
  const prompt = [
    'Você converte um pedido de ajuste de vídeo em operações de edição. Responda só com JSON no formato {"ops":[{"type":...,"value":...}],"nota":"frase curta em português sobre o que vai mudar ou o que não dá para fazer"}.',
    'Operações possíveis (use apenas estas):',
    'captionColor (value: cor #RRGGBB), captionStyle ("karaoke"|"giant"|"box"), captionSize (0.6 a 1.6), captionPosition ("top"|"middle"|"bottom"), captionText (texto que substitui a legenda do trecho), hideCaptions (true), layout ("full"|"card"|"stage"|"split"), zoom (1 a 1.8), filter ("bw"|"warm"|"contrast"|"none"), overlayText (texto grande curto), element (cartão curto), volume (0 a 2), sfx ("whoosh"|"pop"), cut (true, remove o trecho inteiro).',
    'Se o pedido não couber nessas operações, devolva ops vazia e explique na nota. Não invente outras operações.',
    'Fala no trecho: ' + JSON.stringify(context.words),
    'Cor atual da legenda: ' + context.color + '. Estilo atual: ' + context.style + '.',
    'Pedido do usuário: ' + JSON.stringify(text),
  ].join('\n');
  const out = await sample.json(prompt, { modelTier: 'default', cache: false });
  return { ops: (Array.isArray(out?.ops) ? out.ops : []).map(validOp).filter(Boolean), note: String(out?.nota || '') };
}
