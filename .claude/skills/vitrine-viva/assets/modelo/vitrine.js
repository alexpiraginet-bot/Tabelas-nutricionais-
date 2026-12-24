/* ============================================================================
   Vitrine Viva: o motor da vitrine arrastável. Sem framework e sem dependência.

   Uma posição só (`p`, contínua) comanda tudo: fundo, palavra gigante, produto,
   peças soltas e texto são função dela. Arrastar, tocar na miniatura e a seta do
   teclado mudam `p`; uma mola leva até a parada.

   É gesto de quem usa: funciona igual com "Reduzir Movimento". Só o que anima
   sozinho desliga (a entrada, aqui; o balanço das peças, no CSS).

   Dois jeitos de usar:
   · montarPalco(palco, itens) cria as camadas; criarVitrine(raiz, {...}) liga.
   · em React, use react/useVitrine.jsx, que só embrulha criarVitrine.

   Camadas: todo nó com data-k (índice do item) e data-tipo:
   · "produto": a foto recortada; · "palavra": o nome atrás dela;
   · "peca" e "perto": objeto solto, data-pos = x, y, profundidade, giro
     (e y no computador). "perto" é o par fora de foco, em primeiro plano.
   ========================================================================== */

/* Mesmo corte do vitrine.css: daqui para cima, três colunas. */
export const LARGO = 1200;

/* Distância do item k até a posição p numa volta de n, no caminho mais curto:
   do último para o primeiro é um passo, não a volta inteira. */
export function distancia(k, p, n) {
  const d = (((k - p) % n) + n) % n;
  return d >= n / 2 ? d - n : d;
}
export const indice = (p, n) => ((Math.round(p) % n) + n) % n;

/* Onde o gesto para: o passo mais perto de onde a mão ia chegar, sem pular mais
   de um item por arrasto. `v` em passos por milissegundo. */
export function paradaDo(p, inicio, v) {
  const alvo = Math.round(p + Math.max(-.6, Math.min(.6, v * 180)));
  const base = Math.round(inicio);
  return Math.max(base - 1, Math.min(base + 1, alvo));
}

export const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
const limita = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = (t) => t * t * (3 - 2 * t);
const mistura = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")})`;
/* Clarão atrás do produto. Em campo escuro, com letra clara, tem de ser fraco: ele
   clareia o fundo e come o contraste. */
const clarao = (x) => x.luz ?? ((x.fundo[0] * .3 + x.fundo[1] * .59 + x.fundo[2] * .11) < 118 ? .06 : .34);
const semMovimento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

/* Onde ficam as peças em volta do produto: [x, y, tamanho, profundidade, giro].
   x em metade da largura útil e y em altura do produto, a partir do centro;
   tamanho em altura do produto; profundidade > 1 passa na frente dele e anda
   mais no arrasto. */
export const LUGARES = [[-.82, -.1, .2, .7, -14], [.86, -.16, .18, .55, 16], [.78, .16, .15, 1.35, 12], [-.88, .2, .17, .85, 22], [-.5, .41, .14, 1.45, -18], [.56, .4, .15, .9, 24]];
/* As duas fora de foco: [x em meia tela, y no celular, y no computador, tamanho]. */
const PERTO = [[-1.06, .3, -.4, .4], [1, -.47, -.42, .34]];

const no = (classe, attrs = {}, filho) => {
  const e = document.createElement("div"); e.className = classe;
  for (const [k, v] of Object.entries(attrs)) k === "style" ? Object.entries(v).forEach(([a, b]) => e.style.setProperty(a, b)) : e.setAttribute(k, v);
  if (filho) e.append(filho); return e;
};
const imagem = (src, larg, alt, urgente) => {
  const i = new Image(larg, alt); i.alt = ""; i.draggable = false; i.decoding = urgente ? "sync" : "async";
  if (urgente) { i.fetchPriority = "high"; i.src = src; } else i.dataset.src = src;
  return i;
};

/* Cria as camadas dentro de `palco`. Só a foto do primeiro item é pedida já; o
   resto espera carregar() (página pronta ou primeiro toque).
   Item sem `foto` mostra um lugar vazio escrito "Falta a foto": é de propósito,
   para ninguém publicar produto inventado. */
