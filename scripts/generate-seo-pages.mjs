// Gera as páginas de busca local (HTML estático, sem JS) a partir dos MESMOS
// dados do site: sabores e tabelas de src/data.js, lojas e horários de
// src/lojas.js. Hoje: /sorvete-proteico-vitoria.
//
// Por que estático: a home é uma SPA e todo endereço sem arquivo cai no
// index.html (vercel.json). Uma página que precisa de H1, texto e tabela
// próprios para o buscador tem de existir como documento. E por que gerada:
// loja nova, horário novo ou tabela republicada chegam aqui no mesmo deploy,
// sem uma segunda cópia para divergir.
//
// ALEGAÇÕES: nada de alegação de açúcar ou de proteína para a linha inteira.
// Extra Dark, Maracujá e Chocolate Dubai levam açúcar adicionado (mesma regra
// do llms.txt e da Bentô IA). A página mostra o número de cada sabor e conta
// quantos têm a alegação; quem decide a alegação é sugarClaim (src/data.js).
//
// Roda depois do vite build (npm run build): escreve direto em dist/.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCTS, SHAKES, semTabela, sugarClaim } from "../src/data.js";
import { LOJAS } from "../src/lojas.js";
import { faixaShake, calculoShakeTexto, PEDIR_URL, ZAP, ZAP_LABEL } from "../src/ia/catalogo.js";

const SITE = "https://bentogelateria.com";
export const SORVETE_PATH = "/sorvete-proteico-vitoria";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NUM = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const n1 = (v) => NUM.format(v);
const EXTENSO = ["Nenhuma loja", "Uma loja", "Duas lojas", "Três lojas", "Quatro lojas", "Cinco lojas"];
const lista = (nomes) => (nomes.length < 2 ? nomes.join("") : nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1]);

// Cores do site (src/paleta.css, fonte única): a página não carrega o CSS do
// site, então lê dali os pares de fundo e tinta que usa.
const PALETA = readFileSync(new URL("../src/paleta.css", import.meta.url), "utf8");
const CAMPO = Object.fromEntries(["pist", "rosa", "ambar", "ceu", "aperol", "verde"].map((k) => {
  const m = PALETA.match(new RegExp(`\\.is-${k}\\s*\\{[^}]*--vt-fundo:\\s*([^;]+);[^}]*--vt-tinta:\\s*([^;}]+)`));
  if (!m) throw new Error(`paleta.css sem a cor is-${k}`);
  return [k, [m[1].trim(), m[2].trim()]];
}));

// O que a página afirma em número sai daqui, e o teste confere contra os dados.
export function fatosSorvete() {
  const gelatos = PRODUCTS.filter((p) => p.category === "gelato");
  const picolesP = PRODUCTS.filter((p) => p.category === "bentole" && !p.id.endsWith("-g"));
  const picolesG = PRODUCTS.filter((p) => p.category === "bentole" && p.id.endsWith("-g"));
  const todos = [...gelatos, ...picolesP, ...picolesG];
  const shakeProt = SHAKES.map((s) => faixaShake(s, "prot"));
  return {
    gelatos, picolesP, picolesG, todos,
    semAdicao: todos.filter((p) => sugarClaim(p) !== null).length,
    shakeMin: Math.min(...shakeProt.map((f) => f.min)),
    shakeMax: Math.max(...shakeProt.map((f) => f.max)),
  };
}

const linhaSabor = (p) => `
            <tr>
              <th scope="row">${esc(p.name)}${p.estimated && !semTabela(p) ? '<abbr title="Valores estimados">*</abbr>' : ""}<small>${esc(p.portionLabel)}</small></th>
              ${semTabela(p) ? '<td colspan="3">Tabela em revisão</td>' : `<td>${n1(p.nutrition.protein)}&nbsp;g</td>
              <td>${n1(p.nutrition.kcal)}</td>
              <td>${n1(p.nutrition.addedSugars || 0)}&nbsp;g</td>`}
            </tr>`;

const tabela = (titulo, itens) => `
        <div class="rolagem">
          <table>
            <caption>${esc(titulo)}</caption>
            <thead><tr><th scope="col">Sabor</th><th scope="col">Proteína</th><th scope="col">kcal</th><th scope="col">Açúcar adicionado</th></tr></thead>
            <tbody>${itens.map(linhaSabor).join("")}
            </tbody>
          </table>
        </div>`;

