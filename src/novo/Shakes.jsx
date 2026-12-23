/* ============================================================================
   Shakes: vitrine em tela cheia, trocada no arrasto, logo depois dos picolés.

   Uma posição só (`p`, contínua) comanda tudo: fundo, palavra gigante, copo,
   frutas e texto são função dela. Arrastar, tocar na miniatura, seta do teclado
   e o botão mudam `p`; uma mola leva até a parada. Como é gesto de quem usa,
   funciona igual com "Reduzir Movimento" — só o balanço das frutas paradas
   (que anima sozinho) desliga, no CSS.

   · a palavra atrás do copo é preenchida com o próprio shake (foto do dono) e
     aparece através da tampa, que é transparente de verdade no recorte;
   · preço ("a partir de") e bases vêm do cardápio do pedido; caloria e proteína, das
     fichas (shakes.js). Nada digitado aqui;
   · pinta com style direto, fora do React: a cada quadro só o que está perto da
     tela muda. O React entra quando o sabor da vez troca.
   ========================================================================== */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { PEDIR_URL } from "../ia/catalogo.js";
import { br, tk } from "../shared.jsx";
import { useCardapio, reais } from "./Cardapio.jsx";
import { montarVitrine, imagem, distancia, indice, paradaDo } from "./shakes.js";

const limita = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = (t) => t * t * (3 - 2 * t);
const cor = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")})`;
/* Mesmo corte de novo.css: daqui para cima, três colunas. */
const LARGO = 1200;
/* Duas peças fora de foco, bem perto da câmera: [x em meia tela, y no celular, y
   no computador (em altura do copo), tamanho]. No computador a da esquerda sobe,
   para não passar por cima do nome e do preço. */
const PERTO = [[-1.08, .3, -.02, .42], [.98, -.47, -.4, .36]];

