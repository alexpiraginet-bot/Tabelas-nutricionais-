// Trava o que o buscador lê sobre as lojas e sobre a página de busca local:
//
// 1. O JSON-LD do index.html (endereço, coordenada e horário de cada loja) é
//    escrito à mão e tem de bater com src/lojas.js, a fonte única. Horário só
//    é conferido na loja que o declara: loja com horário ainda em confirmação
//    fica sem openingHoursSpecification, e isso é permitido.
// 2. /sorvete-proteico-vitoria é gerada dos dados: toda loja e todo sabor
//    aparecem, os números são os das tabelas, e não há alegação de açúcar
//    para a linha inteira (Extra Dark, Maracujá e Chocolate Dubai levam
//    açúcar adicionado).
// 3. A rota e o sitemap apontam para a página.
// 4. Os textos escritos à mão que contam ou listam as lojas (descrição da home,
//    BentôBytes, "Onde compro?") citam toda loja de src/lojas.js e não voltam a
//    dizer "duas lojas": foi o que ficou velho quando entrou a terceira.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LOJAS } from "../src/lojas.js";
import { PRODUCTS, SHAKES, sugarClaim } from "../src/data.js";
import { calculoShake, calculoShakeTexto } from "../src/ia/catalogo.js";
import { montarSorveteProteico, fatosSorvete, SORVETE_PATH } from "./generate-seo-pages.mjs";

const ler = (rel) => readFile(new URL(rel, import.meta.url), "utf8");
let n = 0;
const caso = (nome, fn) => { fn(); n++; console.log(`  ok  ${nome}`); };

const index = await ler("../index.html");
const bloco = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(bloco, "index.html sem JSON-LD das lojas");
const nos = JSON.parse(bloco[1]);

const DIAS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hhmm = (h) => String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");

caso("JSON-LD tem um estabelecimento por loja, com endereço e coordenada de src/lojas.js", () => {
  assert.equal(nos.length, LOJAS.length, "número de estabelecimentos no JSON-LD difere de LOJAS");
  for (const l of LOJAS) {
    const no = nos.find((x) => x["@id"] === `https://bentogelateria.com/#${l.id}`);
    assert.ok(no, `JSON-LD sem a loja ${l.id}`);
    assert.ok(l.endereco.includes(no.address.streetAddress), `${l.id}: rua do JSON-LD não está no endereço de lojas.js`);
    assert.equal(no.geo.latitude, l.lat, `${l.id}: latitude`);
    assert.equal(no.geo.longitude, l.lng, `${l.id}: longitude`);
    assert.equal(no.telephone.replace(/\D/g, ""), l.zap, `${l.id}: telefone`);
  }
});

caso("horário declarado no JSON-LD é o de src/lojas.js, dia a dia", () => {
  let conferidas = 0;
  for (const l of LOJAS) {
    const no = nos.find((x) => x["@id"] === `https://bentogelateria.com/#${l.id}`);
    if (!no.openingHoursSpecification) continue;
    conferidas++;
    const doSchema = {};
    for (const e of no.openingHoursSpecification) {
      for (const d of [].concat(e.dayOfWeek)) {
        assert.ok(DIAS.includes(d), `${l.id}: dia desconhecido ${d}`);
        assert.equal(doSchema[d], undefined, `${l.id}: ${d} declarado duas vezes`);
        doSchema[d] = [e.opens, e.closes];
      }
    }
    for (let d = 0; d <= 6; d++) {
      const par = l.dias[d];
      assert.deepEqual(doSchema[DIAS[d]], par ? [hhmm(par[0]), hhmm(par[1])] : undefined, `${l.id}: ${DIAS[d]} difere de lojas.js`);
    }
  }
  assert.ok(conferidas >= 1, "nenhuma loja com horário no JSON-LD");
});

const html = montarSorveteProteico();
const texto = html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

caso("página de busca local traz toda loja com endereço, horário e WhatsApp", () => {
  for (const l of LOJAS) {
    assert.ok(texto.includes(l.nome), `sem a loja ${l.nome}`);
    assert.ok(texto.includes(l.endereco), `sem o endereço de ${l.nome}`);
    for (const [dia, hora] of l.resumo) assert.ok(texto.includes(`${dia} ${hora}`), `${l.nome}: sem "${dia} ${hora}"`);
    assert.ok(html.includes(`https://wa.me/${l.zap}`), `${l.nome}: sem o link do WhatsApp`);
  }
});