export function montarPalco(palco, itens, { proporcao = [620, 1500] } = {}) {
  const [larg, alt] = proporcao, razao = larg / alt;
  palco.style.setProperty("--vv-prop", razao.toFixed(4)); palco.classList.toggle("is-larga", razao >= .5 && razao < .8); palco.classList.toggle("is-quadrada", razao >= .8);
  palco.setAttribute("aria-hidden", "true"); palco.textContent = "";
  itens.forEach((x, k) => {
    const s = document.createElement("span"); s.textContent = x.palavra || x.nome;
    if (x.textura) s.dataset.fundo = x.textura; else s.classList.add("is-lisa");
    palco.append(no("vv-palavra", { "data-k": k, "data-tipo": "palavra" }, s));
  });
  itens.forEach((x, k) => (x.pecas || []).forEach((peca, j) => {
    const [src, px, py, tam, prof, giro] = Array.isArray(peca) ? peca : [peca, ...LUGARES[j % LUGARES.length]];
    palco.append(no("vv-peca" + (prof > 1 ? " is-frente" : ""), { "data-k": k, "data-tipo": "peca", "data-pos": [px, py, prof, giro].join(), style: { "--tam": tam, "--boia": `${5.5 + ((j * 7) % 5) * .7}s`, "--atraso": `${-j * 1.3}s` } }, imagem(src, 300, 300)));
  }));
  const medida = no("vv-produto is-medida"); palco.append(medida);
  itens.forEach((x, k) => palco.append(no("vv-produto" + (x.foto ? "" : " is-vazio"), { "data-k": k, "data-tipo": "produto" }, x.foto ? imagem(x.foto, larg, alt, k === 0) : "Falta a foto")));
  itens.forEach((x, k) => (x.perto || []).slice(0, 2).forEach((src, j) => {
    const [px, py, pyPc, tam] = PERTO[j];
    palco.append(no("vv-peca is-frente is-foco", { "data-k": k, "data-tipo": "perto", "data-pos": [px, py, 1.7, j ? 20 : -16, pyPc].join(), style: { "--tam": tam, "--boia": "8s", "--atraso": `${-j * 3}s` } }, imagem(src, 260, 260)));
  }));
  let feito = false;
  return function carregar() {
    if (feito) return; feito = true;
    for (const i of palco.querySelectorAll("img[data-src]")) { i.src = i.dataset.src; delete i.dataset.src; }
    for (const s of palco.querySelectorAll("[data-fundo]")) { s.style.backgroundImage = `url("${s.dataset.fundo}")`; delete s.dataset.fundo; }
  };
}

/* Até onde vão as peças. No computador, param antes da coluna do título (mesmas
   medidas do vitrine.css): fruta em cima de texto parece descuido. */
export const alcance = (W, C, largo) => largo
  ? Math.min(C * .5, Math.max(C * .36, (W / 2 - Math.max(W * .04, (W - 1600) / 2) - Math.min(W * .28, 420) + 24 - C * .085) / .88))
  : Math.min(W * .46, C * .5);

/* Liga a vitrine em `raiz` (a seção que ocupa a tela).
   `itens`: precisam de fundo e tinta em [r, g, b]; luz (0 a 1) é a força do clarão e já tem padrão.
   `forma`:
     meia     metade da largura visível do produto, em alturas dele
     giro     inclinação parada, em graus (os dois saem sozinhos da proporção da foto)
     palavra  teto do corpo da palavra, em alturas do produto [celular, computador];
              produto largo ganha palavra maior, senão ela some atrás dele
     util     (W, C, largo) => até onde vão as peças, a partir do centro, em px
     carga    true: é a abertura (entra ao carregar, sai com a rolagem);
              false: entra conforme a rolagem traz a seção
   `aoMudar(i)`: o item da vez trocou. `aoArrastar()`: primeiro arrasto da visita. */
