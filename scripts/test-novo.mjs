// Trava as regras do site novo que não podem errar em silêncio: o cardápio
// oficial (leitura da página do pedido, preço por sabor, texto que sai da
// tela), a resposta de "dá para pedir agora", o quiz de sabor, as pré-reservas
// de fim de ano e o orçamento de evento em 3 passos.
// Sem rede: a página é montada aqui, no mesmo formato que o totem entrega.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { extrairCatalogo, resumirCatalogo, cardapioDaPagina, infoSegura, centavos, fotoOficial, PEDIR_ORIGEM } from "../lib/cardapio-oficial.js";
import { pedidoAgora, linhaLoja, agoraSP, hora } from "../src/novo/pedido-agora.js";
import { PERGUNTAS, saborIdeal } from "../src/novo/quiz.js";
import { PRODUCTS } from "../src/data.js";
import { RESERVAS, ITENS_RESERVA, precoReserva, dataMinima, temAlcool, podeReservar, mensagemReserva, linkReserva } from "../src/novo/reservas.js";
import { LOJAS, datasEspeciais } from "../src/lojas.js";
import { hojeSP, dataOk, convidadosOk, formatosPara, formatoSugerido, estimativa, contatoOk, leadEvento, mensagemEvento, linkWhatsEvento, EV_MAX_TELA, EV_CONVIDADOS_INICIAL } from "../src/novo/evento-passos.js";
import { WELLPRO } from "../src/novo/wellpro.js";
import { NATAL, natalNoPedido } from "../src/novo/natal.js";
import { EV_PRECO_PESSOA, EV_MIN, calcEvento } from "../src/eventos-regras.js";
import { ZAP, lojasAgora } from "../src/ia/catalogo.js";
import { VITRINE, montarVitrine, liquidoDa } from "../src/novo/shakes.js";
import { PICOLES, montarPicoles, visualPicole, hex, ITEM_MINI } from "../src/novo/picoles.js";
import { distancia, indice, paradaDo } from "../src/novo/vitrine.js";
import { SHAKES, proteinClaim, sugarClaim, fiberClaim, textoGluten, avisoValidacao, semTabela, lupaFrontal, avisoMarcas, ALLERGENS } from "../src/data.js";

let n = 0;
const caso = (nome, fn) => { fn(); n++; console.log(`  ok  ${nome}`); };
const tudo = { app: true };
const pagina = (catalogo) => {
  const carga = `8:["$","$L13",null,{"initialCatalog":${JSON.stringify(catalogo)},"promo":null}]\n`;
  const meio = Math.floor(carga.length / 2); // o totem entrega em pedaços: o corte cai no meio do JSON
  return `<html><body><script>self.__next_f.push([1,${JSON.stringify("0:[]\n")}])</script>`
    + `<script>self.__next_f.push([1,${JSON.stringify(carga.slice(0, meio))}])</script>`
    + `<script>self.__next_f.push([1,${JSON.stringify(carga.slice(meio))}])</script></body></html>`;
};
const sabor = (name, price, extra = {}) => ({ name, price: String(price), order: 0, show_in: tudo, ...extra });
const CATALOGO = [
  { name: "SHAKES PROTEICOS", open: true, order: 1, show_in: tudo, products: [
    { id: "s1", name: "MilkShake  Pistache ZERO", details: "GELATO DE PISTACHE ZERO AÇUCAR PROTEICO BATIDO COM LEITE A ESCOLHA", price: 39.9, order: 0, show_in: tudo, complements: [] },
  ] },
  { name: "BENTÔLÉ - Picolés Proteicos", open: true, order: 0, show_in: tudo, products: [
    { id: "p2", name: "Linha Verão", details: "", price: 7.9, order: 1, show_in: tudo, image: "/produtos/verao.webp",
      complements: [{ name: "Sabores", is_flavor: true, flavor_pricing: "substitui", show_in: tudo, items: [sabor("Limão", 0), sabor("Morango", 9.9), sabor("Dubai", 14.9), sabor("Escondido", 1, { show_in: { app: false } })] }] },
    { id: "p1", name: "BENTÔLÉ P", details: "Embalagem prateada", price: 14.9, order: 0, show_in: tudo, image: "https://exemplo.com/a b.webp",
      complements: [{ name: "Sabores", is_flavor: true, flavor_pricing: "substitui", show_in: tudo, items: [sabor("Nutella", 14.9, { order: 2, marca_de_terceiro: true }), sabor("Pistache", 14.9, { order: 1 })] }] },
    { id: "p3", name: "Kit 4", details: "Cada unidade sai a R$ 24,00", price: 96, preco_de: 107.6, order: 2, show_in: tudo,
      complements: [{ name: "Sabores", is_flavor: true, flavor_pricing: "soma", show_in: tudo, items: [sabor("Opereta", 0)] }] },
    { id: "p4", name: "Baby", details: "FRUTAS VERMELHAS (COLOCAR NAS OBS)", price: 6.9, order: 3, show_in: tudo, complements: [] },
    { id: "p5", name: "Só no salão", price: 5, order: 4, show_in: { app: false }, complements: [] },
    { id: "p6", name: "Em breve", price: 5, order: 5, show_in: tudo, coming_soon: true, complements: [] },
    { id: "p7", name: "Sem preço", price: 0, order: 6, show_in: tudo, complements: [] },
  ] },
  { name: "Fechada", open: false, order: 2, show_in: tudo, products: [{ id: "f1", name: "X", price: 1, show_in: tudo }] },
  { name: "Suplementos", open: true, order: 3, show_in: tudo, products: [
    { id: "u1", name: "Cappuccino", details: "Café proteico em sachê de 20g. 11g de proteína, 110mg de cafeína. Energia equilibrada, foco e saciedade no ritual matinal.", price: 19.9, show_in: tudo, complements: [] },
  ] },
];

console.log("Cardápio oficial");
const r = resumirCatalogo(extrairCatalogo(pagina(CATALOGO)));
const item = (id) => r.categorias.flatMap((c) => c.itens).find((i) => i.id === id);