caso("toda tabela publicada aparece, com os números de src/data.js", () => {
  const f = fatosSorvete();
  assert.equal(f.todos.length, PRODUCTS.length, "sabor fora das três tabelas");
  assert.equal((html.match(/<tr>\s*<th scope="row">/g) || []).length, PRODUCTS.length + SHAKES.length, "linhas da página ≠ sabores + shakes");
  const semAdicao = PRODUCTS.filter((p) => sugarClaim(p) !== null).length;
  assert.ok(texto.includes(`${semAdicao} de ${PRODUCTS.length} sabores sem adição de açúcares`), "contagem da alegação de açúcares");
  for (const p of PRODUCTS) assert.ok(texto.includes(p.portionLabel), `sem a porção de ${p.name}`);
});

caso("shake com proteína à escolha diz com qual os números foram calculados", () => {
  const comEscolha = SHAKES.filter((s) => calculoShake(s));
  assert.ok(comEscolha.length >= 1, "nenhum shake com proteína à escolha em src/data.js: o caso deixou de conferir algo");
  for (const s of comEscolha) {
    const r = calculoShakeTexto(s);
    assert.ok(texto.includes(r.charAt(0).toUpperCase() + r.slice(1)), `${s.name}: faixa sem a ressalva da proteína`);
  }
});

caso("sem alegação de açúcar para a linha inteira, sem 'zero açúcar' e com o aviso de glúten", () => {
  assert.doesNotMatch(texto, /zero\s+aç[uú]car|sem\s+aç[uú]car\s+adicionado/i);
  const h1 = html.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  const intro = html.match(/<p class="intro">([\s\S]*?)<\/p>/)[1];
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
  for (const trecho of [h1, intro, title, desc]) assert.doesNotMatch(trecho, /aç[uú]car/i, `alegação de açúcar em texto da linha inteira: ${trecho}`);
  assert.ok(texto.includes("Nossos gelatos não são sem glúten"), "sem o aviso de glúten");
});

const vercel = JSON.parse(await ler("../vercel.json"));
const sitemap = await ler("../public/sitemap.xml");
const homeNova = await ler("../src/novo/Novo.jsx");
caso("rota, canônica, sitemap e link da home apontam para a página", () => {
  const origens = vercel.rewrites.map((r) => r.source);
  const iGeral = origens.indexOf("/((?!api/).*)");
  for (const src of [SORVETE_PATH, SORVETE_PATH + "/"]) {
    const i = origens.indexOf(src);
    assert.ok(i >= 0, `vercel.json sem a rota ${src}`);
    assert.ok(i < iGeral, `${src} precisa vir antes da rota geral, senão abre a home`);
    assert.equal(vercel.rewrites[i].destination, `${SORVETE_PATH}/index.html`);
  }
  assert.ok(html.includes(`<link rel="canonical" href="https://bentogelateria.com${SORVETE_PATH}">`), "canônica da página");
  assert.ok(sitemap.includes(`<loc>https://bentogelateria.com${SORVETE_PATH}</loc>`), "sitemap sem a página");
  assert.ok(homeNova.includes(`href="${SORVETE_PATH}"`), "home nova sem o link para a página");
});

const bytes = await ler("../public/bytes/index.html");
const modais = await ler("../src/modals.jsx");
const motorIA = await ler("../lib/ia-motor.js");
caso("texto escrito à mão cita toda loja e não diz mais 'duas lojas'", () => {
  const desc = index.match(/<meta name="description" content="([^"]*)"/)[1];
  const faq = modais.match(/\{q:"Onde compro\?",a:"([^"]*)"/)[1];
  const prompt = motorIA.match(/const REGRAS = `([^\n]*)/)[1];
  const ondeBytes = bytes.match(/<span class="k">Onde se compra<\/span><span class="v">([^<]*)</)[1];
  for (const l of LOJAS) {
    assert.ok(desc.includes(l.nome), `descrição da home sem ${l.nome}`);
    assert.ok(faq.includes(l.nome), `"Onde compro?" sem ${l.nome}`);
    assert.ok(ondeBytes.includes(l.nome), `"Onde se compra" dos Bytes sem ${l.nome}`);
    assert.ok(bytes.includes(`<h3>${l.nome}</h3>`), `Bytes sem o cartão da loja ${l.nome}`);
    for (const [, hora] of l.resumo) assert.ok(bytes.includes(`<b>${hora}</b>`), `Bytes: ${l.nome} sem "${hora}"`);
  }
  for (const [onde, t] of [["descrição da home", desc], ["Onde compro?", faq], ["Bytes", bytes], ["prompt da Bentô IA", prompt]])
    assert.doesNotMatch(t, /\b(?:duas|2) lojas\b/i, `${onde} ainda diz "duas lojas"`);
});

console.log(`SEO das lojas travado: ${n} conferências, ${LOJAS.length} lojas, ${PRODUCTS.length} sabores.`);
