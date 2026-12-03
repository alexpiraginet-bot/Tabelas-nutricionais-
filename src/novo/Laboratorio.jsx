/* ============================================================================
   LABORATÓRIO — os detalhes que encantam do protótipo /novo.
   Hélice de peptídeo do hero, chuva de aminoácidos, sintetizador de peptídeos
   e o registro de segredos.

   Regra de movimento do projeto (CLAUDE.md): o que é comandado pela ROLAGEM
   nunca desliga; o que anima sozinho respeita prefers-reduced-motion. Aqui a
   hélice gira com a rolagem sempre, e só o giro ocioso e a chuva param.
   ========================================================================== */
import { useEffect, useMemo, useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import { sintetizar, AMBIGUOS, MAX_RESIDUOS } from "./peptideo.js";

export const reduzMovimento = () => {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
};

/* ---------- registro de segredos (persistido só neste aparelho) ---------- */
export const SEGREDOS = [
  { id: "whey", dica: "Digite o nome da proteína do soro em qualquer lugar da página." },
  { id: "gelato", dica: "A palavra que dá nome ao produto também é um peptídeo. Digite." },
  { id: "konami", dica: "↑ ↑ ↓ ↓ ← → ← → B A" },
  { id: "planta", dica: "O selo da Bentô aguenta cinco toques seguidos." },
  { id: "proteina", dica: "Todo número de proteína da página pode ser tocado." },
  { id: "sintese", dica: "Na fábrica existe um sintetizador. Sintetize qualquer palavra." },
];
const CHAVE = "bento:novo:segredos";
export function useSegredos() {
  const [achados, setAchados] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem(CHAVE) || "[]"); return Array.isArray(v) ? v.filter((x) => SEGREDOS.some((s) => s.id === x)) : []; }
    catch { return []; }
  });
  const achar = (id) => setAchados((a) => {
    if (a.includes(id)) return a;
    const n = [...a, id];
    try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch { /* aba privada */ }
    return n;
  });
  return [achados, achar];
}

/* ---------- teclado: palavras digitadas e o código Konami ---------- */
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
export function useTeclasSecretas(palavras, aoDigitar, aoKonami) {
  const ref = useRef({ aoDigitar, aoKonami });
  ref.current = { aoDigitar, aoKonami };
  useEffect(() => {
    let texto = "", seq = [];
    const h = (e) => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      seq = [...seq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
      if (seq.length === KONAMI.length && seq.every((k, i) => k === KONAMI[i])) { seq = []; ref.current.aoKonami(); }
      if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
        texto = (texto + e.key.toLowerCase()).slice(-12);
        const p = palavras.find((w) => texto.endsWith(w));
        if (p) { texto = ""; ref.current.aoDigitar(p); }
      }
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [palavras]);
}

/* ---------- hélice de peptídeo (canvas 2D com projeção 3D, sem dependência) ---------- */
const SEQ_HELICE = "GELATOWHEYPISTACHELEITEGELATOWHEY".split("");
export function Helice({ className }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const parado = reduzMovimento();
    let w = 0, h = 0, raf = 0, visivel = true, px = 0, py = 0, t0 = performance.now();
    const medir = () => {
      const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const desenhar = (agora) => {
      raf = 0;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      // Giro = rolagem (sempre) + ocioso (só sem "Reduzir Movimento").
      const giro = window.scrollY * 0.006 + (parado ? 0 : (agora - t0) * 0.00022);
      const n = SEQ_HELICE.length, raio = Math.min(w * 0.2, 150), passo = (h * 1.15) / n;
      const cx = w * 0.5 + px * 14, topo = -h * 0.06 + py * 8;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = i * 0.62 + giro, z = Math.sin(a);
        pts.push({ i, x: cx + Math.cos(a) * raio * (1 + px * 0.05), y: topo + i * passo + Math.sin(a * 0.5) * 6, z });
      }
      // Espinha dorsal: as ligações peptídicas, mais fracas quando vão para o fundo.
      for (let i = 0; i < n - 1; i++) {
        const a = pts[i], b = pts[i + 1], f = (a.z + b.z + 2) / 4;
        ctx.strokeStyle = `rgba(124,140,102,${0.1 + f * 0.4})`; ctx.lineWidth = 1 + f * 1.4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      for (const p of [...pts].sort((a, b) => a.z - b.z)) {
        const f = (p.z + 1) / 2, r = 9 + f * 12;
        const ouro = p.i % 7 === 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = ouro ? `rgba(196,158,98,${0.14 + f * 0.8})` : `rgba(124,140,102,${0.1 + f * 0.72})`;
        ctx.fill();
        if (f > 0.45) {
          ctx.fillStyle = `rgba(251,247,238,${(f - 0.45) * 1.8})`;
          ctx.font = `500 ${Math.round(r * 0.95)}px 'JetBrains Mono',ui-monospace,monospace`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(SEQ_HELICE[p.i], p.x, p.y + 0.5);
        }
      }
      if (!parado && visivel) raf = requestAnimationFrame(desenhar);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(desenhar); };
    const aoMover = (e) => { px = e.clientX / window.innerWidth - 0.5; py = e.clientY / window.innerHeight - 0.5; pedir(); };
    const aoMedir = () => { medir(); pedir(); };
    medir(); pedir();
    const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) pedir(); });
    io.observe(cv);
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", aoMedir);
    window.addEventListener("pointermove", aoMover, { passive: true });
    // A fonte mono chega depois do primeiro quadro: redesenha com ela.
    try { document.fonts.ready.then(pedir); } catch { /* */ }
    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      window.removeEventListener("scroll", pedir); window.removeEventListener("resize", aoMedir); window.removeEventListener("pointermove", aoMover);
    };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/* ---------- chuva de aminoácidos (anima sozinha: some com Reduzir Movimento) ---------- */
