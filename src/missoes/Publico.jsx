// Mapa público da caça aos vouchers: /missoes
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Mapa from "./Mapa.jsx";
import { CENTRO_MAPA, distanciaM, ehArquivoDeVideo } from "../../lib/missoes.mjs";
import { DEMO } from "./demo.js";
import { api, contagem, desenharArea, distanciaTexto, linkRota, quando, reduzirFoto } from "./util.jsx";

const CHAVE_INTRO = "bento:missoes:intro";
const EH_DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");
// Visual do mapa em teste (a = neon noite, b = pôr do sol vivo, c = roxo com água ciano).
const VISUAL = (() => { try { const v = new URLSearchParams(location.search).get("visual"); return ["a", "b", "c"].includes(v) ? v : "a"; } catch { return "a"; } })();

export default function Publico() {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [sel, setSel] = useState(() => new URLSearchParams(location.search).get("m") || "");
  const [intro, setIntro] = useState(() => { try { return !localStorage.getItem(CHAVE_INTRO); } catch { return true; } });
  const [regras, setRegras] = useState(false);
  const [achei, setAchei] = useState(null);
  const [eu, setEu] = useState(null);
  const [seguindo, setSeguindo] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const mapa = useRef(null);
  const focou = useRef(false);

  const carregar = useCallback(async () => {
    if (EH_DEMO) { setDados((d) => d || DEMO(Date.now())); return; }
    try { const j = await api("GET"); setDados(j); setErro(""); }
    catch (e) { setErro(e.message); }
  }, []);
  useEffect(() => { carregar(); const t = setInterval(carregar, 30000); return () => clearInterval(t); }, [carregar]);
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);

  const missoes = useMemo(() => (dados && dados.missoes) || [], [dados]);
  const atual = missoes.find((m) => m.id === sel) || null;

  // Primeira carga com ?m=… : vai direto à missão.
  useEffect(() => {
    if (focou.current || !atual || !mapa.current) return;
    focou.current = true;
    mapa.current.enquadrar(atual.centro, atual.raioM);
  }, [atual]);

  useEffect(() => {
    if (!seguindo || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      (p) => setEu({ lat: p.coords.latitude, lng: p.coords.longitude, prec: p.coords.accuracy }),
      () => { setSeguindo(false); setErro("Não consegui sua localização. Confira a permissão do navegador."); },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [seguindo]);
  const primeiraPosicao = useRef(true);
  useEffect(() => {
    if (eu && primeiraPosicao.current && mapa.current) { primeiraPosicao.current = false; mapa.current.voar(eu, 15); }
  }, [eu]);

  const escolher = (id) => {
    setSel(id);
    const m = missoes.find((x) => x.id === id);
    if (m && mapa.current) mapa.current.enquadrar(m.centro, m.raioM);
    try { const u = new URL(location.href); u.searchParams.set("m", id); history.replaceState(null, "", u); } catch { /* */ }
  };

  const fecharIntro = () => { setIntro(false); try { localStorage.setItem(CHAVE_INTRO, "1"); } catch { /* */ } };

  const desenhar = (geo) => (
    <>
      {missoes.filter((m) => m.id !== sel).map((m) => desenharArea(geo, m, { onSel: escolher }))}
      {atual && desenharArea(geo, atual, { sel: true, onSel: escolher })}
      {eu && (() => {
        const p = geo.proj(eu.lat, eu.lng);
        return (
          <g>
            <circle className="mx-eu-halo" cx={p.x} cy={p.y} r={Math.max(10, geo.px(eu.prec || 30, eu.lat))} />
            <path className="mx-eu" d={`M${p.x} ${p.y - 11} L${p.x + 8} ${p.y + 9} L${p.x} ${p.y + 4} L${p.x - 8} ${p.y + 9} Z`} />
          </g>
        );
      })()}
    </>
  );

  const titulo = (dados && dados.titulo) || "Caça aos Vouchers";
  const distancia = atual && eu ? Math.max(0, distanciaM(eu, atual.centro) - atual.raioM) : null;

  return (
    <div className="mx-tela" data-visual={VISUAL}>
      <Mapa ref={mapa} inicio={CENTRO_MAPA} desenhar={desenhar} rotulo="Mapa das missões" />

      <header className="mx-hud-topo">
        <a className="mx-marca" href="/" aria-label="Bentô Gelatos, voltar ao site">
          <img src="/bento-logo.webp" alt="" width="36" height="36" />
          <span><b>{titulo}</b><small>{dados && dados.demo ? "Demonstração · dados fictícios" : "Bentô Gelatos · Grande Vitória"}</small></span>
        </a>
        {dados && dados.ativa && (
          <div className="mx-placar" aria-live="polite">
            <div className="ativas"><b className="mx-num">{dados.ativas}</b>ativas</div>
            <div className="achadas"><b className="mx-num">{dados.encontradas}</b>achadas</div>
          </div>
        )}
      </header>

      <div className="mx-ajuda">
        <button type="button" className="mx-chip" onClick={() => setIntro(true)}>Como funciona</button>
        <button type="button" className="mx-chip" aria-pressed={seguindo} onClick={() => setSeguindo((s) => !s)}>
          {seguindo ? "Mostrando onde estou" : "Onde estou"}
        </button>
      </div>

      {erro && !dados && <div className="mx-vazio"><h2>Sem sinal</h2><p>{erro}</p><button className="mx-btn" type="button" onClick={carregar}>Tentar de novo</button></div>}

      {dados && !dados.ativa && (
        <div className="mx-vazio">
          <h2>A caça ainda não começou</h2>
          <p>Quando a primeira missão for liberada, ela aparece aqui no mapa. Fique de olho nas redes da Bentô.</p>
        </div>
      )}

      {dados && dados.ativa && (
        <div className="mx-gaveta">
          {atual ? (
            <Detalhe m={atual} dados={dados} distancia={distancia} onFechar={() => setSel("")} onAchei={() => setAchei(atual)} onRegras={() => setRegras(true)} />
          ) : missoes.length ? (
            <div className="mx-lista" role="list" aria-label="Missões">
              {missoes.map((m) => (
                <button key={m.id} type="button" role="listitem" className="mx-card" aria-pressed={m.id === sel} onClick={() => escolher(m.id)}>
                  <span className="mx-card-topo"><span>{m.liberadaEm ? "No ar desde " + quando(m.liberadaEm) : "Missão"}</span><span className={"mx-status " + m.status}>{rotuloStatus(m)}</span></span>
                  <h3>{m.codinome}</h3>
                  <p>{m.bairro || "Grande Vitória"} · área de <span className="mx-num">{m.raioM} m</span></p>
                  {m.status === "ativa" && <p>Voucher de <span className="mx-premio">{dados.recompensa}</span></p>}
                  {m.status === "encontrada" && <p>{m.achador ? "Achada por " + m.achador : "Já encontrada"}{m.encontradaEm ? " · " + quando(m.encontradaEm) : ""}</p>}
                </button>
              ))}
            </div>
          ) : null}
          {!atual && !dados.ativas && (
            <div className="mx-vazio" style={{ position: "static", margin: "10px 14px 0" }}>
              <h2>{dados.encontradas ? "Todas achadas" : "Nenhuma missão no ar"}</h2>
              {dados.proxima
                ? <><p>Próxima missão em</p><div className="mx-contagem" role="timer">{contagem(dados.proxima, agora)}</div></>
                : <p>A próxima missão aparece aqui. Ative as notificações das redes da Bentô para saber na hora.</p>}
            </div>
          )}
        </div>
      )}

      {intro && <ComoFunciona dados={dados} onFechar={fecharIntro} onRegras={() => { fecharIntro(); setRegras(true); }} />}
      {regras && <Regras dados={dados} onFechar={() => setRegras(false)} />}
      {achei && <Achei m={achei} dados={dados} onRegras={() => setRegras(true)} onFechar={() => setAchei(null)} onPronto={carregar} />}
    </div>
  );
}

const rotuloStatus = (m) => (m.status === "encontrada" ? "Achada" : m.status === "encerrada" ? "Encerrada" : m.conferindo ? "Conferindo" : "No ar");

function Detalhe({ m, dados, distancia, onFechar, onAchei, onRegras }) {
  return (
    <section className="mx-detalhe" aria-label={"Missão " + m.codinome}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 8 }}>
        <div style={{ display: "grid", gap: 6 }}>
          <span className={"mx-status " + m.status}>{rotuloStatus(m)}{m.liberadaEm ? " · desde " + quando(m.liberadaEm) : ""}</span>
          <h2>{m.codinome}</h2>
        </div>
        <button type="button" className="mx-fechar" aria-label="Fechar missão" onClick={onFechar}>×</button>
      </div>
      <dl className="mx-fatos">
        <div><dt>Bairro</dt><dd>{m.bairro || "Grande Vitória"}</dd></div>
        <div><dt>Área</dt><dd>{m.raioM} m de raio</dd></div>
        <div><dt>Voucher</dt><dd className="mx-premio">{dados.recompensa}</dd></div>
        {distancia !== null && <div><dt>Você está a</dt><dd>{distancia === 0 ? "dentro da área" : distanciaTexto(distancia)}</dd></div>}
      </dl>
      {m.dica && <p className="mx-dica">{m.dica}</p>}
      {m.video && (ehArquivoDeVideo(m.video)
        ? <video className="mx-video" src={m.video} controls playsInline preload="metadata" />
        : <a className="mx-btn" href={m.video} target="_blank" rel="noreferrer">Ver o vídeo da missão</a>)}
      {m.status === "ativa" && m.conferindo && <p className="mx-miudo">Alguém marcou que achou e a equipe está conferindo. Até confirmar, a missão segue no ar.</p>}
      {m.status === "encontrada" && <p className="mx-dica">{m.achador ? m.achador + " achou o cartão" : "O cartão já foi encontrado"}{m.encontradaEm ? " em " + quando(m.encontradaEm) : ""}. Fique de olho na próxima.</p>}
      <div className="mx-acoes">
        {m.status === "ativa" && <button type="button" className="mx-btn prim" onClick={onAchei}>Achei o cartão</button>}
        <a className="mx-btn" href={linkRota(m.centro)} target="_blank" rel="noreferrer">Como chegar à área</a>
      </div>
      <p className="mx-miudo">O círculo é uma área aproximada: o cartão está em algum ponto dentro dele, em lugar público e de acesso livre. Não entre em área fechada, não mexa em nada que seja de alguém e cuide de você no trânsito. <button type="button" onClick={onRegras} style={{ background: "none", border: 0, padding: 0, color: "var(--mx-lilas)", textDecoration: "underline", cursor: "pointer", fontSize: "inherit" }}>Regras</button></p>
    </section>
  );
}