export default function Shakes() {
  const raiz = useRef(null), copoMedida = useRef(null);
  const [perto, setPerto] = useState(false);
  const dados = useCardapio(perto);
  const lista = useMemo(() => montarVitrine(dados), [dados]);
  const n = lista.length;
  const [ativo, setAtivo] = useState(0);
  const [base, setBase] = useState(null);
  // p: posição; v: velocidade; alvo: parada da mola; entra: quanto a seção já subiu na tela.
  const est = useRef({ p: 0, v: 0, alvo: 0, entra: 0, W: 0, C: 0, raf: 0, t: 0, mao: null, ativo: 0, nos: [], contou: false });

  const pintar = useCallback(() => {
    const s = est.current, el = raiz.current;
    if (!el || !n || !s.W) return;
    const { p, W, C } = s, e = suave(s.entra), a = Math.floor(p), t = suave(p - a);
    const A = lista[indice(a, n)], B = lista[indice(a + 1, n)];
    const f = p - Math.round(p);
    el.style.setProperty("--sk-fundo", cor(A.fundo, B.fundo, t));
    el.style.setProperty("--sk-tinta", cor(A.tinta, B.tinta, t));
    el.style.setProperty("--sk-texto", limita(1.15 - Math.abs(f) * 3, 0, 1).toFixed(3));
    el.style.setProperty("--sk-desvio", `${(-f * 120).toFixed(1)}px`);
    // No computador há texto dos dois lados: as frutas ficam na coluna do copo.
    const util = W < LARGO ? Math.min(W * .5, C * .56) : Math.min(C * .45, Math.min(W / 2 - 28, 640) - 312 - C * .08);
    // Vizinho espia na borda do celular (dá para ver que arrasta); no computador fica fora.
    const passo = W / 2 + C * .586 * .39 - W * (W < LARGO ? .06 : -.03);
    for (const { no, k, tipo, pos } of s.nos) {
      const d = distancia(k, p, n), m = Math.abs(d);
      if (m > 1.15) { if (no.style.visibility !== "hidden") no.style.visibility = "hidden"; continue; }
      if (no.style.visibility !== "visible") no.style.visibility = "visible";
      if (tipo === "copo") {
        no.style.transform = `translate3d(${(d * passo).toFixed(1)}px, ${((1 - e) * C * .16 + m * C * .05).toFixed(1)}px, 0) rotate(${(6 + d * 20).toFixed(2)}deg) scale(${(1 - m * .22).toFixed(3)})`;
      } else if (tipo === "palavra") {
        no.style.transform = `translate3d(${(d * W * .72).toFixed(1)}px, ${((1 - e) * C * .3).toFixed(1)}px, 0)`;
        no.style.opacity = limita(1 - m * 1.7, 0, 1).toFixed(3);
      } else {
        const [x, yCel, prof, giro, yPc = yCel] = pos, y = W < LARGO ? yCel : yPc;
        // Parada: a fruta fica em volta do copo. No arrasto: espirra para fora e
        // corre mais que o copo quanto mais perto da câmera (prof).
        const abre = (.22 + .78 * e) * (1 + m * 1.1), larg = tipo === "perto" ? W * .5 : util;
        no.style.transform = `translate3d(${(x * larg * abre + d * W * .5 * prof).toFixed(1)}px, ${(y * C * abre).toFixed(1)}px, 0) rotate(${(giro + d * 80 * prof).toFixed(1)}deg) scale(${(.45 + .55 * e).toFixed(3)})`;
        no.style.opacity = limita(1.35 - m * 1.5, 0, 1).toFixed(3);
      }
    }
    const i = indice(p, n);
    if (i !== s.ativo) { s.ativo = i; setAtivo(i); }
  }, [lista, n]);

  const andar = useCallback(() => {
    const s = est.current;
    if (s.raf) return;
    s.t = performance.now();
    const quadro = (agora) => {
      s.raf = 0;
      let dt = Math.min(.05, (agora - s.t) / 1000); s.t = agora;
      if (!s.mao || !s.mao.pegou) {
        // Mola com um fio de passagem do ponto: o copo assenta, não trava.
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

  // Medidas: largura da seção, altura do copo (do CSS) e corpo da palavra, que
  // ocupa a largura toda. Refaz quando a fonte chega e quando a tela muda.
  useLayoutEffect(() => {
    const el = raiz.current; if (!el || !n) return;
    const s = est.current;
    s.p = s.alvo = indice(s.alvo, n); s.v = 0;
    s.nos = [...el.querySelectorAll("[data-k]")].map((no) => ({ no, k: +no.dataset.k, tipo: no.dataset.tipo, pos: (no.dataset.pos || "").split(",").map(Number) }));
    const medir = () => {
      s.W = el.clientWidth; s.C = copoMedida.current ? copoMedida.current.offsetHeight : 0;
      for (const w of el.querySelectorAll("[data-tipo=palavra] span")) {
        w.style.fontSize = "100px";
        w.style.fontSize = `${Math.min(100 * s.W * .97 / Math.max(1, w.offsetWidth), s.C * (s.W < LARGO ? .52 : .42)).toFixed(1)}px`;
      }
      pintar();
    };
    medir();
    const ro = "ResizeObserver" in window ? new ResizeObserver(medir) : null;
    if (ro) ro.observe(el); else window.addEventListener("resize", medir);
    let vivo = true;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => vivo && medir());
    return () => { vivo = false; if (ro) ro.disconnect(); else window.removeEventListener("resize", medir); };
  }, [n, perto, pintar]);

  // Entrada comandada pela rolagem: o copo sobe e as frutas saem de trás dele.
  useEffect(() => {
    const el = raiz.current; if (!el || !n) return;
    const s = est.current; let raf = 0;
    const ler = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      if (r.top > vh * 1.1 || r.bottom < 0) return;
      const e = limita((vh - r.top) / (vh * .8), 0, 1);
      if (e !== s.entra) { s.entra = e; if (!s.raf) pintar(); }
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ler); };
    ler();
    window.addEventListener("scroll", pedir, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); };
  }, [n, pintar]);

  // As imagens (e o preço ao vivo) só são pedidas quando a seção se aproxima.
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    if (!("IntersectionObserver" in window)) { setPerto(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { setPerto(true); io.disconnect(); } }, { rootMargin: "1200px 0px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => () => { const s = est.current; cancelAnimationFrame(s.raf); s.raf = 0; }, []);

  /* Arrasto. A página continua rolando na vertical (touch-action: pan-y); a mão
     só "pega" o copo depois de 8px na horizontal. */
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
    if (s.alvo !== m.inicio && !s.contou) { s.contou = true; tk("Novo · Shakes · Arrastar"); }
    andar();
  };
  const aoTeclar = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.target.tagName === "INPUT") return; // no seletor de base a seta troca a base
    e.preventDefault(); mudar(e.key === "ArrowRight" ? 1 : -1);
  };

  if (!n) return null;
  const s = lista[Math.min(ativo, n - 1)], b = s.bases.find((x) => x.nome === base) || s.bases[0] || null;

  return (
    <section id="shakes" ref={raiz} className={"n-shakes" + (perto ? " is-perto" : "")} aria-labelledby="n-shakes-t"
      onPointerDown={aoPegar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onKeyDown={aoTeclar}>
      <h2 id="n-shakes-t" className="n-shakes-t">Nossos shakes</h2>

      <div className="n-shakes-palco" aria-hidden="true">
        {lista.map((x, k) => (
          <div key={x.id} data-k={k} data-tipo="palavra" className="n-shakes-palavra">
            <span style={perto ? { backgroundImage: `url(${imagem(`${x.id}-textura`)})` } : undefined}>{x.palavra}</span>
          </div>
        ))}
        {perto && lista.map((x, k) => x.pecas.map(([arq, px, py, tam, prof, giro], j) => (
          <i key={x.id + arq} data-k={k} data-tipo="peca" data-pos={[px, py, prof, giro].join()} className={"n-shakes-peca" + (prof > 1 ? " is-frente" : "")} style={{ "--tam": tam, "--boia": `${5.5 + ((j * 7) % 5) * .7}s`, "--atraso": `${-j * 1.3}s` }}>
            <img src={imagem(arq)} alt="" width="300" height="300" decoding="async" draggable="false" />
          </i>
        )))}
        <div ref={copoMedida} className="n-shakes-copo is-medida" />
        {lista.map((x, k) => (
          <div key={x.id} data-k={k} data-tipo="copo" className="n-shakes-copo">
            {perto && <img src={imagem(x.id)} alt="" width="820" height="1400" decoding="async" draggable="false" />}
          </div>
        ))}
        {perto && lista.map((x, k) => PERTO.map(([px, py, pyPc, tam], j) => (
          <i key={x.id + j} data-k={k} data-tipo="perto" data-pos={[px, py, 1.7, j ? 20 : -16, pyPc].join()} className="n-shakes-peca is-frente is-foco" style={{ "--tam": tam, "--boia": "8s", "--atraso": `${-j * 3}s` }}>
            <img src={imagem(`${x.perto[j]}-perto`)} alt="" width="260" height="260" decoding="async" draggable="false" />
          </i>
        )))}
      </div>

      <div className="n-shakes-nome">
        <h3>{s.nome}</h3>
        <p>{s.frase}</p>
        {s.centavos && <p className="n-shakes-preco"><span>a partir de</span><b className="n-mono">{reais(s.centavos)}</b></p>}
      </div>

      <div className="n-shakes-monte">
        {s.bases.length > 1 && (
          <fieldset>
            <legend>Monte o seu: qual base?</legend>
            {s.bases.map((x) => (
              <label key={x.nome} className={b && x.nome === b.nome ? "is-ativa" : ""}>
                <input type="radio" name="n-shakes-base" value={x.nome} checked={!!b && x.nome === b.nome} onChange={() => setBase(x.nome)} />
                <span>{x.nome}</span>
              </label>
            ))}
          </fieldset>
        )}
        <a className="n-btn n-btn-escuro n-btn-seta" href={PEDIR_URL} onClick={() => tk("Novo · Shakes · Pedir")}>
          <span className="n-btn-dentro">Pedir online <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
        </a>
        <button type="button" className="n-link" onClick={() => window.dispatchEvent(new Event("novo:cardapio"))}>Ver todos os shakes <ArrowRight size={16} aria-hidden="true" /></button>
        <div className="n-shakes-dados">
          {b && Number.isFinite(b.kcal) && (
            <p><b className="n-mono">{br(b.kcal)} kcal</b> e <b className="n-mono">{br(b.proteina)} g</b> de proteína por porção com {b.nome.toLowerCase()}. Estimativa da ficha técnica.</p>
          )}
          {s.opcoes && <p>Você escolhe o whey no pedido: {s.opcoes.join(", ")}.</p>}
          <p>Alérgicos: {s.alergicos || "confirme com a equipe antes de pedir"}.</p>
        </div>
      </div>

      <div className="n-shakes-fila" role="group" aria-label="Escolher o shake">
        <button type="button" className="n-icone" onClick={() => mudar(-1)} aria-label="Shake anterior"><ChevronLeft size={22} aria-hidden="true" /></button>
        {lista.map((x, k) => (
          <button key={x.id} type="button" className={"n-shakes-mini" + (k === ativo ? " is-ativa" : "")} aria-label={x.nome} aria-current={k === ativo ? "true" : undefined} onClick={() => { irAte(k); tk("Novo · Shakes · Miniatura"); }}>
            {perto && <img src={imagem(x.id)} alt="" width="820" height="1400" loading="lazy" decoding="async" draggable="false" />}
          </button>
        ))}
        <button type="button" className="n-icone" onClick={() => mudar(1)} aria-label="Próximo shake"><ChevronRight size={22} aria-hidden="true" /></button>
        <p>Arraste para trocar de sabor</p>
      </div>
      <p className="n-so-leitor" aria-live="polite">{s.nome}{s.centavos ? `, a partir de ${reais(s.centavos)}` : ""}</p>
    </section>
  );
}
