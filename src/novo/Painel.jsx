/* ============================================================================
   /novo?painel — PROTÓTIPO DAS TELAS INTERNAS (padrão lista + detalhe).
   É só layout: não lê nem grava nada do painel real (public/painel.html), não
   pede senha e não chama API nenhuma.

   De onde vêm os números desta tela:
   · "Geral" e "Catálogo": data.js, lojas.js e eventos-regras.js, ao vivo;
   · "Eventos": as LINHAS são de exemplo (marcadas na tela); o valor de cada
     uma sai de calcEvento, a mesma função do orçamento do site.
   ========================================================================== */
import { useMemo, useState } from "react";
import {
  LayoutDashboard, PartyPopper, FileText, Package, Briefcase, Handshake, Gift, Crown, Sparkles,
  SlidersHorizontal, Link2, Search, ArrowLeft, IceCream, X,
} from "lucide-react";
import { PRODUCTS, semTabela } from "../data.js";
import { EV_PRECO_PESSOA, EV_FORMATOS, EV_SUGERE, calcEvento } from "../eventos-regras.js";
import { lojasAgora } from "../ia/catalogo.js";
import { br } from "../shared.jsx";

// As mesmas abas do painel de hoje, com ícone de traço no lugar do emoji.
const ABAS = [
  { id: "geral", rotulo: "Geral", Icone: LayoutDashboard },
  { id: "eventos", rotulo: "Eventos", Icone: PartyPopper },
  { id: "catalogo", rotulo: "Catálogo", Icone: IceCream },
  { id: "contratos", rotulo: "Contratos", Icone: FileText },
  { id: "prevendas", rotulo: "Pré-vendas", Icone: Package },
  { id: "vagas", rotulo: "Vagas", Icone: Briefcase },
  { id: "sejabento", rotulo: "Seja Bentô", Icone: Handshake },
  { id: "sorteio", rotulo: "Sorteio", Icone: Gift },
  { id: "clube", rotulo: "Clube", Icone: Crown },
  { id: "movimento", rotulo: "Movimento", Icone: Sparkles },
  { id: "site", rotulo: "Site", Icone: SlidersHorizontal },
  { id: "links", rotulo: "Links", Icone: Link2 },
];
const PRONTAS = ["geral", "eventos", "catalogo"];
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

// Linhas de exemplo: só o nome, os convidados e a etapa são inventados para
// mostrar o layout. Formato e valor são calculados.
const EXEMPLOS = [
  { nome: "Exemplo A", ocasiao: "Casamento", convidados: 180, etapa: "Novo" },
  { nome: "Exemplo B", ocasiao: "Corporativo", convidados: 80, etapa: "Em conversa" },
  { nome: "Exemplo C", ocasiao: "Aniversário", convidados: 45, etapa: "Contrato enviado" },
  { nome: "Exemplo D", ocasiao: "Confraternização", convidados: 25, etapa: "Fechado" },
].map((l, i) => {
  const formato = EV_SUGERE(l.convidados);
  return { ...l, id: i, ev: calcEvento(l.convidados, "Mix (gelatos + picolés)", [], null, formato) };
});
const ETAPAS = ["Novo", "Em conversa", "Contrato enviado", "Fechado"];

