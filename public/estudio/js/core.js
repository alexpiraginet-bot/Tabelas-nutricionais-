/* Core: constants, small helpers, project model and artifact capabilities. */
'use strict';

const W = 1080, H = 1920, FPS = 30, SR = 48000;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOutBack = k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nf = (v, d = 1) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = t => {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1).replace('.', ',')}`;
};
const parseClock = str => {
  const m = String(str).trim().replace(',', '.').match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  return m ? (Number(m[1] || 0) * 60 + Number(m[2])) : null;
};
const tick = () => new Promise(r => setTimeout(r, 0));

const STYLES = [
  { id: 'premium', name: 'Reels Premium', desc: 'cartão que muda de forma', dark: false },
  { id: 'motion', name: 'Reels Motion 2D', desc: 'motion e palavra gigante', dark: true },
  { id: 'split', name: 'Tela dividida', desc: 'você + a tela', dark: false },
  { id: 'elements', name: 'Legenda + elementos', desc: 'cartões sobre o vídeo', dark: true },
];

const PALETTES = {
  agencia: { name: 'Agência', bg: '#F3F3F1', ink: '#121212', accent: '#121212' },
  rosa: { name: 'Creme + rosa', bg: '#F8EFE7', ink: '#2A1B1B', accent: '#D9517B' },
  laranja: { name: 'Creme + laranja', bg: '#F2EEE7', ink: '#121110', accent: '#E5621F' },
  escuro: { name: 'Escuro + branco', bg: '#161616', ink: '#F7F7F5', accent: '#FFFFFF' },
  azul: { name: 'Azul + branco', bg: '#EEF1FB', ink: '#0F1A4A', accent: '#2747E0' },
  custom: { name: 'Personalizar', bg: '#F2EEE7', ink: '#121110', accent: '#6B8E4E' },
};

const CAPTION_STYLES = [
  { id: 'karaoke', name: 'Karaokê palavra a palavra', short: 'Karaokê' },
  { id: 'giant', name: 'Palavra-chave gigante', short: 'Palavra gigante' },
  { id: 'box', name: 'Caixa atrás do texto', short: 'Caixa atrás' },
];

const CUT_LEVELS = {
  off: { name: 'Sem cortes' },
  soft: { name: 'Suave', minSil: 0.8 },
  medium: { name: 'Médio', minSil: 0.5 },
  hard: { name: 'Agressivo', minSil: 0.3 },
};

const NAMED_COLORS = {
  laranja: '#E5621F', azul: '#2747E0', vermelho: '#E0332B', verde: '#1F9D55', amarelo: '#FFC400',
  rosa: '#D9517B', roxo: '#7B3FE4', preto: '#111111', branco: '#FFFFFF', cinza: '#6F6B66',
};

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}
const onColor = hex => (luminance(hex) > 0.6 ? '#111111' : '#FFFFFF');

function colorsOf(p) {
  const base = p.palette === 'custom' ? { ...PALETTES.custom, ...p.custom } : PALETTES[p.palette] || PALETTES.laranja;
  return { ...base, onAccent: onColor(base.accent) };
}

function newProject() {
  return {
    id: uid(), createdAt: Date.now(), updatedAt: Date.now(), status: 'draft', step: 'style', progress: 0,
    styles: ['premium', 'elements'], palette: 'laranja', custom: { bg: '#F2EEE7', ink: '#121110', accent: '#6B8E4E' },
    captionStyle: 'karaoke', title: '', handle: '', cta: 'none', ctaWord: '', speed: 1, cuts: 'medium',
    sfx: true, voiceFx: true, script: '', words: [], captionSource: 'none', ops: [], video: null, refNote: '',
    mode: 'steps', prompt: '', spec: null, overlays: [], transition: 'cut', mood: 'none', punch: true, faceY: 0.36, skillsOff: [], log: [],
    pace: 4,
  };
}

/* ---------- artifact capabilities (absent outside claude.ai) ---------- */
const Cap = (() => {
  const cache = {};
  const use = name => {
    if (!cache[name]) {
      cache[name] = window.claude?.use
        ? Promise.resolve(window.claude.use(name)).catch(() => null)
        : Promise.resolve(null);
    }
    return cache[name];
  };
  return { use };
})();

/* Project list. Stored privately per viewer when the page has the database; memory only otherwise. */
const Store = (() => {
  const memory = new Map();
  // outside claude.ai there is no database: the device keeps the list
  let local = false;
  if (!window.claude?.use) {
    try {
      (JSON.parse(localStorage.getItem('editor.projects') || '[]') || []).forEach(p => memory.set(p.id, p));
      local = true;
    } catch { /* storage blocked */ }
  }
  const keep = () => { if (local) { try { localStorage.setItem('editor.projects', JSON.stringify([...memory.values()].slice(-20))); } catch { /* full */ } } };
  let col = null;
  let ready = null;
  const init = () => {
    if (!ready) {
      ready = (async () => {
        const [db, user] = await Promise.all([Cap.use('db'), Cap.use('user')]);
        if (!db || !user) return false;
        try {
          const id = await user.id();
          if (!id) return false;
          col = db.collection('data/users/' + id);
          return true;
        } catch { return false; }
      })();
    }
    return ready;
  };
  return {
    init,
    get persistent() { return !!col || local; },
    async list() {
      if (await init()) {
        try {
          const snap = await col.get();
          snap.docs.forEach(d => { const v = d.data(); if (v?.id && !memory.has(v.id)) memory.set(v.id, JSON.parse(JSON.stringify(v))); });
        } catch (e) { console.warn('list failed', e?.code || e); }
      }
      return [...memory.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async save(p) {
      p.updatedAt = Date.now();
      memory.set(p.id, p);
      keep();
      if (await init()) {
        try { await col.doc(p.id).set(JSON.parse(JSON.stringify(p))); }
        catch (e) { console.warn('save failed', e?.code || e); }
      }
    },
    async remove(id) {
      memory.delete(id);
      keep();
      if (await init()) { try { await col.doc(id).delete(); } catch (e) { console.warn(e?.code || e); } }
    },
  };
})();
