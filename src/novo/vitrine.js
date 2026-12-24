/* ============================================================================
   Motor das vitrines arrastáveis da home nova: picolés (Hero.jsx) e shakes
   (Shakes.jsx). Uma posição só (`p`, contínua) comanda tudo: fundo, palavra
   gigante, produto, ingredientes e texto são função dela. Arrastar, tocar na
   miniatura e a seta do teclado mudam `p`; uma mola leva até a parada.

   É gesto de quem usa: funciona igual com "Reduzir Movimento". Só o que anima
   sozinho desliga (a entrada da abertura, aqui; o balanço, no CSS).

   Pinta com style direto, fora do React: a cada quadro só o que está perto da
   tela muda. O React entra quando o item da vez troca.

   Camadas: todo nó com data-k (índice do item) e data-tipo:
   · "produto": a foto recortada; · "palavra": o nome atrás dela;
   · "peca" e "perto": ingrediente solto, data-pos = x, y, profundidade, giro
     (e y no computador). "perto" é o par fora de foco, em primeiro plano.
   ========================================================================== */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/* Distância do item k até a posição p numa volta de n, no caminho mais curto:
   do último para o primeiro é um passo, não a volta inteira. */
export function distancia(k, p, n) {
  const d = (((k - p) % n) + n) % n;
  return d >= n / 2 ? d - n : d;
}
export const indice = (p, n) => ((Math.round(p) % n) + n) % n;

/* Onde o gesto para: o passo mais perto de onde a mão ia chegar, sem pular
   mais de um item por arrasto. `v` em passos por milissegundo. */
export function paradaDo(p, inicio, v) {
  const alvo = Math.round(p + Math.max(-.6, Math.min(.6, v * 180)));
  const base = Math.round(inicio);
  return Math.max(base - 1, Math.min(base + 1, alvo));
}

const limita = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = (t) => t * t * (3 - 2 * t);
const mistura = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")})`;
const semMovimento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
/* Mesmo corte do novo.css: daqui para cima, três colunas. */
export const LARGO = 1200;

/* `lista`: itens com fundo e tinta em [r, g, b] (e luz, a força do clarão atrás
   do produto, se a vitrine tiver um).
   `forma`: meia (metade da largura visível do produto) e palavra (teto do corpo
   da palavra), em alturas do produto; giro parado; util(W, C), até onde vão os
   ingredientes a partir do centro; carga: true quando a vitrine é a abertura
   da página (entra ao carregar, sai com a rolagem) em vez de entrar rolando.
   `pronto`: muda quando as imagens entram, para refazer as medidas. */