caso("lê o catálogo mesmo partido em pedaços", () => { assert.deepEqual(extrairCatalogo(pagina(CATALOGO)), CATALOGO); });
caso("página sem catálogo devolve null, não cardápio vazio", () => {
  assert.equal(extrairCatalogo("<html></html>"), null); assert.equal(extrairCatalogo(""), null); assert.equal(extrairCatalogo(null), null);
  assert.equal(cardapioDaPagina("<html></html>"), null); assert.equal(resumirCatalogo(null), null); assert.equal(resumirCatalogo([]), null);
});
caso("categorias na ordem do totem; fechada fica de fora", () => { assert.deepEqual(r.categorias.map((c) => c.curto), ["BENTÔLÉ", "SHAKES PROTEICOS", "Suplementos"]); });
caso("itens na ordem do totem; oculto, em breve e sem preço não entram", () => { assert.deepEqual(r.categorias[0].itens.map((i) => i.id), ["p1", "p2", "p3", "p4"]); });
caso("dinheiro em centavos inteiros", () => {
  assert.equal(centavos(14.9), 1490); assert.equal(centavos("74.5"), 7450); assert.equal(centavos("4,99"), 499); assert.equal(centavos(0), null); assert.equal(centavos("abc"), null);
  assert.equal(item("s1").centavos, 3990);
});
caso("sabor que substitui: cobra o maior entre sabor e item, mostra o menor", () => {
  assert.equal(item("p2").centavos, 790); assert.equal(item("p2").aPartir, true); // Limão a R$ 0 custa o preço do item
  assert.equal(item("p1").centavos, 1490); assert.equal(item("p1").aPartir, undefined);
});
caso("sabor que soma não mexe no preço do item; 'de/por' só quando o de é maior", () => {
  assert.equal(item("p3").centavos, 9600); assert.equal(item("p3").centavosDe, 10760); assert.equal(item("p1").centavosDe, undefined);
});
caso("sabores visíveis, na ordem; marca de terceiro acende o aviso", () => {
  assert.deepEqual(item("p1").sabores, ["Pistache", "Nutella"]); assert.deepEqual(item("p2").sabores, ["Limão", "Morango", "Dubai"]); assert.equal(r.marcas, true);
});
caso("nome sem espaço dobrado; CAIXA ALTA vira frase", () => {
  assert.equal(item("s1").nome, "MilkShake Pistache ZERO");
  assert.equal(item("s1").info, "Gelato de pistache zero açucar proteico batido com leite a escolha");
  assert.equal(infoSegura("400ml GELATO DE DOCE DE LEITE ZERO"), "400ml gelato de doce de leite zero");
  assert.equal(infoSegura("Embalagem prateada · peso aprox. 55 g"), "Embalagem prateada · peso aprox. 55 g");
});
caso("nota interna de operação não vai para a tela", () => { assert.equal(item("p4").info, ""); });
caso("alegação funcional sai inteira; composição fica", () => {
  assert.equal(item("u1").info, "Café proteico em sachê de 20g. 11g de proteína, 110mg de cafeína.");
  assert.equal(infoSegura("Melhora o sono."), ""); assert.equal(infoSegura("Shake 350ml\n25g proteína"), "Shake 350ml · 25g proteína");
});
caso("foto sai pelo totem, reduzida; endereço estranho não vira foto", () => {
  assert.equal(fotoOficial("/produtos/verao.webp"), `${PEDIR_ORIGEM}/_next/image?url=%2Fprodutos%2Fverao.webp&w=384&q=75`);
  assert.equal(fotoOficial("https://exemplo.com/a b.webp", 256), `${PEDIR_ORIGEM}/_next/image?url=https%3A%2F%2Fexemplo.com%2Fa%20b.webp&w=256&q=75`);
  assert.equal(fotoOficial(""), null); assert.equal(fotoOficial("javascript:alert(1)"), null); assert.equal(fotoOficial("http://inseguro.com/a.png"), null);
});
caso("a cópia conferida tem a forma que a tela espera", () => {
  const c = JSON.parse(fs.readFileSync(new URL("../src/novo/cardapio-oficial.json", import.meta.url), "utf8"));
  assert.ok(c.categorias.length >= 3); assert.ok(!Number.isNaN(Date.parse(c.conferidoEm)));
  for (const cat of c.categorias) for (const i of cat.itens) {
    assert.ok(i.nome && Number.isInteger(i.centavos) && i.centavos > 0, i.nome);
    assert.equal(i.imagem, undefined); // endereço de origem não vai para o site
    if (i.foto) assert.ok(fs.existsSync(new URL(`../public${i.foto}`, import.meta.url)), `foto ausente: ${i.foto}`);
  }
  assert.ok(!/magn[eé]sio|inositol|relief/i.test(JSON.stringify(c)));
});

console.log("Pedido agora");
const H = [{ open: "12:00", close: "17:00" }, { open: "12:00", close: "19:00" }, { open: "11:00", close: "19:00" }, { open: "11:00", close: "19:00" }, { open: "11:00", close: "19:30" }, { open: "11:00", close: "19:00" }, { open: "12:00", close: "20:00" }];
const loja = (x) => ({ entrega: false, retirada: false, horarios: H, expediente: "aberto", pausada: false, ...x });
const QUI_9H = new Date("2026-12-03T12:00:00Z"), QUI_14H = new Date("2026-12-03T17:00:00Z"), QUI_21H = new Date("2026-12-04T00:00:00Z"), SAB_22H = new Date("2026-12-06T01:00:00Z");

caso("relógio no fuso de São Paulo, 0 = domingo", () => {
  assert.deepEqual(agoraSP(QUI_9H), { dia: 4, min: 540 }); assert.deepEqual(agoraSP(QUI_21H), { dia: 4, min: 1260 }); assert.deepEqual(agoraSP(SAB_22H), { dia: 6, min: 1320 });
  assert.equal(hora(660), "11h"); assert.equal(hora(1170), "19h30");
});
caso("sem resposta do totem, não afirma nada", () => { assert.equal(pedidoAgora(null), null); assert.equal(pedidoAgora({}), null); assert.equal(pedidoAgora("x"), null); });
caso("antes de abrir: fechado, abre hoje", () => {
  const p = pedidoAgora({ praia_do_canto: loja(), jardim_camburi: loja() }, QUI_9H);
  assert.equal(p.aberto, false); assert.deepEqual(p.lojas[0].abre, { quando: "hoje", hora: "11h" });
  assert.equal(linhaLoja(p.lojas[0]), "Praia do Canto · abre hoje às 11h");
});
caso("aberto é o que o totem diz (retirada/entrega), com a hora de fechar do dia", () => {
  const p = pedidoAgora({ praia_do_canto: loja({ retirada: true, entrega: true }), jardim_camburi: loja({ retirada: true }) }, QUI_14H);
  assert.equal(p.aberto, true);
  assert.equal(linhaLoja(p.lojas[0]), "Praia do Canto · retirada e entrega até 19h30"); assert.equal(linhaLoja(p.lojas[1]), "Jardim Camburi · retirada até 19h30");
});
caso("dentro do horário e sem pedido: pausado, sem prometer a volta", () => {
  const p = pedidoAgora({ praia_do_canto: loja({ pausada: true }) }, QUI_14H);
  assert.equal(p.aberto, false); assert.equal(p.lojas[0].pausado, true); assert.equal(p.lojas[0].abre, undefined);
  assert.equal(linhaLoja(p.lojas[0]), "Praia do Canto · pedido pausado agora");
});
caso("depois de fechar: amanhã; na virada da semana, o domingo", () => {
  assert.equal(linhaLoja(pedidoAgora({ praia_do_canto: loja() }, QUI_21H).lojas[0]), "Praia do Canto · abre amanhã às 11h");
  assert.equal(linhaLoja(pedidoAgora({ praia_do_canto: loja() }, SAB_22H).lojas[0]), "Praia do Canto · abre amanhã às 12h");
});
caso("dia sem horário é pulado e vira o nome do dia", () => {
  const h = H.map((x, k) => (k === 5 || k === 6 ? null : x)); // sexta e sábado fechados
  assert.equal(linhaLoja(pedidoAgora({ praia_do_canto: loja({ horarios: h }) }, QUI_21H).lojas[0]), "Praia do Canto · abre domingo às 12h");
});
caso("horário fora do formato não vira promessa", () => {
  const p = pedidoAgora({ praia_do_canto: loja({ horarios: "11h" }) }, QUI_9H);
  assert.equal(p.lojas[0].abre, undefined); assert.equal(linhaLoja(p.lojas[0]), "Praia do Canto · fechada");
});

