// Painel interno da caça aos vouchers: /missoes/painel (senha do painel).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Mapa from "./Mapa.jsx";
import { CENTRO_MAPA, RAIO_MAX_M, RAIO_MIN_M, RAIO_PADRAO_M, lerCoordenadas, liberada, agendada, naGrandeVitoria, ehArquivoDeVideo } from "../../lib/missoes.mjs";
import { CHAVE_PAINEL, api, desenharArea, msParaSp, quando, spParaMs } from "./util.jsx";

const VAZIA = { id: "", codinome: "", bairro: "", dica: "", video: "", numeroCartao: "", raioM: RAIO_PADRAO_M, lat: null, lng: null, quando: "agora", liberarEm: "" };

const statusDe = (m) => (m.status === "ativa" ? (agendada(m) ? "agendada" : "ativa") : m.status);
const ROTULO = { rascunho: "Rascunho", agendada: "Agendada", ativa: "No ar", encontrada: "Encontrada", encerrada: "Encerrada", pendente: "Conferir", confirmado: "Confirmado", recusado: "Recusado" };

export default function Painel() {
  const [chave, setChave] = useState(() => { try { return localStorage.getItem(CHAVE_PAINEL) || ""; } catch { return ""; } });
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState("missoes");
  const [edicao, setEdicao] = useState(null);

  const carregar = useCallback(async () => {
    if (!chave) return;
    try { setDados(await api("GET", { query: { admin: "1" }, chave })); setErro(""); }
    catch (e) {
      if (e.status === 401) { try { localStorage.removeItem(CHAVE_PAINEL); } catch { /* */ } setChave(""); }
      setErro(e.message);
    }
  }, [chave]);
  useEffect(() => { carregar(); }, [carregar]);

  if (!chave) return <Entrar erro={erro} onEntrar={(k) => { try { localStorage.setItem(CHAVE_PAINEL, k); } catch { /* */ } setErro(""); setChave(k); }} />;

  const pendentes = dados ? dados.achados.filter((a) => a.status === "pendente").length : 0;
  const acao = async (corpo) => { await api("POST", { corpo, chave }); await carregar(); };

  return (
    <main className="mx-painel" data-visual="a">
      <h1>Caça aos vouchers · painel</h1>
      {erro && <p className="mx-erro" role="alert">{erro}</p>}
      {!dados ? <p>Carregando…</p> : (
        <>
          <Campanha campanha={dados.campanha} chave={chave} onSalvo={carregar} />
          <div className="mx-abas" role="tablist">
            <button role="tab" aria-selected={aba === "missoes"} onClick={() => setAba("missoes")}>Missões ({dados.missoes.length})</button>
            <button role="tab" aria-selected={aba === "nova"} onClick={() => { setEdicao(null); setAba("nova"); }}>{edicao ? "Editar missão" : "Nova missão"}</button>
            <button role="tab" aria-selected={aba === "achados"} onClick={() => setAba("achados")}>Quem achou{pendentes ? ` (${pendentes} a conferir)` : ""}</button>
          </div>
          {aba === "missoes" && <Lista dados={dados} acao={acao} onEditar={(m) => { setEdicao(m); setAba("nova"); }} />}
          {aba === "nova" && <Formulario key={edicao ? edicao.id : "nova"} inicial={edicao} chave={chave} onSalvo={async () => { setEdicao(null); setAba("missoes"); await carregar(); }} />}
          {aba === "achados" && <Achados dados={dados} chave={chave} acao={acao} />}
        </>
      )}
    </main>
  );
}

function Entrar({ erro, onEntrar }) {
  const [k, setK] = useState("");
  return (
    <main className="mx-painel">
      <h1>Caça aos vouchers · painel</h1>
      <form className="mx-bloco mx-form" onSubmit={(e) => { e.preventDefault(); if (k.trim()) onEntrar(k.trim()); }}>
        <label className="mx-campo"><span>Senha do painel</span><input type="password" value={k} onChange={(e) => setK(e.target.value)} autoComplete="current-password" /></label>
        {erro && <p className="mx-erro" role="alert">{erro}</p>}
        <button className="mx-btn prim" type="submit">Entrar</button>
        <p className="mx-miudo">É a mesma senha do painel do site. Se você já entrou no painel neste aparelho, ela vem sozinha.</p>
      </form>
    </main>
  );
}

