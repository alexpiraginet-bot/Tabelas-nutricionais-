/* Pré-reservas de fim de ano: vitrine dos itens sob encomenda e o caminho para
   reservar. Itens, preços e prazos vêm de reservas.js — nada digitado aqui.

   O pagamento é do pedido online (totem). Com RESERVAS.url preenchido, a seção
   só mostra e leva até lá. Enquanto não houver, a pessoa marca os itens, a loja
   e a data, e o botão abre o WhatsApp com o pedido escrito.

   Sem foto de propósito: tortas e kits ainda não têm foto real, e foto
   inventada de produto que ninguém viu vira promessa. */
import { useEffect, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { LOJAS_OPERACAO } from "../lojas.js";
import { tk } from "../shared.jsx";
import { RESERVAS, ITENS_RESERVA, precoReserva, dataMinima, temAlcool, podeReservar, linkReserva } from "./reservas.js";

export default function Reservas() {
  const noPedido = !!RESERVAS.url;
  const [itens, setItens] = useState([]);
  const [loja, setLoja] = useState("");
  const [data, setData] = useState("");
  const [maior, setMaior] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [min, setMin] = useState(() => dataMinima());
  // A página pode ficar aberta de um dia para o outro: o mínimo anda junto.
  useEffect(() => { const t = setInterval(() => setMin(dataMinima()), 600000); return () => clearInterval(t); }, []);

  const alcool = temAlcool(itens);
  const estado = podeReservar({ itens, maior, data });
  const alternar = (id) => { setTentou(false); setItens((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id])); };
  const reservar = (e) => {
    if (noPedido) { tk("Novo · Reservas · Pedido online"); return; }
    if (!estado.ok) { e.preventDefault(); setTentou(true); return; }
    tk("Novo · Reservas · WhatsApp");
  };

  return (
    <section id="reservas" className="n-reservas" aria-labelledby="n-res-t">
     <div className="n-secao">
      <div className="n-cabeca">
        <p className="n-sobre">Fim de ano · sob encomenda</p>
        <h2 id="n-res-t" className="n-h2">Pré-reservas de <em>fim de ano</em></h2>
        <p className="n-res-intro">Tortas semifreddo e kits de Aperol feitos sob encomenda, com {RESERVAS.preparoTexto} de preparo. Você escolhe a loja e a data de retirada.</p>
        {!RESERVAS.confirmado && <p className="n-res-previa n-mono">Prévia · valores e itens aguardando confirmação</p>}
      </div>

      <div className="n-res-corpo">
        <ul className="n-res-lista">
          {ITENS_RESERVA.map((i) => {
            const marcado = itens.includes(i.id);
            const miolo = (
              <>
                {!noPedido && <span className="n-res-marca" aria-hidden="true">{marcado && <Check size={16} />}</span>}
                <span className="n-res-txt">
                  <b>{i.nome}</b>
                  <span>{i.variante}</span>
                  {i.alcool && <small>Contém bebida alcoólica · venda só para maiores de 18 anos</small>}
                </span>
                <span className="n-res-preco n-mono">{precoReserva(i)}</span>
              </>
            );
            return (
              <li key={i.id}>
                {noPedido
                  ? <div className="n-res-item">{miolo}</div>
                  : <button type="button" className={"n-res-item" + (marcado ? " is-marcado" : "")} aria-pressed={marcado} onClick={() => alternar(i.id)}>{miolo}</button>}
              </li>
            );
          })}
        </ul>

        <div className="n-res-acao">
          {!noPedido && (
            <>
              <fieldset className="n-res-campo">
                <legend>Loja de retirada</legend>
                <div className="n-res-lojas">
                  {LOJAS_OPERACAO.map((l) => (
                    <button key={l.id} type="button" className={loja === l.id ? "is-marcado" : ""} aria-pressed={loja === l.id} onClick={() => setLoja((v) => (v === l.id ? "" : l.id))}>{l.nome}</button>
                  ))}
                </div>
              </fieldset>
              <label className="n-res-campo">
                <span>Data de retirada</span>
                <input type="date" min={min} value={data} onChange={(e) => { setData(e.target.value); setTentou(false); }} />
              </label>
              {alcool && (
                <label className="n-res-maior">
                  <input type="checkbox" checked={maior} onChange={(e) => { setMaior(e.target.checked); setTentou(false); }} />
                  <span>Tenho 18 anos ou mais e apresento documento na retirada.</span>
                </label>
              )}
            </>
          )}
          <a className="n-btn n-btn-ouro n-btn-seta" href={noPedido || estado.ok ? linkReserva({ itens, loja, data }) : "#reservas"} target={noPedido || estado.ok ? "_blank" : undefined} rel="noreferrer" onClick={reservar}>
            <span className="n-btn-dentro">{noPedido ? "Reservar e pagar" : "Reservar pelo WhatsApp"} <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
          </a>
          <p className="n-res-nota" role="status">{!noPedido && tentou && !estado.ok ? estado.motivo : noPedido ? "Pagamento e data de retirada no pedido online." : "Loja e data são opcionais aqui: a equipe confirma tudo com você."}</p>
        </div>
      </div>
     </div>
    </section>
  );
}
