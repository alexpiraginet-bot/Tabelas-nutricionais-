// Utilitários do mapa de missões (público e painel).
import { FOTO_MAX_CHARS } from "../../lib/missoes.mjs";

export const CHAVE_PAINEL = "bento:panelkey"; // a mesma senha salva pelo painel.html

export async function api(metodo, { query, corpo, chave } = {}) {
  const q = query ? "?" + new URLSearchParams(query).toString() : "";
  const r = await fetch("/api/missoes" + q, {
    method: metodo,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(chave ? { Authorization: "Bearer " + chave } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  let j = {};
  try { j = await r.json(); } catch { /* resposta sem JSON */ }
  if (!r.ok || j.ok === false) {
    const e = new Error(j.error || "Não deu para falar com o servidor agora (" + r.status + ").");
    e.status = r.status;
    throw e;
  }
  return j;
}

const FMT_HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const quando = (ms) => (ms ? FMT_HORA.format(new Date(Number(ms))) : "");

export function contagem(ms, agora) {
  const s = Math.max(0, Math.floor((ms - agora) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, "0");
  return (d ? d + "d " : "") + p(h) + ":" + p(m) + ":" + p(x);
}

export const distanciaTexto = (m) => (m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km");

export const linkRota = (c) => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;

// Reduz a foto no aparelho: a de câmera chega com 4–12 MB e o servidor aceita
// ~450 KB. Diminui lado e qualidade até caber.
export async function reduzirFoto(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type || "image/")) throw new Error("Escolha uma foto.");
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error("Não consegui abrir essa foto. Tente outra.")); i.src = url; });
    for (const [lado, q] of [[1280, 0.78], [1080, 0.72], [900, 0.66], [720, 0.6], [560, 0.55]]) {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const dado = c.toDataURL("image/jpeg", q);
      if (dado.length <= FOTO_MAX_CHARS) return dado;
    }
    throw new Error("A foto ficou grande demais. Tente outra.");
  } finally { URL.revokeObjectURL(url); }
}

// Desenho das áreas no mapa, igual no site e na prévia do painel.
export function desenharArea(geo, m, { sel, onSel, rotulo = true } = {}) {
  const c = geo.proj(m.centro.lat, m.centro.lng);
  if (!geo.semCorte && (c.x < -400 || c.y < -400 || c.x > geo.w + 400 || c.y > geo.h + 400)) return null;
  const r = Math.max(6, geo.px(m.raioM, m.centro.lat));
  const st = m.status || "ativa";
  const ativa = st === "ativa";
  return (
    <g key={m.id} className="mx-alvo" onPointerDown={(e) => e.stopPropagation()} onClick={onSel ? () => onSel(m.id) : undefined}
      role={onSel ? "button" : undefined} aria-label={onSel ? "Missão " + m.codinome : undefined}>
      <circle className={"mx-area " + st + (sel ? " sel" : "")} cx={c.x} cy={c.y} r={r} />
      {ativa && r > 14 && <circle className="mx-area-giro" cx={c.x} cy={c.y} r={r + 5} />}
      {ativa && <circle className="mx-pulso" cx={c.x} cy={c.y} r={Math.max(r, 22)} />}
      <IconeCartao x={c.x} y={c.y} st={st} />
      {rotulo && geo.z >= 12.5 && <text className="mx-rotulo" x={c.x} y={c.y + Math.max(r, 18) + 18} textAnchor="middle">{m.codinome}</text>}
    </g>
  );
}

// Cartão-voucher estilizado (desenho próprio).
export function IconeCartao({ x, y, st }) {
  const cor = st === "encontrada" ? "#7dffb0" : st === "encerrada" ? "#8d80ad" : "#ffd166";
  return (
    <g transform={`translate(${x} ${y}) rotate(-12)`}>
      <rect x={-15} y={-10} width={30} height={20} rx={3} fill="#1a0b36" stroke={cor} strokeWidth={2} />
      <rect x={-15} y={-4} width={30} height={3} fill={cor} opacity={0.6} />
      {st === "encontrada"
        ? <path d="M-5 4 l3 3 l7 -8" fill="none" stroke={cor} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        : <text x={0} y={8} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize={8} fontWeight={700} fill={cor}>100</text>}
    </g>
  );
}

// Data e hora de Brasília ↔ instante, sem depender do fuso do aparelho.
const FMT_PARTES = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const partesSP = (ms) => Object.fromEntries(FMT_PARTES.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
const desvioSP = (ms) => { const p = partesSP(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000; };
export function spParaMs(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(texto || ""));
  if (!m) return null;
  const ingenuo = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const t1 = ingenuo - desvioSP(ingenuo);
  return ingenuo - desvioSP(t1);
}
export function msParaSp(ms) {
  if (!ms) return "";
  const p = partesSP(Number(ms));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
