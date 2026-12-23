// Pré-reservas de fim de ano do site novo: tortas semifreddo e kits de Aperol.
//
// QUEM É DONO DE QUÊ
// O pagamento e o pedido são do TOTEM (pedido online): é lá que estão o Pix, o
// Mercado Pago e a InfinitePay, e é de lá que o pedido sai na impressora da
// loja, com a data de retirada. O site só mostra a vitrine e leva até lá.
// Enquanto o totem não tiver a pré-venda (`RESERVAS.url` vazio), o botão abre
// o WhatsApp da loja com o pedido já escrito — nenhum pagamento nasce aqui.
//
// TUDO O QUE O DONO AINDA VAI CONFIRMAR ESTÁ NESTE ARQUIVO, e só aqui: preço,
// peso, sabores, prazo. Com `confirmado: false` a seção mostra o aviso de
// prévia; trocar para true é o "pode ir ao ar". Módulo sem JSX: o teste importa.
import { ZAP } from "../ia/catalogo.js";
import { LOJAS_OPERACAO } from "../lojas.js";

export const RESERVAS = {
  ativa: true,        // some a seção sem deploy de código novo: false
  confirmado: false,  // dono ainda não confirmou preço, peso e sabores
  // Endereço da pré-venda no pedido online. null = totem ainda não tem.
  url: null,
  whats: ZAP,
  // "2 a 3 dias de preparo" (dono, 03/12/2026). Na data pedida vale o maior.
  preparoDias: 3,
  preparoTexto: "2 a 3 dias",
};

/* Dinheiro em centavos inteiros. `aprox` = o dono disse "cerca de": a tela
   escreve "cerca de R$ 80", nunca um preço fechado. `falta` não vai para a
   tela: é a lista do que perguntar antes de publicar. */
export const ITENS_RESERVA = [
  { id: "torta-p", nome: "Torta semifreddo", variante: "Pequena", centavos: 8990,
    falta: ["peso (entre 270 e 300 g)", "sabores (cerca de 7)", "foto"] },
  { id: "torta-g", nome: "Torta semifreddo", variante: "Grande", centavos: 18990,
    falta: ["peso (cerca de 750 g)", "sabores (cerca de 7)", "foto"] },
  { id: "aperol-6", nome: "Kit com 6 picolés de Aperol", variante: "Tamanho bistrô", centavos: 8000, aprox: true, alcool: true,
    falta: ["preço fechado", "se o kit é mesmo só de Aperol", "se o picolé leva álcool", "foto"] },
  { id: "aperol-caixa", nome: "Caixa Aperol", variante: "3 picolés de Aperol e 1 garrafa pequena de Aperol", centavos: 8000, aprox: true, alcool: true,
    falta: ["preço fechado", "volume da garrafa", "foto"] },
];

const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const REAIS_CHEIO = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const nbsp = (s) => s.replace(/ /g, " ");
export function precoReserva(item) {
  if (!item.aprox) return nbsp(REAIS.format(item.centavos / 100));
  return "cerca de " + nbsp((item.centavos % 100 ? REAIS : REAIS_CHEIO).format(item.centavos / 100));
}

/* Hoje em São Paulo + `dias`, no formato do <input type="date"> (AAAA-MM-DD). */
const DIA_SP = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
export function dataMinima(agora = new Date(), dias = RESERVAS.preparoDias) {
  const [a, m, d] = DIA_SP.format(agora).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;
export const dataBR = (iso) => (DATA_OK.test(String(iso)) ? String(iso).split("-").reverse().join("/") : "");

const escolhidos = (ids) => ITENS_RESERVA.filter((i) => (ids || []).includes(i.id));
export const temAlcool = (ids) => escolhidos(ids).some((i) => i.alcool);

/* O que falta para o botão valer. Bebida alcoólica só com a pessoa declarando
   ser maior de 18 — e o documento é conferido de novo na retirada. */
export function podeReservar({ itens, maior, data, agora = new Date() }) {
  if (!escolhidos(itens).length) return { ok: false, motivo: "Escolha pelo menos um item." };
  if (temAlcool(itens) && maior !== true) return { ok: false, motivo: "Para itens com bebida alcoólica, confirme que você tem 18 anos ou mais." };
  if (data) {
    if (!DATA_OK.test(data)) return { ok: false, motivo: "Data de retirada inválida." };
    if (data < dataMinima(agora)) return { ok: false, motivo: `A retirada precisa de ${RESERVAS.preparoTexto} de preparo: escolha a partir de ${dataBR(dataMinima(agora))}.` };
  }
  return { ok: true, motivo: "" };
}

export function mensagemReserva({ itens, loja, data }) {
  const lj = LOJAS_OPERACAO.find((l) => l.id === loja); // encomenda não se retira no ponto do shopping
  const linhas = ["*Pré-reserva de fim de ano*", "Olá! Quero reservar:"];
  for (const i of escolhidos(itens)) linhas.push(`• ${i.nome} (${i.variante}) · ${precoReserva(i)}`);
  linhas.push(`*Retirada:* ${lj ? lj.nome : "loja a combinar"}${dataBR(data) ? ` · ${dataBR(data)}` : " · data a combinar"}`);
  if (temAlcool(itens)) linhas.push("Tenho 18 anos ou mais e levo documento na retirada.");
  return linhas.join("\n");
}

/* Para onde o botão leva: o pedido online, quando existir; senão, o WhatsApp. */
export function linkReserva(escolha) {
  if (RESERVAS.url) return RESERVAS.url;
  return `https://wa.me/${RESERVAS.whats}?text=${encodeURIComponent(mensagemReserva(escolha))}`;
}