function ComoFunciona({ dados, onFechar, onRegras }) {
  const ref = useFoco(onFechar);
  return (
    <div className="mx-modal" role="dialog" aria-modal="true" aria-labelledby="mx-intro-t" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="mx-folha" ref={ref}>
        <h2 id="mx-intro-t">Cartões de <em>{(dados && dados.recompensa) || "R$ 100"}</em> escondidos pela cidade</h2>
        <ol className="mx-passos">
          <li><span><b>Olhe o mapa.</b>Cada missão é um círculo: o cartão está em algum ponto lá dentro.</span></li>
          <li><span><b>Assista o vídeo.</b>A gente grava o esconderijo de um jeito que dá pista sem entregar.</span></li>
          <li><span><b>Ache e marque.</b>Toque em "Achei o cartão", mande seu nome e uma foto com o cartão.</span></li>
          <li><span><b>Resgate na Bentô.</b>Leve o cartão a uma das lojas e use o crédito.</span></li>
        </ol>
        <p className="mx-miudo">Só para maiores de 18 anos. Cada cartão vale para quem achar primeiro. Nada de entrar em área fechada ou mexer no que é dos outros.</p>
        <div className="mx-acoes">
          <button type="button" className="mx-btn prim" onClick={onFechar}>Bora caçar</button>
          <button type="button" className="mx-btn" onClick={onRegras}>Ler as regras</button>
        </div>
      </div>
    </div>
  );
}

