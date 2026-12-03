// Orçamento de evento em 3 passos do site novo: data, convidados, formato.
//
// Nenhuma regra nasce aqui. Faixa, preço e serviço são de `eventos-regras.js`
// (os mesmos do orçamento completo, do WhatsApp e do contrato), e o contato cai
// em `/api/lead`, com os mesmos campos que o orçamento de hoje grava — é o
// mesmo painel e o mesmo aviso para a equipe.
//
// O que este caminho NÃO faz, e por isso diz na tela: não sabe o local, então
// não calcula logística nem confere se o evento é no Espírito Santo. O valor
// é o do serviço; quem fecha é a equipe. Módulo sem JSX: o teste importa.
import { EV_FORMATOS, EV_CABE, EV_MIN, EV_SUGERE, calcEvento } from "../eventos-regras.js";
import { ZAP } from "../ia/catalogo.js";

export const EV_TIPO_PADRAO = "Mix (gelatos + picolés)";
export const EV_MAX_TELA = 500; // teto do campo, não regra: acima disso é conversa com a equipe
// Onde a prévia e o orçamento começam: na faixa do carrinho, que é o formato que
// as pessoas procuram e o que faz a foto dizer "evento" à primeira vista (pedido
// do dono em 03/12/2026: abrindo na caixa térmica, ninguém ligava a foto a evento).
export const EV_CONVIDADOS_INICIAL = 100;
export const ORIGEM = "Site novo · orçamento em 3 passos (sem local: logística a calcular)";

const DIA_SP = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
export const hojeSP = (agora = new Date()) => DIA_SP.format(agora);
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;
export const dataBR = (iso) => (DATA_OK.test(String(iso)) ? String(iso).split("-").reverse().join("/") : "");
export const dataOk = (iso, agora = new Date()) => DATA_OK.test(String(iso)) && iso >= hojeSP(agora);

export const convidadosOk = (n) => Number.isInteger(n) && n >= EV_MIN && n <= EV_MAX_TELA;

/* Os três formatos, dizendo qual cabe para `n` convidados e a faixa de cada um. */
export function formatosPara(n) {
  return EV_FORMATOS.map((f) => ({
    id: f.id, nome: f.nome, sub: f.sub, resumo: f.resumo, img: f.img, alt: f.alt,
    faixa: f.max == null ? `${f.min} convidados ou mais` : `${f.min} a ${f.max} convidados`,
    cabe: EV_CABE(f, n),
  }));
}
export const formatoSugerido = (n) => EV_SUGERE(n);

/* Estimativa do serviço. null se o formato não cabe para `n`: a tela não
   mostra preço de combinação que a regra não aceita. */
export function estimativa(n, formatoId) {
  const f = EV_FORMATOS.find((x) => x.id === formatoId);
  if (!f || !convidadosOk(n) || !EV_CABE(f, n)) return null;
  return calcEvento(n, EV_TIPO_PADRAO, [], null, formatoId);
}

const digitos = (s) => String(s ?? "").replace(/\D/g, "");
export const contatoOk = ({ nome, zap, consent }) => String(nome ?? "").trim().length >= 3 && digitos(zap).length >= 10 && consent === true;

/* Corpo de /api/lead, com os nomes de campo que o orçamento de hoje usa. */
export function leadEvento({ nome, zap, local, data, n, formatoId }) {
  const q = estimativa(n, formatoId);
  if (!q) return null;
  return {
    stage: "orçamento", phone: String(zap).trim(), nome: String(nome).trim(),
    data, local: String(local ?? "").trim(), convidados: n, tipo: EV_TIPO_PADRAO,
    formato: q.formatoNome, total: q.total, base: q.base, sabores: q.sabores, rend: q.rend, promotoras: q.promotoras,
    km: null, logistica: null, obs: ORIGEM,
  };
}

export function mensagemEvento({ nome, local, data, n, formatoId }) {
  const q = estimativa(n, formatoId);
  if (!q) return "";
  const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/ /g, " ");
  return [
    "*Evento Bentô · orçamento pelo site*",
    String(nome ?? "").trim() && `*Nome:* ${String(nome).trim()}`,
    `*Data:* ${dataBR(data)}`,
    String(local ?? "").trim() && `*Local:* ${String(local).trim()}`,
    `*Convidados:* ${n}`,
    `*Formato:* ${q.formatoNome}`,
    `*Serviço:* ${brl(q.total)} (logística à parte)`,
  ].filter(Boolean).join("\n");
}
export const linkWhatsEvento = (dados) => `https://wa.me/${ZAP}?text=${encodeURIComponent(mensagemEvento(dados))}`;
