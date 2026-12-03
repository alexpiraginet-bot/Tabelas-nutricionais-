/* Ponte com o WellPro: N check-ins no app liberam um vale na Bentô. A regra e
   o endereço do app vêm de wellpro.js; sem endereço, o bloco fica sem botão. */
import { ArrowUpRight, Ticket } from "lucide-react";
import { tk } from "../shared.jsx";
import { WELLPRO } from "./wellpro.js";

export default function WellPro() {
  const marcas = Array.from({ length: WELLPRO.checkins }, (_, k) => k + 1);
  return (
    <section id="wellpro" className="n-secao n-clara n-wellpro" aria-labelledby="n-wp-t">
      <div className="n-wp-caixa">
        <div className="n-wp-txt">
          <p className="n-sobre">Bentô + WellPro</p>
          <h2 id="n-wp-t" className="n-h2">{WELLPRO.checkins} check-ins, <em>um vale na Bentô</em></h2>
          <p>A cada {WELLPRO.checkins} check-ins no app WellPro, você libera um vale para trocar por um produto na loja.</p>
          {WELLPRO.url && (
            <a className="n-btn n-btn-pist n-btn-seta" href={WELLPRO.url} target="_blank" rel="noreferrer" onClick={() => tk("Novo · WellPro · Baixar")}>
              <span className="n-btn-dentro">Baixar o WellPro <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
            </a>
          )}
        </div>
        <ol className="n-wp-trilha" aria-label={`Trilha de ${WELLPRO.checkins} check-ins até o vale`}>
          {marcas.map((k) => <li key={k} style={{ "--k": k }}><span className="n-mono">{String(k).padStart(2, "0")}</span></li>)}
          <li className="n-wp-vale" style={{ "--k": WELLPRO.checkins + 1 }}><Ticket size={20} aria-hidden="true" /><span>Vale</span></li>
        </ol>
      </div>
    </section>
  );
}
