/* Quiz de sabor do site novo: três perguntas, um sabor, e o caminho para a
   ficha e para o pedido. Os números do resultado vêm de data.js e as alegações
   de sugarClaim / proteinClaim, como no resto da página. */
import { useEffect, useRef, useState } from "react";
import { X, ArrowRight, ArrowUpRight, RotateCcw } from "lucide-react";
import { sugarClaim, proteinClaim, semTabela, TABELA_EM_REVISAO } from "../data.js";
import { PEDIR_URL } from "../ia/catalogo.js";
import { br, tk, useModal, usePrendeFoco } from "../shared.jsx";
import { PERGUNTAS, saborIdeal } from "./quiz.js";
import { visualPicole } from "./picoles.js";

// A folha muda de campo de cor a cada pergunta; o resultado usa o do sabor.
const CAMPOS = ["is-rosa", "is-ceu", "is-ambar", "is-pist"];
const frase = (t) => t[0] + t.slice(1).toLowerCase();

export default function Quiz({ aoFechar, aoFicha, fotoDe }) {
  const ref = useRef(null);
  const [respostas, setRespostas] = useState([]);
  const [sabor, setSabor] = useState(undefined); // undefined = ainda perguntando; null = nenhum atende
  useModal(aoFechar); usePrendeFoco(ref);
  useEffect(() => { if (ref.current) ref.current.focus(); }, []);
  const passo = respostas.length, fim = sabor !== undefined;

  const responder = (valor) => {
    const r = [...respostas, valor];
    setRespostas(r);
    if (r.length < PERGUNTAS.length) return;
    const p = saborIdeal(r);
    setSabor(p);
    tk("Novo · Quiz · Concluído");
    // Mesmo registro do site atual: é o que acende "Seu sabor ideal" na home.
    if (p) try { localStorage.setItem("bento:quiz", JSON.stringify({ id: p.id, name: p.name, ts: Date.now() })); } catch { /* sem armazenamento: segue */ }
  };
  const refazer = () => { setRespostas([]); setSabor(undefined); if (ref.current) ref.current.focus(); };
  const restricao = respostas[1] && respostas[1] !== "none";
  const acucar = sabor ? sugarClaim(sabor) : null, prot = sabor ? proteinClaim(sabor) : null;

  const visual = fim && sabor ? visualPicole(sabor.id) : null;

  return (
    <div className="n-fundo n-fundo-meio" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={ref} className={"n-quiz n-cor" + (visual ? "" : " " + CAMPOS[fim ? 3 : passo % 4])} style={visual ? visual.estilo : undefined} role="dialog" aria-modal="true" aria-label="Qual é o meu sabor?" tabIndex={-1}>
        <div className="n-quiz-topo">
          <span>{fim ? "Resultado" : `${passo + 1} de ${PERGUNTAS.length}`}</span>
          <button type="button" className="n-icone" onClick={aoFechar} aria-label="Fechar quiz"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="n-quiz-barra" aria-hidden="true"><i style={{ transform: `scaleX(${fim ? 1 : passo / PERGUNTAS.length})` }} /></div>

        {!fim && (
          <div className="n-quiz-corpo" key={passo}>
            <h2>{PERGUNTAS[passo].pergunta}</h2>
            <ul>
              {PERGUNTAS[passo].opcoes.map((o) => (
                <li key={o.valor}><button type="button" onClick={() => responder(o.valor)}><span>{o.rotulo}</span><ArrowRight size={18} aria-hidden="true" /></button></li>
              ))}
            </ul>
          </div>
        )}

        {fim && sabor && (
          <div className="n-quiz-corpo n-quiz-fim" aria-live="polite">
            {visual ? <img className="is-picole" src={visual.foto} alt={sabor.name} width="310" height="750" /> : <img src={fotoDe(sabor)} alt={sabor.name} width="560" height="560" />}
            <div>
              <p className="n-quiz-rotulo">Seu sabor é o</p>
              <h2>{sabor.name}</h2>
              <p className="n-quiz-sub">{sabor.sub}. Porção de {sabor.portionLabel}.</p>
              {semTabela(sabor) ? <p className="n-quiz-nota">{TABELA_EM_REVISAO}.</p> : <dl>
                <div><dt>de proteína</dt><dd>{br(sabor.nutrition.protein)} g</dd></div>
                <div><dt>de energia</dt><dd>{br(sabor.nutrition.kcal)} kcal</dd></div>
              </dl>}
              {(acucar || prot) && <p className="n-selos">{acucar && <span>{frase(acucar.label)}</span>}{prot && <span>{frase(prot)}</span>}</p>}
              {restricao && <p className="n-quiz-nota">O filtro usa a ficha oficial de cada sabor. Para alergia, confirme com a equipe antes de pedir.</p>}
            </div>
          </div>
        )}
        {fim && !sabor && (
          <div className="n-quiz-corpo" aria-live="polite">
            <h2>Nenhum sabor atende a essa restrição hoje.</h2>
            <p className="n-quiz-nota">Refaça com outra combinação ou veja a tabela completa.</p>
          </div>
        )}

        {fim && (
          <div className="n-quiz-pe">
            <button type="button" className="n-link" onClick={refazer}><RotateCcw size={16} aria-hidden="true" /> Refazer</button>
            {sabor && <a className="n-btn n-btn-vazado" href={PEDIR_URL} onClick={() => tk("Novo · Quiz · Pedir")}><span className="n-btn-dentro">Pedir <ArrowUpRight size={16} aria-hidden="true" /></span></a>}
            {sabor && <button type="button" className="n-btn n-btn-tinta" onClick={() => aoFicha(sabor.id)}><span className="n-btn-dentro">Ver a ficha</span></button>}
          </div>
        )}
      </div>
    </div>
  );
}
