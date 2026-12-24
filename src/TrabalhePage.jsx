// Página de carreiras "Estamos contratando" (?vagas). Carregada sob demanda (lazy).
// Cadastro de candidatos: grava em /api/vaga (Redis + Telegram) e oferece atalho no WhatsApp.
import { useState, useMemo } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { T, tk } from "./shared.jsx";
import { LOJAS } from "./lojas.js";

const WHATS = "5527999159995"; // DDI+DDD+número, só dígitos

// ===== VAGAS ABERTAS (edite aqui para adicionar/trocar funções) =====
// Cada vaga: { cargo, unidades:[...], dias?, regime?, faz?:[...], busca?:[...] }.
// Sem "dias", vale a escala padrão de loja (DIAS_PADRAO). Para abrir uma vaga
// rápida sem mexer no código: /?vagas=NomeDaVaga  (e, opcional, &unidades=A,B)
const DIAS_PADRAO = ["Terça a domingo", "(folga às segundas)"];
const VAGAS = [
  {
    cargo: "Social Media",
    unidades: ["Vitória-ES · híbrido"],
    regime: "CLT · efetivo",
    labelExp: "Portfólio, @ do Instagram ou trabalhos",
    phExp: "Ex.: @seu.perfil, link do drive/behance…",
    // A URL do PDF NÃO fica no bundle: /api/vaga devolve o link só depois
    // de registrar a candidatura (gate no servidor). Aqui só a vitrine.
    material: {
      titulo: "Proposta de Entrada — Social Media (PDF)",
      desc: "Salário, benefícios, modelo híbrido e a trilha de evolução até Marketing.",
    },
    dias: ["Segunda a sexta", "(com gravações pontuais em fins de semana e eventos)"],
    faz: [
      "Gravar e editar Reels, stories e fotos nas lojas",
      "Planejar e manter o calendário de posts",
      "Escrever legendas e cuidar do tom da marca",
      "Responder comentários e direct",
      "Acompanhar métricas e propor o que repetir",
    ],
    busca: [
      "Portfólio ou @ que a gente possa ver (vale conta pessoal)",
      "Domínio de edição no celular (CapCut, InShot ou similar)",
      "Boa escrita em português",
      "Morar em Vitória ou região — a captação é presencial",
      "Experiência formal é bem-vinda, mas o portfólio pesa mais",
    ],
  },
  { cargo: "Atendente", unidades: ["Jardim Camburi", "Praia do Canto"] },
];
const TODAS_UNIDADES = ["Jardim Camburi", "Praia do Canto"];

const DISPON = ["Manhã", "Tarde", "Noite", "Integral", "Flexível"];
const BENEFICIOS = ["Plano de saúde", "plano odontológico", "iFood Benefícios", "Wellhub (Gympass)", "bonificações"];
const nomesLojas = LOJAS.map((l) => l.nome).join(", ").replace(/, ([^,]*)$/, " e $1");

