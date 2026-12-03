// "O pedido online está funcionando agora?" — respondido SÓ com o que o totem
// diz em /api/delivery/estado. O site não tem regra própria de pedido.
//
// Quem diz se dá para pedir agora são os campos `retirada` e `entrega` (o
// totem já aplicou horário, pausa e expediente). `horarios` serve só para
// dizer QUANDO abre: sete posições, 0 = domingo, no fuso de São Paulo — a
// mesma leitura que a página de pedido faz.
//
// Sem resposta do endpoint, devolve null e a tela não afirma nada (regra de
// ouro do site). Módulo sem JSX: o teste importa daqui.
import { LOJAS } from "../lojas.js";

const DIA = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const NOME_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const FMT = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });

export function agoraSP(d = new Date()) {
  const p = Object.fromEntries(FMT.formatToParts(d).filter((x) => x.type !== "literal").map((x) => [x.type, x.value]));
  return { dia: DIA[p.weekday], min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}

const minutos = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t ?? "").trim()); if (!m) return null; const h = Number(m[1]), n = Number(m[2]); return h > 23 || n > 59 ? null : h * 60 + n; };
export const hora = (min) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;

export function pedidoAgora(estado, d = new Date()) {
  if (!estado || typeof estado !== "object") return null;
  const { dia, min } = agoraSP(d);
  const lojas = [];
  for (const lj of LOJAS) {
    const e = estado[lj.id.replace(/-/g, "_")];
    if (!e || typeof e !== "object") continue;
    const retirada = e.retirada === true, entrega = e.entrega === true, aberto = retirada || entrega;
    const hs = Array.isArray(e.horarios) && e.horarios.length === 7 ? e.horarios : null;
    const janela = (k) => { const h = hs && hs[k]; const a = h ? minutos(h.open) : null, f = h ? minutos(h.close) : null; return a != null && f != null && f > a ? [a, f] : null; };
    const hoje = janela(dia), naJanela = !!hoje && min >= hoje[0] && min < hoje[1];
    const item = { id: lj.id, nome: lj.nome, aberto, retirada, entrega };
    if (aberto) { if (naJanela) item.fecha = hora(hoje[1]); }
    else if (naJanela) item.pausado = true; // dentro do horário e sem pedido: não prometemos a volta
    else {
      for (let u = 0; u <= 7; u++) {
        const k = (dia + u) % 7, j = janela(k);
        if (!j || (u === 0 && min >= j[0])) continue;
        item.abre = { quando: u === 0 ? "hoje" : u === 1 ? "amanhã" : NOME_DIA[k], hora: hora(j[0]) };
        break;
      }
    }
    lojas.push(item);
  }
  return lojas.length ? { aberto: lojas.some((l) => l.aberto), lojas } : null;
}

/* Uma linha por loja, pronta para a tela. */
export function linhaLoja(l) {
  if (l.aberto) {
    const modo = l.retirada && l.entrega ? "retirada e entrega" : l.retirada ? "retirada" : "entrega";
    return `${l.nome} · ${modo}${l.fecha ? ` até ${l.fecha}` : ""}`;
  }
  if (l.pausado) return `${l.nome} · pedido pausado agora`;
  return l.abre ? `${l.nome} · abre ${l.abre.quando} às ${l.abre.hora}` : `${l.nome} · fechada`;
}