// A faixa do shake cobre só a troca de líquido, com a proteína da receita. Onde
// a pessoa também escolhe a proteína (Açaí com Banana), a linha diz com qual os
// números foram calculados — a mesma ressalva do llms.txt (calculoShakeTexto).
const linhaShake = (s) => {
  const prot = faixaShake(s, "prot"), kcal = faixaShake(s, "kcal");
  const ressalva = calculoShakeTexto(s);
  return `
            <tr>
              <th scope="row">${esc(s.name)}<small>${esc(s.sub)}</small>${ressalva ? `<small>${esc(ressalva.charAt(0).toUpperCase() + ressalva.slice(1))}.</small>` : ""}</th>
              <td>${n1(prot.min)} a ${n1(prot.max)}&nbsp;g</td>
              <td>${n1(kcal.min)} a ${n1(kcal.max)}</td>
            </tr>`;
};

const cartaoLoja = (l, i) => `
          <article class="loja campo ${["ceu", "pist", "aperol"][i % 3]}">
            <h3>${esc(l.nome)}</h3>
            <p class="end">${esc(l.endereco)}</p>
            <dl>${l.resumo.map(([d, h]) => `<div><dt>${esc(d)}</dt><dd>${esc(h)}</dd></div>`).join("")}</dl>
            <p class="acoes">
              <a class="btn escuro" href="${esc(l.maps)}" target="_blank" rel="noopener">Como chegar</a>
              <a class="btn linha" href="https://wa.me/${esc(l.zap)}" target="_blank" rel="noopener">WhatsApp ${esc(l.zapLabel)}</a>
            </p>
          </article>`;

