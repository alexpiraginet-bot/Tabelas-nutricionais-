// Caça aos vouchers: regras puras das missões (sem rede, sem banco).
// A API (api/missoes.js), o mapa público e o painel importam daqui, e o
// teste (scripts/test-missoes.mjs) trava tudo. Mexeu em raio, área ou no que
// sai para o público? É aqui, e só aqui.
//
// Regra de ouro: o ponto exato do esconderijo NUNCA sai para o público.
// O público recebe um círculo cujo centro foi deslocado do ponto real, com o
// ponto real sempre dentro do círculo. Nem depois de encontrada a missão o
// ponto exato aparece (o vídeo de revelação é decisão da equipe, não da API).

export const RAIO_PADRAO_M = 200;
export const RAIO_MIN_M = 80;
export const RAIO_MAX_M = 800;
// O centro público cai a uma distância entre 25% e 70% do raio do ponto real:
// nunca no ponto (entregaria o esconderijo) e nunca na borda (a pessoa
// procuraria fora).
export const DESLOC_MIN = 0.25;
export const DESLOC_MAX = 0.7;

// Grande Vitória (Vitória, Vila Velha, Serra, Cariacica, Viana) com folga.
// Fora disso o painel avisa: é o erro clássico de trocar latitude e longitude.
export const AREA_ATENDIDA = { latMin: -20.55, latMax: -19.95, lngMin: -40.6, lngMax: -40.1 };
export const CENTRO_MAPA = { lat: -20.2976, lng: -40.2958, zoom: 13 };

export const STATUS = ["rascunho", "ativa", "encontrada", "encerrada"];
export const FOTO_MAX_CHARS = 600_000; // data URL JPEG já reduzida no aparelho (~450 KB)
export const FOTO_DIAS = 180; // prêmio não reclamado em 180 dias caduca: a foto some junto

const R_TERRA = 6_371_000;
const rad = (g) => (g * Math.PI) / 180;
const grau = (r) => (r * 180) / Math.PI;

export function distanciaM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_TERRA * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Ponto a `dist` metros de `p` no rumo `rumo` (radianos, 0 = norte).
export function deslocar(p, dist, rumo) {
  const d = dist / R_TERRA;
  const la = rad(p.lat), lo = rad(p.lng);
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(rumo));
  const lo2 = lo + Math.atan2(Math.sin(rumo) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return { lat: arred(grau(la2)), lng: arred(grau(lo2)) };
}
const arred = (x) => Math.round(x * 1e6) / 1e6; // ~11 cm: precisão de sobra

export function raioValido(r) {
  const n = Math.round(Number(r));
  if (!Number.isFinite(n)) return RAIO_PADRAO_M;
  return Math.min(RAIO_MAX_M, Math.max(RAIO_MIN_M, n));
}

// Centro público da área. `aleatorio` é injetável para o teste.
export function areaPublica(ponto, raioM, aleatorio = Math.random) {
  const r = raioValido(raioM);
  const dist = r * (DESLOC_MIN + (DESLOC_MAX - DESLOC_MIN) * aleatorio());
  const rumo = 2 * Math.PI * aleatorio();
  return { centro: deslocar(ponto, dist, rumo), raioM: r };
}

export function coordValida(lat, lng) {
  const a = Number(lat), o = Number(lng);
  return Number.isFinite(a) && Number.isFinite(o) && a >= -90 && a <= 90 && o >= -180 && o <= 180;
}
export function naGrandeVitoria(lat, lng) {
  const A = AREA_ATENDIDA;
  return lat >= A.latMin && lat <= A.latMax && lng >= A.lngMin && lng <= A.lngMax;
}

// Lê coordenadas coladas: "-20.29, -40.29", link do Google Maps
// (…/@-20.29,-40.29,17z, ?q=-20.29,-40.29, !3d-20.29!4d-40.29) ou do Apple Maps (ll=).
export function lerCoordenadas(texto) {
  const t = String(texto || "").trim();
  if (!t) return null;
  const padroes = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|destination|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
    /^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/,
  ];
  for (const re of padroes) {
    const m = t.match(re);
    if (m && coordValida(m[1], m[2])) return { lat: arred(Number(m[1])), lng: arred(Number(m[2])) };
  }
  return null;
}