export function Chuva({ letras, dourada, aoFim }) {
  const ref = useRef(null);
  const fim = useRef(aoFim); fim.current = aoFim;
  useEffect(() => {
    if (reduzMovimento()) { fim.current(); return; }
    const cv = ref.current, ctx = cv && cv.getContext("2d");
    if (!ctx) { fim.current(); return; }
    const d = Math.min(window.devicePixelRatio || 1, 2), w = window.innerWidth, h = window.innerHeight;
    cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    const fonte = letras.toUpperCase().split("");
    const gotas = Array.from({ length: Math.min(90, Math.round(w / 9)) }, (_, i) => ({
      x: Math.random() * w, y: -Math.random() * h, v: 180 + Math.random() * 320, r: 10 + Math.random() * 9,
      l: fonte[i % fonte.length], giro: Math.random() * 6,
    }));
    let raf = 0, antes = performance.now(); const inicio = antes, DUR = 3200;
    const passo = (agora) => {
      const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      const vida = (agora - inicio) / DUR;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = vida > 0.75 ? Math.max(0, 1 - (vida - 0.75) / 0.25) : 1;
      for (const g of gotas) {
        g.y += g.v * dt;
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fillStyle = dourada ? "rgba(227,196,106,.92)" : "rgba(184,201,122,.92)"; ctx.fill();
        ctx.fillStyle = "#0c0f0a"; ctx.font = `500 ${Math.round(g.r)}px 'JetBrains Mono',monospace`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(g.l, g.x, g.y + 0.5);
      }
      if (vida < 1) raf = requestAnimationFrame(passo); else fim.current();
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [letras, dourada]);
  return <canvas ref={ref} className="n-chuva" aria-hidden="true" />;
}

/* ---------- cadeia de contas: um peptídeo desenhado ---------- */
export function Cadeia({ texto, escura, pequena }) {
  const p = useMemo(() => sintetizar(texto), [texto]);
  if (!p.n) return null;
  return (
    <ol className={"n-cadeia" + (escura ? " is-escura" : "") + (pequena ? " is-pequena" : "")} aria-label={`Peptídeo ${p.formula}`}>
      {p.residuos.map((r, i) => (
        <li key={i} className={"n-conta" + (r.raro ? " is-rara" : r.bcaa ? " is-bcaa" : r.essencial ? " is-essencial" : "")} style={{ "--i": i }} title={`${r.l} · ${r.nome} (${r.tri})`}>
          <span>{r.l}</span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- sintetizador de peptídeos ---------- */
export function Sintetizador({ aoSintetizar }) {
  const [texto, setTexto] = useState("Pistache");
  const p = useMemo(() => sintetizar(texto), [texto]);
  const mudar = (v) => { setTexto(v); aoSintetizar(v, sintetizar(v)); };
  return (
    <div className="n-sint">
      <div className="n-sint-topo">
        <FlaskConical size={18} aria-hidden="true" />
        <span className="n-mono">Sintetizador de peptídeos</span>
      </div>
      <label className="n-sint-rotulo" htmlFor="n-sint-campo">Escreva uma palavra. Cada letra vira um aminoácido.</label>
      <input id="n-sint-campo" className="n-sint-campo" value={texto} maxLength={MAX_RESIDUOS} autoComplete="off" autoCapitalize="characters" spellCheck="false"
        onChange={(e) => mudar(e.target.value)} placeholder="GELATO" />
      {p.n > 0 ? (
        <>
          <Cadeia texto={texto} escura />
          <p className="n-sint-formula n-mono">{p.formula}</p>
          <dl className="n-sint-dados">
            <div><dt>Tipo</dt><dd>{p.tipo}</dd></div>
            <div><dt>Resíduos</dt><dd>{p.n}</dd></div>
            <div><dt>Ligações peptídicas</dt><dd>{p.ligacoes}</dd></div>
            <div><dt>Águas liberadas</dt><dd>{p.aguas}</dd></div>
            <div><dt>Essenciais</dt><dd>{p.essenciais}</dd></div>
          </dl>
        </>
      ) : <p className="n-sint-vazio">Nenhuma letra que nomeie um aminoácido ainda.</p>}
      {p.fora.length > 0 && (
        <p className="n-sint-fora">
          {p.fora.map((l) => `${l} é código de ambiguidade (${AMBIGUOS[l]})`).join(" · ")} — ficou fora da cadeia.
        </p>
      )}
      {p.residuos.some((r) => r.raro) && (
        <p className="n-sint-fora">Em ouro: selenocisteína (U) e pirrolisina (O), o 21º e o 22º aminoácidos — existem, e são raros.</p>
      )}
      <p className="n-sint-legenda">
        <span className="n-ponto is-bcaa" /> cadeia ramificada (L, I, V)
        <span className="n-ponto is-essencial" /> essencial
        <span className="n-ponto is-rara" /> raro
      </p>
    </div>
  );
}
