/* Skills built into the page. Each one is a set of editing rules (sent to Claude and applied by the
   local director) and, where it says so, code in the engine. The rules are rewritten in Portuguese
   from the sources listed; nothing is fetched at run time. */
'use strict';

const SKILLS = [
  {
    id: 'cut', name: 'Corte limpo', from: 'browser-use/video-use', license: 'MIT', url: 'https://github.com/browser-use/video-use',
    does: 'Tira silêncios com folga nas bordas e fade de 30 ms em cada emenda.',
    rules: 'Cortes: tire só silêncios reais, nunca corte no meio de palavra, mantenha o respiro das frases. O áudio manda, a imagem acompanha.',
  },
  {
    id: 'motion', name: 'Motion sem costura', from: 'HyperFrames (HeyGen)', license: 'Apache-2.0', url: 'https://github.com/heygen-com/hyperframes',
    does: 'Entradas e saídas numa só direção, sem balanço à toa, escalonamento curto.',
    rules: 'Motion: uma direção dominante (para a esquerda), entrada rápida desacelerando, saída mais curta que a entrada, sem quique nem elástico, nada parado balançando. Um ponto de foco por cena. Use no máximo 2 transições diferentes no vídeo e repita.',
  },
  {
    id: 'shaders', name: 'Transições de cinema', from: 'gl-transitions', license: 'MIT', url: 'https://github.com/gl-transitions/gl-transitions',
    does: '12 transições em shader: zoom cruzado, chicote, lente, queima de filme e outras.',
    rules: 'Transições disponíveis: CrossZoom, WhipPan, LensPush (energia e venda); CrossWarp, SimpleZoom, CircleOpen, Doorway (apresentar produto); FlashFade, FilmBurn, Dreamy (memória, bastidor); GlitchMemories (tecnologia); cut (seco).',
  },
  {
    id: 'hook', name: 'Gancho e roteiro curto', from: 'coreyhaines31/marketingskills', license: 'MIT', url: 'https://github.com/coreyhaines31/marketingskills',
    does: 'Gancho no primeiro segundo e estrutura problema e solução, lista ou tutorial.',
    rules: 'Gancho: nos 3 primeiros segundos, texto na tela de até 8 palavras, de um destes tipos: curiosidade, história, valor prometido ou opinião contrária. Estrutura: problema-solução (15 a 30 s), lista ou tutorial (30 a 60 s). Termine com um pedido claro, sem isca de engajamento.',
  },
  {
    id: 'captions', name: 'Legenda que prende', from: 'marketingskills + video-use', license: 'MIT', url: 'https://github.com/browser-use/video-use',
    does: 'No máximo 2 linhas, blocos curtos, contorno e palavra-chave destacada.',
    rules: 'Legenda: no máximo 2 linhas de 3 a 5 palavras, palavra-chave destacada, fora da área dos botões do Instagram.',
  },
  {
    id: 'review', name: 'Revisão automática', from: 'browser-use/video-use', license: 'MIT', url: 'https://github.com/browser-use/video-use',
    does: 'Confere tempo de leitura, sobreposição e área segura antes de mostrar, e corrige.',
    rules: 'Antes de responder, confira: texto legível no tempo dado, nada sobreposto, gancho no começo, chamada no fim.',
  },
  {
    id: 'facts', name: 'Sem promessa inventada', from: 'regra da casa', license: 'própria', url: '',
    does: 'Nunca cria número, preço, prazo ou alegação de saúde que você não escreveu.',
    rules: 'Nunca invente número, preço, prazo, desconto, depoimento nem alegação de saúde ou nutrição (zero açúcar, proteína, calorias). Use só o que está no pedido, no roteiro ou nas imagens.',
  },
  {
    id: 'music', name: 'Trilha original', from: 'sintetizada no aparelho', license: 'própria', url: '',
    does: 'Gera a trilha na hora, no ritmo escolhido. Sem direito autoral de terceiros.',
    rules: 'Trilha (mood): none, animado, intenso, elegante ou calmo.',
  },
];

const CREDITS = [
  ['Mediabunny 1.66.8 (ler e gravar vídeo)', 'MPL-2.0', 'https://github.com/Vanilagy/mediabunny'],
  ['@mediabunny/aac-encoder (áudio AAC)', 'MPL-2.0', 'https://github.com/Vanilagy/mediabunny'],
  ['gl-transitions 3.9.0 (12 shaders)', 'MIT', 'https://github.com/gl-transitions/gl-transitions'],
  ['Fontes Bricolage Grotesque e DM Sans', 'OFL 1.1', 'https://fonts.google.com'],
];

const skillOn = (p, id) => !(p?.skillsOff || []).includes(id);
const skillRules = p => SKILLS.filter(s => skillOn(p, s.id)).map(s => '- ' + s.rules).join('\n');
