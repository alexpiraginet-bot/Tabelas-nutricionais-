/* Sabor de Natal do Bistrô: a foto é a arte do dono, recortada; o preço e a
   presença na página vêm do pedido online (natal.js). */
import { ArrowUpRight } from "lucide-react";
import { PEDIR_URL } from "../ia/catalogo.js";
import { tk } from "../shared.jsx";
import { useCardapio, reais } from "./Cardapio.jsx";
import { natalNoPedido } from "./natal.js";

export default function Natal() {
  const n = natalNoPedido(useCardapio());
  if (!n) return null;
  return (
    <section id="natal" className="n-natal n-cor is-verde" aria-labelledby="n-nat-t">
      <div className="n-secao n-nat-caixa">
        <img src={n.foto} alt="Picolé com cobertura branca e confeitos de Natal, ao lado de cerejas e framboesas" loading="lazy" width="900" height="900" />
        <div className="n-nat-txt">
          <h2 id="n-nat-t" className="n-h2">{n.sabor}</h2>
          <p className="n-lead">{n.resumo}, em micro lote. Picolé Bistrô de 55 g, em {n.lojas}, enquanto durar.</p>
          <p className="n-nat-preco"><b>{reais(n.centavos)}</b><span>{n.gluten}</span></p>
          <a className="n-btn n-btn-tinta n-btn-seta" href={PEDIR_URL} onClick={() => tk("Novo · Natal · Pedir")}>
            <span className="n-btn-dentro">Pedir o de Natal <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
          </a>
        </div>
      </div>
    </section>
  );
}
