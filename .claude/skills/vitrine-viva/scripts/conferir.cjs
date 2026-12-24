#!/usr/bin/env node
/* Confere um site Vitrine Viva no navegador, em seis larguras, e tira as fotos.
   Uso: node conferir.cjs http://localhost:5173/ pasta-das-fotos [--seletor .vv]
   Precisa do Playwright (npm i -D playwright, ou NODE_PATH=$(npm root -g)).
   Bloqueia toda requisição que não seja GET: conferir não pode mandar pedido nem lead.
   Sai com código 1 se algo REPROVAR. Aviso é para olhar, não reprova. */
const { mkdirSync } = require("fs"); const { join } = require("path");
let chromium; try { ({ chromium } = require("playwright")); } catch { console.error("Playwright não encontrado. Rode com NODE_PATH=$(npm root -g) ou instale: npm i -D playwright"); process.exit(2); }
const args = process.argv.slice(2), iSel = args.indexOf("--seletor"), SEL = iSel >= 0 ? args.splice(iSel, 2)[1] : ".vv", [url, pasta] = args;
if (!url || !pasta) { console.error("Uso: node conferir.cjs URL pasta-das-fotos [--seletor .vv]"); process.exit(2); }
mkdirSync(pasta, { recursive: true });
const TELAS = [[360, 740], [390, 844], [768, 1024], [1200, 760], [1366, 768], [1920, 1080]], reprova = new Set(), aviso = new Set();
const espera = (p, ms) => p.waitForTimeout(ms);
// Espera a troca terminar: a cor do fundo e o produto parados por três leituras. Tempo
// fixo dá alarme falso em máquina lenta.
const parar = async (p) => {
  let antes = "", iguais = 0;
  for (let i = 0; i < 50 && iguais < 3; i++) { await espera(p, 90); const agora = await p.evaluate((s) => { const r = document.querySelector(s); return getComputedStyle(r).backgroundColor + [...r.querySelectorAll("[data-tipo=produto]")].map((e) => e.style.transform).join(); }, SEL); iguais = agora === antes ? iguais + 1 : 0; antes = agora; }
};
// O que está em cima do texto da vitrine. Compara o miolo das imagens (a borda do
// arquivo é vazia) com as linhas de texto e os botões.
const cobertos = (p) => p.evaluate((s) => {
  const r = document.querySelector(s), w = innerWidth, textos = [];
  for (const e of r.querySelectorAll("h1, h2, h3, p, dt, dd, a, button")) {
    if (e.closest("[data-k], .vv-fila, .so-leitor, .sr-only") || !e.innerText?.trim() || getComputedStyle(e).visibility === "hidden") continue;
    const f = document.createRange(); f.selectNodeContents(e); const caixas = e.matches("a, button") ? [e.getBoundingClientRect()] : [...f.getClientRects()];
    for (const c of caixas) if (c.width > 4 && c.height > 4) textos.push([e.innerText.trim().replace(/\s+/g, " ").slice(0, 26), c]);
  }
  const out = {};
  for (const e of r.querySelectorAll("[data-k]")) {
    if (e.dataset.tipo === "palavra" || e.style.visibility === "hidden" || +e.style.opacity === 0) continue;
    const q = e.getBoundingClientRect(), k = e.dataset.tipo === "produto" ? .12 : .2, a = { l: q.left + q.width * k, r: q.right - q.width * k, t: q.top + q.height * .04, b: q.bottom - q.height * (e.dataset.tipo === "produto" ? .02 : .2) };
    if (a.r < 0 || a.l > w) continue;
    for (const [nome, c] of textos) { const x = Math.min(a.r, c.right) - Math.max(a.l, c.left), y = Math.min(a.b, c.bottom) - Math.max(a.t, c.top); if (x > 6 && y > 6) { const t = (e.dataset.tipo === "produto" ? "o produto" : "uma peça") + ` sobre "${nome}"`; out[t] = Math.max(out[t] || 0, Math.round(100 * x * y / (c.width * c.height))); } }
  }
  return Object.entries(out).filter(([, v]) => v >= 4).map(([t, v]) => `${t} (${v}%)`);
}, SEL);
const ativo = (p) => p.evaluate((s) => { const r = document.querySelector(s); const c = r && r.querySelector('[aria-current="true"]'); return c ? c.getAttribute("aria-label") : null; }, SEL);