function Geral() {
  const lojas = lojasAgora(null);
  const gelatos = PRODUCTS.filter((p) => p.category === "gelato").length;
  const tiles = [
    { rotulo: "Produtos no catálogo", valor: PRODUCTS.length, nota: `${gelatos} gelatos · ${PRODUCTS.length - gelatos} Bentôlé` },
    { rotulo: "Lojas abertas agora", valor: `${lojas.filter((l) => l.aberta).length}/${lojas.length}`, nota: lojas.map((l) => `${l.nome.replace("Bentô ", "")}: ${l.aberta ? "aberta" : "fechada"}`).join(" · ") },
    { rotulo: "Evento, por pessoa", valor: brl(EV_PRECO_PESSOA), nota: "Um preço só, em qualquer formato" },
    { rotulo: "Formatos de evento", valor: EV_FORMATOS.length, nota: EV_FORMATOS.map((f) => f.nome).join(" · ") },
  ];
  return (
    <>
      <div className="p-tiles">
        {tiles.map((t) => (
          <div key={t.rotulo} className="p-tile"><p>{t.rotulo}</p><b className="n-mono">{t.valor}</b><span>{t.nota}</span></div>
        ))}
      </div>
      <div className="p-bloco">
        <div className="p-bloco-topo"><h2>Faixas dos formatos de evento</h2><span className="n-mono">eventos-regras.js</span></div>
        <table className="p-tabela">
          <thead><tr><th>Formato</th><th>Convidados</th><th>Equipe</th><th>Serviço</th></tr></thead>
          <tbody>
            {EV_FORMATOS.map((f) => (
              <tr key={f.id}><td><b>{f.nome}</b></td><td className="n-mono">{f.max == null ? `${f.min}+` : `${f.min}–${f.max}`}</td><td className="n-mono">{f.equipe}</td><td>{f.servico}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Eventos() {
  const [sel, setSel] = useState(null);
  const [etapa, setEtapa] = useState("Todas");
  const linhas = EXEMPLOS.filter((l) => etapa === "Todas" || l.etapa === etapa);
  const aberto = EXEMPLOS.find((l) => l.id === sel);
  return (
    <div className={"p-dupla" + (aberto ? " is-aberta" : "")}>
      <div className="p-bloco">
        <div className="p-bloco-topo">
          <h2>Leads de evento</h2>
          <span className="p-exemplo">Linhas de exemplo · valor por calcEvento</span>
        </div>
        <div className="p-filtro" role="group" aria-label="Etapa">
          {["Todas", ...ETAPAS].map((e) => <button key={e} type="button" aria-pressed={etapa === e} className={etapa === e ? "is-ativa" : ""} onClick={() => setEtapa(e)}>{e}</button>)}
        </div>
        <table className="p-tabela p-tabela-clique">
          <thead><tr><th>Lead</th><th>Convidados</th><th>Formato</th><th>Valor</th><th>Etapa</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className={sel === l.id ? "is-sel" : ""} onClick={() => setSel(l.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setSel(l.id); }}>
                <td><b>{l.nome}</b><i>{l.ocasiao}</i></td>
                <td className="n-mono">{l.convidados}</td>
                <td>{l.ev.formatoNome}</td>
                <td className="n-mono">{brl(l.ev.total)}</td>
                <td><span className={"p-etapa p-etapa-" + ETAPAS.indexOf(l.etapa)}>{l.etapa}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {aberto && (
        <aside className="p-detalhe" aria-label={`Detalhe de ${aberto.nome}`}>
          <div className="p-bloco-topo"><h2>{aberto.nome}</h2><button type="button" className="n-icone" onClick={() => setSel(null)} aria-label="Fechar detalhe"><X size={18} aria-hidden="true" /></button></div>
          <dl className="p-ficha">
            <div><dt>Ocasião</dt><dd>{aberto.ocasiao}</dd></div>
            <div><dt>Convidados</dt><dd className="n-mono">{aberto.convidados}</dd></div>
            <div><dt>Formato</dt><dd>{aberto.ev.formatoNome}</dd></div>
            <div><dt>Serviço</dt><dd>{aberto.ev.servico}</dd></div>
            <div><dt>Rendimento</dt><dd>{aberto.ev.rend}</dd></div>
            <div><dt>Sabores</dt><dd className="n-mono">{aberto.ev.sabores}</dd></div>
            <div><dt>Base</dt><dd className="n-mono">{brl(aberto.ev.base)}</dd></div>
            <div><dt>Logística</dt><dd>calculada com o endereço</dd></div>
            <div className="p-total"><dt>Total sem logística</dt><dd className="n-mono">{brl(aberto.ev.total)}</dd></div>
          </dl>
          <p className="p-exemplo">Lead de exemplo: o painel real segue em /painel.html.</p>
        </aside>
      )}
    </div>
  );
}

const COLUNAS = [
  { id: "name", rotulo: "Produto", texto: true },
  { id: "protein", rotulo: "Proteína (g)" },
  { id: "kcal", rotulo: "kcal" },
  { id: "addedSugars", rotulo: "Açúc. adic. (g)" },
  { id: "fiber", rotulo: "Fibras (g)" },
];
function Catalogo({ busca }) {
  const [ord, setOrd] = useState({ id: "protein", desc: true });
  const teto = useMemo(() => Math.max(...PRODUCTS.map((p) => p.nutrition.protein)), []);
  const linhas = useMemo(() => {
    const k = busca.trim().toLowerCase();
    const l = PRODUCTS.filter((p) => !k || p.name.toLowerCase().includes(k));
    const v = (p) => (ord.id === "name" ? p.name : p.nutrition[ord.id]);
    return [...l].sort((a, b) => (ord.id !== "name" && semTabela(a) - semTabela(b)) || (ord.id === "name" ? String(v(a)).localeCompare(String(v(b)), "pt-BR") : v(a) - v(b)) * (ord.desc ? -1 : 1));
  }, [busca, ord]);
  return (
    <div className="p-bloco">
      <div className="p-bloco-topo"><h2>Catálogo nutricional</h2><span className="n-mono">{linhas.length} de {PRODUCTS.length} · data.js</span></div>
      <table className="p-tabela">
        <thead>
          <tr>
            {COLUNAS.map((c) => (
              <th key={c.id} aria-sort={ord.id === c.id ? (ord.desc ? "descending" : "ascending") : "none"}>
                <button type="button" onClick={() => setOrd((o) => ({ id: c.id, desc: o.id === c.id ? !o.desc : !c.texto }))}>{c.rotulo}{ord.id === c.id ? (ord.desc ? " ↓" : " ↑") : ""}</button>
              </th>
            ))}
            <th>Porção</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((p) => (
            <tr key={p.id}>
              <td><b>{p.name}</b><i>{p.category === "gelato" ? "Gelato" : "Bentôlé"}</i></td>
              {semTabela(p) ? <td colSpan={4}>Tabela em revisão</td> : <><td className="n-mono p-barra"><span style={{ "--w": `${(p.nutrition.protein / teto) * 100}%` }} />{br(p.nutrition.protein)}</td>
              <td className="n-mono">{br(p.nutrition.kcal)}</td>
              <td className="n-mono">{br(p.nutrition.addedSugars)}</td>
              <td className="n-mono">{br(p.nutrition.fiber)}</td></>}
              <td>{p.portionLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Painel() {
  const [aba, setAba] = useState("geral");
  const [busca, setBusca] = useState("");
  const atual = ABAS.find((a) => a.id === aba);
  return (
    <div className="p-raiz">
      <aside className="p-lado">
        <a className="p-marca" href="/novo.html"><img src="/bento-logo.webp" alt="" width="28" height="28" /><span>Painel Bentô<small>protótipo</small></span></a>
        <nav aria-label="Abas do painel">
          {ABAS.map(({ id, rotulo, Icone }) => (
            <button key={id} type="button" className={aba === id ? "is-ativa" : ""} aria-current={aba === id ? "page" : undefined} onClick={() => setAba(id)}>
              <Icone size={17} aria-hidden="true" /><span>{rotulo}</span>
            </button>
          ))}
        </nav>
        <a className="p-voltar" href="/novo.html"><ArrowLeft size={16} aria-hidden="true" /><span>Voltar ao site novo</span></a>
      </aside>
      <main className="p-main">
        <header className="p-topo">
          <h1>{atual.rotulo}</h1>
          <label className="p-busca"><Search size={16} aria-hidden="true" /><input value={busca} onChange={(e) => { setBusca(e.target.value); if (e.target.value) setAba("catalogo"); }} placeholder="Buscar produto…" aria-label="Buscar produto no catálogo" /></label>
        </header>
        {aba === "geral" && <Geral />}
        {aba === "eventos" && <Eventos />}
        {aba === "catalogo" && <Catalogo busca={busca} />}
        {!PRONTAS.includes(aba) && (
          <div className="p-bloco p-vazio">
            <atual.Icone size={28} aria-hidden="true" />
            <h2>{atual.rotulo} entra no mesmo padrão</h2>
            <p>Lista à esquerda, detalhe à direita, filtros por etapa no topo. Esta aba ainda não foi desenhada no protótipo: Geral, Eventos e Catálogo mostram o padrão.</p>
          </div>
        )}
      </main>
    </div>
  );
}