export function criarVitrine(raiz, { itens, forma = {}, aoMudar, aoArrastar } = {}) {
  const n = itens.length, f = { util: alcance, carga: true, ...forma };
  const medida = raiz.querySelector(".vv-produto.is-medida");
  const nos = [...raiz.querySelectorAll("[data-k]")].map((e) => ({ e, k: +e.dataset.k, tipo: e.dataset.tipo, pos: (e.dataset.pos || "").split(",").map(Number) }));
  // p: posição; v: velocidade; alvo: parada da mola; entra: 0 a 1; sai: quanto a abertura já rolou.
  let meia = .26, giroP = 10, p = 0, v = 0, alvo = 0, entra = 0, sai = 0, W = 0, C = 0, raf = 0, t0 = 0, mao = null, ativo = 0, contou = false, vivo = true;
  const soltar = [], ouvir = (alvoEv, tipo, fn, op) => { alvoEv.addEventListener(tipo, fn, op); soltar.push(() => alvoEv.removeEventListener(tipo, fn, op)); };
  const cor = (nome, valor) => raiz.style.setProperty(nome, valor);

  function pintar() {
    if (!vivo || !n || !W) return;
    const largo = W >= LARGO, e = suave(entra), a = Math.floor(p), t = suave(p - a);
    const A = itens[indice(a, n)], B = itens[indice(a + 1, n)], resto = p - Math.round(p);
    cor("--vv-fundo", mistura(A.fundo, B.fundo, t));
    // A tinta vira depressa, na metade do caminho. No mesmo passo do fundo, de um campo
    // claro para um escuro as duas se encontram e o título some durante o arrasto.
    cor("--vv-tinta", mistura(A.tinta, B.tinta, limita((t - .5) * 6 + .5, 0, 1)));
    const la = clarao(A), lb = clarao(B); cor("--vv-luz", (la + (lb - la) * t).toFixed(3));
    cor("--vv-texto", limita(1.15 - Math.abs(resto) * 3, 0, 1).toFixed(3)); cor("--vv-desvio", `${(-resto * 120).toFixed(1)}px`);
    const util = f.util(W, C, largo);
    // Vizinho espia na borda do celular (dá para ver que arrasta); no computador fica fora.
    const passo = W / 2 + C * meia - W * (largo ? -.03 : .06);
    for (const { e: el, k, tipo, pos } of nos) {
      const d = distancia(k, p, n), m = Math.abs(d);
      if (m > 1.15) { if (el.style.visibility !== "hidden") el.style.visibility = "hidden"; continue; }
      if (el.style.visibility !== "visible") el.style.visibility = "visible";
      if (tipo === "produto") {
        el.style.transform = `translate3d(${(d * passo).toFixed(1)}px, ${((1 - e) * C * .16 + m * C * .05 - sai * C * .1).toFixed(1)}px, 0) rotate(${(giroP + d * 20 - sai * 14).toFixed(2)}deg) scale(${(1 - m * .22).toFixed(3)})`;
      } else if (tipo === "palavra") {
        el.style.transform = `translate3d(${(d * W * .72).toFixed(1)}px, ${((1 - e) * C * .3 + sai * C * .26).toFixed(1)}px, 0)`;
        el.style.opacity = limita(1 - m * 1.7, 0, 1).toFixed(3);
      } else {
        const [x, yCel, prof, giro, yPc = yCel] = pos, y = largo ? yPc : yCel;
        // Parada: a peça fica em volta do produto. No arrasto (e quando a abertura
        // sai da tela) espirra para fora, mais quanto mais perto da câmera.
        const abre = (.22 + .78 * e) * (1 + m * 1.1 + sai * .5 * prof), larg = tipo === "perto" ? W * .5 : util;
        el.style.transform = `translate3d(${(x * larg * abre + d * W * .5 * prof).toFixed(1)}px, ${(y * C * abre - sai * C * .16 * prof).toFixed(1)}px, 0) rotate(${(giro + (d * 80 + sai * 50) * prof).toFixed(1)}deg) scale(${(.45 + .55 * e).toFixed(3)})`;
        el.style.opacity = limita(1.35 - m * 1.5, 0, 1).toFixed(3);
      }
    }
    const i = indice(p, n);
    if (i !== ativo) { ativo = i; aoMudar?.(i); }
  }

  function andar() {
    if (raf || !vivo) return;
    t0 = performance.now();
    const quadro = (agora) => {
      raf = 0; let dt = Math.min(.05, Math.max(0, agora - t0) / 1000); t0 = agora;
      if (!mao || !mao.pegou) {
        // Mola com um fio de passagem do ponto: o produto assenta, não trava.
        for (; dt > 0; dt -= .008) { const h = Math.min(.008, dt); v += (-150 * (p - alvo) - 20 * v) * h; p += v * h; }
        if (Math.abs(p - alvo) < .0006 && Math.abs(v) < .004) { p = alvo; v = 0; pintar(); return; }
        raf = requestAnimationFrame(quadro);
      }
      pintar();
    };
    raf = requestAnimationFrame(quadro);
  }
  const mudar = (passo) => { if (n < 2) return; alvo = Math.round(alvo) + passo; andar(); };
  const irAte = (k) => { if (n < 2) return; alvo = Math.round(alvo) + distancia(k, Math.round(alvo), n); andar(); };

  // Medidas: largura da seção, altura do produto (do CSS) e corpo da palavra, que
  // ocupa a largura toda. Refaz quando a fonte chega e quando a tela muda.
  function medir() {
    if (!vivo) return;
    W = raiz.clientWidth; C = medida ? medida.offsetHeight : 0;
    const razao = C ? medida.offsetWidth / C : .41;
    meia = f.meia ?? (razao < .5 ? .26 : razao < .8 ? .3 : .46); giroP = f.giro ?? (razao < .5 ? 10 : razao < .8 ? 4 : 0);
    const teto = (f.palavra ?? (razao < .5 ? [.5, .45] : [.62, .5]))[W < LARGO ? 0 : 1];
    for (const w of raiz.querySelectorAll("[data-tipo=palavra] span")) {
      w.style.fontSize = "100px";
      w.style.fontSize = `${Math.min(100 * W * .97 / Math.max(1, w.offsetWidth), C * teto).toFixed(1)}px`;
    }
    pintar();
  }
  medir();
  if ("ResizeObserver" in window) { const ro = new ResizeObserver(medir); ro.observe(raiz); soltar.push(() => ro.disconnect()); } else ouvir(window, "resize", medir);
  document.fonts?.ready.then(medir);

  // Rolagem: na abertura comanda a saída; nas outras, a entrada. Nunca desliga.
  let rafRol = 0;
  const ler = () => {
    rafRol = 0; const r = raiz.getBoundingClientRect(), vh = window.innerHeight;
    if (r.top > vh * 1.1 || r.bottom < 0) return;
    const antes = f.carga ? sai : entra, novo = f.carga ? limita(-r.top / Math.max(1, r.height), 0, 1) : limita((vh - r.top) / (vh * .8), 0, 1);
    if (novo === antes) return;
    if (f.carga) sai = novo; else entra = novo;
    if (!raf) pintar();
  };
  ouvir(window, "scroll", () => { if (!rafRol) rafRol = requestAnimationFrame(ler); }, { passive: true }); ler();

  // Balanço das peças só com a vitrine na tela (CSS olha .is-perto).
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver(([x]) => raiz.classList.toggle("is-perto", x.isIntersecting)); io.observe(raiz); soltar.push(() => io.disconnect()); }

  // Entrada da abertura: uma vez, ao carregar. Anima sozinha, então respeita
  // "Reduzir Movimento" (já nasce montada).
  let rafEnt = 0;
  if (f.carga) {
    if (semMovimento()) { entra = 1; pintar(); } else {
      let ini = 0;
      const quadro = (t) => { ini = ini || t; const x = limita((t - ini) / 1100, 0, 1); entra = 1 - (1 - x) ** 3; if (!raf) pintar(); if (x < 1 && vivo) rafEnt = requestAnimationFrame(quadro); };
      rafEnt = requestAnimationFrame(quadro);
    }
  }

  /* Arrasto. A página continua rolando na vertical (touch-action: pan-y); a mão só
     "pega" o produto depois de 8px na horizontal. */
  ouvir(raiz, "pointerdown", (e) => {
    if (n < 2 || (e.pointerType === "mouse" && e.button !== 0) || e.target.closest("a, button, label, input, select, textarea")) return;
    mao = { id: e.pointerId, x: e.clientX, y: e.clientY, p, ux: e.clientX, ut: e.timeStamp, vel: 0, pegou: false };
  });
  ouvir(raiz, "pointermove", (e) => {
    const m = mao; if (!m || m.id !== e.pointerId) return;
    const dx = e.clientX - m.x, passo = Math.min(W * .62, 560);
    if (!m.pegou) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - m.y)) return;
      m.pegou = true; m.x = e.clientX; m.p = p; m.inicio = Math.round(p); v = 0;
      try { raiz.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
      raiz.classList.add("is-arrastando"); return;
    }
    const dt = e.timeStamp - m.ut;
    if (dt > 0) { m.vel = m.vel * .6 + (-(e.clientX - m.ux) / passo / dt) * .4; m.ux = e.clientX; m.ut = e.timeStamp; }
    p = m.p - (e.clientX - m.x) / passo; andar();
  });
  const largar = (e) => {
    const m = mao; if (!m || m.id !== e.pointerId) return;
    mao = null; raiz.classList.remove("is-arrastando"); if (!m.pegou) return;
    const vel = e.timeStamp - m.ut > 90 ? 0 : m.vel; // parou a mão antes de soltar: sem impulso
    alvo = paradaDo(p, m.inicio, vel); v = limita(vel * 1000, -4, 4);
    if (alvo !== m.inicio && !contou) { contou = true; aoArrastar?.(); }
    andar();
  };
  ouvir(raiz, "pointerup", largar); ouvir(raiz, "pointercancel", largar);
  ouvir(raiz, "keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault(); mudar(e.key === "ArrowRight" ? 1 : -1);
  });

  return { irAte, mudar, medir, get ativo() { return ativo; }, destruir() { vivo = false; for (const r of [raf, rafRol, rafEnt]) cancelAnimationFrame(r); soltar.forEach((s) => s()); } };
}