function Regras({ dados, onFechar }) {
  const ref = useFoco(onFechar);
  return (
    <div className="mx-modal" role="dialog" aria-modal="true" aria-labelledby="mx-regras-t" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="mx-folha" ref={ref}>
        <h2 id="mx-regras-t">Regras da caça</h2>
        <ol className="mx-passos">
          <li><span><b>Participação gratuita.</b>Não precisa comprar nada para participar.</span></li>
          <li><span><b>Maiores de 18 anos.</b>Quem achar precisa ter 18 anos ou mais.</span></li>
          <li><span><b>Um cartão, uma pessoa.</b>Vale o primeiro registro confirmado pela equipe. O crédito é usado nas lojas da Bentô e não é trocado por dinheiro.</span></li>
          <li><span><b>Só lugar público.</b>Os cartões ficam em lugares públicos e de acesso livre. Não entre em área fechada, não suba em nada e não danifique nada.</span></li>
          <li><span><b>Seus dados.</b>Nome e foto servem para confirmar quem achou o cartão. A foto é apagada em até 180 dias. O nome só aparece no mapa (primeiro nome e inicial) se você autorizar.</span></li>
        </ol>
        {dados && dados.regulamento
          ? <a className="mx-btn" href={dados.regulamento} target="_blank" rel="noreferrer">Regulamento completo</a>
          : <p className="mx-miudo">O regulamento completo é publicado aqui antes da primeira missão.</p>}
        <button type="button" className="mx-btn prim" onClick={onFechar}>Entendi</button>
      </div>
    </div>
  );
}