console.log("Fim de ano das lojas");
caso("Praia e Camburi: 24 e 31/12 até as 16h, 25/12 e 01/01 fechadas, e a semana volta sozinha", () => {
  // O painel guarda um horário antigo da Praia: a data especial vale por cima dele.
  const painel = { "praia-do-canto": { dias: { 4: [8, 20], 5: [8, 20] } } };
  for (const id of ["praia-do-canto", "jardim-camburi"]) for (const cfg of [null, painel]) {
    const em = (iso) => lojasAgora(cfg, new Date(iso)).find((l) => l.id === id);
    for (const dia of ["2026-12-24", "2026-12-31"]) {
      assert.equal(em(`${dia}T10:59:00-03:00`).abre, "hoje às 11h", `${id} ${dia}`);
      assert.equal(em(`${dia}T15:59:00-03:00`).fecha_as, "16h", `${id} ${dia}`);
      assert.equal(em(`${dia}T16:00:00-03:00`).aberta, false, `${id} ${dia}`);
      assert.equal(em(`${dia}T16:00:00-03:00`).abre, "sábado às 12h", `${id} ${dia}`);
    }
    for (const dia of ["2026-12-25", "2027-01-01"]) { assert.equal(em(`${dia}T14:00:00-03:00`).aberta, false); assert.equal(em(`${dia}T14:00:00-03:00`).hoje, "fechada hoje"); }
    assert.equal(em("2026-12-30T18:30:00-03:00").aberta, true, `${id}: 30/12 é dia normal`);
    assert.equal(em("2027-01-07T18:30:00-03:00").aberta, true, `${id}: 07/01 é quinta normal`);
  }
});
caso("as datas especiais aparecem no cartão e somem quando passam", () => {
  const datas = (id, dia) => datasEspeciais(LOJAS.find((l) => l.id === id).excecoes, new Date(`${dia}T22:00:00-03:00`));
  for (const id of ["praia-do-canto", "jardim-camburi"]) {
    assert.deepEqual(datas(id, "2026-12-24"), [["24 e 31/12", "11h–16h"], ["25/12 e 01/01", "fechado"]]);
    assert.deepEqual(datas(id, "2026-12-26"), [["31/12", "11h–16h"], ["01/01", "fechado"]]);
    assert.deepEqual(datas(id, "2027-01-02"), []);
  }
  assert.deepEqual(datas("shopping-vitoria", "2026-12-24")[0], ["24 e 31/12", "10h–18h"]);
  assert.deepEqual(datasEspeciais(undefined), []);
  for (const f of ["../src/novo/Novo.jsx", "../src/App.jsx"]) assert.match(fs.readFileSync(new URL(f, import.meta.url), "utf8"), /\.\.\.datasEspeciais\(l\.excecoes\)/, f);
});

console.log("Quiz de sabor");
const fixo = () => 0; // sem sorteio: empate fica na ordem do catálogo
caso("três perguntas, quatro opções cada, vindas de data.js", () => { assert.equal(PERGUNTAS.length, 3); for (const q of PERGUNTAS) { assert.ok(q.pergunta); assert.equal(q.opcoes.length, 4); } });
caso("restrição filtra de verdade, em todas as combinações", () => {
  for (const o of PERGUNTAS[0].opcoes) for (const m of PERGUNTAS[2].opcoes) {
    assert.equal(saborIdeal([o.valor, "nogluten", m.valor]).flags.gluten, false);
    assert.equal(saborIdeal([o.valor, "nolactose", m.valor]).flags.lactose, false);
    const p = saborIdeal([o.valor, "both", m.valor]); assert.ok(!p.flags.gluten && !p.flags.lactose);
  }
});
caso("objetivo pesa mais que momento, e o sabor tem o humor pedido", () => {
  const p = saborIdeal(["proteina", "none", "surprise"], fixo); assert.ok(p.moods.includes("proteina"));
  const q = saborIdeal(["refrescante", "none", "postreino"], fixo); assert.ok(q.moods.includes("refrescante"));
});
caso("sorteio só desempata: nunca passa na frente de quem pontuou", () => {
  for (let i = 0; i < 50; i++) assert.ok(saborIdeal(["premium", "none", "comfort"]).moods.some((h) => h === "premium" || h === "comfort"));
});
caso("sempre devolve um sabor do catálogo", () => { for (const o of PERGUNTAS[0].opcoes) assert.ok(PRODUCTS.includes(saborIdeal([o.valor, "none", "surprise"]))); });

