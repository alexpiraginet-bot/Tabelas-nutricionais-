// Gera public/portfolio-bento.pdf, o portfólio de parceiros, na linguagem do site
// (campos de cor, Fraunces e DM Sans). Uso: npm run portfolio:pdf
//
// Todo número, alérgico, ingrediente e alegação vem de src/portfolio.js, que lê
// data.js. Nada é digitado aqui. Fora do build de propósito: precisa de um
// Chromium (Playwright, que não é dependência do projeto) e, para sair leve, do
// Ghostscript. A cópia dos dados usados fica em scripts/portfolio-pdf.json, e
// `npm run test:brand-claims` acusa o PDF que ficou para trás do cadastro.
import { existsSync, readFileSync, writeFileSync, mkdtempSync, copyFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { POTES, POTES_CONDICAO, POTES_NOTA, MARCAS_NOTA, fichasPortfolio } from "../src/portfolio.js";
import { PICOLES as VITRINE, visualPicole } from "../src/novo/picoles.js";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const pub = (p) => pathToFileURL(join(RAIZ, "public", p)).href;
const fonte = (f) => `data:font/ttf;base64,${readFileSync(join(RAIZ, "public/fonts", f)).toString("base64")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const br = (v) => String(v).replace(".", ",");
const frase = (t) => t.charAt(0) + t.slice(1).toLowerCase();
const lista = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;

const picoles = fichasPortfolio();
const curto = (f) => f.id.replace("bentole-", "");
const estilo = (f) => Object.entries(visualPicole(f.id).estilo).map(([k, v]) => `${k}:${v}`).join(";");
const alergicos = (f) => [
  `ALÉRGICOS: CONTÉM ${f.contem.join(", ")}`,
  `PODE CONTER ${f.podeConter.filter((x) => !f.contem.includes(x)).join(", ")}`,
  f.glutenAConfirmar ? "GLÚTEN: EM CONFIRMAÇÃO COM OS FORNECEDORES" : f.gluten ? "CONTÉM GLÚTEN" : "NÃO CONTÉM GLÚTEN",
  f.lactose ? "CONTÉM LACTOSE" : "NÃO CONTÉM LACTOSE",
].join(". ") + ".";
const COR_POTE = { "chocolate-dubai": "is-ambar", pistache: "is-pist", "doce-de-leite": "is-aperol" };
// O Framboesa Duo não está na vitrine da home; as frutas são as dos shakes.
const PECAS = { "framboesa-duo": [["../shakes/framboesa", -.8, -.12, .2, .7, -14], ["../shakes/framboesa-b", .84, -.2, .17, .55, 16], ["../shakes/framboesas", .74, .2, .22, 1.35, 8], ["../shakes/choco-branco", -.84, .24, .17, .85, 18]],
  "kinder-bueno": [["avela", -.82, -.1, .2, .7, -14], ["branco-quadrado", .86, -.16, .18, .55, 14], ["cacau", .78, .16, .15, 1.35, 12], ["branco-lasca", -.88, .2, .17, .85, 22], ["amargo-raspa", -.5, .41, .13, 1.45, -16], ["branco-raspa", .56, .4, .16, .9, 18]],
  "ninho-nutella": [["avela", -.82, -.1, .2, .7, 12], ["amargo-lasca", .86, -.16, .18, .55, 14], ["cacau", .78, .16, .15, 1.35, -10], ["amargo-quadrado", -.88, .2, .17, .85, 18], ["branco-raspa", -.5, .41, .14, 1.45, -16], ["amargo-raspa", .56, .4, .15, .9, 20]],
  "chocolate-belga": [["amargo-quadrado", -.02, -.02, .52, 1.35, -10], ["leite-lasca", -.62, -.22, .36, .7, -14], ["cacau", .6, -.2, .3, .7, 16], ["leite-lasca", .56, .25, .34, 1.35, 150], ["amargo-raspa", -.5, .27, .28, 1.35, 12], ["cacau", -.9, .02, .16, .7, -20], ["amargo-raspa", .9, .06, .15, .7, 40]] };
const PALAVRA = { "framboesa-duo": "Framboesa", "kinder-bueno": "Avelã", "ninho-nutella": "Cremoso", "chocolate-belga": "Belga" };

/* ---------- peças de página ---------- */
let n = 0;
const pagina = (cor, conteudo, st = "", classe = "") => {
  n++;
  return `<section class="pg n-cor ${cor} ${classe}" style="${st}">${conteudo}${n > 1 ? `<footer><span>bentogelateria.com</span><span>${n}</span></footer>` : ""}</section>`;
};
const tabela = (f) => {
  if (f.semTabela) return `<div class="sem-tabela"><h3>Tabela em revisão</h3><p>${esc(f.situacao.replace(/^[^:]+: (.)/, (_, c) => c.toUpperCase()))}</p><p>Tamanhos: ${f.tamanhos.map((x) => `${x.porcao} g`).join(" e ")}.</p></div>`;
  const t = f.tamanhos, g = (k) => t.map((x) => `<td>${br(x[k])} g</td>`).join("");
  return `<table><thead><tr><th>Por porção</th>${t.map((x) => `<th>${x.porcao} g</th>`).join("")}</tr></thead><tbody>
    <tr class="forte"><td>Proteínas</td>${g("proteina")}</tr>
    <tr><td>Valor energético</td>${t.map((x) => `<td>${x.kcal} kcal</td>`).join("")}</tr>
    <tr><td>Carboidratos</td>${g("carboidratos")}</tr>
    <tr><td>Açúcares totais</td>${g("acucares")}</tr>
    <tr><td>Açúcares adicionados</td>${g("adicionados")}</tr>
    <tr><td>Gorduras totais</td>${g("gorduras")}</tr>
    <tr><td>Gorduras saturadas</td>${g("saturadas")}</tr>
    <tr><td>Fibras alimentares</td>${g("fibras")}</tr>
    <tr><td>Sódio</td>${t.map((x) => `<td>${x.sodio} mg</td>`).join("")}</tr></tbody></table>`;
};
const ficha = (f) => `<div class="corpo">
  <div class="ficha">
    <div>
      <h2>${esc(f.nome)}</h2>
      <p class="sub">${esc(f.sub)}</p>
      <p>${esc(f.descricao).replace(/(\d)g\b/g, "$1\u00a0g")}</p>
      ${f.alegacoes.length ? `<p class="chips">${f.alegacoes.map((a) => `<span>${esc(frase(a))}</span>`).join("")}</p>` : ""}
      ${f.notaAcucar ? `<p class="nota">${esc(f.notaAcucar)}</p>` : ""}
      ${f.situacao && !f.semTabela ? `<p class="nota">${esc(f.situacao)}</p>` : ""}
      ${f.aviso ? `<p class="nota">Contém polióis. <b>${esc(f.aviso)}</b></p>` : ""}
    </div>
    <div>${tabela(f)}</div>
  </div>
  <p class="ingr"><b>Ingredientes principais:</b> ${esc(lista(f.ingredientes).toLowerCase())}.</p>
  <p class="alerg">${esc(alergicos(f))}</p></div>`;

// Sabor sem foto fica com os ingredientes no palco: não se inventa produto.
const FOTO = (f) => { const a = `novo/picoles/${curto(f)}.webp`; return existsSync(join(RAIZ, "public", a)) ? a : null; };
const LARG = 690, ALT = 580, TOPO = 26;
const palco = (f) => {
  const v = VITRINE.find((x) => x.id === curto(f)), pecas = v?.pecas || PECAS[curto(f)];
  const peca = ([arq, x, y, tam, prof, giro]) => {
    const l = tam * ALT * .8;
    return `<img class="peca" src="${pub(`novo/picoles/${arq}.webp`)}" style="width:${l}px;left:${397 + x * LARG / 2 - l / 2}px;top:${TOPO + ALT / 2 + y * ALT - l / 2}px;transform:rotate(${giro}deg);z-index:${prof > 1 ? 3 : 1}">`;
  };
  return `<div class="palco"><div class="palavra"><span>${v?.palavra || PALAVRA[curto(f)]}</span></div>${pecas.map(peca).join("")}${FOTO(f) ? `<img class="pic" src="${pub(FOTO(f))}">` : `<p class="sem-foto">Foto do picolé em breve</p>`}</div>`;
};

/* ---------- páginas ---------- */
const mini = (cor, estilo, foto, classe = "") => `<td class="mini"><i class="n-cor ${cor}" style="${estilo}"><img class="${classe}" src="${pub(foto)}"></i></td>`;
const linhas = picoles.map((f) => {
  const t = f.tamanhos[0];
  return `<tr>${mini("", estilo(f), visualPicole(f.id).foto.slice(1))}
    <td><b>${esc(f.nome)}${f.situacao && !f.semTabela ? "*" : ""}</b><small>Picolé, ${f.tamanhos.map((x) => `${x.porcao} g`).join(" e ")}</small></td>
    ${f.semTabela ? `<td class="cond" colspan="4">Tabela em revisão</td>` : `<td>${br(t.proteina)} g</td><td>${t.kcal}</td><td>${br(t.adicionados)} g</td><td>${br(t.fibras)} g</td>`}<td>${f.glutenAConfirmar ? "A confirmar" : f.gluten ? "Contém" : "Não contém"}</td><td>${f.lactose ? "Contém" : "Não contém"}</td></tr>`;
}).concat(POTES.map((f) => `<tr>${mini(COR_POTE[f.id], "", `novo/sabores/${f.id}.jpg`, "foto")}
    <td><b>${esc(f.nome)}</b><small>Pote selado de 140 ml</small></td><td class="cond" colspan="6">${POTES_CONDICAO}</td></tr>`)).join("");

const paginas = [
  // A arte da capa (papel da marca, selo e três picolés com sombra) é uma imagem
  // pronta; só o texto é vetor.
  pagina("is-verde", `
    <img class="fundo" src="${pathToFileURL(join(RAIZ, "scripts/portfolio/capa.jpg")).href}">
    <h1>Sabor de sobremesa,<br>ficha de suplemento</h1>
    <p class="lead">Portfólio de produtos para parceiros</p>`, "", "capa"),
  pagina("is-papel", `
    <h1 class="menor">A linha em uma página</h1>
    <p class="lead" style="max-width:none">Do pré-treino à sobremesa. Valores por porção do picolé menor.</p>
    <table class="linha"><thead><tr><th></th><th>Produto</th><th>Proteína</th><th>kcal</th><th>Açúcar<br>adicionado</th><th>Fibras</th><th>Glúten</th><th>Lactose</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="nota">Os alérgicos de cada picolé estão na página dele. Não conter lactose não é o mesmo que não conter leite: confira a lista antes de indicar a quem tem alergia.</p>
    <p class="nota">* Valores estimados: a situação da ficha está na página do sabor. ${esc(MARCAS_NOTA || "")}</p>`),
  ...picoles.map((f) => pagina("", palco(f) + ficha(f), estilo(f), "produto")),
  pagina("is-cacau", `
    <h1 class="menor">Potes selados de 140 ml</h1>
    <p class="lead">Gelato em ${POTES.length} sabores, pronto para vitrine, para levar e para entrega.</p>
    <img class="larga" src="POTES_FOTO">
    <div class="tres">${POTES.map((f) => `<div><h3>${esc(f.nome)}</h3><p>${esc(f.texto)}.</p></div>`).join("")}</div>
    <div class="condicao"><h2>${POTES_CONDICAO}</h2><p>${POTES_NOTA} Fale com a gente pelo WhatsApp <a href="https://wa.me/5527999159995?text=${encodeURIComponent("Quero consultar os potes selados de 140 ml")}">(27) 99915-9995</a>.</p></div>
    <p class="nota" style="margin-top:22px">Imagem ilustrativa.</p>`),
  pagina("is-verde", `
    <img class="fundo" src="${pub("marca/verde-retrato.webp")}">
    <h1>Vamos ser parceiros?</h1>
    <p class="lead">Lojas de suplementos, academias, empórios, cafeterias e mercados. Programa de revenda com margens de 30% a 50%.</p>
    <div class="contato">
      <div>
        <p><small>WhatsApp</small><a href="https://wa.me/5527999159995?text=Quero%20ser%20parceiro%20Bent%C3%B4">(27) 99915-9995</a></p>
        <p><small>E-mail</small><a href="mailto:bentogelateria@gmail.com">bentogelateria@gmail.com</a></p>
        <p><small>Site</small><a href="https://bentogelateria.com/?parceria">bentogelateria.com</a></p>
      </div>
      <div class="qr n-cor is-papel"><img src="${pub("portfolio/qr-portfolio.svg")}"><span>Portfólio no site</span></div>
    </div>
    <img class="selo-fim" src="${pub("marca/selo-bento-gelatos.webp")}">
    <p class="fim">Imagens meramente ilustrativas. ABB Gelateria Ltda, Bentô Gelatos, Vitória-ES.</p>`, "", "contra"),
];

const CSS = `
@font-face{font-family:Fraunces;src:url(${fonte("Fraunces.ttf")});font-weight:100 900}
@font-face{font-family:"DM Sans";src:url(${fonte("DMSans.ttf")});font-weight:100 1000}
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 14px/1.45 "DM Sans",sans-serif;width:794px}
.pg{position:relative;width:794px;height:1122.5px;padding:56px 52px 0;overflow:hidden;break-after:page}
.pg:last-child{break-after:auto}
h1{font:300 104px/.92 Fraunces,serif;letter-spacing:-.05em;text-wrap:balance}
h1.menor{font-size:76px}
h2{font:300 44px/.98 Fraunces,serif;letter-spacing:-.04em}
.lead{text-wrap:balance;font-size:21px;line-height:1.4;margin-top:22px;max-width:600px;color:var(--vt-suave)}
.sub{font-size:16px;font-weight:600;margin:10px 0 8px}
.nota{font-size:13px;line-height:1.4;color:var(--vt-suave);margin-top:8px}
footer{position:absolute;left:52px;right:52px;bottom:24px;display:flex;justify-content:space-between;font-size:13px;color:var(--vt-suave)}
.fundo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.capa,.contra{isolation:isolate}.capa .fundo,.contra .fundo{z-index:-1}
.capa{text-align:center;padding-top:268px}
.capa h1{font-size:70px;line-height:1;letter-spacing:-.035em}
.capa .lead{font-size:18px;max-width:none;margin-top:20px}
.contra h1{margin-top:104px}
.palco{position:absolute;inset:0 0 auto;height:620px}
.palavra{position:absolute;left:36px;right:36px;top:120px;height:240px;display:flex;align-items:center;justify-content:center;font:400 200px/1 Fraunces,serif;letter-spacing:-.055em;color:color-mix(in srgb,var(--vt-tinta) 78%,var(--vt-fundo));white-space:nowrap}
.pic{position:absolute;height:${ALT}px;left:50%;top:${TOPO}px;transform:translateX(-50%);z-index:2}
.peca{position:absolute}
.sem-foto{position:absolute;left:52px;right:52px;bottom:22px;text-align:center;font-size:14px;color:var(--vt-suave)}
.corpo{position:absolute;left:52px;right:52px;bottom:54px}
.ficha{display:grid;grid-template-columns:1fr 316px;gap:36px}
.ficha table{width:100%}
table{border-collapse:collapse;font-variant-numeric:tabular-nums}
.ficha th,.ficha td{padding:4px 0;border-bottom:1px solid var(--vt-fio);text-align:right;font-weight:400;font-size:14px}
.ficha th{font-size:13px;color:var(--vt-suave)}
.ficha th:first-child,.ficha td:first-child{text-align:left}
.ficha .forte td{font-weight:700;font-size:17px}
.sem-tabela{border-top:1px solid var(--vt-tinta);padding-top:16px;font-size:15px}.sem-tabela h3{font:300 30px/1.05 Fraunces,serif;letter-spacing:-.03em}.sem-tabela p{margin-top:10px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.chips span{border:1px solid var(--vt-tinta);border-radius:99px;padding:3px 11px;font-size:13px;font-weight:600}
.ingr{margin-top:14px;font-size:13px;line-height:1.4}
.alerg{margin-top:10px;border:1.5px solid var(--vt-tinta);border-radius:14px;padding:9px 14px;font-size:13px;line-height:1.35;font-weight:700}
.linha{width:100%;margin-top:22px}
.linha th{font-size:13px;font-weight:500;text-align:right;vertical-align:bottom;padding:0 0 8px 14px;color:var(--vt-suave);line-height:1.2}
.linha td{border-top:1px solid var(--vt-fio);padding:6px 0 6px 14px;text-align:right;font-size:14px;line-height:1.3;white-space:nowrap}
.linha th:nth-child(2),.linha td:nth-child(2){text-align:left;padding-left:12px;width:100%}
.linha b{display:block;font-size:15px}.linha small{font-size:13px;color:var(--vt-suave)}
.mini{width:50px;padding-left:0!important}
.mini i{display:block;width:46px;height:46px;border-radius:50%;overflow:hidden}
.mini img{display:block;height:42px;margin:2px auto}.mini img.foto{width:46px;height:46px;margin:0;object-fit:cover}
.larga{display:block;width:794px;margin:56px 0 44px -52px}
.tres{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-bottom:36px}
.tres h3{font:300 30px/1.05 Fraunces,serif;letter-spacing:-.03em;margin-bottom:8px}
.tres p{font-size:15px}
.condicao{border-top:1px solid var(--vt-fio);padding-top:30px}
.condicao h2{margin-bottom:12px}.condicao p{font-size:16px}.condicao a{color:inherit}
.linha .cond{font-weight:600}
.contato{display:flex;justify-content:space-between;align-items:flex-start;margin-top:52px}
.contato p{margin-bottom:20px}.contato small{display:block;font-size:14px;color:var(--vt-suave)}
.contato a{font:300 32px/1.2 Fraunces,serif;letter-spacing:-.02em;color:inherit;text-decoration:none}
.qr{border-radius:24px;padding:22px 22px 14px;text-align:center;font-size:14px;width:204px}
.qr img{width:160px;height:160px;display:block;margin-bottom:10px}
.selo-fim{position:absolute;width:240px;left:52px;bottom:112px}
.contra .fim{position:absolute;left:52px;right:52px;bottom:62px;font-size:13px;color:var(--vt-suave)}
`;

/* ---------- geração ---------- */
let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { throw new Error("Playwright não encontrado. Rode num ambiente que o tenha (NODE_PATH) ou com `npx -p playwright`."); }
const dir = mkdtempSync(join(tmpdir(), "portfolio-"));
// Foto dos potes sem as legendas gravadas na arte, no tamanho em que aparece.
await sharp(join(RAIZ, "public/portfolio/potes-140.jpg")).extract({ left: 0, top: 60, width: 1448, height: 745 }).resize({ width: 1000 }).jpeg({ quality: 84 }).toFile(join(dir, "potes.jpg"));
const paleta = readFileSync(join(RAIZ, "src/paleta.css"), "utf8");
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Portfólio Bentô Gelatos</title><style>${paleta}${CSS}</style>${paginas.join("").replace("POTES_FOTO", pathToFileURL(join(dir, "potes.jpg")).href)}</html>`;
writeFileSync(join(dir, "p.html"), html);

const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 794, height: 1123 } });
await p.goto(pathToFileURL(join(dir, "p.html")).href);
await p.evaluate(() => document.fonts.ready);
// A palavra ocupa a largura da página; e nada pode encostar no que vem abaixo.
const erros = await p.evaluate(() => {
  const e = [];
  for (const x of document.images) if (!x.naturalWidth) e.push("imagem não carregou: " + x.src.slice(-60));
  for (const w of document.querySelectorAll(".palavra")) { const s = w.firstChild; w.style.fontSize = Math.min(250, 200 * w.clientWidth / s.offsetWidth) + "px"; }
  document.querySelectorAll(".pg").forEach((g, i) => {
    const q = (s) => g.querySelector(s)?.getBoundingClientRect(), corpo = q(".corpo"), imagem = q(".pic") || q(".sem-foto"), pe = q("footer");
    if (corpo && (imagem.bottom > corpo.top || corpo.bottom > pe.top)) e.push(`página ${i + 1}: imagem até ${Math.round(imagem.bottom - g.getBoundingClientRect().top)}, texto desde ${Math.round(corpo.top - g.getBoundingClientRect().top)}`);
    // O rodapé é posicionado à parte: nada do fluxo pode descer até ele.
    if (pe) for (const x of g.querySelectorAll(":scope > p, :scope > table, :scope > div:not(.palco)")) if (x.getBoundingClientRect().bottom > pe.top - 6) { e.push(`página ${i + 1}: encosta no rodapé: ${x.textContent.slice(0, 40)}`); break; }
    // Texto e tabela ficam dentro da margem de 52px.
    const dir = g.getBoundingClientRect().right - 51;
    for (const x of g.querySelectorAll("h1,h2,h3,p,table,td,footer")) if (x.getBoundingClientRect().right > dir) { e.push(`página ${i + 1}: passa da margem direita: ${x.textContent.slice(0, 40)}`); break; }
    if (g.scrollHeight > g.clientHeight + 1 && !g.matches(".capa")) e.push(`página ${i + 1}: conteúdo passa do fim da folha`);
  });
  return e;
});
if (erros.length) throw new Error(erros.join("\n"));
await p.pdf({ path: join(dir, "bruto.pdf"), preferCSSPageSize: true, printBackground: true, tagged: true });
await b.close();

const saida = join(RAIZ, "public/portfolio-bento.pdf");
const gs = spawnSync("gs", ["-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.6", "-dPreserveAnnots=true", "-dColorImageResolution=200", "-dDownsampleColorImages=true", "-dAutoFilterColorImages=false", "-dColorImageFilter=/DCTEncode", "-dGrayImageResolution=200", `-sOutputFile=${saida}`, "-c", "<</ColorImageDict <</QFactor 0.35 /Blend 1 /HSamples [1 1 1 1] /VSamples [1 1 1 1]>> >> setdistillerparams", "-f", join(dir, "bruto.pdf")], { encoding: "utf8" });
if (gs.status !== 0) { console.warn("Ghostscript não rodou; o PDF sai sem compressão.", gs.error?.message || gs.stderr); copyFileSync(join(dir, "bruto.pdf"), saida); }
writeFileSync(join(RAIZ, "scripts/portfolio-pdf.json"), JSON.stringify(picoles, null, 1) + "\n");
console.log(`PDF: ${paginas.length} páginas, ${Math.round(statSync(join(dir, "bruto.pdf")).size / 1024)} KB antes e ${Math.round(statSync(saida).size / 1024)} KB depois. ${picoles.length} picolés e ${POTES.length} potes.`);
