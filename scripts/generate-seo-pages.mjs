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
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCTS, SHAKES, sugarClaim } from "../src/data.js";
import { LOJAS } from "../src/lojas.js";
import { faixaShake, calculoShakeTexto, PEDIR_URL, ZAP, ZAP_LABEL } from "../src/ia/catalogo.js";

const SITE = "https://bentogelateria.com";
export const SORVETE_PATH = "/sorvete-proteico-vitoria";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NUM = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const n1 = (v) => NUM.format(v);
const EXTENSO = ["Nenhuma loja", "Uma loja", "Duas lojas", "Três lojas", "Quatro lojas", "Cinco lojas"];
const lista = (nomes) => (nomes.length < 2 ? nomes.join("") : nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1]);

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
              <th scope="row">${esc(p.name)}${p.estimated ? '<abbr title="Valores estimados">*</abbr>' : ""}<small>${esc(p.portionLabel)}</small></th>
              <td>${n1(p.nutrition.protein)}&nbsp;g</td>
              <td>${n1(p.nutrition.kcal)}</td>
              <td>${n1(p.nutrition.addedSugars || 0)}&nbsp;g</td>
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

const cartaoLoja = (l) => `
          <article class="loja">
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
<meta name="theme-color" content="#F1EADC">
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..600&family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
:root{--creme:#F1EADC;--papel:#FBF7EE;--tinta:#232619;--tinta2:#5E6353;--pistD:#46583A;--linha:#E0D6C2;--ouro:#C49E62;--ouroT:#7A5E1E;--alerta:#8A3B12;--alertaBg:#FBF1EA;--alertaBorda:#E7C9B5;
  --serif:'Fraunces',Georgia,serif;--sans:'DM Sans',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{background:var(--creme);color:var(--tinta);font-family:var(--sans);font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:inherit}
a:focus-visible{outline:2px solid var(--ouro);outline-offset:3px;border-radius:10px}
.wrap{max-width:860px;margin:0 auto;padding:0 max(20px,env(safe-area-inset-left)) 0 max(20px,env(safe-area-inset-right))}
.topo{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 0}
.marca{display:inline-flex;align-items:center;gap:10px;min-height:44px;text-decoration:none;font-family:var(--serif);font-size:18px}
.marca img{width:40px;height:40px;border-radius:50%}
.topo nav{display:flex;gap:4px}
.topo nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:999px;text-decoration:none;font-size:14.5px;color:var(--tinta2)}
.topo nav a:hover{color:var(--tinta);background:rgba(35,38,25,.07)}
.sobre{display:flex;align-items:center;gap:12px;font-size:11px;font-weight:500;letter-spacing:.26em;text-transform:uppercase;color:var(--ouroT)}
.sobre::before{content:"";width:28px;height:1px;background:var(--ouro)}
h1{font-family:var(--serif);font-weight:400;font-size:clamp(40px,8vw,72px);line-height:1;letter-spacing:-.025em;margin:16px 0 0;text-wrap:balance}
.hero{padding:36px 0 8px}
.intro{max-width:60ch;margin-top:20px;font-size:18px;color:var(--tinta2)}
.acoes{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:999px;text-decoration:none;font-weight:500;font-size:15px}
.btn.escuro{color:var(--creme);background:var(--tinta)}
.btn.escuro:hover{box-shadow:0 0 0 1px var(--ouro)}
.btn.linha{background:var(--papel);border:1px solid var(--linha)}
.btn.linha:hover{border-color:var(--ouro)}
.fatos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:36px;border-top:1px solid var(--linha);border-bottom:1px solid var(--linha)}
.fatos div{padding:18px 16px 18px 0}
.fatos div+div{padding-left:16px;border-left:1px solid var(--linha)}
.fatos b{display:block;font-family:var(--mono);font-weight:500;font-size:clamp(20px,4.4vw,30px);letter-spacing:-.02em}
.fatos span{display:block;margin-top:4px;font-size:13px;color:var(--tinta2)}
.nota{margin-top:12px;font-size:13.5px;color:var(--tinta2)}
section{padding:44px 0 0}
h2{font-family:var(--serif);font-weight:400;font-size:clamp(28px,5vw,40px);line-height:1.06;letter-spacing:-.02em;text-wrap:balance}
section>p{max-width:62ch;margin-top:12px;color:var(--tinta2)}
.rolagem{margin-top:18px;overflow-x:auto;background:var(--papel);border:1px solid var(--linha);border-radius:16px}
table{width:100%;border-collapse:collapse;font-size:15px}
caption{text-align:left;padding:14px 16px 10px;font-size:11px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;color:var(--pistD)}
th,td{padding:11px 16px;border-top:1px solid var(--linha);text-align:left;vertical-align:baseline}
thead th{font-size:12px;font-weight:500;color:var(--tinta2);white-space:nowrap}
tbody th{font-weight:500}
tbody th small{display:block;font-weight:400;font-size:12.5px;color:var(--tinta2)}
td,thead th+th{font-family:var(--mono);font-size:14px;text-align:right;white-space:nowrap}
thead th+th{font-family:var(--sans);font-size:12px}
abbr{text-decoration:none;color:var(--ouroT);margin-left:2px}
.lojas{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:18px}
.loja{background:var(--papel);border:1px solid var(--linha);border-radius:16px;padding:20px}
.loja h3{font-family:var(--serif);font-weight:400;font-size:26px;letter-spacing:-.015em}
.loja .end{margin-top:6px;font-size:14.5px;color:var(--tinta2)}
.loja dl{margin-top:14px;border-top:1px solid var(--linha)}
.loja dl div{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--linha);font-size:14.5px}
.loja dd{font-family:var(--mono);font-size:14px}
.loja .acoes{margin-top:16px}
.loja .btn{min-height:44px;padding:0 16px;font-size:14px}
.aviso{margin-top:44px;padding:16px 18px;border:1px solid var(--alertaBorda);background:var(--alertaBg);color:var(--alerta);border-radius:14px;font-size:15px}
.rodape{margin-top:48px;padding:22px 0 max(28px,env(safe-area-inset-bottom));border-top:1px solid var(--linha);font-size:13.5px;color:var(--tinta2)}
.rodape nav{display:flex;flex-wrap:wrap;gap:0 18px;margin-bottom:10px}
.rodape nav a{display:inline-flex;align-items:center;min-height:44px}
@media(max-width:560px){
  .topo nav a:not(.fica){display:none}
  .fatos{grid-template-columns:1fr}
  .fatos div,.fatos div+div{padding:14px 0;border-left:0}
  .fatos div+div{border-top:1px solid var(--linha)}
  th,td{padding:10px 12px}
  thead th:last-child{white-space:normal}
}
</style>
</head>
<body>
<div class="wrap">
  <header class="topo">
    <a class="marca" href="/"><img src="/bento-logo.webp" alt="" width="40" height="40">Bentô Gelatos</a>
    <nav aria-label="Principal"><a href="/?cardapio">Cardápio</a><a href="/?tabelas">Tabelas</a><a class="fica" href="${esc(PEDIR_URL)}">Pedir</a></nav>
  </header>

  <main>
    <div class="hero">
      <p class="sobre">Vitória · ES</p>
      <h1>Sorvete proteico em Vitória</h1>
      <p class="intro">A Bentô faz gelato, picolé e shake proteicos em Vitória – ES, com proteína e kcal no rótulo de cada sabor. ${esc(lojasFrase)}</p>
      <p class="acoes">
        <a class="btn escuro" href="https://wa.me/${esc(ZAP)}" target="_blank" rel="noopener">Peça pelo WhatsApp ${esc(ZAP_LABEL)}</a>
        <a class="btn linha" href="${esc(PEDIR_URL)}">Pedir online</a>
      </p>
      <div class="fatos">
        <div><b>${f.semAdicao} de ${f.todos.length}</b><span>sabores sem adição de açúcares</span></div>
        <div><b>${n1(f.shakeMin)} a ${n1(f.shakeMax)}&nbsp;g</b><span>de proteína por shake na receita padrão, conforme o líquido</span></div>
        <div><b>${LOJAS.length}</b><span>lojas em Vitória</span></div>
      </div>
      <p class="nota">Contagem das tabelas nutricionais publicadas no site. A alegação vale sabor a sabor: os números de cada um estão abaixo e nas <a href="/?tabelas">tabelas nutricionais</a>.</p>
    </div>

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

    <p class="aviso" role="note">Nossos gelatos não são sem glúten — a vitrine é compartilhada com produtos que contêm glúten.</p>
    <p class="nota">${temEstimado ? "* Valores estimados. " : ""}Nomes de marcas de terceiros são referência de sabor, sem vínculo com a Bentô.</p>
  </main>

  <footer class="rodape">
    <nav aria-label="Rodapé"><a href="/">Início</a><a href="/?cardapio">Cardápio</a><a href="/?tabelas">Tabelas nutricionais</a><a href="/?eventos">Eventos</a><a href="/bytes/">BentôBytes</a></nav>
    <p>© ABB Gelateria Ltda · Bentô Gelatos · Vitória – ES</p>
  </footer>
</div>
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