/* ---------- pré-reservas de fim de ano ---------- */
const DEZ3 = new Date("2026-12-03T12:00:00Z"); // 09h em São Paulo
caso("reservas: preço em centavos inteiros; 'cerca de' nunca vira preço fechado", () => {
  for (const i of ITENS_RESERVA) { assert.ok(Number.isInteger(i.centavos) && i.centavos > 0, i.id); assert.ok(i.nome && i.variante && Array.isArray(i.falta)); }
  const por = Object.fromEntries(ITENS_RESERVA.map((i) => [i.id, precoReserva(i)]));
  assert.equal(por["torta-p"], "R$ 89,90");
  assert.equal(por["torta-g"], "R$ 189,90");
  assert.equal(por["aperol-6"], "cerca de R$ 80");
  assert.equal(por["aperol-caixa"], "cerca de R$ 80");
  assert.equal(new Set(ITENS_RESERVA.map((i) => i.id)).size, ITENS_RESERVA.length);
});
caso("reservas: peso e sabor ainda não confirmados não vão para a tela", () => {
  for (const i of ITENS_RESERVA) assert.ok(!/\d\s?g\b|sabor/i.test(`${i.nome} ${i.variante}`), i.id);
  assert.equal(RESERVAS.confirmado, false);
});
caso("reservas: todo item com Aperol é tratado como bebida alcoólica", () => {
  for (const i of ITENS_RESERVA) if (/aperol/i.test(`${i.nome} ${i.variante}`)) assert.equal(i.alcool, true, i.id);
  assert.equal(temAlcool(["torta-p"]), false);
  assert.equal(temAlcool(["torta-p", "aperol-caixa"]), true);
});
caso("reservas: data mínima = hoje em São Paulo + preparo, mesmo perto da meia-noite", () => {
  assert.equal(RESERVAS.preparoDias, 3);
  assert.equal(dataMinima(DEZ3), "2026-12-06");
  assert.equal(dataMinima(new Date("2026-12-04T02:30:00Z")), "2026-12-06"); // 23h30 do dia 3 em São Paulo
  assert.equal(dataMinima(new Date("2026-12-30T15:00:00Z")), "2027-01-02"); // vira o ano
});
caso("reservas: sem item não reserva; álcool exige maioridade; data respeita o preparo", () => {
  assert.equal(podeReservar({ itens: [], agora: DEZ3 }).ok, false);
  assert.equal(podeReservar({ itens: ["nao-existe"], agora: DEZ3 }).ok, false);
  assert.equal(podeReservar({ itens: ["torta-p"], agora: DEZ3 }).ok, true);
  assert.equal(podeReservar({ itens: ["aperol-6"], agora: DEZ3 }).ok, false);
  assert.equal(podeReservar({ itens: ["aperol-6"], maior: "sim", agora: DEZ3 }).ok, false);
  assert.equal(podeReservar({ itens: ["aperol-6"], maior: true, agora: DEZ3 }).ok, true);
  const cedo = podeReservar({ itens: ["torta-g"], data: "2026-12-05", agora: DEZ3 });
  assert.equal(cedo.ok, false); assert.ok(cedo.motivo.includes("06/12/2026"));
  assert.equal(podeReservar({ itens: ["torta-g"], data: "2026-12-06", agora: DEZ3 }).ok, true);
  assert.equal(podeReservar({ itens: ["torta-g"], data: "06/12/2026", agora: DEZ3 }).ok, false);
});
caso("reservas: a mensagem leva itens, loja, data e a declaração de maioridade", () => {
  const m = mensagemReserva({ itens: ["torta-p", "aperol-caixa"], loja: "praia-do-canto", data: "2026-12-20" });
  assert.ok(m.includes("Torta semifreddo (Pequena) · R$ 89,90"));
  assert.ok(m.includes("Caixa Aperol") && m.includes("cerca de R$ 80"));
  assert.ok(m.includes("Praia do Canto · 20/12/2026"));
  assert.ok(m.includes("18 anos"));
  const s = mensagemReserva({ itens: ["torta-g"] });
  assert.ok(s.includes("loja a combinar · data a combinar")); assert.ok(!s.includes("18 anos"));
});
caso("reservas: a retirada é só em loja com operação — o ponto do shopping não entra", () => {
  const tela = fs.readFileSync(new URL("../src/novo/Reservas.jsx", import.meta.url), "utf8");
  assert.match(tela, /\{LOJAS_OPERACAO\.map\(/, "a tela de reservas tem de listar LOJAS_OPERACAO");
  assert.doesNotMatch(tela, /\bLOJAS\b(?!_OPERACAO)/, "a tela de reservas voltou a usar LOJAS (com o ponto do shopping)");
  const ponto = LOJAS.find((l) => l.ponto);
  assert.ok(ponto, "LOJAS não tem mais ponto de venda: reveja este caso");
  const m = mensagemReserva({ itens: ["torta-p"], loja: ponto.id, data: "2026-12-20" });
  assert.ok(!m.includes(ponto.nome) && m.includes("loja a combinar"), "a mensagem aceitou retirada no ponto do shopping");
});
caso("reservas: sem endereço do pedido online, o botão é o WhatsApp da loja; com endereço, é só ele", () => {
  assert.equal(RESERVAS.url, null);
  assert.equal(RESERVAS.whats, ZAP);
  const l = linkReserva({ itens: ["torta-p"] });
  assert.ok(l.startsWith(`https://wa.me/${ZAP}?text=`));
  assert.ok(decodeURIComponent(l.split("text=")[1]).includes("Torta semifreddo"));
  const antes = RESERVAS.url;
  try { RESERVAS.url = "https://totem.bentogelateria.com/pedir?colecao=fim-de-ano"; assert.equal(linkReserva({ itens: [] }), RESERVAS.url); }
  finally { RESERVAS.url = antes; }
});

/* ---------- orçamento de evento em 3 passos ---------- */
caso("evento: data de hoje em diante, no fuso de São Paulo", () => {
  assert.equal(hojeSP(new Date("2026-12-04T02:30:00Z")), "2026-12-03");
  assert.equal(dataOk("2026-12-03", DEZ3), true);
  assert.equal(dataOk("2026-12-02", DEZ3), false);
  assert.equal(dataOk("", DEZ3), false);
  assert.equal(dataOk("03/12/2026", DEZ3), false);
});
caso("evento: convidados do mínimo da regra até o teto da tela, só inteiros", () => {
  assert.equal(convidadosOk(EV_MIN), true); assert.equal(convidadosOk(EV_MIN - 1), false);
  assert.equal(convidadosOk(EV_MAX_TELA), true); assert.equal(convidadosOk(EV_MAX_TELA + 1), false);
  assert.equal(convidadosOk(NaN), false); assert.equal(convidadosOk(60.5), false);
});
caso("evento: só cabe o formato que a regra aceita, e o sugerido sempre cabe", () => {
  const cabe = (n) => formatosPara(n).filter((f) => f.cabe).map((f) => f.id);
  assert.deepEqual(cabe(20), ["caixa"]);
  assert.deepEqual(cabe(45), ["caixa", "balcao"]);
  assert.deepEqual(cabe(80), ["balcao"]);
  assert.deepEqual(cabe(81), ["carrinho"]);
  for (const n of [20, 30, 60, 61, 80, 81, 300, 500]) assert.ok(cabe(n).includes(formatoSugerido(n)), String(n));
  assert.ok(formatosPara(50).find((f) => f.id === "carrinho").faixa.includes("81"));
});
caso("evento: a estimativa é a do calcEvento, sem logística; formato que não cabe não tem preço", () => {
  const q = estimativa(60, "balcao");
  assert.deepEqual(q, calcEvento(60, "Mix (gelatos + picolés)", [], null, "balcao"));
  assert.equal(q.total, 60 * EV_PRECO_PESSOA); assert.equal(q.logistica, null);
  assert.equal(estimativa(60, "carrinho"), null);
  assert.equal(estimativa(100, "caixa"), null);
  assert.equal(estimativa(10, "caixa"), null);
  assert.equal(estimativa(60, "inexistente"), null);
});
caso("evento: contato exige nome, WhatsApp com DDD e autorização", () => {
  assert.equal(contatoOk({ nome: "Ana Lima", zap: "(27) 99999-0000", consent: true }), true);
  assert.equal(contatoOk({ nome: "An", zap: "(27) 99999-0000", consent: true }), false);
  assert.equal(contatoOk({ nome: "Ana Lima", zap: "99999-0000", consent: true }), false);
  assert.equal(contatoOk({ nome: "Ana Lima", zap: "(27) 99999-0000", consent: false }), false);
});
caso("evento: o lead usa os campos que /api/lead grava e diz de onde veio", () => {
  const l = leadEvento({ nome: " Ana Lima ", zap: "(27) 99999-0000", local: "Vila Velha", data: "2026-12-20", n: 60, formatoId: "balcao" });
  assert.equal(l.stage, "orçamento"); assert.equal(l.nome, "Ana Lima"); assert.equal(l.phone, "(27) 99999-0000");
  assert.equal(l.data, "2026-12-20"); assert.equal(l.convidados, 60); assert.equal(l.formato, "Balcão Bentô");
  assert.equal(l.total, 1620); assert.equal(l.base, 1620); assert.equal(l.km, null); assert.equal(l.logistica, null);
  assert.ok(/site novo/i.test(l.obs));
  const aceitos = fs.readFileSync(new URL("../api/lead.js", import.meta.url), "utf8");
  for (const k of Object.keys(l)) assert.ok(new RegExp(`\\b${k}:`).test(aceitos), `/api/lead não grava "${k}"`);
  assert.equal(leadEvento({ nome: "Ana Lima", zap: "27999990000", data: "2026-12-20", n: 60, formatoId: "carrinho" }), null);
});
caso("evento: o resumo do WhatsApp traz data, convidados, formato e valor", () => {
  const dados = { nome: "Ana Lima", local: "", data: "2026-12-20", n: 60, formatoId: "balcao" };
  const m = mensagemEvento(dados);
  assert.ok(m.includes("20/12/2026") && m.includes("*Convidados:* 60") && m.includes("Balcão Bentô") && m.includes("R$ 1.620,00"));
  assert.ok(!m.includes("*Local:*"));
  assert.ok(linkWhatsEvento(dados).startsWith(`https://wa.me/${ZAP}?text=`));
});
caso("evento: a prévia abre na faixa do carrinho (a foto que diz 'evento' à primeira vista)", () => {
  assert.ok(convidadosOk(EV_CONVIDADOS_INICIAL));
  assert.equal(formatoSugerido(EV_CONVIDADOS_INICIAL), "carrinho");
  const css = fs.readFileSync(new URL("../src/novo/novo.css", import.meta.url), "utf8");
  for (const f of ["carrinho", "balcao", "caixa"]) assert.ok(css.includes(`.n-tile-fundo[data-formato="${f}"]`), f);
});

/* ---------- WellPro ---------- */
caso("wellpro: 7 check-ins; link do app só existe se for https de verdade", () => {
  assert.equal(WELLPRO.checkins, 7);
  assert.ok(WELLPRO.url === null || /^https:\/\/[^\s]+$/.test(WELLPRO.url));
});
/* ---------- sabor de Natal do Bistrô ---------- */
caso("natal: só aparece com o sabor no pedido online, com o preço de lá e o aviso de glúten", () => {
  const com = (sabores, id = ITEM_MINI) => ({ categorias: [{ itens: [{ id, nome: "Bistrô", centavos: 1590, sabores }] }] });
  assert.equal(natalNoPedido(null), null);
  assert.equal(natalNoPedido(com(["Pistache"])), null, "sabor desligado no totem não fica na página");
  assert.equal(natalNoPedido(com([NATAL.sabor], "outro-item")), null);
  assert.equal(natalNoPedido(com(["Pistache", NATAL.sabor])).centavos, 1590);
  assert.match(NATAL.gluten, /pode conter glúten/i);
  assert.ok(fs.existsSync(new URL(`../public${NATAL.foto}`, import.meta.url)));
  const tela = fs.readFileSync(new URL("../src/novo/Natal.jsx", import.meta.url), "utf8");
  assert.ok(tela.includes("{n.gluten}") && tela.includes("reais(n.centavos)"), "a tela perdeu o aviso ou digitou o preço");
  assert.ok(!/sem gl[uú]ten|a[cç][uú]car|prote[ií]n|kcal/i.test(tela + JSON.stringify(NATAL)), "sem ficha técnica não há alegação");
});
/* ---------- shakes ---------- */
const COPIA_CARDAPIO = JSON.parse(fs.readFileSync(new URL("../src/novo/cardapio-oficial.json", import.meta.url), "utf8"));
const base = (name, price, extra = {}) => ({ name, price: String(price), order: 0, show_in: tudo, ...extra });
const grupoBase = (items, extra = {}) => ({ name: "BASE", is_flavor: false, flavor_pricing: "soma", min: 1, max: 1, show_in: tudo, items, ...extra });
const umShake = (extra) => resumirCatalogo([{ name: "SHAKES", open: true, order: 0, show_in: tudo, products: [{ id: "s", name: "Shake", price: 33.9, order: 0, show_in: tudo, ...extra }] }]).categorias[0].itens[0];
caso("shakes: a base sai do pedido com o acréscimo em centavos, da inclusa para a mais cara", () => {
  const it = umShake({ complements: [grupoBase([base("LEITE INTEGRAL 150ml", 2, { order: 1 }), base("LEITE AMÊNDOAS 150ml", 5, { order: 2 }), base("ÁGUA 150ml", 0, { order: 3 }), base("Escondida", 1, { show_in: { app: false } })])] });
  assert.deepEqual(it.bases, [{ nome: "Água", centavos: 0 }, { nome: "Leite integral", centavos: 200 }, { nome: "Leite amêndoas", centavos: 500 }]);
  assert.equal(it.centavos, 3390); assert.equal(it.aPartir, undefined);
  // Só vale como base a escolha única e obrigatória: "adicionais" não é base.
  assert.equal(umShake({ complements: [grupoBase([base("Whey", 9.9)], { min: 0, max: 2 })] }).bases, undefined);
  assert.equal(umShake({ complements: [grupoBase([base("Para viagem", 5.5)], { name: "Para viagem" })] }).bases, undefined);
});
caso("shakes: whey obrigatório que soma ao preço vira 'a partir de'; kit de sabores a R$ 0 não", () => {
  const whey = (ps, min = 1) => umShake({ complements: [{ name: "Proteinas", is_flavor: true, flavor_pricing: "soma", min, max: 2, show_in: tudo, items: ps.map((p, i) => sabor(`w${i}`, p)) }] });
  assert.deepEqual([whey([0, 5, 3]).centavos, whey([0, 5, 3]).aPartir], [3390, true]);
  assert.deepEqual([whey([2, 5]).centavos, whey([2, 5]).aPartir], [3590, true]);
  assert.equal(whey([0, 0]).aPartir, undefined);
  assert.equal(whey([0, 5], 0).aPartir, undefined, "opcional não muda o preço do item");
});
caso("shakes: a vitrine casa com o cardápio (id, nome e preço); item fora do pedido sai", () => {
  const v = montarVitrine(COPIA_CARDAPIO), itens = COPIA_CARDAPIO.categorias.flatMap((c) => c.itens);
  assert.equal(v.length, VITRINE.length, "sabor da vitrine sem item na cópia do cardápio");
  for (const x of v) {
    const it = itens.find((i) => i.id === x.item);
    assert.ok(it.nome.endsWith(x.nome), `${it.nome} ≠ ${x.nome}`);
    assert.ok(x.bases.length >= 2);
    // Um "a partir de" só, lido do pedido: o menor da linha com a base mais barata.
    assert.equal(x.centavos, v[0].centavos);
    if (!x.precoDaLinha) assert.ok(it.centavos + Math.min(...it.bases.map((b) => b.centavos)) >= x.centavos, x.nome);
    assert.ok(x.bases.every((b) => !("centavos" in b) && !("acrescimo" in b)), "acréscimo de base não vai para a tela");
  }
  assert.equal(v[0].centavos, 3390, "o preço da linha mudou no pedido: confira com o dono antes de atualizar aqui");
  const sem = { categorias: COPIA_CARDAPIO.categorias.map((c) => ({ ...c, itens: c.itens.filter((i) => i.id !== VITRINE[0].item) })) };
  assert.deepEqual(montarVitrine(sem).map((x) => x.id), VITRINE.slice(1).map((x) => x.id));
  assert.deepEqual(montarVitrine(null), []);
});
caso("shakes: caloria e proteína só com ficha, e a da base certa", () => {
  for (const x of montarVitrine(COPIA_CARDAPIO)) {
    const f = SHAKES.find((s) => s.id === x.ficha);
    if (!x.ficha) { assert.ok(x.bases.every((b) => !("kcal" in b) && !("proteina" in b)), x.nome); assert.equal(x.alergicos, null); continue; }
    assert.ok(f, `ficha ${x.ficha} não existe`); assert.match(x.alergicos, /LEITE/);
    for (const b of x.bases) { const r = f.nutrition.find((l) => l.liquid === b.nome); assert.deepEqual([b.kcal, b.proteina], [r.kcal, r.prot], `${x.nome} com ${b.nome}`); }
  }
  // O Choco Power da ficha é outra receita (cacau 100%): não empresta a tabela.
  assert.equal(VITRINE.find((x) => x.id === "creamy-chocolate").ficha, null);
  assert.deepEqual(["ÁGUA 150ml", "Leite amêndoas", "Leite A2 integral", "Suco"].map(liquidoDa), ["Água", "Leite de amêndoas", "Leite integral", null]);
});
caso("vitrines: a volta fecha no caminho curto e o arrasto anda no máximo um sabor", () => {
  assert.deepEqual([distancia(0, 3, 4), distancia(3, 0, 4), distancia(1, 0, 4), distancia(0, 0, 4)], [1, -1, 1, 0]);
  assert.deepEqual([indice(-1, 4), indice(4, 4), indice(2.4, 4)], [3, 0, 2]);
  assert.equal(paradaDo(.2, 0, 0), 0); assert.equal(paradaDo(.6, 0, 0), 1); assert.equal(paradaDo(.2, 0, .004), 1);
  assert.equal(paradaDo(2.7, 0, .01), 1); assert.equal(paradaDo(-.3, 0, -.004), -1);
});
const lum = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const confereVitrine = (itens, pasta, extras = []) => {
  for (const x of itens) {
    for (const arq of [x.id, `${x.id}-textura`, ...extras.map((e) => x.id + e), ...x.pecas.map((p) => p[0]), ...x.perto.map((p) => `${p}-perto`)]) assert.ok(fs.existsSync(new URL(`../public/novo/${pasta}/${arq}.webp`, import.meta.url)), arq);
    const [claro, escuro] = [lum(x.fundo), lum(x.tinta)].sort((a, b) => b - a), c = (claro + .05) / (escuro + .05);
    assert.ok(c >= 7, `${x.id}: contraste ${c.toFixed(1)}`);
    assert.equal(new Set(x.pecas.map((p) => p[0])).size, x.pecas.length, `${x.id}: ingrediente repetido`);
  }
};
const NOVO_JSX = fs.readFileSync(new URL("../src/novo/Novo.jsx", import.meta.url), "utf8");
caso("shakes: vêm logo depois dos picolés, com toda imagem no lugar e texto legível no fundo", () => {
  assert.match(NOVO_JSX, /<Hero [^>]*\/>\s*\{ORDEM_PAGINA\.map/);
  assert.match(NOVO_JSX, /const ORDEM_PAGINA = \["shakes",/);
  confereVitrine(VITRINE, "shakes");
});
caso("picolés: só entra na vitrine 'proteica' sabor com a alegação na ficha", () => {
  const v = montarPicoles(COPIA_CARDAPIO), produto = (x) => PRODUCTS.find((p) => p.id === `bentole-${x.id}`);
  // Só falta na abertura quem está em validação; aprovada a ficha, o sabor volta sozinho.
  assert.deepEqual(PICOLES.filter((x) => !v.some((y) => y.id === x.id)).map((x) => x.id), PICOLES.filter((x) => produto(x).emValidacao).map((x) => x.id));
  assert.ok(v.length >= 3 && v[0].id === PICOLES[0].id);
  for (const x of v) {
    const p = PRODUCTS.find((q) => q.id === x.produto);
    assert.equal(x.alegacoes[0], proteinClaim(p)); assert.ok(x.alegacoes[0], x.nome);
    assert.equal(x.alegacoes[1], sugarClaim(p) ? sugarClaim(p).label : undefined, x.nome);
    assert.deepEqual([x.nome, x.n, x.porcao], [p.name, p.nutrition, p.portionLabel]);
  }
  assert.equal(proteinClaim(PRODUCTS.find((p) => p.id === "bentole-framboesa-duo")), null);
  assert.ok(!v.some((x) => x.id === "framboesa-duo"));
  // O Dubai tem açúcar adicionado: não pode ganhar a alegação dos outros.
  assert.equal(sugarClaim(PRODUCTS.find((p) => p.id === "bentole-choco-dubai")), null);
});
caso("picolés: preço é o do mini no pedido; sem o item, sai o preço e fica o picolé", () => {
  const mini = COPIA_CARDAPIO.categorias.flatMap((c) => c.itens).find((i) => i.id === ITEM_MINI);
  assert.match(mini.nome, /^BENTÔLÉ P Proteico/);
  assert.ok(montarPicoles(COPIA_CARDAPIO).every((x) => x.centavos === mini.centavos));
  assert.ok(montarPicoles(null).every((x) => x.centavos === null)); assert.equal(montarPicoles(null).length, montarPicoles(COPIA_CARDAPIO).length);
});
caso("picolés: imagens no lugar, texto legível e a mesma cor antes e depois de o JS chegar", () => {
  confereVitrine(PICOLES, "picoles", ["-mini"]);
  const primeiro = montarPicoles(null)[0], cor = hex(primeiro.fundo), rgb = `rgb(${primeiro.fundo.join(" ")})`;
  const le = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(le("../index.html").includes(`html.home-nova body { background: ${cor}; }`));
  assert.ok(le("../index.html").includes(`/novo/picoles/${primeiro.id}.webp`), "o preload não é o do primeiro sabor");
  assert.ok(le("../novo.html").includes(`content="${cor}"`));
  assert.ok(le("../src/paleta.css").includes(`--vt-fundo: ${rgb}`));
});

caso("telas novas não trazem o item que saiu do site nem citam IA", () => {
  for (const f of ["picoles.js", "Hero.jsx", "vitrine.js", "VitrineCamadas.jsx", "shakes.js", "Shakes.jsx", "reservas.js", "Reservas.jsx", "evento-passos.js", "Evento.jsx", "wellpro.js", "WellPro.jsx", "natal.js", "Natal.jsx"]) {
    const t = fs.readFileSync(new URL(`../src/novo/${f}`, import.meta.url), "utf8");
    assert.ok(!/magn[eé]sio|inositol|relief/i.test(t), f);
    // "IA" só em maiúsculas: o caminho de import "../ia/catalogo.js" não é menção.
    assert.ok(!/\bIA\b/.test(t) && !/claude|intelig[eê]ncia artificial/i.test(t), f);
  }
});

/* ---------- quem abre a home nova (script data-rota-home do index.html) ---------- */
const INDEX = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ROTA = (INDEX.match(/<script data-rota-home>([\s\S]*?)<\/script>/) || [])[1];
const CLASSICO = JSON.parse((ROTA || "").match(/var CLASSICO = (\[[^\]]*\])/)?.[1] ?? "[]");
/* Roda o script do index.html como o navegador rodaria, com um endereço de mentira. */
const rota = (endereco) => {
  const u = new URL(endereco, "https://bentogelateria.com");
  const metas = { 'meta[name="theme-color"]': { content: "#F6F1E7" }, 'meta[name="viewport"]': { content: "width=device-width, initial-scale=1.0" } };
  for (const m of Object.values(metas)) m.setAttribute = (k, v) => { m[k] = v; };
  const classes = [];
  const ctx = { location: { pathname: u.pathname, search: u.search }, URLSearchParams,
    document: { documentElement: { classList: { add: (c) => classes.push(c) } }, querySelector: (q) => metas[q] || null } };
  ctx.window = ctx;
  vm.runInNewContext(ROTA, ctx);
  return { nova: ctx.__bentoHomeNova, classes, tema: metas['meta[name="theme-color"]'].content, viewport: metas['meta[name="viewport"]'].content };
};
const arquivos = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? arquivos(`${dir}/${d.name}`) : /\.jsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));
const SRC = new URL("../src", import.meta.url).pathname;

caso("rota: a regra existe no index.html e a entrada principal só lê o sinal", () => {
  assert.ok(ROTA && CLASSICO.length > 0);
  const main = fs.readFileSync(`${SRC}/main.jsx`, "utf8");
  assert.ok(main.includes("window.__bentoHomeNova === true") && !/URLSearchParams/.test(main));
});
caso("rota: home, campanha, endereço solto e os atalhos do site novo abrem a home nova", () => {
  for (const e of ["/", "/index.html", "/?utm_source=instagram&utm_medium=bio", "/?fbclid=abc", "/?gclid=x&gad_source=1", "/?cardapio", "/?evento", "/#lojas", "/qualquer-coisa", "/?cardapio=1&utm_campaign=natal"]) {
    assert.equal(rota(e).nova, true, e);
  }
  const r = rota("/");
  assert.deepEqual(r.classes, ["home-nova"]);
  assert.equal(r.tema, hex(PICOLES[0].fundo)); // o topo é a cor do primeiro picolé da abertura
  assert.ok(r.viewport.includes("viewport-fit=cover"));
});
caso("rota: todo link que o site clássico atende continua nele, sozinho ou com campanha junto", () => {
  for (const k of CLASSICO) {
    assert.equal(rota(`/?${k}`).nova, false, k);
    assert.equal(rota(`/?utm_source=ig&${k}=1`).nova, false, k);
  }
  for (const e of ["/?ia=tem%20sem%20lactose", "/?contrato=abc123", "/?amigo=ANA10", "/?vagas=Atendente&unidades=praia-do-canto", "/?classico"]) assert.equal(rota(e).nova, false, e);
  const r = rota("/?eventos");
  assert.deepEqual(r.classes, []);
  assert.equal(r.tema, "#F6F1E7");
  assert.ok(!r.viewport.includes("viewport-fit"));
});
caso("rota: /movimento segue com o site próprio", () => {
  for (const e of ["/movimento", "/movimento/", "/movimento/parceiros", "/movimento/convite/abc"]) assert.equal(rota(e).nova, false, e);
  assert.equal(rota("/movimentos").nova, true);
});
caso("rota: toda chave de endereço lida pelo site clássico está na lista (menos o cardápio, que agora é o oficial)", () => {
  const lidas = new Set();
  for (const f of arquivos(SRC)) {
    if (/\/src\/(novo|proto|ui)\//.test(f)) continue;
    for (const m of fs.readFileSync(f, "utf8").matchAll(/\.(?:has|get|getAll)\(\s*["']([A-Za-z_]+)["']\s*\)/g)) lidas.add(m[1]);
  }
  assert.ok(lidas.has("eventos") && lidas.has("ia") && lidas.has("contrato"), "a busca não achou as chaves conhecidas");
  lidas.delete("cardapio");
  assert.deepEqual([...lidas].filter((k) => !CLASSICO.includes(k)), []);
});
caso("rota: todo link do site novo para um fluxo antigo cai no site clássico", () => {
  const chaves = new Set();
  for (const f of arquivos(`${SRC}/novo`)) for (const m of fs.readFileSync(f, "utf8").matchAll(/["'`]\/\?([A-Za-z_]+)/g)) chaves.add(m[1]);
  assert.ok(chaves.has("eventos") && chaves.has("privacidade") && chaves.has("classico"));
  assert.deepEqual([...chaves].filter((k) => !CLASSICO.includes(k)), []);
});
caso("rota: preload de banner e flutuantes do site clássico não entram na home nova", () => {
  assert.ok(INDEX.includes("if (!window.__bentoHomeNova) try {"));
  assert.ok(INDEX.includes('!location.pathname.startsWith("/movimento") && !window.__bentoHomeNova'));
  // O sinal precisa existir antes de quem o lê.
  assert.ok(INDEX.indexOf("<script data-rota-home>") < INDEX.indexOf("if (!window.__bentoHomeNova) try {"));
});
caso("rota: telas internas de exemplo só na entrada de protótipo", () => {
  const novo = fs.readFileSync(`${SRC}/novo/Novo.jsx`, "utf8");
  for (const m of novo.matchAll(/^.*href="\?painel".*$/gm)) assert.ok(m[0].includes("{prototipo &&"), m[0].trim().slice(0, 80));
  assert.ok(novo.includes('prototipo && new URLSearchParams(window.location.search).has("painel")'));
  assert.ok(fs.readFileSync(`${SRC}/novo/main.jsx`, "utf8").includes("<Novo prototipo />"));
  assert.ok(/<Novo \/>/.test(fs.readFileSync(`${SRC}/novo/Home.jsx`, "utf8")));
});

/* ---------- campos de cor: a paleta única do site novo ---------- */
caso("campos de cor: tinta com 7:1 ou mais sobre o fundo, e o texto secundário com 4,5:1", () => {
  const css = fs.readFileSync(new URL("../src/paleta.css", import.meta.url), "utf8");
  const campos = [...css.matchAll(/^\.is-(\w+) \{ --vt-fundo: rgb\((\d+) (\d+) (\d+)\); --vt-tinta: rgb\((\d+) (\d+) (\d+)\); \}/gm)];
  assert.deepEqual(campos.map((m) => m[1]).sort(), ["aperol", "ambar", "cacau", "ceu", "papel", "pist", "rosa", "verde"].sort());
  const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const [, nome, ...c] of campos) {
    const n6 = c.map(Number), fundo = n6.slice(0, 3), tinta = n6.slice(3), suave = tinta.map((v, k) => v * .82 + fundo[k] * .18);
    assert.ok(razao(tinta, fundo) >= 7, `is-${nome}: ${razao(tinta, fundo).toFixed(2)}`);
    assert.ok(razao(suave, fundo) >= 4.5, `is-${nome} (texto secundário): ${razao(suave, fundo).toFixed(2)}`);
  }
});
caso("todo Bentôlé tem o recorte do cartão e o campo de cor do sabor; gelato não tem", () => {
  const picoles = PRODUCTS.filter((p) => p.id.startsWith("bentole-"));
  assert.ok(picoles.length >= 12);
  for (const p of picoles) {
    const v = visualPicole(p.id);
    assert.ok(v, `${p.id} sem visual`);
    assert.ok(fs.existsSync(new URL(`../public${v.foto}`, import.meta.url)), v.foto);
    assert.match(v.estilo["--vt-fundo"], /^rgb\(\d+ \d+ \d+\)$/);
  }
  for (const p of PRODUCTS.filter((x) => x.category === "gelato")) assert.equal(visualPicole(p.id), null);
});
caso("sabor em validação: nenhuma alegação, glúten a confirmar e fora do filtro sem glúten", () => {
  const l = PRODUCTS.filter((p) => p.emValidacao);
  for (const p of l) {
    assert.deepEqual([sugarClaim(p), proteinClaim(p), fiberClaim(p)], [null, null, null], p.id);
    assert.ok(p.estimated && ALLERGENS[p.id].length, p.id);
    // Verdadeiro de propósito: `!p.flags.gluten` é o filtro "sem glúten" do site todo.
    assert.ok(p.flags.gluten, p.id);
    // Trigo na receita (kadaif do Dubai) não vira "a confirmar": segue "contém".
    assert.match(textoGluten(p), ALLERGENS[p.id].includes("TRIGO") ? /^Contém glúten$/ : /confirme/, p.id);
    // Ficha já publicada e em revisão não pode dizer que ninguém conferiu.
    if (p.emRevisao) assert.match(avisoValidacao(p), /em revisão/); else assert.match(avisoValidacao(p), /sem a conferência/);
    assert.ok(!p.moods.some((m) => ["proteina", "zerocal", "leve"].includes(m)), p.id);
    assert.doesNotMatch(`${p.sub} ${p.description}`, /prote[íi]na|zero|sem (adi|gl[úu]ten|lactose)|fibra/i, p.id);
  }
  assert.deepEqual(l.filter((p) => p.emRevisao).map((p) => p.id), ["bentole-choco-dubai", "bentole-framboesa-duo", "bentole-choco-dubai-g", "bentole-framboesa-duo-g"]);
  // Em revisão, a receita segue por batelada: o G não dobra a quantidade.
  const qtd = (id) => PRODUCTS.find((p) => p.id === id).ingredients.map((i) => i.qty); assert.deepEqual(qtd("bentole-choco-dubai-g"), qtd("bentole-choco-dubai"));
  // Conta impossível já publicada: o Pistache saiu com 61 kcal, menos que a proteína e a gordura dele somam.
  for (const p of PRODUCTS) assert.ok(p.nutrition.kcal >= p.nutrition.protein * 4 + p.nutrition.fat * 9 - 3, `${p.id}: ${p.nutrition.kcal} kcal não cobre proteína e gordura`);
  assert.match(avisoMarcas(PRODUCTS), /Kinder Bueno, Nutella/); assert.equal(avisoMarcas([{ name: "Coco" }]), null);
});

caso("tabela escondida (Framboesa Duo): todo arquivo que mostra número pergunta antes", () => {
  const l = PRODUCTS.filter(semTabela);
  assert.deepEqual(l.map((p) => p.id), ["bentole-framboesa-duo", "bentole-framboesa-duo-g"]);
  for (const p of l) {
    // Esconder a tabela não esconde o que protege quem tem alergia.
    assert.ok(ALLERGENS[p.id].length && p.ingredients.length, p.id);
    assert.match(avisoValidacao(p), /^Tabela nutricional em revisão/);
    assert.deepEqual([lupaFrontal(p), sugarClaim(p), proteinClaim(p), fiberClaim(p)], [[], null, null, null]);
    assert.doesNotMatch(`${p.sub} ${p.description} ${avisoValidacao(p)}`, /\d+(,\d+)? ?(g|kcal|mg)\b/, p.id);
  }
  // Tela nova que leia `nutrition` de qualquer sabor precisa tratar o caso. Estes leem
  // só gelato, só quem tem alegação de proteína ou só shake.
  const LIVRES = ["src/data.js", "src/novo/Hero.jsx", "src/novo/picoles.js", "src/novo/Shakes.jsx", "src/novo/shakes.js"];
  const dir = (d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dir(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of ["src", "lib", "api", "scripts"].flatMap(dir).filter((x) => /\.(js|jsx|mjs)$/.test(x) && !/\/(test|check)-|src\/video\/|overrides/.test(x))) {
    const s = fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    if (/PRODUCTS/.test(s) && /\.nutrition\b|nutrition\[/.test(s) && !LIVRES.includes(f)) assert.match(s, /semTabela/, `${f} lê a tabela sem perguntar se ela está escondida`);
  }
  // O story é a tabela em imagem: não pode voltar ao site enquanto ela estiver escondida.
  assert.ok(!fs.existsSync(new URL("../public/social/framboesa-duo-tabela-nutricional-story.png", import.meta.url)));
});

console.log(`\nSite novo: ${n} casos passaram.`);