// Liberada para o público agora? `ativa` com data de liberação no futuro é
// missão agendada: não aparece, só conta como "próxima".
export function liberada(m, agora = Date.now()) {
  return m.status === "ativa" && (!m.liberarEm || Number(m.liberarEm) <= agora);
}
export function agendada(m, agora = Date.now()) {
  return m.status === "ativa" && !!m.liberarEm && Number(m.liberarEm) > agora;
}

export function primeiroNome(nome) {
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "";
  const ini = p.length > 1 ? " " + p[p.length - 1][0].toUpperCase() + "." : "";
  return p[0][0].toUpperCase() + p[0].slice(1).toLowerCase() + ini;
}

// O que o público vê de uma missão. Lista branca: campo novo na missão NÃO
// vaza por acidente (lat, lng, número do cartão e dados de quem achou ficam).
export function missaoPublica(m) {
  return {
    id: m.id,
    codinome: m.codinome || "",
    bairro: m.bairro || "",
    dica: m.dica || "",
    video: m.video || "",
    centro: m.centro,
    raioM: m.raioM,
    status: m.status === "ativa" ? "ativa" : m.status,
    liberadaEm: m.liberarEm || m.publicadaEm || null,
    encontradaEm: m.status === "encontrada" ? m.encontradaEm || null : null,
    achador: m.status === "encontrada" && m.achadorPublico ? m.achadorPublico : "",
    conferindo: m.status === "ativa" && Number(m.pendentes || 0) > 0,
    pedeNumero: !!m.numeroCartao, // só diz SE pede o número, nunca qual é
  };
}

// Visão pública da campanha inteira: só missões liberadas (ativas, encontradas
// e encerradas que já foram ao ar), e da agenda só a contagem e a próxima hora.
export function campanhaPublica(campanha, missoes, agora = Date.now()) {
  const c = campanha || {};
  if (!c.ativa) return { ativa: false };
  const foiAoAr = (m) => liberada(m, agora) || ((m.status === "encontrada" || m.status === "encerrada") && m.publicadaEm);
  const visiveis = missoes.filter(foiAoAr).map(missaoPublica);
  const ordem = { ativa: 0, encontrada: 1, encerrada: 2 };
  visiveis.sort((a, b) => (ordem[a.status] - ordem[b.status]) || (Number(b.liberadaEm || 0) - Number(a.liberadaEm || 0)));
  const futuras = missoes.filter((m) => agendada(m, agora)).map((m) => Number(m.liberarEm)).sort((a, b) => a - b);
  return {
    ativa: true,
    titulo: c.titulo || "Caça aos Vouchers",
    recompensa: c.recompensa || "R$ 100",
    regulamento: c.regulamento || "",
    missoes: visiveis,
    ativas: visiveis.filter((m) => m.status === "ativa").length,
    encontradas: visiveis.filter((m) => m.status === "encontrada").length,
    proxima: futuras[0] || null,
    agendadas: futuras.length,
  };
}

const limpar = (s, max) => {
  let o = "";
  for (const ch of String(s == null ? "" : s)) if (ch.codePointAt(0) >= 32) o += ch;
  return o.trim().slice(0, max);
};
// O cartão físico traz o rótulo "série + número" (ex.: "BG 0042", padrão do
// voucher físico do totem). Vale só o número: "bv-0042", "nº 42" e "0042" batem.
// Nunca pedimos o CÓDIGO do cartão: é ele que paga, e não trafega por aqui.
export const normalizarNumero = (s) => String(s || "").replace(/\D/g, "").replace(/^0+(?=\d)/, "");

