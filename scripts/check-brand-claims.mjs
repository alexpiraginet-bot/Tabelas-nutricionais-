import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PRODUCTS, sugarClaim } from "../src/data.js";
import { fichasPortfolio } from "../src/portfolio.js";

const forbidden = /\b(?:zero\s+aç[uú]car(?:es)?|sem\s+aç[uú]car\s+adicionado)\b/i;
const publicSources = [
  "../index.html",
  "../src/App.jsx",
  "../src/modals.jsx",
  "../src/PortfolioPage.jsx",
  "../src/portfolio.js",
  "../scripts/generate-share-pages.mjs",
  "../scripts/portfolio-pdf.mjs",
  // Bentô IA: o que a conversa mostra na tela (o texto do modelo passa pela
  // revisão frase a frase de lib/ia-motor.js, travada em scripts/test-ia.mjs).
  "../src/ia/BentoIA.jsx",
  "../src/ia/EntradaIA.jsx",
  "../src/ia/sugestoes.js",
  "../src/ia/catalogo.js",
  // Passo de sabores do orçamento de evento (o motivo da IA passa pelo filtro no servidor).
  "../src/EventoSabores.jsx",
  "../src/video/BentoStory.tsx",
  "../src/video/DeliveryStory.tsx",
  "../src/video/FranquiasStory.tsx",
  "../src/video/SemCulpaStory.tsx",
  "../public/manifest.webmanifest",
  "../public/bytes/index.html",
];

for (const relativePath of publicSources) {
  const source = await readFile(new URL(relativePath, import.meta.url), "utf8");
  assert.doesNotMatch(
    source,
    forbidden,
    `${relativePath} voltou a publicar uma alegação de açúcares proibida pela política Bentô`,
  );
}

for (const product of PRODUCTS) {
  assert.doesNotMatch(
    [product.name, product.sub, product.description].filter(Boolean).join(" "),
    forbidden,
    `${product.name} contém alegação de açúcares proibida`,
  );
  const claim = sugarClaim(product);
  assert.ok(
    claim === null || claim.label === "SEM ADIÇÃO DE AÇÚCARES",
    `${product.name} gerou uma alegação diferente de SEM ADIÇÃO DE AÇÚCARES`,
  );
}

// "Sem adição de açúcares" não vale para a linha toda (o Dubai tem açúcar
// adicionado). Em prévia de link, descrição da home e manifesto, a alegação só sai
// como "a maioria dos sabores sem adição de açúcares", e só enquanto for verdade.
const semAdicao = /sem\s+adiç[aã]o\s+de\s+aç[uú]car(?:es)?/gi;
const maioria = /a maioria dos sabores sem adição de açúcares/gi;
const share = await readFile(new URL("./generate-share-pages.mjs", import.meta.url), "utf8");
const home = await readFile(new URL("../index.html", import.meta.url), "utf8");
const manifesto = JSON.parse(await readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
const textos = [
  ...[...share.matchAll(/\b(?:title|desc): "([^"]*)"/g)].map((m) => ["prévia de link", m[1]]),
  ...[...home.matchAll(/<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content="([^"]*)"/g)].map((m) => ["descrição da home", m[1]]),
  ["título da home no Google", home.match(/<title>([^<]*)<\/title>/)[1]],
  ["manifesto", manifesto.description],
];
assert.ok(textos.length >= 20, `só ${textos.length} textos de prévia encontrados: o formato mudou, ajuste este teste`);
for (const [onde, t] of textos) assert.doesNotMatch(t.replace(maioria, ""), semAdicao, `${onde} diz "sem adição de açúcares" da linha toda: ${t}`);
const comAlegacao = PRODUCTS.filter((p) => sugarClaim(p)).length;
assert.ok(comAlegacao > PRODUCTS.length / 2, `"a maioria dos sabores" deixou de valer: ${comAlegacao} de ${PRODUCTS.length}`);

// O PDF do portfólio é gerado à mão. A cópia dos dados que foram para ele tem de
// ser igual ao cadastro de hoje, senão o parceiro recebe alérgico ou número velho.
const noPdf = JSON.parse(await readFile(new URL("./portfolio-pdf.json", import.meta.url), "utf8"));
assert.deepEqual(noPdf, JSON.parse(JSON.stringify(fichasPortfolio())), "o cadastro mudou depois do último PDF do portfólio: rode `npm run portfolio:pdf`");

console.log(`Política de açúcares validada em ${publicSources.length} superfícies e ${PRODUCTS.length} produtos.`);