function Achei({ m, dados, onFechar, onPronto, onRegras }) {
  const ref = useFoco(onFechar);
  const [f, setF] = useState({ nome: "", whats: "", instagram: "", numero: "", regulamento: false, maior18: false, mostrarNome: false, usarImagem: false });
  const [foto, setFoto] = useState("");
  const [lendo, setLendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState(null);
  const muda = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const escolherFoto = async (e) => {
    const a = e.target.files && e.target.files[0];
    if (!a) return;
    setLendo(true); setErro("");
    try { setFoto(await reduzirFoto(a)); } catch (x) { setErro(x.message); } finally { setLendo(false); }
  };
  const enviar = async (e) => {
    e.preventDefault();
    setErro("");
    if (!foto) { setErro("Tire ou escolha a foto com o cartão."); return; }
    if (dados && dados.demo) { setErro("Na demonstração o envio fica desligado. No ar, este botão registra o seu achado."); return; }
    setEnviando(true);
    try {
      const j = await api("POST", { corpo: { action: "achei", missaoId: m.id, foto, ...f } });
      setFeito(j.status);
      onPronto();
    } catch (x) { setErro(x.message); } finally { setEnviando(false); }
  };

  return (
    <div className="mx-modal" role="dialog" aria-modal="true" aria-labelledby="mx-achei-t">
      <div className="mx-folha" ref={ref}>
        {feito ? (
          <div className="mx-ok">
            <span className="mx-selo">{feito === "confirmado" ? "MISSÃO CUMPRIDA" : "RECEBIDO"}</span>
            <h2 id="mx-achei-t">{feito === "confirmado" ? <>O cartão é <em>seu</em></> : <>Recebemos o seu <em>achei</em></>}</h2>
            <p className="mx-dica" style={{ margin: 0 }}>
              {feito === "confirmado"
                ? "Guarde o cartão e leve a uma loja da Bentô para usar o crédito."
                : "A equipe confere a foto e confirma. Guarde o cartão: ele é o seu crédito na loja."}
            </p>
            <button type="button" className="mx-btn prim" onClick={onFechar}>Voltar ao mapa</button>
          </div>
        ) : (
          <form className="mx-form" onSubmit={enviar} noValidate>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
              <h2 id="mx-achei-t">Achei: <em>{m.codinome}</em></h2>
              <button type="button" className="mx-fechar" aria-label="Fechar" onClick={onFechar}>×</button>
            </div>
            <label className="mx-foto">
              {foto ? <img src={foto} alt="Sua foto com o cartão" /> : <span>{lendo ? "Preparando a foto…" : "Toque para tirar uma foto sua com o cartão"}</span>}
              <input type="file" accept="image/*" capture="environment" onChange={escolherFoto} aria-label="Foto com o cartão" />
            </label>
            <label className="mx-campo"><span>Nome e sobrenome</span><input value={f.nome} onChange={muda("nome")} autoComplete="name" required /></label>
            {m.pedeNumero && (
              <label className="mx-campo"><span>Número do cartão</span><input value={f.numero} onChange={muda("numero")} inputMode="numeric" placeholder="ex.: 0042" required />
                <small>É o número impresso no cartão. Não digite o código de resgate.</small></label>
            )}
            <label className="mx-campo"><span>WhatsApp (opcional)</span><input value={f.whats} onChange={muda("whats")} inputMode="tel" autoComplete="tel" placeholder="(27) 9…" />
              <small>Só para a equipe falar com você sobre o voucher.</small></label>
            <label className="mx-campo"><span>Instagram (opcional)</span><input value={f.instagram} onChange={muda("instagram")} placeholder="@" autoCapitalize="none" /></label>
            <label className="mx-check"><input type="checkbox" checked={f.maior18} onChange={muda("maior18")} /><span>Tenho 18 anos ou mais.</span></label>
            <label className="mx-check"><input type="checkbox" checked={f.regulamento} onChange={muda("regulamento")} />
              <span>Li e aceito as <button type="button" onClick={onRegras} style={{ background: "none", border: 0, padding: 0, color: "var(--mx-lilas)", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>regras</button>. Meu nome e minha foto servem para confirmar que eu achei o cartão.</span></label>
            <label className="mx-check"><input type="checkbox" checked={f.mostrarNome} onChange={muda("mostrarNome")} /><span>Pode mostrar meu primeiro nome e a inicial no mapa. (opcional)</span></label>
            <label className="mx-check"><input type="checkbox" checked={f.usarImagem} onChange={muda("usarImagem")} /><span>Autorizo a Bentô a usar esta foto nas redes da marca. Posso pedir para tirar quando quiser. (opcional)</span></label>
            {erro && <p className="mx-erro" role="alert">{erro}</p>}
            <button type="submit" className="mx-btn prim" disabled={enviando || lendo}>{enviando ? "Enviando…" : "Confirmar que achei"}</button>
            <p className="mx-miudo">Voucher de {dados && dados.recompensa}. Vale o primeiro registro confirmado.</p>
          </form>
        )}
      </div>
    </div>
  );
}

// Foco preso no diálogo e Esc fecha.
function useFoco(onFechar) {
  const ref = useRef(null);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useEffect(() => {
    const antes = document.activeElement;
    const el = ref.current;
    const focaveis = () => [...el.querySelectorAll("button, a[href], input, textarea, select")].filter((x) => !x.disabled);
    (focaveis()[0] || el).focus?.();
    const tecla = (e) => {
      if (e.key === "Escape") { e.preventDefault(); fechar.current(); return; }
      if (e.key !== "Tab") return;
      const l = focaveis(); if (!l.length) return;
      const i = l.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus(); }
      else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus(); }
    };
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("keydown", tecla); antes && antes.focus && antes.focus(); };
  }, []);
  return ref;
}