// Vídeo: link http(s) apenas (Instagram, YouTube, TikTok ou arquivo enviado).
export function videoValido(v) {
  const t = limpar(v, 500);
  if (!t) return "";
  try { const u = new URL(t); return u.protocol === "https:" ? u.toString() : ""; } catch { return ""; }
}
export function ehArquivoDeVideo(v) {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(v || ""));
}

// Valida e monta a missão a gravar a partir do formulário do painel.
// `anterior` preserva o centro público quando o ponto e o raio não mudaram:
// mexer só no texto não pode "pular" o círculo no mapa de quem já está procurando.
export function montarMissao(entrada, anterior, { agora = Date.now(), aleatorio = Math.random, novoId } = {}) {
  const e = entrada || {};
  const erros = [];
  const lat = Number(e.lat), lng = Number(e.lng);
  if (!coordValida(lat, lng)) erros.push("Marque o local do esconderijo.");
  const codinome = limpar(e.codinome, 60);
  if (!codinome) erros.push("Dê um nome para a missão.");
  const status = STATUS.includes(e.status) ? e.status : (anterior ? anterior.status : "rascunho");
  let liberarEm = e.liberarEm ? Number(e.liberarEm) : null;
  if (liberarEm !== null && !Number.isFinite(liberarEm)) { erros.push("Data de liberação inválida."); liberarEm = null; }
  if (erros.length) return { erros };

  const raioM = raioValido(e.raioM);
  const ponto = { lat: arred(lat), lng: arred(lng) };
  const mesmoLugar = anterior && anterior.lat === ponto.lat && anterior.lng === ponto.lng && anterior.raioM === raioM && anterior.centro;
  const area = mesmoLugar ? { centro: anterior.centro, raioM } : areaPublica(ponto, raioM, aleatorio);

  const m = {
    ...(anterior || {}),
    id: anterior ? anterior.id : novoId,
    codinome,
    bairro: limpar(e.bairro, 60),
    dica: limpar(e.dica, 280),
    video: videoValido(e.video),
    numeroCartao: normalizarNumero(e.numeroCartao).slice(0, 24),
    lat: ponto.lat,
    lng: ponto.lng,
    raioM: area.raioM,
    centro: area.centro,
    status,
    liberarEm,
    criadaEm: anterior ? anterior.criadaEm : agora,
    atualizadaEm: agora,
  };
  // Marca quando foi ao ar de verdade (para a lista pública manter as já encontradas).
  if (status === "ativa" && !m.publicadaEm) m.publicadaEm = liberarEm && liberarEm > agora ? liberarEm : agora;
  const aviso = naGrandeVitoria(ponto.lat, ponto.lng) ? "" : "O ponto está fora da Grande Vitória. Confira se latitude e longitude não foram trocadas.";
  return { missao: m, aviso };
}

// Valida o "achei" do público. Devolve { erros } ou { dados }.
export function validarAchado(b) {
  const e = b || {};
  const erros = [];
  const nome = limpar(e.nome, 80);
  if (nome.split(/\s+/).filter(Boolean).length < 2) erros.push("Escreva nome e sobrenome.");
  const foto = String(e.foto || "");
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto)) erros.push("Tire ou escolha a foto com o cartão.");
  else if (foto.length > FOTO_MAX_CHARS) erros.push("A foto ficou grande demais. Tente de novo.");
  const whats = String(e.whats || "").replace(/\D/g, "");
  if (whats && (whats.length < 10 || whats.length > 13)) erros.push("WhatsApp com DDD, só números.");
  if (e.regulamento !== true) erros.push("Para participar, aceite o regulamento.");
  if (e.maior18 !== true) erros.push("A caça é para maiores de 18 anos.");
  if (erros.length) return { erros };
  const ig = limpar(e.instagram, 40).replace(/^@+/, "").replace(/[^A-Za-z0-9._]/g, "");
  return {
    dados: {
      nome,
      foto,
      whats,
      instagram: ig ? "@" + ig : "",
      numero: normalizarNumero(e.numero).slice(0, 24),
      mostrarNome: e.mostrarNome === true,
      usarImagem: e.usarImagem === true,
    },
  };
}