function Campanha({ campanha, chave, onSalvo }) {
  const [c, setC] = useState({ ativa: !!campanha.ativa, titulo: campanha.titulo || "Caça aos Vouchers", recompensa: campanha.recompensa || "R$ 100", regulamento: campanha.regulamento || "" });
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  const salvar = async (prox) => {
    if (prox.ativa && !campanha.ativa && !confirm("Ligar a campanha no site? As missões que estiverem no ar ficam visíveis para todo mundo.")) return;
    setSalvando(true); setMsg("");
    try { await api("POST", { corpo: { action: "campanha", campanha: prox }, chave }); setMsg("Salvo."); await onSalvo(); }
    catch (e) { setMsg(e.message); } finally { setSalvando(false); }
  };
  return (
    <section className="mx-bloco">
      <h2>Campanha</h2>
      <label className="mx-toggle"><input type="checkbox" checked={c.ativa} disabled={salvando} onChange={(e) => { const p = { ...c, ativa: e.target.checked }; setC(p); salvar(p); }} />
        {c.ativa ? "No ar no site (mapa e aviso na home)" : "Fora do ar: o site não mostra nada"}</label>
      <div className="mx-linha2">
        <label className="mx-campo"><span>Nome da campanha</span><input value={c.titulo} onChange={(e) => setC({ ...c, titulo: e.target.value })} /></label>
        <label className="mx-campo"><span>Valor do voucher</span><input value={c.recompensa} onChange={(e) => setC({ ...c, recompensa: e.target.value })} /></label>
        <label className="mx-campo"><span>Link do regulamento</span><input value={c.regulamento} onChange={(e) => setC({ ...c, regulamento: e.target.value })} placeholder="https://" /></label>
      </div>
      <div className="mx-acoes">
        <button className="mx-btn" type="button" disabled={salvando} onClick={() => salvar(c)}>Salvar textos</button>
        <a className="mx-btn" href="/missoes" target="_blank" rel="noreferrer">Abrir o mapa do site</a>
      </div>
      {msg && <p className="mx-miudo" role="status">{msg}</p>}
    </section>
  );
}

