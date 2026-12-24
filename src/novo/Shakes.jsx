/* ============================================================================
   Shakes: vitrine em tela cheia, trocada no arrasto, logo depois dos picolés
   da abertura. O movimento é do motor comum (vitrine.js).

   · a palavra atrás do copo é preenchida com o próprio shake (foto do dono) e
     aparece através da tampa, que é transparente de verdade no recorte;
   · preço ("a partir de") e bases vêm do cardápio do pedido; caloria e proteína, das
     fichas (shakes.js). Nada digitado aqui.
   ========================================================================== */
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { PEDIR_URL } from "../ia/catalogo.js";
import { br, tk } from "../shared.jsx";
import { useCardapio, reais } from "./Cardapio.jsx";
import { montarVitrine, imagem } from "./shakes.js";
import { useVitrine } from "./vitrine.js";
import { Palco, Fila } from "./VitrineCamadas.jsx";

// No computador há texto dos dois lados: as frutas ficam na coluna do copo.
const FORMA = { meia: .2285, giro: 6, palavra: [.52, .42], util: (W, C, largo) => (largo ? Math.min(C * .45, Math.min(W / 2 - 28, 640) - 312 - C * .08) : Math.min(W * .5, C * .56)) };

export default function Shakes() {
  const [perto, setPerto] = useState(false);
  const dados = useCardapio(perto);
  const lista = useMemo(() => montarVitrine(dados), [dados]);
  const n = lista.length;
  const [base, setBase] = useState(null);
  const { raiz, medida, ativo, irAte, mudar, gestos } = useVitrine({ lista, forma: FORMA, pronto: perto, aoArrastar: () => tk("Novo · Shakes · Arrastar") });

  // As imagens (e o preço ao vivo) só são pedidas quando a seção se aproxima.
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    if (!("IntersectionObserver" in window)) { setPerto(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { setPerto(true); io.disconnect(); } }, { rootMargin: "1200px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [raiz]);

  if (!n) return null;
  const s = lista[ativo], b = s.bases.find((x) => x.nome === base) || s.bases[0] || null;

  return (
    <section id="shakes" ref={raiz} className={"n-vit n-shakes" + (perto ? " is-perto" : "")} aria-labelledby="n-shakes-t"
      {...gestos}>
      <h2 id="n-shakes-t" className="n-shakes-t">Nossos shakes</h2>

      <Palco lista={lista} medida={medida} imagem={imagem} mostra={() => perto} medidaFoto={[820, 1400]} />

      <div className="n-vit-nome">
        <h3>{s.nome}</h3>
        <p>{s.frase}</p>
        {s.centavos && <p className="n-vit-preco"><span>a partir de</span><b className="n-mono">{reais(s.centavos)}</b></p>}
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

      <Fila lista={lista} ativo={ativo} rotulo="Escolher o shake" item="Shake" mudar={mudar} escolher={(k) => { irAte(k); tk("Novo · Shakes · Miniatura"); }} mini={imagem} mostra={perto} dica="Arraste para trocar de sabor" />
      <p className="n-so-leitor" aria-live="polite">{s.nome}{s.centavos ? `, a partir de ${reais(s.centavos)}` : ""}</p>
    </section>
  );
}
