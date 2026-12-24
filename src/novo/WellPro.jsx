/* Ponte com o WellPro: N check-ins no app liberam um vale na Bentô. A regra e
   o endereço do app vêm de wellpro.js; sem endereço, o bloco fica sem botão. */
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { tk } from "../shared.jsx";
import { WELLPRO } from "./wellpro.js";
import { PICOLES, imagem } from "./picoles.js";

export default function WellPro() {
  const marcas = Array.from({ length: WELLPRO.checkins }, (_, k) => k + 1), caixa = useRef(null);
  // A cartela vai sendo carimbada conforme a seção sobe na tela (rolagem comanda).
  useEffect(() => {
    const el = caixa.current; if (!el) return;
    let raf = 0;
    const medir = () => { raf = 0; const r = el.getBoundingClientRect(), vh = window.innerHeight; if (r.top < vh && r.bottom > 0) el.style.setProperty("--cartela", Math.max(0, Math.min(1, (vh * .92 - r.top) / (vh * .5))).toFixed(3)); };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); };
  }, []);
  return (
    <section id="wellpro" className="n-wellpro n-cor is-ambar" aria-labelledby="n-wp-t">
      <div className="n-secao n-wp-caixa">
        <div className="n-wp-txt">
          <h2 id="n-wp-t" className="n-h2">{WELLPRO.checkins} check-ins no WellPro, um vale na Bentô</h2>
          <p className="n-lead">A cada {WELLPRO.checkins} check-ins no app, você libera um vale para trocar por um produto na loja.</p>
          {WELLPRO.url && (
            <a className="n-btn n-btn-tinta n-btn-seta" href={WELLPRO.url} target="_blank" rel="noreferrer" onClick={() => tk("Novo · WellPro · Baixar")}>
              <span className="n-btn-dentro">Baixar o WellPro <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
            </a>
          )}
        </div>
        <ol ref={caixa} className="n-wp-trilha" aria-label={`Trilha de ${WELLPRO.checkins} check-ins até o vale`}>
          {marcas.map((k) => <li key={k} style={{ "--k": k }}><span>{k}</span><img src={imagem(`${PICOLES[(k - 1) % PICOLES.length].id}-mini`)} alt="" loading="lazy" width="186" height="450" /></li>)}
          <li className="n-wp-vale" style={{ "--k": WELLPRO.checkins + 1 }}>Vale</li>
        </ol>
      </div>
    </section>
  );
}
