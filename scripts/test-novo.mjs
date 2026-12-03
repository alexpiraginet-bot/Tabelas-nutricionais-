// Trava as regras do site novo que não podem errar em silêncio: o cardápio
// oficial (leitura da página do pedido, preço por sabor, texto que sai da
// tela), a resposta de "dá para pedir agora" e o quiz de sabor.
// Sem rede: a página é montada aqui, no mesmo formato que o totem entrega.
import assert from "node:assert/strict";
import fs from "node:fs";
import { extrairCatalogo, resumirCatalogo, cardapioDaPagina, infoSegura, centavos, fotoOficial, PEDIR_ORIGEM } from "../lib/cardapio-oficial.js";
import { pedidoAgora, linhaLoja, agoraSP, hora } from "../src/novo/pedido-agora.js";
import { PERGUNTAS, saborIdeal } from "../src/novo/quiz.js";
import { PRODUCTS } from "../src/data.js";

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

console.log(`\nSite novo: ${n} casos passaram.`);