function maskPhone(v) {
  const d = String(v).replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// Monta a lista de vagas combinando a config fixa + parâmetros da URL.
function vagasFromURL() {
  try {
    const p = new URLSearchParams(window.location.search);
    const raw = p.get("vagas"); // pode ser "", "1" ou o nome do cargo
    const cargoParam = (p.get("cargo") || (raw && raw !== "1" ? raw : "")).trim();
    if (!cargoParam) return VAGAS;
    const uParam = (p.get("unidades") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const exists = VAGAS.find((v) => v.cargo.toLowerCase() === cargoParam.toLowerCase());
    if (exists) {
      // reordena para a vaga do link aparecer primeiro (pré-selecionada)
      return [exists, ...VAGAS.filter((v) => v !== exists)];
    }
    return [{ cargo: cargoParam, unidades: uParam.length ? uParam : TODAS_UNIDADES }, ...VAGAS];
  } catch {
    return VAGAS;
  }
}

export default function TrabalhePage() {
  const vagas = useMemo(vagasFromURL, []);
  const [vi, setVi] = useState(0);            // índice da vaga selecionada
  const vaga = vagas[vi] || vagas[0];
  const unidadeOpts = useMemo(() => {
    const u = (vaga.unidades && vaga.unidades.length ? vaga.unidades : TODAS_UNIDADES).slice();
    return u.length > 1 ? [...u, "Tanto faz / as duas"] : u;
  }, [vaga]);

  const [f, setF] = useState({ nome: "", phone: "", unidade: "", idade: "", bairro: "", disponibilidade: "", experiencia: "", sobre: "", consent: false });
  const [sent, setSent] = useState(false);
  const [matHref, setMatHref] = useState(""); // link do material, liberado pelo /api/vaga
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  // ao trocar de vaga, zera a unidade se ela não existir mais nas opções
  // Trocar de vaga volta ao formulário: "sent" é de UMA candidatura, não da
  // página — sem isso, quem se candidatou a uma vaga veria a tela de sucesso
  // (e nenhum formulário) ao escolher a outra.
  const pickVaga = (i) => { setVi(i); setF((s) => ({ ...s, unidade: "" })); setSent(false); setMatHref(""); };
  // unidade efetiva: se a vaga só tem uma, assume-a
  const unidadeFinal = f.unidade || (unidadeOpts.length === 1 ? unidadeOpts[0] : "");
  const phoneOk = f.phone.replace(/\D/g, "").length >= 10;
  const ok = f.nome.trim() && phoneOk && unidadeFinal && f.consent;

  const resumoWA = () => {
    const l = [
      "*Candidatura — Vagas Bentô* 💼",
      `*Vaga:* ${vaga.cargo}`,
      `*Nome:* ${f.nome.trim()}`,
      `*WhatsApp:* ${f.phone.trim()}`,
      unidadeFinal && `*Unidade:* ${unidadeFinal}`,
      f.idade && `*Idade:* ${f.idade}`,
      f.bairro && `*Bairro:* ${f.bairro.trim()}`,
      f.disponibilidade && `*Disponibilidade:* ${f.disponibilidade}`,
      f.experiencia.trim() && `*Experiência:* ${f.experiencia.trim()}`,
      f.sobre.trim() && `*Sobre mim:* ${f.sobre.trim()}`,
    ].filter(Boolean);
    return l.join("\n");
  };

  const enviar = () => {
    if (!ok) return;
    tk("Conversão · Candidatura vaga");
    try {
      fetch("/api/vaga", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
        body: JSON.stringify({ nome: f.nome.trim(), phone: f.phone.trim(), cargo: vaga.cargo, unidade: unidadeFinal, idade: f.idade, bairro: f.bairro.trim(), disponibilidade: f.disponibilidade, experiencia: f.experiencia.trim(), sobre: f.sobre.trim() }) })
        // O servidor devolve o link do material só quando a candidatura foi
        // registrada de fato — é o que libera o card de download.
        .then((r) => (r.status === 200 ? r.json() : null))
        .then((j) => { if (j && j.material && j.material.href) setMatHref(j.material.href); })
        .catch(() => {});
    } catch {}
    setSent(true);
  };
  const falarWhats = () => window.open(`https://wa.me/${WHATS}?text=${encodeURIComponent(resumoWA())}`, "_blank", "noopener,noreferrer");

  const unidadesLabel = (vaga.unidades && vaga.unidades.length ? vaga.unidades : TODAS_UNIDADES);
  const dias = vaga.dias || DIAS_PADRAO;

  return (
    <div className="c-campos" style={{ minHeight: "100dvh" }}>
      <header className="c-faixa n-cor is-rosa" style={{ paddingTop: 16 }}>
        <div>
          <a href="/" onClick={() => tk("Vagas · Voltar ao site")} className="c-volta"><ArrowLeft size={17} />Voltar ao site</a>
          <h1 className="c-h1" style={{ marginTop: "clamp(28px,5vw,64px)" }}>Estamos contratando</h1>
          <p className="c-lead" style={{ marginTop: 22 }}>{vagas.length > 1 ? "Escolha a vaga e deixe seu cadastro. Se o perfil casar, a equipe chama no WhatsApp." : `Vaga de ${vaga.cargo}. Deixe seu cadastro: se o perfil casar, a equipe chama no WhatsApp.`}</p>
          {vagas.length > 1 && (
            <div className="c-filtros" role="group" aria-label="Vagas abertas" style={{ marginTop: 28 }}>
              {vagas.map((v, i) => (
                <button key={v.cargo} type="button" aria-pressed={i === vi} onClick={() => pickVaga(i)} className={`c-btn ${i === vi ? "c-btn-tinta" : "c-btn-vazado"}`}>{v.cargo}</button>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="c-faixa n-cor is-papel" aria-label={`Vaga de ${vaga.cargo}`}>
        <div>
          <h2 className="c-h2">{vaga.cargo}</h2>
          <ul className="c-lista c-trio">
            <li><h3 className="c-item">{unidadesLabel.length > 1 ? "Onde" : "Local"}</h3><p>{unidadesLabel.join(" ou ")}</p></li>
            <li><h3 className="c-item">Dias</h3><p>{dias[0]} {dias[1]}</p></li>
            {vaga.regime && <li><h3 className="c-item">Contratação</h3><p>{vaga.regime}</p></li>}
            <li><h3 className="c-item">Benefícios</h3><p>{BENEFICIOS.join(", ")}</p></li>
          </ul>
          {(vaga.faz || vaga.busca) && (
            <div className="c-dupla" style={{ marginTop: "clamp(44px,6vw,80px)", alignItems: "start" }}>
              {[["O que você vai fazer", vaga.faz], ["O que buscamos", vaga.busca]].filter(([, l]) => l).map(([t, l]) => (
                <div key={t}>
                  <h3 className="c-titulo">{t}</h3>
                  <ul className="c-lista" style={{ marginTop: 18 }}>
                    {l.map((i) => <li key={i} style={{ padding: "13px 0", borderTop: "1px solid var(--vt-fio)", fontSize: 17, lineHeight: 1.45 }}>{i}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="c-faixa n-cor is-pist">
        <div style={{ maxWidth: 680 }}>
          {sent ? (
            <div role="status">
              <h2 className="c-h2">Candidatura recebida</h2>
              <p className="c-lead" style={{ marginTop: 18 }}>
                Obrigado, {f.nome.trim().split(" ")[0]}! Seu cadastro para {vaga.cargo} chegou. Se o perfil casar com a vaga, a equipe chama no seu WhatsApp.
              </p>
              {vaga.material && (
                <div className="c-bloco n-cor is-verde" style={{ marginTop: 28 }}>
                  <h3>{vaga.material.titulo}</h3>
                  {matHref ? (
                    <>
                      <p style={{ lineHeight: 1.5, color: "var(--vt-suave)" }}>{vaga.material.desc}</p>
                      <a href={matHref} target="_blank" rel="noopener noreferrer" onClick={() => tk("Vagas · Material liberado · " + vaga.cargo)} className="c-btn c-btn-tinta" style={{ marginTop: 18 }}><Download size={17} />Baixar o PDF</a>
                    </>
                  ) : (
                    // Cadastro ainda confirmando (ou rede falhou): sem link do
                    // servidor, o material segue disponível pelo WhatsApp abaixo.
                    <p style={{ lineHeight: 1.5, color: "var(--vt-suave)" }}>Confirmando seu cadastro para liberar o download. Se não aparecer em instantes, chame no WhatsApp e enviamos o PDF.</p>
                  )}
                </div>
              )}
              <div className="c-botoes">
                <button onClick={falarWhats} className="c-btn c-btn-tinta">Adiantar pelo WhatsApp</button>
                <a href="/" className="c-btn c-btn-vazado">Voltar ao site</a>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); enviar(); }}>
              <h2 className="c-h2">Cadastre seu interesse</h2>
              {vaga.material && <p className="c-lead" style={{ marginTop: 18 }}>Ao enviar, você libera na hora a {vaga.material.titulo.replace(" (PDF)", "")}, com a proposta completa da vaga.</p>}
              <div style={{ marginTop: 28 }}>
                <label className="c-rot" htmlFor="vg-nome">Nome completo *</label>
                <input id="vg-nome" className="c-campo" autoComplete="name" value={f.nome} onChange={(e) => set("nome", e.target.value)} />
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: 12 }}>
                  <div>
                    <label className="c-rot" htmlFor="vg-fone">WhatsApp *</label>
                    <input id="vg-fone" className="c-campo" autoComplete="tel-national" value={f.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} inputMode="tel" placeholder="(27) 99999-9999" />
                  </div>
                  <div>
                    <label className="c-rot" htmlFor="vg-idade">Idade</label>
                    <input id="vg-idade" className="c-campo" value={f.idade} onChange={(e) => set("idade", e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" />
                  </div>
                </div>
                {unidadeOpts.length > 1 && (
                  <div role="group" aria-labelledby="vg-unidade">
                    <div id="vg-unidade" className="c-rot">Onde prefere trabalhar? *</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {unidadeOpts.map((u) => (
                        <button key={u} type="button" aria-pressed={f.unidade === u} onClick={() => set("unidade", u)} className={`c-btn ${f.unidade === u ? "c-btn-tinta" : "c-btn-vazado"}`}>{u}</button>
                      ))}
                    </div>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 12 }}>
                  <div>
                    <label className="c-rot" htmlFor="vg-bairro">Bairro</label>
                    <input id="vg-bairro" className="c-campo" value={f.bairro} onChange={(e) => set("bairro", e.target.value)} />
                  </div>
                  <div>
                    <label className="c-rot" htmlFor="vg-turno">Disponibilidade</label>
                    <select id="vg-turno" className="c-campo" value={f.disponibilidade} onChange={(e) => set("disponibilidade", e.target.value)}>
                      <option value="">Selecione</option>
                      {DISPON.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
                <label className="c-rot" htmlFor="vg-exp">{vaga.labelExp || "Experiência anterior"}</label>
                <input id="vg-exp" className="c-campo" value={f.experiencia} onChange={(e) => set("experiencia", e.target.value)} placeholder={vaga.phExp || "Ex.: atendimento, caixa, cozinha"} />
                <label className="c-rot" htmlFor="vg-sobre">Conte um pouco sobre você</label>
                <textarea id="vg-sobre" className="c-campo" value={f.sobre} onChange={(e) => set("sobre", e.target.value)} rows={4} />
                <label style={{ display: "flex", gap: 12, alignItems: "flex-start", minHeight: 44, marginTop: 20, cursor: "pointer", fontSize: 16, lineHeight: 1.5 }}>
                  <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} style={{ marginTop: 2, width: 22, height: 22, accentColor: T.pistacheDark, flexShrink: 0 }} />
                  <span>Autorizo a Bentô a guardar e usar meus dados para contato sobre processos seletivos, conforme a <a href="/?privacidade=1" style={{ color: "inherit" }}>Política de Privacidade</a>.</span>
                </label>
                <button type="submit" disabled={!ok} className="c-btn c-btn-tinta c-largo" style={{ marginTop: 24 }}>Enviar candidatura</button>
                {!ok && <p style={{ margin: "12px 0 0", fontSize: 15, color: "var(--vt-suave)" }}>Preencha nome, WhatsApp{unidadeOpts.length > 1 ? ", o local" : ""} e a autorização para enviar.</p>}
              </div>
            </form>
          )}
        </div>
      </section>

      <footer className="c-pe n-cor is-verde"><div><p style={{ margin: 0 }}>Bentô Gelatos, ABB Gelateria Ltda, Vitória-ES. Lojas em {nomesLojas}.</p></div></footer>
    </div>
  );
}
