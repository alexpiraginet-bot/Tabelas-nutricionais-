/* Orçamento de evento em 3 passos: data, convidados, formato — e o valor do
   serviço na hora. Regras e números vêm de evento-passos.js (que lê
   eventos-regras.js); o contato cai no mesmo /api/lead do orçamento de hoje.

   Este caminho não pede endereço, então não calcula logística: a tela diz
   isso, e o orçamento completo (local, sabores, contrato) continua a um toque. */
import { useEffect, useRef, useState } from "react";
import { X, ArrowRight, ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { EV_MIN, EV_PRECO_PESSOA } from "../eventos-regras.js";
import { br, tk, useModal, usePrendeFoco } from "../shared.jsx";
import {
  EV_MAX_TELA, EV_CONVIDADOS_INICIAL, hojeSP, dataBR, dataOk, convidadosOk, formatosPara, formatoSugerido, estimativa,
  contatoOk, leadEvento, linkWhatsEvento,
} from "./evento-passos.js";

const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PASSOS = ["Quando é o evento?", "Quantas pessoas?", "Qual formato?"];

export default function Evento({ aoFechar, convidadosInicial }) {
  const ref = useRef(null);
  const [passo, setPasso] = useState(0); // 0..2 = perguntas · 3 = resultado · 4 = enviado
  const [data, setData] = useState("");
  const [n, setN] = useState(() => (convidadosOk(convidadosInicial) ? convidadosInicial : EV_CONVIDADOS_INICIAL));
  const [formato, setFormato] = useState(null);
  const [cad, setCad] = useState({ nome: "", zap: "", local: "", consent: false });
  const [tentou, setTentou] = useState(false);
  useModal(aoFechar); usePrendeFoco(ref);
  useEffect(() => { if (ref.current) ref.current.focus(); tk("Novo · Evento · Abrir"); }, []);

  const ir = (p) => { setTentou(false); setPasso(p); if (ref.current) ref.current.focus(); };
  const formatos = formatosPara(n);
  const q = formato ? estimativa(n, formato) : null;
  const dados = { ...cad, data, n, formatoId: formato };
  const set = (k) => (e) => setCad((c) => ({ ...c, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const avancar = () => {
    if (passo === 0 && !dataOk(data)) return setTentou(true);
    if (passo === 1) {
      if (!convidadosOk(n)) return setTentou(true);
      // Formato que deixou de caber com o novo número não segue escolhido.
      if (formato && !estimativa(n, formato)) setFormato(null);
    }
    ir(passo + 1);
  };
  const escolher = (id) => { setFormato(id); ir(3); };
  const enviar = () => {
    const lead = contatoOk(cad) ? leadEvento(dados) : null;
    if (!lead) return setTentou(true);
    // Mesmo envio do orçamento de hoje: sem esperar resposta, para o contato
    // não se perder se a pessoa fechar a aba.
    try { fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lead), keepalive: true }).catch(() => {}); } catch { /* segue: o WhatsApp é o segundo caminho */ }
    tk("Novo · Evento · Orçamento enviado");
    ir(4);
  };

  return (
    <div className="n-fundo n-fundo-meio" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={ref} className="n-quiz n-evento" role="dialog" aria-modal="true" aria-label="Orçamento de evento" tabIndex={-1}>
        <div className="n-quiz-topo">
          <span className="n-mono">{passo < 3 ? `${String(passo + 1).padStart(2, "0")} / 03` : passo === 3 ? "Orçamento" : "Enviado"}</span>
          <button type="button" className="n-icone" onClick={aoFechar} aria-label="Fechar orçamento"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="n-quiz-barra" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(passo, 3) / 3})` }} /></div>

        {passo === 0 && (
          <div className="n-quiz-corpo" key="p0">
            <h2>{PASSOS[0]}</h2>
            <label className="n-campo">
              <span>Data do evento</span>
              <input type="date" min={hojeSP()} value={data} onChange={(e) => { setData(e.target.value); setTentou(false); }} aria-invalid={tentou && !dataOk(data)} />
            </label>
            {tentou && !dataOk(data) && <p className="n-campo-erro" role="alert">Escolha a data do evento, de hoje em diante.</p>}
          </div>
        )}

        {passo === 1 && (
          <div className="n-quiz-corpo" key="p1">
            <h2>{PASSOS[1]}</h2>
            <label className="n-campo n-campo-num">
              <span>Convidados</span>
              <input type="number" inputMode="numeric" min={EV_MIN} max={EV_MAX_TELA} step={1} value={Number.isFinite(n) ? n : ""} onChange={(e) => { setN(e.target.value === "" ? NaN : Math.round(Number(e.target.value))); setTentou(false); }} aria-invalid={tentou && !convidadosOk(n)} />
            </label>
            <input className="n-evento-faixa" type="range" min={EV_MIN} max={300} step={5} value={convidadosOk(n) ? Math.min(n, 300) : EV_MIN} onChange={(e) => { setN(+e.target.value); setTentou(false); }} aria-label="Número de convidados" />
            <p className="n-quiz-nota">{brl(EV_PRECO_PESSOA)} por pessoa, em qualquer formato.</p>
            {tentou && !convidadosOk(n) && <p className="n-campo-erro" role="alert">Atendemos a partir de {EV_MIN} convidados. Para mais de {EV_MAX_TELA}, fale com a equipe.</p>}
          </div>
        )}

        {passo === 2 && (
          <div className="n-quiz-corpo" key="p2">
            <h2>{PASSOS[2]}</h2>
            <ul>
              {formatos.map((f) => (
                <li key={f.id}>
                  <button type="button" className="n-evento-fmt" disabled={!f.cabe} aria-pressed={formato === f.id} onClick={() => escolher(f.id)}>
                    <span>
                      <b>{f.nome}{f.cabe && f.id === formatoSugerido(n) && <i>sugerido</i>}</b>
                      <small>{f.cabe ? f.resumo : `Para ${f.faixa}.`}</small>
                    </span>
                    {f.cabe && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {passo === 3 && q && (
          <div className="n-quiz-corpo" key="p3">
            <div className="n-evento-total" aria-live="polite">
              <p>Serviço para {n} convidados</p>
              <b className="n-mono">{brl(q.total)}</b>
            </div>
            <dl className="n-evento-linhas">
              <div><dt>Data</dt><dd>{dataBR(data)}</dd></div>
              <div><dt>Formato</dt><dd>{q.formatoNome}</dd></div>
              <div><dt>Serviço</dt><dd>{q.servico}</dd></div>
              <div><dt>Conta</dt><dd className="n-mono">{n} × {brl(q.preco)}</dd></div>
              <div><dt>Sabores</dt><dd>até {br(q.sabores)}</dd></div>
            </dl>
            <p className="n-quiz-nota">Valor do serviço. A logística depende do local e entra no orçamento da equipe, que também confirma a data. Atendemos eventos no Espírito Santo.</p>
            <div className="n-evento-contato">
              <label className="n-campo"><span>Seu nome</span><input type="text" autoComplete="name" value={cad.nome} onChange={set("nome")} aria-invalid={tentou && cad.nome.trim().length < 3} /></label>
              <label className="n-campo"><span>WhatsApp</span><input type="tel" inputMode="tel" autoComplete="tel" placeholder="(27) 99999-9999" value={cad.zap} onChange={set("zap")} aria-invalid={tentou && cad.zap.replace(/\D/g, "").length < 10} /></label>
              <label className="n-campo n-campo-larga"><span>Cidade ou bairro do evento (opcional)</span><input type="text" autoComplete="address-level2" value={cad.local} onChange={set("local")} /></label>
              <label className="n-evento-consent n-campo-larga">
                <input type="checkbox" checked={cad.consent} onChange={set("consent")} />
                <span>Autorizo o uso dos meus dados para contato e elaboração do orçamento/contrato, conforme a <a href="/?privacidade=1" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.</span>
              </label>
            </div>
            {tentou && !contatoOk(cad) && <p className="n-campo-erro" role="alert">Preencha nome, WhatsApp com DDD e marque a autorização.</p>}
          </div>
        )}

        {passo === 4 && q && (
          <div className="n-quiz-corpo n-evento-fim" key="p4" aria-live="polite">
            <span className="n-evento-ok" aria-hidden="true"><Check size={22} /></span>
            <h2>Pedido de orçamento enviado</h2>
            <p className="n-quiz-nota">{q.formatoNome} para {n} convidados em {dataBR(data)}: {brl(q.total)} de serviço, logística à parte. Mande o resumo pelo WhatsApp para a equipe responder na mesma conversa.</p>
          </div>
        )}

        <div className="n-quiz-pe">
          {passo > 0 && passo < 4 && <button type="button" className="n-link" onClick={() => ir(passo - 1)}><ArrowLeft size={16} aria-hidden="true" /> Voltar</button>}
          {passo < 2 && <button type="button" className="n-btn n-btn-escuro n-evento-seguir" onClick={avancar}><span className="n-btn-dentro">Continuar <ArrowRight size={16} aria-hidden="true" /></span></button>}
          {passo === 3 && <button type="button" className="n-btn n-btn-escuro n-evento-seguir" onClick={enviar}><span className="n-btn-dentro">Receber orçamento</span></button>}
          {passo === 4 && <a className="n-link" href="/?eventos">Orçamento completo, com local e sabores</a>}
          {passo === 4 && <a className="n-btn n-btn-escuro" href={linkWhatsEvento(dados)} target="_blank" rel="noreferrer" onClick={() => tk("Novo · Evento · WhatsApp")}><span className="n-btn-dentro">Enviar no WhatsApp <ArrowUpRight size={16} aria-hidden="true" /></span></a>}
        </div>
      </div>
    </div>
  );
}
