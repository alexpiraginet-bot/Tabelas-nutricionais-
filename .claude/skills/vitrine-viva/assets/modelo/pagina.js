import { TEXTOS, ACAO, RODAPE, FOTOS, TELA, ITENS } from "./conteudo.js";
import { criarVitrine, montarPalco, hex } from "./vitrine.js";
import { ligarRolagem } from "./rolagem.js";

const um = (s, raiz = document) => raiz.querySelector(s), todos = (s, raiz = document) => [...raiz.querySelectorAll(s)];
const el = (tag, attrs = {}, ...filhos) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...filhos.filter((x) => x != null)); return e; };
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/* Sem foto do produto, miniatura e cartão mostram uma peça dele na cor do item. */
const capa = (x) => x.foto || [x.pecas?.[0]].flat()[0];
const cores = (x) => `--vv-fundo: rgb(${x.fundo.join(" ")}); --vv-tinta: rgb(${x.tinta.join(" ")})`;

// Texto null some da tela; texto que não está em conteudo.js fica como no HTML.
for (const e of todos("[data-t]")) { const t = TEXTOS[e.dataset.t]; if (t === null) e.hidden = true; else if (t !== undefined) e.textContent = t; }
for (const a of todos("[data-acao=principal]")) { a.textContent = ACAO.rotulo; a.href = ACAO.href; }
for (const f of todos("[data-foto]")) if (FOTOS[f.dataset.foto]) { f.append(el("img", { src: FOTOS[f.dataset.foto], alt: "", loading: "lazy" })); f.hidden = false; }
um("[data-rodape]").append(...RODAPE.map(([t, h]) => el("li", {}, el("a", { href: h }, t))));

/* ---------- vitrine ---------- */
const raiz = um("#vitrine"), v = (n) => um(`[data-v=${n}]`, raiz), fila = um(".vv-fila", raiz);
let minis = [], ativo = 0;
function mostrar(i) {
  const x = ITENS[i]; ativo = i;
  v("nome").textContent = x.nome; v("frase").textContent = x.frase || ""; v("frase").hidden = !x.frase;
  v("preco").hidden = x.preco == null; if (x.preco != null) um("b", v("preco")).textContent = reais(x.preco);
  v("numeros").replaceChildren(...(x.numeros || []).map((q) => el("div", { class: q.maior ? "is-maior" : null }, el("dt", {}, q.rotulo), el("dd", {}, q.valor, q.unidade ? el("small", {}, q.unidade) : null))));
  v("numeros").hidden = !(x.numeros || []).length; v("abrir").hidden = !(x.texto || (x.detalhes || []).length); v("aviso").textContent = x.nome;
  minis.forEach((b, k) => { b.classList.toggle("is-ativa", k === i); k === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); });
}
const carregar = montarPalco(um(".vv-palco", raiz), ITENS, { proporcao: TELA }), vit = criarVitrine(raiz, { itens: ITENS, aoMudar: mostrar });
const seta = (rotulo, d, passo) => { const b = el("button", { type: "button", class: "icone", "aria-label": rotulo }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; b.addEventListener("click", () => vit.mudar(passo)); return b; };
minis = ITENS.map((x, k) => { const b = el("button", { type: "button", class: "vv-mini", "aria-label": x.nome, style: x.foto ? null : `background: rgb(${x.fundo.join(" ")})` }, x.mini || capa(x) ? el("img", { src: x.mini || capa(x), alt: "", loading: "lazy", draggable: "false" }) : null); b.addEventListener("click", () => vit.irAte(k)); return b; });
if (ITENS.length > 1) fila.append(seta("Anterior", "M15 5l-7 7 7 7", -1), ...minis, seta("Próximo", "M9 5l7 7-7 7", 1), el("p", {}, "Arraste para trocar"));
mostrar(0);
const depois = () => setTimeout(carregar, 250);
document.readyState === "complete" ? depois() : addEventListener("load", depois, { once: true });
raiz.addEventListener("pointerdown", carregar, { once: true, capture: true });

// A barra do navegador acompanha a cor do item enquanto a abertura está no topo.
const tema = um('meta[name="theme-color"]'), papel = getComputedStyle(document.documentElement).getPropertyValue("--papel").trim();
let noTopo = true; const pintarTema = () => tema.setAttribute("content", noTopo ? hex(ITENS[ativo].fundo) : papel);
new IntersectionObserver(([e]) => { noTopo = e.isIntersecting; pintarTema(); }, { rootMargin: "0px 0px -96% 0px" }).observe(raiz);
new MutationObserver(pintarTema).observe(v("aviso"), { childList: true });

/* ---------- a linha e a folha de detalhe ---------- */
const grade = um("[data-grade]"); grade.classList.toggle("is-fina", TELA[0] / TELA[1] < .5);
grade.append(...ITENS.map((x) => {
  const b = el("button", { type: "button", class: "cartao campo", "data-rola": "", style: cores(x) }, capa(x) ? el("img", { src: capa(x), alt: "", loading: "lazy" }) : null, el("h3", {}, x.nome), x.frase ? el("p", {}, x.frase) : null);
  b.addEventListener("click", () => abrir(x)); return b;
}));
const folha = um("dialog.folha"), topo = um(".folha-topo", folha); folha.style.setProperty("--vv-prop", (TELA[0] / TELA[1]).toFixed(4));
v("abrir").addEventListener("click", () => abrir(ITENS[ativo]));
/* Quem rola é o <html>: overflow no body não trava nada. Fixar o body no
   deslocamento atual trava de verdade e devolve a pessoa ao mesmo ponto. */
let volta = 0;
function abrir(x) {
  topo.style.cssText = cores(x); um("img", topo)?.remove(); if (capa(x)) topo.append(el("img", { src: capa(x), alt: "" }));
  um("#folha-nome").textContent = x.nome; const t = um("[data-f=texto]", folha); t.textContent = x.texto || x.frase || ""; t.hidden = !t.textContent;
  um("[data-f=detalhes]", folha).replaceChildren(...(x.detalhes || []).map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b))));
  volta = scrollY; Object.assign(document.body.style, { position: "fixed", top: `-${volta}px`, left: "0", right: "0" });
  folha.showModal(); folha.scrollTop = 0;
}
folha.addEventListener("close", () => { Object.assign(document.body.style, { position: "", top: "", left: "", right: "" }); scrollTo({ top: volta, behavior: "instant" }); });
folha.addEventListener("click", (e) => { if (e.target === folha || e.target.closest(".folha-fechar") || e.target.closest("a[href^='#']")) folha.close(); });

ligarRolagem();