export function montarSorveteProteico() {
  const f = fatosSorvete();
  const nomes = LOJAS.map((l) => l.nome);
  const lojasFrase = `${EXTENSO[LOJAS.length] || LOJAS.length + " lojas"}: ${lista(nomes)}.`;
  const temEstimado = f.todos.some((p) => p.estimated);
  const title = "Sorvete proteico em Vitória ES: gelato, picolé e shake | Bentô";
  const desc = `Gelato, picolé e shake proteicos em Vitória – ES, com proteína e kcal de cada sabor. Lojas: ${lista(nomes)}. Peça pelo WhatsApp ${ZAP_LABEL}.`;
  const url = SITE + SORVETE_PATH;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="${CAMPO.pist[0]}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bentô Gelatos">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-bento-gelatos.jpg">
<meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..600&family=DM+Sans:opsz,wght@9..40,400..700&display=swap">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{background:#F1EADC;color:#232619;font-family:'DM Sans',system-ui,sans-serif;font-size:17px;line-height:1.5;-webkit-font-smoothing:antialiased}
a{color:inherit;text-underline-offset:3px}
a:focus-visible{outline:2px solid currentColor;outline-offset:3px;border-radius:10px}
.campo{background:var(--f);color:var(--t)}
${Object.entries(CAMPO).map(([k, [f, t]]) => `.${k}{--f:${f};--t:${t}}`).join("\n")}
.wrap{max-width:1100px;margin:0 auto;padding:0 max(20px,env(safe-area-inset-right)) 0 max(20px,env(safe-area-inset-left))}
.topo{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0}
.marca{display:inline-flex;align-items:center;gap:12px;min-height:44px;text-decoration:none;font:400 19px/1 'Fraunces',Georgia,serif}
.marca img{width:44px;height:44px;border-radius:50%}
.topo nav{display:flex;align-items:center;gap:4px}
.topo nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;text-decoration:none;font-size:15px;font-weight:500}
.topo nav a:hover{text-decoration:underline}
.topo nav .fica{color:var(--f);background:var(--t);padding:0 20px}
.hero{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px;clip-path:inset(0 -100vw)}
.pist{overflow:hidden}
.hero-texto{padding:clamp(28px,5vw,72px) 0 clamp(48px,7vw,96px)}
h1,h2,h3{font-family:'Fraunces',Georgia,serif;font-weight:400;font-variation-settings:"opsz" 144;text-wrap:balance}
h1{font-size:clamp(46px,7.4vw,92px);line-height:.96;letter-spacing:-.035em}
.intro{max-width:46ch;margin-top:24px;font-size:18px}
.picoles{position:relative;min-height:300px}
.picoles img{position:absolute;top:-70px;height:min(560px,96%);width:auto}
.picoles img:nth-child(1){left:2%;transform:rotate(-8deg)}
.picoles img:nth-child(2){left:36%;top:-24px;transform:rotate(4deg)}
.picoles img:nth-child(3){left:70%;top:-90px;transform:rotate(12deg)}
.acoes{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border-radius:999px;text-decoration:none;font-weight:600;font-size:15px}
.btn.escuro{color:var(--f,#F1EADC);background:var(--t,#232619)}
.btn.linha{border:1px solid color-mix(in srgb,currentColor 40%,transparent)}
.btn.linha:hover{background:color-mix(in srgb,currentColor 8%,transparent)}
.fatos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;padding:clamp(36px,5vw,64px) 0 0}
.fatos b{display:block;font:400 clamp(34px,4.4vw,56px)/1 'Fraunces',Georgia,serif;font-variation-settings:"opsz" 144;letter-spacing:-.03em}
.fatos span{display:block;margin-top:10px;font-size:16px;max-width:26ch}
.nota{padding:24px 0 clamp(36px,5vw,64px);font-size:15px;max-width:68ch}
section{padding:clamp(48px,7vw,96px) 0 0}
h2{font-size:clamp(34px,4.6vw,56px);line-height:1;letter-spacing:-.03em}
section>p{max-width:56ch;margin-top:16px;color:#5E6353}
.rolagem{margin-top:24px;overflow-x:auto;overscroll-behavior-x:contain;background:#FBF7EE;border-radius:32px;padding:10px 24px 12px}
table{width:100%;border-collapse:collapse;font-size:16px;font-variant-numeric:tabular-nums}
caption{text-align:left;padding:14px 0 10px;font:400 26px/1.1 'Fraunces',Georgia,serif;letter-spacing:-.02em}
th,td{padding:12px 0 12px 16px;border-top:1px solid #E6DCC9;text-align:left;vertical-align:baseline}
th:first-child{padding-left:0}
thead th{font-size:14px;font-weight:500;color:#5E6353;white-space:nowrap;border-top:0}
tbody th{font-weight:500}
tbody th small{display:block;font-weight:400;font-size:14px;color:#5E6353}
td,thead th+th{text-align:right;white-space:nowrap}
abbr{text-decoration:none;margin-left:2px}
.lojas{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-top:28px}
.loja{display:flex;flex-direction:column;border-radius:36px;padding:28px}
.loja h3{font-size:34px;line-height:1.02;letter-spacing:-.025em}
.loja .end{margin-top:12px;font-size:16px}
.loja dl{margin-top:22px}
.loja dl div{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid color-mix(in srgb,currentColor 24%,transparent);font-size:15px}
.loja .acoes{margin-top:auto;padding-top:22px}
.loja .btn{min-height:46px;padding:0 18px}
.aviso{margin-top:clamp(48px,7vw,96px);padding:24px 28px;border-radius:32px;font-size:17px}
.rodape{padding-top:36px;padding-bottom:max(40px,env(safe-area-inset-bottom));font-size:15px}
.rodape nav{display:flex;flex-wrap:wrap;gap:0 24px;margin-bottom:14px}
.rodape nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;font-weight:500}
.rodape nav a:hover{text-decoration:underline}
@media(max-width:820px){
  .hero{grid-template-columns:minmax(0,1fr);gap:0}
  .hero-texto{padding-bottom:0}
  .picoles{order:-1;height:260px;min-height:0}
  .picoles img{height:330px;top:-110px}
  .picoles img:nth-child(1){left:6%}.picoles img:nth-child(2){left:36%;top:-84px}.picoles img:nth-child(3){left:67%;top:-120px}
  .hero-texto{padding-bottom:44px}
}
@media(max-width:560px){
  .topo nav a:not(.fica){display:none}
  .fatos{grid-template-columns:1fr;gap:24px}
  .rolagem{padding:8px 18px 10px;border-radius:28px}
  table{font-size:15px}
  th,td{padding:11px 0 11px 10px}
  thead th{font-size:13px}
  thead th:last-child{white-space:normal}
  .acoes .btn{width:100%}
}
</style>
</head>
<body>
<div class="campo pist">
  <div class="wrap">
    <header class="topo">
      <a class="marca" href="/"><img src="/bento-logo.webp" alt="" width="44" height="44">Bentô Gelatos</a>
      <nav aria-label="Principal"><a href="/?cardapio">Cardápio</a><a href="/?tabelas">Tabelas</a><a class="fica" href="${esc(PEDIR_URL)}">Pedir</a></nav>
    </header>
    <div class="hero">
      <div class="hero-texto">
        <h1>Sorvete proteico em Vitória</h1>
        <p class="intro">A Bentô faz gelato, picolé e shake proteicos em Vitória – ES, com proteína e kcal no rótulo de cada sabor. ${esc(lojasFrase)}</p>
        <p class="acoes">
          <a class="btn escuro" href="https://wa.me/${esc(ZAP)}" target="_blank" rel="noopener">Peça pelo WhatsApp ${esc(ZAP_LABEL)}</a>
          <a class="btn linha" href="${esc(PEDIR_URL)}">Pedir online</a>
        </p>
      </div>
      <div class="picoles" aria-hidden="true">${["snickers", "pistache-cb", "opereta"].map((id) => `<img src="/novo/picoles/${id}-cartao.webp" alt="" width="310" height="750">`).join("")}</div>
    </div>
  </div>
</div>

<main>
  <div class="campo rosa">
    <div class="wrap">
      <div class="fatos">
        <div><b>${f.semAdicao} de ${f.todos.length}</b><span>sabores sem adição de açúcares</span></div>
        <div><b>${n1(f.shakeMin)} a ${n1(f.shakeMax)}&nbsp;g</b><span>de proteína por shake na receita padrão, conforme o líquido</span></div>
        <div><b>${LOJAS.length}</b><span>lojas em Vitória</span></div>
      </div>
      <p class="nota">Contagem das tabelas nutricionais publicadas no site. A alegação vale sabor a sabor: os números de cada um estão abaixo e nas <a href="/?tabelas">tabelas nutricionais</a>.</p>
    </div>
  </div>

  <div class="wrap">
    <section aria-labelledby="s-picole">
      <h2 id="s-picole">Picolé proteico Bentôlé</h2>
      <p>O Bentôlé sai em dois tamanhos: P, com cerca de 55&nbsp;g, e G, com cerca de 110&nbsp;g. Valores por unidade.</p>${tabela("Bentôlé P", f.picolesP)}${tabela("Bentôlé G", f.picolesG)}
    </section>

    <section aria-labelledby="s-gelato">
      <h2 id="s-gelato">Gelato de pote</h2>
      <p>Proteína, kcal e açúcar adicionado de cada sabor, por porção.</p>${tabela("Gelatos", f.gelatos)}
    </section>

    <section aria-labelledby="s-shake">
      <h2 id="s-shake">Shake proteico</h2>
      <p>Batido na hora, com o líquido que você escolhe. Proteína e kcal mudam com o líquido e, onde há escolha, com a proteína.</p>
        <div class="rolagem">
          <table>
            <caption>Shakes</caption>
            <thead><tr><th scope="col">Shake</th><th scope="col">Proteína</th><th scope="col">kcal</th></tr></thead>
            <tbody>${SHAKES.map(linhaShake).join("")}
            </tbody>
          </table>
        </div>
    </section>

    <section aria-labelledby="s-torta">
      <h2 id="s-torta">Torta semifreddo sob encomenda</h2>
      <p>Feita sob encomenda, com retirada na loja combinada. Tamanhos, sabores e prazo: fale com a equipe pelo <a href="https://wa.me/${esc(ZAP)}" target="_blank" rel="noopener">WhatsApp ${esc(ZAP_LABEL)}</a>.</p>
    </section>

    <section aria-labelledby="s-lojas">
      <h2 id="s-lojas">Onde encontrar</h2>
        <div class="lojas">${LOJAS.map(cartaoLoja).join("")}
        </div>
    </section>

    <p class="aviso campo ambar" role="note">Nossos gelatos não são sem glúten — a vitrine é compartilhada com produtos que contêm glúten.</p>
    <p class="nota">${temEstimado ? "* Valores estimados. " : ""}Nomes de marcas de terceiros são referência de sabor, sem vínculo com a Bentô.</p>
  </div>
</main>

<footer class="campo verde">
  <div class="wrap rodape">
    <nav aria-label="Rodapé"><a href="/">Início</a><a href="/?cardapio">Cardápio</a><a href="/?tabelas">Tabelas nutricionais</a><a href="/?eventos">Eventos</a><a href="/bytes/">BentôBytes</a></nav>
    <p>© ABB Gelateria Ltda, Bentô Gelatos, Vitória – ES</p>
  </div>
</footer>
</body>
</html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const destino = path.join(ROOT, "dist", SORVETE_PATH.slice(1), "index.html");
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, montarSorveteProteico(), "utf8");
  const f = fatosSorvete();
  console.log(`OK  ${SORVETE_PATH} → dist (${f.todos.length} sabores, ${SHAKES.length} shakes, ${LOJAS.length} lojas)`);
}