(async () => {
  const b = await chromium.launch();
  // Três telas por vez: seis navegadores juntos engasgam e o gesto falha sem motivo.
  const uma = async ([w, h]) => {
    const toque = w < 800, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: toque, isMobile: toque, reducedMotion: w === 390 ? "reduce" : "no-preference" });
    const nao = (t) => reprova.add(`${w}px: ${t}`), olha = (t) => aviso.add(`${w}px: ${t}`);
    await c.route("**/*", (r) => r.request().method() === "GET" ? r.continue() : r.abort());
    const p = await c.newPage(), origem = new URL(url).origin;
    p.on("pageerror", (e) => nao(`erro de JavaScript: ${e.message.slice(0, 160)}`));
    p.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(origem) && !/_vercel|favicon/.test(r.url())) nao(`${r.status()} em ${r.url().slice(origem.length)}`); });
    // A cor da barra se lê no HTML como veio: o JS a corrige depois, tarde demais.
    const html = await (await p.goto(url, { waitUntil: "load" })).text(), temaHtml = (html.match(/<meta[^>]+name="theme-color"[^>]*content="(#[0-9a-f]{6})"/i) || [])[1]; await espera(p, 1900);
    await p.screenshot({ path: join(pasta, `${w}-1-abertura.png`) });
    if (/>\s*\[[A-ZÁÉÍÓÚÂÊÔÃÕÇ][^\]<]*\]|content="\[/.test(html.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/g, ""))) aviso.add("texto [entre colchetes] no HTML: aparece antes do JavaScript, no buscador e na prévia de arquivo");

    // Medidas da página. A largura se compara com a PEDIDA: quando a página estoura, o
    // navegador alarga scrollWidth e innerWidth juntos e a diferença entre eles dá 0.
    const m = await p.evaluate(({ sel, toque }) => {
      const rgb = (t) => (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lin = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
      const lum = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]), con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
      const visivel = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest(".so-leitor, .sr-only, .pular, [aria-hidden=true], dialog:not([open])"); };
      const nome = (e) => (e.getAttribute("aria-label") || e.innerText || e.tagName).trim().replace(/\s+/g, " ").slice(0, 34);
      const folhas = [...document.querySelectorAll("body *")].filter((e) => visivel(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      const out = { larg: document.documentElement.scrollWidth, miudo: [], alvo: [], campos: [], caixa: [], mono: [], falta: [], quebradas: [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth).map((i) => i.src.slice(-60)) };
      for (const e of folhas) { const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) out.miudo.push(`${nome(e)} (${s.fontSize})`); if (s.textTransform === "uppercase") out.caixa.push(nome(e)); if (/mono/i.test(s.fontFamily.split(",")[0])) out.mono.push(nome(e)); if (/\[[A-ZÇÃÕÁÉÍÓÚ][^\]]*\]|FALTA (DADO|A FOTO)/i.test(e.innerText)) out.falta.push(nome(e)); }
      if (toque) for (const e of document.querySelectorAll("button, a, input:not([type=hidden]), select")) if (visivel(e)) { const r = e.getBoundingClientRect(), noTexto = e.tagName === "A" && getComputedStyle(e).display === "inline"; if (!noTexto && Math.min(r.width, r.height) < 43.5) out.alvo.push(`${nome(e)} (${Math.round(r.width)}×${Math.round(r.height)})`); }
      for (const e of document.querySelectorAll(".campo, " + sel)) { const s = getComputedStyle(e), f = rgb(s.backgroundColor), t = rgb(s.color); if (f.length === 3 && !/, 0\)/.test(s.backgroundColor)) { const k = con(f, t); if (k < 7) out.campos.push(`${s.backgroundColor} com ${s.color}: ${k.toFixed(1)}:1`); } }
      for (const a of document.querySelectorAll("a[href^='#']")) { const h = a.getAttribute("href"); if (h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1)))) out.ancora = (out.ancora || []).concat(h); }
      const r = document.querySelector(sel);
      out.vazios = r ? r.querySelectorAll(".vv-produto.is-vazio").length : 0;
      out.fundo = r ? getComputedStyle(r).backgroundColor : null; out.itens = r ? r.querySelectorAll("[data-tipo=produto]").length : 0; out.toque = r ? getComputedStyle(r).touchAction : "";
      out.corpo = ["html", "body"].filter((t) => getComputedStyle(document.querySelector(t)).overflowX !== "visible");
      return out;
    }, { sel: SEL, toque });
    if (m.vazios) aviso.add(`falta a foto de ${m.vazios} produto(s) na vitrine`);
    if (m.ancora) nao(`link para um trecho que não existe: ${[...new Set(m.ancora)].join(", ")}`);
    if (m.larg > w) nao(`estouro lateral: a página tem ${m.larg}px`);
    if (m.quebradas.length) nao(`imagem quebrada: ${m.quebradas.join(", ")}`);
    if (m.miudo.length) nao(`letra menor que 13px: ${[...new Set(m.miudo)].slice(0, 6).join("; ")}`);
    if (m.alvo.length) nao(`alvo de toque menor que 44px: ${[...new Set(m.alvo)].slice(0, 6).join("; ")}`);
    if (m.campos.length) nao(`contraste abaixo de 7:1: ${[...new Set(m.campos)].join("; ")}`);
    if (m.corpo.length) nao(`overflow-x em ${m.corpo.join(" e ")}: quebra position: sticky e a rolagem`);
    if (w === 390 && m.caixa.length) aviso.add(`caixa alta em: ${[...new Set(m.caixa)].slice(0, 6).join("; ")}`);
    if (w === 390 && m.mono.length) aviso.add(`fonte de código em: ${[...new Set(m.mono)].slice(0, 6).join("; ")}`);
    if (w === 390 && m.falta.length) aviso.add(`dado que falta, visível na tela: ${[...new Set(m.falta)].slice(0, 12).join("; ")}`);

    // Gesto. A vitrine tem de trocar no arrasto, voltar, responder à seta e à miniatura.
    if (!m.itens) nao(`não achei a vitrine (${SEL} com [data-tipo=produto])`);
    else if (m.itens > 1) {
      if (!/pan-y/.test(m.toque)) nao("sem touch-action: pan-y na vitrine: o arrasto trava a rolagem no celular");
      const cx = await p.evaluate((s) => { const r = document.querySelector(s).querySelector("[data-tipo=produto]").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, SEL);
      const puxar = async (dx) => { await p.mouse.move(cx[0], cx[1]); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(cx[0] + dx * i / 8, cx[1]); await espera(p, 16); } if (w === 1366 && dx < 0) await p.screenshot({ path: join(pasta, `${w}-2-arrasto.png`) }); await p.mouse.up(); await parar(p); };
      const d = Math.min(w * .45, 420), a0 = await ativo(p); await puxar(-d); const a1 = await ativo(p); await puxar(d); const a2 = await ativo(p);
      if (a0 == null) olha("a miniatura da vez não tem aria-current=\"true\"; não deu para conferir o gesto");
      else {
        if (a1 === a0) nao(`arrastar para a esquerda não trocou o item${w === 390 ? " (com Reduzir Movimento ligado)" : ""}`);
        if (a2 !== a0) nao("arrastar de volta não voltou ao primeiro item");
        await p.evaluate((s) => { const e = document.querySelector(s).querySelector('[aria-current="true"]'); e.focus(); }, SEL); await p.keyboard.press("ArrowRight"); await parar(p);
        const a3 = await ativo(p); if (a3 !== a1) nao("a seta do teclado não trocou o item");
        await p.screenshot({ path: join(pasta, `${w}-3-segundo.png`) });
        // Contraste em cada item da vitrine, não só no primeiro.
        for (let i = 1; i < m.itens; i++) { const k = await p.evaluate((s) => { const e = document.querySelector(s), st = getComputedStyle(e), lin = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, l = (t) => { const x = t.match(/[\d.]+/g).map(Number); return .2126 * lin(x[0]) + .7152 * lin(x[1]) + .0722 * lin(x[2]); }, luz = parseFloat(st.getPropertyValue("--vv-luz")) || 0, claro = "rgb(" + st.backgroundColor.match(/[\d.]+/g).slice(0, 3).map((v) => +v + (255 - v) * luz).join() + ")", razao = (a, b) => { const [x, y] = [l(a), l(b)].sort((q, z) => z - q); return (x + .05) / (y + .05); }; return [razao(st.backgroundColor, st.color), razao(claro, st.color)]; }, SEL); if (k[0] < 7) nao(`contraste ${k[0].toFixed(1)}:1 no item "${await ativo(p)}"`); if (k[1] < 4.5) nao(`o clarão derruba o contraste para ${k[1].toFixed(1)}:1 no item "${await ativo(p)}": baixe \`luz\``); for (const t of await cobertos(p)) olha(`${t}, no item "${await ativo(p)}"`); await p.keyboard.press("ArrowRight"); await parar(p); }
        for (const t of await cobertos(p)) olha(`${t}, no primeiro item`);
      }
    }
    // Página inteira, faixa a faixa (as imagens preguiçosas precisam da rolagem).
    const alt = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(alt, 14000); y += h * .8) { await p.mouse.wheel(0, h * .8); await espera(p, 90); }
    await p.evaluate(() => scrollTo(0, 0)); await espera(p, 500);
    if (w === 390 || w === 1366) await p.screenshot({ path: join(pasta, `${w}-4-inteira.png`), fullPage: true });
    // Item 1 na carga: a barra do navegador tem a cor do primeiro item.
    if (temaHtml && m.fundo) { const x = temaHtml.slice(1), v = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)), f = m.fundo.match(/\d+/g).map(Number); if (v.some((q, i) => Math.abs(q - f[i]) > 3)) nao(`theme-color ${temaHtml} no HTML, mas a abertura é ${m.fundo}`); } else olha("sem <meta name=\"theme-color\" content=\"#RRGGBB\"> no HTML");
    await c.close();
  };
  await Promise.all(TELAS.filter((_, i) => i % 2 === 0).map(uma)); await Promise.all(TELAS.filter((_, i) => i % 2).map(uma));
  await b.close();
  for (const t of [...reprova].sort()) console.log("REPROVA", t);
  for (const t of aviso) console.log("AVISO  ", t);
  console.log(reprova.size ? `\n${reprova.size} reprovação(ões). Fotos em ${pasta}` : `\nPassou nas ${TELAS.length} larguras. Fotos em ${pasta}: olhe uma por uma, o script não julga beleza.`);
  process.exit(reprova.size ? 1 : 0);
})();