function Lista({ dados, acao, onEditar }) {
  const [ocupado, setOcupado] = useState("");
  const rodar = async (id, corpo, pergunta) => {
    if (pergunta && !confirm(pergunta)) return;
    setOcupado(id);
    try { await acao(corpo); } catch (e) { alert(e.message); } finally { setOcupado(""); }
  };
  if (!dados.missoes.length) return <p className="mx-bloco">Nenhuma missão ainda. Toque em "Nova missão" no lugar do esconderijo.</p>;
  return (
    <div className="mx-linha2">
      {dados.missoes.map((m) => {
        const st = statusDe(m);
        const achados = dados.achados.filter((a) => a.missaoId === m.id);
        return (
          <article key={m.id} className="mx-item">
            <div className="mx-item-topo"><h3>{m.codinome}</h3><span className={"mx-tag " + st}>{ROTULO[st]}</span></div>
            <p>{m.bairro || "Sem bairro"} · raio {m.raioM} m{m.numeroCartao ? " · cartão nº " + m.numeroCartao : " · sem número do cartão"}</p>
            {st === "agendada" && <p>Entra no ar em {quando(m.liberarEm)}</p>}
            {m.status === "encontrada" && <p>Encontrada em {quando(m.encontradaEm)}</p>}
            {achados.length > 0 && <p>{achados.length} registro(s) de achado</p>}
            <div className="mx-acoes">
              {m.status !== "encontrada" && <button className="mx-btn" type="button" onClick={() => onEditar(m)}>Editar</button>}
              {(m.status === "rascunho" || st === "agendada" || m.status === "encerrada") &&
                <button className="mx-btn prim" type="button" disabled={ocupado === m.id} onClick={() => rodar(m.id, { action: "status", id: m.id, status: "ativa", agora: true }, "Colocar esta missão no ar agora?")}>Liberar agora</button>}
              {liberada(m) && <button className="mx-btn" type="button" disabled={ocupado === m.id} onClick={() => rodar(m.id, { action: "status", id: m.id, status: "encerrada" }, "Encerrar a missão? Ela sai do mapa como encerrada.")}>Encerrar</button>}
              {(liberada(m) || m.status === "encontrada") && <a className="mx-btn" href={"/missoes?m=" + m.id} target="_blank" rel="noreferrer">Ver no site</a>}
              {m.status !== "encontrada" && <button className="mx-btn" type="button" disabled={ocupado === m.id} onClick={() => rodar(m.id, { action: "excluir", id: m.id }, "Excluir a missão? Os registros de quem achou continuam na aba Quem achou.")}>Excluir</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Formulario({ inicial, chave, onSalvo }) {
  const [f, setF] = useState(() => (inicial ? {
    ...VAZIA, ...inicial,
    quando: inicial.status === "rascunho" ? "rascunho" : inicial.liberarEm && inicial.liberarEm > Date.now() ? "agendar" : "agora",
    liberarEm: msParaSp(inicial.liberarEm),
  } : VAZIA));
  const [modo, setModo] = useState("");
  const [precisao, setPrecisao] = useState(null);
  const [colado, setColado] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [enviandoVideo, setEnviandoVideo] = useState("");
  const mapa = useRef(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const temPonto = f.lat !== null && f.lng !== null;

  useEffect(() => { if (inicial && mapa.current) mapa.current.enquadrar({ lat: inicial.lat, lng: inicial.lng }, inicial.raioM); }, [inicial]);

  const marcar = (p, prec = null) => {
    setF((x) => ({ ...x, lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) }));
    setPrecisao(prec);
    setAviso(naGrandeVitoria(p.lat, p.lng) ? "" : "Esse ponto está fora da Grande Vitória. Confira.");
  };

  const ondeEstou = () => {
    if (!navigator.geolocation) { setErro("Este aparelho não dá a localização."); return; }
    setModo("gps"); setErro("");
    navigator.geolocation.getCurrentPosition(
      (p) => { const q = { lat: p.coords.latitude, lng: p.coords.longitude }; marcar(q, Math.round(p.coords.accuracy)); mapa.current && mapa.current.voar(q, 17.5); setModo(""); },
      (e) => { setErro(e.code === 1 ? "Permita a localização para este site nas configurações do navegador." : "Não consegui a localização agora. Tente de novo ao ar livre."); setModo(""); },
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 },
    );
  };
  const usarColado = () => {
    const p = lerCoordenadas(colado);
    if (!p) { setErro("Não reconheci. Cole \"-20.29, -40.29\" ou o link do Google Maps com o ponto."); return; }
    setErro(""); marcar(p); mapa.current && mapa.current.voar(p, 17.5);
  };

  const enviarVideo = async (e) => {
    const a = e.target.files && e.target.files[0];
    if (!a) return;
    setEnviandoVideo("Enviando o vídeo…"); setErro("");
    try {
      const r = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + chave }, body: JSON.stringify({ action: "sign", name: "missao-" + a.name }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.uploadUrl) throw new Error(j.error || "Não consegui preparar o envio.");
      const up = await fetch(j.uploadUrl, { method: "PUT", headers: { "Content-Type": a.type || "video/mp4" }, body: a });
      if (!up.ok) throw new Error("O envio do vídeo falhou (" + up.status + ").");
      setF((x) => ({ ...x, video: j.publicUrl }));
      setEnviandoVideo("Vídeo enviado.");
    } catch (x) { setErro(x.message); setEnviandoVideo(""); }
  };

  const salvar = async (e) => {
    e.preventDefault();
    setErro("");
    let liberarEm = null, status = "ativa";
    if (f.quando === "rascunho") status = "rascunho";
    if (f.quando === "agendar") {
      liberarEm = spParaMs(f.liberarEm);
      if (!liberarEm) { setErro("Escolha dia e hora para liberar."); return; }
    }
    if (status === "ativa" && f.quando === "agora" && !confirm("Publicar agora? A missão aparece no mapa do site (se a campanha estiver no ar).")) return;
    setSalvando(true);
    try {
      const j = await api("POST", { chave, corpo: { action: "salvar", missao: { id: f.id || undefined, codinome: f.codinome, bairro: f.bairro, dica: f.dica, video: f.video, numeroCartao: f.numeroCartao, raioM: Number(f.raioM), lat: f.lat, lng: f.lng, status, liberarEm } } });
      if (j.aviso) alert(j.aviso);
      await onSalvo();
    } catch (x) { setErro(x.message); } finally { setSalvando(false); }
  };

  const desenhar = (geo) => {
    if (!temPonto) return null;
    const p = geo.proj(f.lat, f.lng);
    const r = Math.max(6, geo.px(Number(f.raioM), f.lat));
    // Já salva: mostra o círculo que o site mostra (deslocado). Nova: o raio em volta do ponto, só para dimensionar.
    const mesmo = inicial && inicial.lat === f.lat && inicial.lng === f.lng && inicial.raioM === Number(f.raioM);
    return (
      <>
        {mesmo
          ? desenharArea(geo, { ...inicial, status: "ativa" }, { rotulo: false })
          : <circle cx={p.x} cy={p.y} r={r} fill="rgba(195,162,255,.1)" stroke="#c3a2ff" strokeDasharray="6 6" strokeWidth={2} />}
        <circle className="mx-pino" cx={p.x} cy={p.y} r={8} />
        <circle cx={p.x} cy={p.y} r={14} fill="none" stroke="#5ef2ff" strokeWidth={2} />
      </>
    );
  };

  const prevista = useMemo(() => ({ codinome: f.codinome || "Nome da missão", bairro: f.bairro, raioM: f.raioM, dica: f.dica }), [f]);

  return (
    <form className="mx-bloco mx-form" onSubmit={salvar}>
      <h2>{inicial ? "Editar missão" : "Nova missão"}</h2>
      <div className="mx-acoes">
        <button type="button" className="mx-btn prim" onClick={ondeEstou} disabled={modo === "gps"}>{modo === "gps" ? "Pegando a localização…" : "Usar onde estou agora"}</button>
        <button type="button" className="mx-btn" aria-pressed={modo === "mapa"} onClick={() => setModo(modo === "mapa" ? "" : "mapa")}>{modo === "mapa" ? "Toque no mapa…" : "Escolher no mapa"}</button>
      </div>
      <div className="mx-mini-mapa">
        <Mapa ref={mapa} inicio={inicial ? { lat: inicial.lat, lng: inicial.lng, zoom: 16 } : CENTRO_MAPA} desenhar={desenhar}
          onToque={modo === "mapa" ? (p) => { marcar(p); setModo(""); } : undefined} rotulo="Mapa para marcar o esconderijo" />
      </div>
      <div className="mx-linha2" style={{ alignItems: "end" }}>
        <label className="mx-campo"><span>Ou cole o link / coordenadas</span><input value={colado} onChange={(e) => setColado(e.target.value)} placeholder="-20.2976, -40.2958" /></label>
        <button type="button" className="mx-btn" onClick={usarColado}>Usar este ponto</button>
      </div>
      {temPonto
        ? <p className="mx-miudo">Esconderijo: <span className="mx-num">{f.lat}, {f.lng}</span>{precisao ? ` · precisão do GPS ±${precisao} m` : ""}. Este ponto exato nunca aparece no site.</p>
        : <p className="mx-aviso">Marque o esconderijo: use a localização no lugar, toque no mapa ou cole o link.</p>}
      {precisao > 40 && <p className="mx-aviso">A precisão do GPS está baixa (±{precisao} m). Espere uns segundos ao ar livre e toque de novo, ou ajuste no mapa.</p>}
      {aviso && <p className="mx-aviso">{aviso}</p>}

      <label className="mx-campo"><span>Raio da área no site: <b className="mx-num">{f.raioM} m</b></span>
        <input className="mx-faixa" type="range" min={RAIO_MIN_M} max={RAIO_MAX_M} step={10} value={f.raioM} onChange={set("raioM")} />
        <small>O círculo do site é deslocado do ponto exato, com o cartão sempre dentro dele. 150 a 250 m dá uma caça boa a pé.</small></label>
      <div className="mx-linha2">
        <label className="mx-campo"><span>Nome da missão</span><input value={f.codinome} onChange={set("codinome")} placeholder="ex.: Farol da Curva" required /></label>
        <label className="mx-campo"><span>Bairro</span><input value={f.bairro} onChange={set("bairro")} placeholder="ex.: Praia do Canto" /></label>
      </div>
      <label className="mx-campo"><span>Dica (aparece no site)</span><textarea value={f.dica} onChange={set("dica")} maxLength={280} placeholder="Uma pista sem entregar o lugar." /><small>{f.dica.length}/280</small></label>
      <div className="mx-linha2" style={{ alignItems: "end" }}>
        <label className="mx-campo"><span>Vídeo (link do Reels, YouTube ou arquivo)</span><input value={f.video} onChange={set("video")} placeholder="https://" /></label>
        <label className="mx-btn" style={{ position: "relative" }}>{enviandoVideo || "Enviar arquivo de vídeo"}<input type="file" accept="video/*" onChange={enviarVideo} style={{ position: "absolute", inset: 0, opacity: 0 }} /></label>
      </div>
      {f.video && ehArquivoDeVideo(f.video) && <video className="mx-video" src={f.video} controls playsInline preload="metadata" />}
      <label className="mx-campo"><span>Número do cartão escondido (opcional)</span><input value={f.numeroCartao} onChange={set("numeroCartao")} inputMode="numeric" placeholder="ex.: BG 0042" />
        <small>Com o número, quem achar digita e a missão fecha sozinha. Sem ele, a equipe confere a foto aqui. Nunca use o código de resgate.</small></label>

      <fieldset className="mx-campo" style={{ border: 0, padding: 0, margin: 0 }}>
        <span>Quando vai ao ar</span>
        {[["agora", "Publicar agora"], ["agendar", "Agendar"], ["rascunho", "Guardar como rascunho"]].map(([v, t]) => (
          <label key={v} className="mx-check"><input type="radio" name="quando" value={v} checked={f.quando === v} onChange={set("quando")} /><span>{t}</span></label>
        ))}
        {f.quando === "agendar" && <label className="mx-campo"><span>Dia e hora (Brasília)</span><input type="datetime-local" value={f.liberarEm} onChange={set("liberarEm")} /></label>}
      </fieldset>

      <section className="mx-item" aria-label="Como aparece no site">
        <span className="mx-tag ativa" style={{ justifySelf: "start" }}>Prévia do card no site</span>
        <h3>{prevista.codinome}</h3>
        <p>{prevista.bairro || "Grande Vitória"} · área de {prevista.raioM} m</p>
        {prevista.dica && <p style={{ color: "var(--mx-texto)" }}>{prevista.dica}</p>}
      </section>

      {erro && <p className="mx-erro" role="alert">{erro}</p>}
      <button className="mx-btn prim" type="submit" disabled={salvando || !temPonto}>{salvando ? "Salvando…" : inicial ? "Salvar alterações" : "Salvar missão"}</button>
    </form>
  );
}

function Achados({ dados, chave, acao }) {
  const [fotos, setFotos] = useState({});
  const [ocupado, setOcupado] = useState("");
  const verFoto = async (id) => {
    setFotos((x) => ({ ...x, [id]: "carregando" }));
    try { const j = await api("GET", { query: { foto: id }, chave }); setFotos((x) => ({ ...x, [id]: j.foto || "sem" })); }
    catch (e) { setFotos((x) => ({ ...x, [id]: "" })); alert(e.message); }
  };
  const rodar = async (id, corpo, pergunta) => {
    if (pergunta && !confirm(pergunta)) return;
    setOcupado(id);
    try { await acao(corpo); } catch (e) { alert(e.message); } finally { setOcupado(""); }
  };
  if (!dados.achados.length) return <p className="mx-bloco">Ninguém marcou que achou ainda.</p>;
  return (
    <div className="mx-linha2">
      {dados.achados.map((a) => (
        <article key={a.id} className="mx-item">
          <div className="mx-item-topo"><h3>{a.nome}</h3><span className={"mx-tag " + a.status}>{ROTULO[a.status] || a.status}</span></div>
          <p>Missão {a.codinome} · {quando(a.ts)}</p>
          <p>{a.whats ? "WhatsApp " + a.whats : "Sem WhatsApp"}{a.instagram ? " · " + a.instagram : ""}{a.numero ? " · nº " + a.numero : ""}</p>
          <p>Nome no mapa: {a.mostrarNome ? "sim" : "não"} · Foto nas redes: {a.usarImagem ? "autorizou" : "não autorizou"}</p>
          {fotos[a.id] && fotos[a.id] !== "carregando" && fotos[a.id] !== "sem" && <img className="mx-foto-adm" src={fotos[a.id]} alt={"Foto de " + a.nome} />}
          {fotos[a.id] === "sem" && <p>A foto já expirou ou foi apagada.</p>}
          <div className="mx-acoes">
            {!fotos[a.id] && <button className="mx-btn" type="button" onClick={() => verFoto(a.id)}>Ver foto</button>}
            {a.status === "pendente" && <>
              <button className="mx-btn prim" type="button" disabled={ocupado === a.id} onClick={() => rodar(a.id, { action: "conferir", achadoId: a.id, decisao: "confirmar" }, `Confirmar ${a.nome} como quem achou "${a.codinome}"? A missão vira encontrada no site.`)}>Confirmar</button>
              <button className="mx-btn" type="button" disabled={ocupado === a.id} onClick={() => rodar(a.id, { action: "conferir", achadoId: a.id, decisao: "recusar" }, "Recusar este registro?")}>Recusar</button>
            </>}
            {a.whats && <a className="mx-btn" href={"https://wa.me/55" + a.whats.replace(/^55/, "")} target="_blank" rel="noreferrer">Abrir WhatsApp</a>}
            <button className="mx-btn" type="button" disabled={ocupado === a.id} onClick={() => rodar(a.id, { action: "apagarAchado", achadoId: a.id }, "Apagar nome, contato e foto desta pessoa? Não dá para desfazer.")}>Apagar dados</button>
          </div>
        </article>
      ))}
    </div>
  );
}
