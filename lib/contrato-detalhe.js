// Detalhe do serviço que entra CONGELADO no contrato: formato, equipe, preço
// por pessoa, sabores, rendimento e logística.
//
// PROBLEMA QUE ISTO RESOLVE
// A página de assinatura é o mesmo ContratoPage que a equipe usa, mas o snapshot
// não guardava estes campos. O componente caía nos padrões de orçamento antigo e
// o cliente lia "Carrinho Bentô", "sem atendente no local", "R$ 27 × 60" e
// nenhum horário, mesmo quando o contratado era balcão com promotora.
//
// REGRA: o contrato só afirma o que foi informado. Campo que ninguém informou
// não vira padrão, simplesmente não aparece.
import { EV_ESTRUTURA, EV_FORMATOS, EV_POTINHOS, calcEvento } from "../src/eventos-regras.js";

export const VERSAO_SNAPSHOT = 2;

const TIPOS = ["Gelatos", "Picolés", "Mix (gelatos + picolés)"];

const limpa = (s, max) => {
  let o = "";
  for (const ch of String(s ?? "")) if (ch.codePointAt(0) >= 32) o += ch;
  return o.replace(/[<>]/g, "").trim().slice(0, max);
};
const informado = (v) => v !== undefined && v !== null && String(v).trim() !== "";
// Número informado e válido, ou null. Zero é valor: "0 promotoras" é a caixa
// térmica, e é diferente de ninguém ter dito quantas vão.
const num = (v, max) => {
  if (!informado(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(max, n) : null;
};
const lista = (v) => (Array.isArray(v) ? v.slice(0, 8).map((x) => limpa(x, 80)).filter(Boolean) : []);

// `formato` chega como id ("balcao", do formulário do painel) ou como nome
// ("Balcão Bentô", do orçamento e do lead).
export function detalheDoServico(body, { convidados = 0, subtotal = 0 } = {}) {
  const b = body || {};
  const f = EV_FORMATOS.find((x) => x.id === b.formato || x.nome === b.formato) || null;
  const tipo = limpa(b.tipo, 80);
  // Rendimento e nº de sabores só saem da regra quando o produto é um dos três
  // do orçamento. Texto livre ("Sorvete, sabores a confirmar") não promete litros.
  const c = f && convidados > 0 && TIPOS.includes(tipo) ? calcEvento(convidados, tipo, [], null, f.id) : null;

  // Equipe padrão sai da regra com o nº de convidados: carrinho acima de 300 leva
  // duas promotoras, e o valor fixo do formato diria uma.
  const equipe = !f ? null : convidados > 0 ? calcEvento(convidados, "Gelatos", [], null, f.id).promotoras : f.equipe;

  // Personalização sem preço na regra ainda vai ser combinada: não pode aparecer
  // como contratada. Sai da própria lista, sem depender de quem chamou.
  const pers = lista(b.pers);
  const semPreco = pers.filter((p) => !EV_POTINHOS([p]) && !EV_ESTRUTURA([p]));
  const persAC = [...new Set([...semPreco, ...lista(b.persAC)])];

  const d = {
    formatoNome: f ? f.nome : limpa(b.formato, 60),
    servico: limpa(b.servico, 120) || (f ? f.servico : ""),
    tipo,
    sabores: num(b.sabores, 50) || (c ? c.sabores : null),
    rend: limpa(b.rend, 200) || (c ? c.rend : ""),
    promotoras: num(b.promotoras, 50) ?? equipe,
    logistica: num(b.logistica, 1e6),
    logisticaTexto: limpa(b.logisticaTexto, 80),
    km: num(b.km, 1e5),
    loja: limpa(b.loja, 80),
    potinhos: num(b.potinhos, 1e6),
    carrinho: num(b.carrinho, 1e6),
    pers: pers.filter((p) => !persAC.includes(p)),
    persAC,
    duracao: limpa(b.duracao, 120),
    energia: limpa(b.energia, 40),
    preco: null,
    base: null,
  };

  // "R$ 22 × 60 convidados" só vai para o papel se a conta fechar com o
  // subtotal. Preço que não fecha com o total é contrato que se contradiz.
  const extras = (d.logistica || 0) + (d.potinhos || 0) + (d.carrinho || 0);
  const preco = num(b.preco, 1e5) || (f ? f.preco : null);
  if (preco && convidados > 0) {
    const base = Math.round(preco * convidados * 100) / 100;
    if (Math.abs(base + extras - subtotal) < 0.01) { d.preco = preco; d.base = base; }
  }

  // Só o que existe entra no snapshot.
  for (const k of Object.keys(d)) {
    const v = d[k];
    if (v === null || v === "" || (Array.isArray(v) && !v.length)) delete d[k];
  }
  return Object.keys(d).length ? d : null;
}