export function useVitrine({ lista, forma, pronto, aoArrastar }) {
  const raiz = useRef(null), medida = useRef(null);
  const n = lista.length;
  const [ativo, setAtivo] = useState(0);
  // p: posição; v: velocidade; alvo: parada da mola; entra: 0 a 1; sai: quanto a abertura já rolou.
  const est = useRef({ p: 0, v: 0, alvo: 0, entra: 0, sai: 0, W: 0, C: 0, raf: 0, t: 0, mao: null, ativo: 0, nos: [], contou: false });
  const cfg = useRef(null); cfg.current = { lista, forma, aoArrastar };

  const pintar = useCallback(() => {
    const s = est.current, el = raiz.current, { lista: itens, forma: f } = cfg.current;
    if (!el || !n || !s.W) return;
    const { p, W, C, sai } = s, largo = W >= LARGO, e = suave(s.entra), a = Math.floor(p), t = suave(p - a);
    const A = itens[indice(a, n)], B = itens[indice(a + 1, n)], resto = p - Math.round(p);
    el.style.setProperty("--vt-fundo", mistura(A.fundo, B.fundo, t));
    // A tinta vira depressa, na metade do caminho: misturada no mesmo passo do fundo, de
    // um sabor claro para um escuro as duas se encontram e o título some no arrasto.
    el.style.setProperty("--vt-tinta", mistura(A.tinta, B.tinta, limita((t - .5) * 6 + .5, 0, 1)));
    if (A.luz !== undefined) el.style.setProperty("--vt-luz", (A.luz + (B.luz - A.luz) * t).toFixed(3));
    el.style.setProperty("--vt-texto", limita(1.15 - Math.abs(resto) * 3, 0, 1).toFixed(3));
    el.style.setProperty("--vt-desvio", `${(-resto * 120).toFixed(1)}px`);
    const util = f.util(W, C, largo);
    // Vizinho espia na borda do celular (dá para ver que arrasta); no computador fica fora.
    const passo = W / 2 + C * f.meia - W * (largo ? -.03 : .06);
    for (const { no, k, tipo, pos } of s.nos) {
      const d = distancia(k, p, n), m = Math.abs(d);
      if (m > 1.15) { if (no.style.visibility !== "hidden") no.style.visibility = "hidden"; continue; }
      if (no.style.visibility !== "visible") no.style.visibility = "visible";
      if (tipo === "produto") {
        no.style.transform = `translate3d(${(d * passo).toFixed(1)}px, ${((1 - e) * C * .16 + m * C * .05 - sai * C * .1).toFixed(1)}px, 0) rotate(${(f.giro + d * 20 - sai * 14).toFixed(2)}deg) scale(${(1 - m * .22).toFixed(3)})`;
      } else if (tipo === "palavra") {
        no.style.transform = `translate3d(${(d * W * .72).toFixed(1)}px, ${((1 - e) * C * .3 + sai * C * .26).toFixed(1)}px, 0)`;
        no.style.opacity = limita(1 - m * 1.7, 0, 1).toFixed(3);
      } else {
        const [x, yCel, prof, giro, yPc = yCel] = pos, y = largo ? yPc : yCel;
        // Parado: o ingrediente fica em volta do produto. No arrasto (e quando a
        // abertura sai da tela) espirra para fora, mais quanto mais perto da câmera.
        const abre = (.22 + .78 * e) * (1 + m * 1.1 + sai * .5 * prof), larg = tipo === "perto" ? W * .5 : util;
        no.style.transform = `translate3d(${(x * larg * abre + d * W * .5 * prof).toFixed(1)}px, ${(y * C * abre - sai * C * .16 * prof).toFixed(1)}px, 0) rotate(${(giro + (d * 80 + sai * 50) * prof).toFixed(1)}deg) scale(${(.45 + .55 * e).toFixed(3)})`;
        no.style.opacity = limita(1.35 - m * 1.5, 0, 1).toFixed(3);
      }
    }
    const i = indice(p, n);
    if (i !== s.ativo) { s.ativo = i; setAtivo(i); }
  }, [n]);

  const andar = useCallback(() => {
    const s = est.current;
    if (s.raf) return;
    s.t = performance.now();
    const quadro = (agora) => {
      s.raf = 0;
      let dt = Math.min(.05, (agora - s.t) / 1000); s.t = agora;
      if (!s.mao || !s.mao.pegou) {
        // Mola com um fio de passagem do ponto: o produto assenta, não trava.
        for (; dt > 0; dt -= .008) { const h = Math.min(.008, dt); s.v += (-150 * (s.p - s.alvo) - 20 * s.v) * h; s.p += s.v * h; }
        if (Math.abs(s.p - s.alvo) < .0006 && Math.abs(s.v) < .004) { s.p = s.alvo; s.v = 0; pintar(); return; }
        s.raf = requestAnimationFrame(quadro);
      }
      pintar();
    };
    s.raf = requestAnimationFrame(quadro);
  }, [pintar]);

  const irAte = useCallback((k) => {
    const s = est.current; if (!n) return;
    s.alvo = Math.round(s.alvo) + distancia(k, Math.round(s.alvo), n);
    andar();
  }, [andar, n]);
  const mudar = useCallback((passo) => { est.current.alvo = Math.round(est.current.alvo) + passo; andar(); }, [andar]);

  // Medidas: largura da seção, altura do produto (do CSS) e corpo da palavra, que
  // ocupa a largura toda. Refaz quando a fonte chega e quando a tela muda.
  useLayoutEffect(() => {
    const el = raiz.current; if (!el || !n) return;
    const s = est.current;
    s.p = s.alvo = indice(s.alvo, n); s.v = 0;
    s.nos = [...el.querySelectorAll("[data-k]")].map((no) => ({ no, k: +no.dataset.k, tipo: no.dataset.tipo, pos: (no.dataset.pos || "").split(",").map(Number) }));
    const medir = () => {
      s.W = el.clientWidth; s.C = medida.current ? medida.current.offsetHeight : 0;
      const [cel, pc] = cfg.current.forma.palavra;
      for (const w of el.querySelectorAll("[data-tipo=palavra] span")) {
        w.style.fontSize = "100px";
        w.style.fontSize = `${Math.min(100 * s.W * .97 / Math.max(1, w.offsetWidth), s.C * (s.W < LARGO ? cel : pc)).toFixed(1)}px`;
      }
      pintar();
    };
    medir();
    const ro = "ResizeObserver" in window ? new ResizeObserver(medir) : null;
    if (ro) ro.observe(el); else window.addEventListener("resize", medir);
    let vivo = true;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => vivo && medir());
    return () => { vivo = false; if (ro) ro.disconnect(); else window.removeEventListener("resize", medir); };
  }, [n, pronto, pintar]);

  // Entrada comandada pela rolagem: o produto sobe e os ingredientes saem de
  // trás dele. Na abertura da página é o contrário: a rolagem comanda a saída.
  const carga = !!forma.carga;
  useEffect(() => {
    const el = raiz.current; if (!el || !n) return;
    const s = est.current; let raf = 0;
    const ler = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      if (r.top > vh * 1.1 || r.bottom < 0) return;
      const [chave, v] = carga ? ["sai", limita(-r.top / Math.max(1, r.height), 0, 1)] : ["entra", limita((vh - r.top) / (vh * .8), 0, 1)];
      if (v !== s[chave]) { s[chave] = v; if (!s.raf) pintar(); }
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ler); };
    ler();
    window.addEventListener("scroll", pedir, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); };
  }, [n, carga, pintar]);

  // Entrada da abertura: uma vez, ao carregar. Anima sozinha, então respeita
  // "Reduzir Movimento" (já nasce montada).
  useLayoutEffect(() => {
    if (!carga || !n) return;
    const s = est.current;
    if (semMovimento()) { s.entra = 1; pintar(); return; }
    let raf = 0, ini = 0;
    const quadro = (t) => { ini = ini || t; const x = limita((t - ini) / 1100, 0, 1); s.entra = 1 - (1 - x) ** 3; if (!s.raf) pintar(); if (x < 1) raf = requestAnimationFrame(quadro); };
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [carga, n, pintar]);

  useEffect(() => () => { const s = est.current; cancelAnimationFrame(s.raf); s.raf = 0; }, []);

  /* Arrasto. A página continua rolando na vertical (touch-action: pan-y); a mão
     só "pega" o produto depois de 8px na horizontal. */
  const aoPegar = (e) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || e.target.closest("a, button, label, input")) return;
    est.current.mao = { id: e.pointerId, x: e.clientX, y: e.clientY, p: est.current.p, ux: e.clientX, ut: e.timeStamp, vel: 0, pegou: false };
  };
  const aoMover = (e) => {
    const s = est.current, m = s.mao; if (!m || m.id !== e.pointerId) return;
    const dx = e.clientX - m.x, passo = Math.min(s.W * .62, 560);
    if (!m.pegou) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - m.y)) return;
      m.pegou = true; m.x = e.clientX; m.p = s.p; m.inicio = Math.round(s.p); s.v = 0;
      try { raiz.current.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
      raiz.current.classList.add("is-arrastando");
      return;
    }
    const dt = e.timeStamp - m.ut;
    if (dt > 0) { m.vel = m.vel * .6 + (-(e.clientX - m.ux) / passo / dt) * .4; m.ux = e.clientX; m.ut = e.timeStamp; }
    s.p = m.p - (e.clientX - m.x) / passo;
    andar();
  };
  const aoSoltar = (e) => {
    const s = est.current, m = s.mao; if (!m || m.id !== e.pointerId) return;
    s.mao = null; raiz.current.classList.remove("is-arrastando");
    if (!m.pegou) return;
    const vel = e.timeStamp - m.ut > 90 ? 0 : m.vel; // parou a mão antes de soltar: sem impulso
    s.alvo = paradaDo(s.p, m.inicio, vel); s.v = limita(vel * 1000, -4, 4);
    if (s.alvo !== m.inicio && !s.contou) { s.contou = true; const { aoArrastar: contar } = cfg.current; if (contar) contar(); }
    andar();
  };
  const aoTeclar = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.target.tagName === "INPUT") return; // num seletor a seta troca a opção
    e.preventDefault(); mudar(e.key === "ArrowRight" ? 1 : -1);
  };

  return { raiz, medida, ativo: Math.min(ativo, Math.max(0, n - 1)), irAte, mudar, gestos: { onPointerDown: aoPegar, onPointerMove: aoMover, onPointerUp: aoSoltar, onPointerCancel: aoSoltar, onKeyDown: aoTeclar } };
}
