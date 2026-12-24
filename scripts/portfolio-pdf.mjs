// Gera public/portfolio-bento.pdf, o portfólio de parceiros, na linguagem do site
// (campos de cor, Fraunces e DM Sans). Uso: npm run portfolio:pdf
//
// Todo número, alérgico, ingrediente e alegação vem de src/portfolio.js, que lê
// data.js. Nada é digitado aqui. Fora do build de propósito: precisa de um
// Chromium (Playwright, que não é dependência do projeto) e, para sair leve, do
// Ghostscript. A cópia dos dados usados fica em scripts/portfolio-pdf.json, e
// `npm run test:brand-claims` acusa o PDF que ficou para trás do cadastro.
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { PICOLES, fichasPortfolio } from "../src/portfolio.js";
import { PICOLES as VITRINE, visualPicole } from "../src/novo/picoles.js";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const pub = (p) => pathToFileURL(join(RAIZ, "public", p)).href;
const fonte = (f) => `data:font/ttf;base64,${readFileSync(join(RAIZ, "public/fonts", f)).toString("base64")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const br = (v) => String(v).replace(".", ",");
const frase = (t) => t.charAt(0) + t.slice(1).toLowerCase();
const lista = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;

const fichas = fichasPortfolio();
const picoles = fichas.filter((f) => f.id.startsWith("bentole-")), potes = fichas.filter((f) => !f.id.startsWith("bentole-"));
const curto = (f) => f.id.replace("bentole-", "");
const estilo = (f) => Object.entries(visualPicole(f.id).estilo).map(([k, v]) => `${k}:${v}`).join(";");
// O pote selado leva mescla e granela, que não estão na ficha do gelato. Então o
// PDF só afirma o que o gelato CONTÉM; "não contém" de pote é com o rótulo.
const ePote = (f) => !f.id.startsWith("bentole-");
const naoTem = (f) => ePote(f) ? "Ver rótulo" : "Não contém";
const alergicos = (f) => [
  `ALÉRGICOS${ePote(f) ? " DO GELATO" : ""}: CONTÉM ${f.contem.join(", ")}`,
  `PODE CONTER ${f.podeConter.filter((x) => !f.contem.includes(x)).join(", ")}`,
  f.gluten ? "CONTÉM GLÚTEN" : !ePote(f) && "NÃO CONTÉM GLÚTEN",
  f.lactose ? "CONTÉM LACTOSE" : !ePote(f) && "NÃO CONTÉM LACTOSE",
  ePote(f) && "O POTE SELADO LEVA GRANELA: CONFIRA GLÚTEN E DEMAIS ALÉRGICOS NO RÓTULO",
].filter(Boolean).join(". ") + ".";
const COR_POTE = { "chocolate-dubai": "is-ambar", pistache: "is-pist", "doce-de-leite": "is-aperol" };
// O Framboesa Duo não está na vitrine da home; as frutas são as dos shakes.
const PECAS = { "framboesa-duo": [["../shakes/framboesa", -.8, -.12, .2, .7, -14], ["../shakes/framboesa-b", .84, -.2, .17, .55, 16], ["../shakes/framboesas", .74, .2, .22, 1.35, 8], ["../shakes/choco-branco", -.84, .24, .17, .85, 18]] };
const PALAVRA = { "framboesa-duo": "Framboesa" };

/* ---------- peças de página ---------- */
let n = 0;
const pagina = (cor, conteudo, st = "", classe = "") => {
  n++;
  return `<section class="pg n-cor ${cor} ${classe}" style="${st}">${conteudo}${n > 1 ? `<footer><span>bentogelateria.com</span><span>${n}</span></footer>` : ""}</section>`;
};
const tabela = (f) => {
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
const ficha = (f, extra = "") => `<div class="corpo">
  <div class="ficha">
    <div>
      <h2>${esc(f.nome)}</h2>
      <p class="sub">${esc(f.sub)}</p>
      <p>${esc(f.descricao).replace(/(\d)g\b/g, "$1\u00a0g")}</p>
      ${f.alegacoes.length ? `<p class="chips">${f.alegacoes.map((a) => `<span>${esc(frase(a))}</span>`).join("")}</p>` : ""}
      ${f.notaAcucar ? `<p class="nota">${esc(f.notaAcucar)}</p>` : ""}
      ${f.aviso ? `<p class="nota">Contém polióis. <b>${esc(f.aviso)}</b></p>` : ""}${extra}
    </div>
    <div>${tabela(f)}</div>
  </div>
  <p class="ingr"><b>Ingredientes principais:</b> ${esc(lista(f.ingredientes).toLowerCase())}.</p>
  <p class="alerg">${esc(alergicos(f))}</p></div>`;

const LARG = 690, ALT = 580, TOPO = 26;
const palco = (f) => {
  const v = VITRINE.find((x) => x.id === curto(f)), pecas = v?.pecas || PECAS[curto(f)];
  const peca = ([arq, x, y, tam, prof, giro]) => {
    const l = tam * ALT * .8;
    return `<img class="peca" src="${pub(`novo/picoles/${arq}.webp`)}" style="width:${l}px;left:${397 + x * LARG / 2 - l / 2}px;top:${TOPO + ALT / 2 + y * ALT - l / 2}px;transform:rotate(${giro}deg);z-index:${prof > 1 ? 3 : 1}">`;
  };
  return `<div class="palco"><div class="palavra"><span>${v?.palavra || PALAVRA[curto(f)]}</span></div>${pecas.map(peca).join("")}<img class="pic" src="${pub(`novo/picoles/${curto(f)}.webp`)}"></div>`;
};

/* ---------- páginas ---------- */
const linhas = fichas.map((f) => {
  const t = f.tamanhos[0], v = visualPicole(f.id);
  return `<tr><td class="mini"><i class="n-cor ${v ? "" : COR_POTE[f.id]}" style="${v ? estilo(f) : ""}"><img class="${v ? "" : "foto"}" src="${pub(v ? v.foto.slice(1) : `novo/sabores/${f.id}.jpg`)}"></i></td>
    <td><b>${esc(f.nome)}</b><small>${v ? `Picolé, ${f.tamanhos.map((x) => `${x.porcao} g`).join(" e ")}` : "Pote selado de 140 ml"}</small></td>
    <td>${br(t.proteina)} g</td><td>${t.kcal}</td><td>${br(t.adicionados)} g</td><td>${br(t.fibras)} g</td><td>${f.gluten ? "Contém" : naoTem(f)}</td><td>${f.lactose ? "Contém" : naoTem(f)}</td></tr>`;
}).join("");

const NOTA_POTE = "Valores do gelato do mesmo sabor. No pote selado, vale o que está no rótulo.";
const paginas = [
  pagina("is-pist", `
    <img class="selo" src="${pub("marca/selo-bento-gelatos.webp")}">
    <h1>Sabor de sobremesa, ficha de suplemento</h1>
    <p class="lead">Portfólio de produtos para parceiros: ${picoles.length} sabores de picolé Bentôlé e ${potes.length} de gelato em pote selado.</p>
    <div class="fila">${["opereta", "snickers", "pistache-cb", "framboesa-duo", "choco-dubai", "prestigio"].map((id) => `<img src="${pub(`novo/picoles/${id}.webp`)}">`).join("")}</div>`, "", "capa"),
  pagina("is-papel", `
    <h1 class="menor">A linha em uma página</h1>
    <p class="lead">Do pré-treino à sobremesa. Valores por porção: a do picolé menor e 60 g no gelato.</p>
    <table class="linha"><thead><tr><th></th><th>Produto</th><th>Proteína</th><th>kcal</th><th>Açúcar<br>adicionado</th><th>Fibras</th><th>Glúten</th><th>Lactose</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="nota">Os alérgicos de cada produto estão na página dele, e os do pote selado, no rótulo. Não conter lactose não é o mesmo que não conter leite: confira a lista antes de indicar a quem tem alergia.</p>`),
  ...picoles.map((f) => pagina("", palco(f) + ficha(f), estilo(f), "produto")),
  pagina("is-cacau", `
    <h1 class="menor">Potes selados de 140 ml</h1>
    <p class="lead">Gelato em ${potes.length} sabores, pronto para vitrine, para levar e para entrega.</p>
    <img class="larga" src="POTES_FOTO">
    <div class="tres">${potes.map((f) => `<div><h3>${esc(f.nome)}</h3><p>${br(f.tamanhos[0].proteina)} g de proteína e ${f.tamanhos[0].kcal} kcal em ${f.tamanhos[0].porcao} g de gelato.</p></div>`).join("")}</div>
    <p class="nota">Imagem ilustrativa. As páginas seguintes trazem a ficha do gelato de cada sabor, por porção de 60 g. No pote selado, vale o que está no rótulo.</p>`),
  ...potes.map((f) => pagina(COR_POTE[f.id], `<div class="copo"><img src="${pub(`novo/sabores/${f.id}.jpg`)}"></div>${ficha(f, `<p class="nota">${NOTA_POTE}</p>`)}`, "", "produto")),
  pagina("is-verde", `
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
.selo{width:112px;display:block;margin-bottom:34px}
.fila{position:absolute;left:14px;right:14px;top:610px;display:flex;justify-content:center}
.fila img{width:166px;margin:0 -20px;flex:none}
.fila img:nth-child(odd){margin-top:58px}
.palco{position:absolute;inset:0 0 auto;height:620px}
.palavra{position:absolute;left:36px;right:36px;top:120px;height:240px;display:flex;align-items:center;justify-content:center;font:400 200px/1 Fraunces,serif;letter-spacing:-.055em;color:color-mix(in srgb,var(--vt-tinta) 78%,var(--vt-fundo));white-space:nowrap}
.pic{position:absolute;height:${ALT}px;left:50%;top:${TOPO}px;transform:translateX(-50%);z-index:2}
.peca{position:absolute}
.corpo{position:absolute;left:52px;right:52px;bottom:54px}
.ficha{display:grid;grid-template-columns:1fr 316px;gap:36px}
.ficha table{width:100%}
table{border-collapse:collapse;font-variant-numeric:tabular-nums}
.ficha th,.ficha td{padding:4px 0;border-bottom:1px solid var(--vt-fio);text-align:right;font-weight:400;font-size:14px}
.ficha th{font-size:13px;color:var(--vt-suave)}
.ficha th:first-child,.ficha td:first-child{text-align:left}
.ficha .forte td{font-weight:700;font-size:17px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.chips span{border:1px solid var(--vt-tinta);border-radius:99px;padding:3px 11px;font-size:13px;font-weight:600}
.ingr{margin-top:14px;font-size:13px;line-height:1.4}
.alerg{margin-top:10px;border:1.5px solid var(--vt-tinta);border-radius:14px;padding:9px 14px;font-size:13px;line-height:1.35;font-weight:700}
.copo{position:absolute;inset:0 0 auto;height:590px;overflow:hidden}
.copo img{width:100%;height:100%;object-fit:cover;object-position:50% 38%;transform:scale(1.07)}
.linha{width:100%;margin-top:34px}
.linha th{font-size:13px;font-weight:500;text-align:right;vertical-align:bottom;padding:0 0 8px 14px;color:var(--vt-suave);line-height:1.2}
.linha td{border-top:1px solid var(--vt-fio);padding:9px 0 9px 14px;text-align:right;font-size:14px;white-space:nowrap}
.linha th:nth-child(2),.linha td:nth-child(2){text-align:left;padding-left:12px;width:100%}
.linha b{display:block;font-size:15px}.linha small{font-size:13px;color:var(--vt-suave)}
.mini{width:58px;padding-left:0!important}
.mini i{display:block;width:54px;height:54px;border-radius:50%;overflow:hidden}
.mini img{display:block;height:50px;margin:3px auto}.mini img.foto{width:54px;height:54px;margin:0;object-fit:cover}
.larga{display:block;width:794px;margin:56px 0 44px -52px}
.tres{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-bottom:36px}
.tres h3{font:300 30px/1.05 Fraunces,serif;letter-spacing:-.03em;margin-bottom:8px}
.tres p{font-size:15px}
.contato{display:flex;justify-content:space-between;align-items:flex-start;margin-top:64px}
.contato p{margin-bottom:20px}.contato small{display:block;font-size:14px;color:var(--vt-suave)}
.contato a{font:300 32px/1.2 Fraunces,serif;letter-spacing:-.02em;color:inherit;text-decoration:none}
.qr{border-radius:24px;padding:22px 22px 14px;text-align:center;font-size:14px;width:204px}
.qr img{width:160px;height:160px;display:block;margin-bottom:10px}
.selo-fim{position:absolute;width:300px;left:52px;bottom:110px}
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
    const q = (s) => g.querySelector(s)?.getBoundingClientRect(), corpo = q(".corpo"), imagem = q(".pic") || q(".copo"), pe = q("footer");
    if (corpo && (imagem.bottom > corpo.top || corpo.bottom > pe.top)) e.push(`página ${i + 1}: imagem até ${Math.round(imagem.bottom - g.getBoundingClientRect().top)}, texto desde ${Math.round(corpo.top - g.getBoundingClientRect().top)}`);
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
writeFileSync(join(RAIZ, "scripts/portfolio-pdf.json"), JSON.stringify(fichas, null, 1) + "\n");
console.log(`PDF: ${paginas.length} páginas, ${Math.round(statSync(join(dir, "bruto.pdf")).size / 1024)} KB antes e ${Math.round(statSync(saida).size / 1024)} KB depois. ${PICOLES.length} picolés e ${potes.length} potes.`);
