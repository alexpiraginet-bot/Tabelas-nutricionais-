/* ============================================================================
   SITE NOVO — "Fábrica de gelatos do futuro". É a home de bentogelateria.com
   (montada por src/novo/Home.jsx) e segue também em /novo.html, a entrada de
   protótipo (`prototipo`), que mostra a mais as telas internas de exemplo.
   Os fluxos que este site não refez (orçamento completo, tabelas, vagas,
   contrato…) continuam no site clássico: o index.html decide por link.

   Regras que este arquivo segue (CLAUDE.md):
   · todo número de produto vem de data.js, toda alegação de sugarClaim /
     proteinClaim, todo preço de evento de calcEvento — nada digitado aqui;
   · "Pedir" abre o totem (PEDIR_URL) e o orçamento abre o fluxo atual
     (/?eventos): as duas ligações que não podem quebrar;
   · nada sobre raio, taxa ou horário de entrega: isso é do totem;
   · movimento comandado pela rolagem nunca desliga; o que anima sozinho
     respeita "Reduzir Movimento";
   · sem overflow-x em html/body; alvo de toque de 44px; campo com 16px.
   ========================================================================== */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search, ArrowRight, ArrowUpRight, X, MapPin, ChevronLeft, ChevronRight, IceCream, Factory,
  PartyPopper, ShoppingBag, MessageCircle, CupSoda, CornerDownLeft, FlaskConical, LayoutDashboard, Check, BookOpen, Gift,
} from "lucide-react";
import { PRODUCTS, ALLERGENS, AVISO_POLIOL, sugarClaim, proteinClaim } from "../data.js";
import { LOJAS } from "../lojas.js";
import { EV_PRECO_PESSOA, EV_MIN, EV_SUGERE, EV_FMT, calcEvento } from "../eventos-regras.js";
import { PEDIR_URL, STUDIO_URL, ZAP, lojasAgora } from "../ia/catalogo.js";
import { br, orderIngredients, useModal, usePrendeFoco } from "../shared.jsx";
import { sintetizar, residuosEm, DA_POR_RESIDUO } from "./peptideo.js";
import { Helice, Chuva, Cadeia, Sintetizador, SEGREDOS, useSegredos, useTeclasSecretas, reduzMovimento } from "./Laboratorio.jsx";
import Painel from "./Painel.jsx";
import Cardapio from "./Cardapio.jsx";
import Quiz from "./Quiz.jsx";
import Reservas from "./Reservas.jsx";
import Evento from "./Evento.jsx";
import WellPro from "./WellPro.jsx";
import Shakes from "./Shakes.jsx";
import { RESERVAS } from "./reservas.js";
import { WELLPRO } from "./wellpro.js";
import { EV_CONVIDADOS_INICIAL } from "./evento-passos.js";

/* ---------- dados derivados (nada copiado) ---------- */
/* Fotos dos gelatos: os 17 sabores em /novo/sabores, na mesma série (mesmo
   copo, luz e bancada), geradas a partir das fotos reais do copo Bentô. As de
   /sabores ficam para a produção: nove eram ilustração, oito traziam o selo
   com a grafia "GELATOO" e duas estavam com o sabor trocado (pistache.jpg
   mostra morango, chocolate-dubai.jpg mostra pistache). */
const foto = (p) => (p.category === "gelato" ? `/novo/sabores/${p.id}.jpg` : p.image || `/sabores/${p.id}.jpg`);
// Bentôlé: a foto quadrada de /sabores corta o palito, e sem palito não parece
// picolé. Onde há altura, entra a foto em pé do portfólio (picolé inteiro,
// com palito); a quadrada fica só nas miniaturas.
const FOTO_ALTA = {
  "bentole-choco-dubai": "chocolate-dubai", "bentole-snickers": "snickers", "bentole-framboesa-duo": "framboesa-duo",
  "bentole-opereta": "opereta", "bentole-pistache-cb": "pistache-choco-branco", "bentole-prestigio": "prestigio",
};
const fotoAlta = (p) => { const k = FOTO_ALTA[p.id.replace(/-g$/, "")]; return k ? `/portfolio/heros/${k}.jpg` : null; };

/* Ordem da jornada: uma lista decide a ordem da página, outra a dos atalhos.
   As duas seguem os cliques do painel de acessos (/api/stats), janela de
   20/11 a 03/12/2026, somando as entradas de cada destino:
     cardápio 255 · pedir 146 · tabelas & sabores 95 · busca/Bentô IA 78 ·
     lojas 20 · eventos 18 · parceria 12 · BentôBytes 11 · Meu Studio 10.
   Parceria, Bytes e Studio empatam na janela; o desempate é o total
   histórico (883, 554 e 156). Dentro das tabelas, a aba Bentôlé (46) é mais
   aberta que a de Gelatos (24). Ressalva: clique depende de onde o botão
   está hoje, então é uso medido, não preferência pura. Para reordenar, mude
   as listas; o tamanho de cada bloco é do bloco (as linhas somam 12 colunas).
   "reservas" (fim de ano) e "wellpro" não têm clique medido: são decisão do
   dono em 03/12/2026. Reservas vem logo depois dos atalhos porque é a venda da
   estação; cada um some com o `ativa: false` do próprio arquivo. "shakes" logo
   depois dos picolés também é decisão do dono (23/12/2026). */
const ORDEM_PAGINA = ["atalhos", "reservas", "sabores", "bentole", "shakes", "lojas", "wellpro", "fabrica"]
  .filter((id) => (id !== "reservas" || RESERVAS.ativa) && (id !== "wellpro" || WELLPRO.ativa));
const ORDEM_ATALHOS = ["cardapio", "pedir", "tabelas", "eventos", "bytes", "parceria", "studio", "proteina"];
const GELATOS = PRODUCTS.filter((p) => p.category === "gelato");
const MINIS = PRODUCTS.filter((p) => p.category === "bentole" && !p.id.endsWith("-g"));
const GRANDES = PRODUCTS.filter((p) => p.category === "bentole" && p.id.endsWith("-g"));
const GRUPOS = [
  { id: "todos", rotulo: "Todos", itens: PRODUCTS },
  { id: "mini", rotulo: "Bentôlé mini", itens: MINIS },
  { id: "g", rotulo: "Bentôlé G", itens: GRANDES },
  { id: "gelato", rotulo: "Gelatos", itens: GELATOS },
];
const maior = (lista, campo) => lista.reduce((a, b) => (b.nutrition[campo] > a.nutrition[campo] ? b : a));
const menor = (lista, campo) => lista.reduce((a, b) => (b.nutrition[campo] < a.nutrition[campo] ? b : a));
// Destaque do hero: mais proteína por porção; no empate, menos calorias.
const DESTAQUE = [...MINIS].sort((a, b) => b.nutrition.protein - a.nutrition.protein || a.nutrition.kcal - b.nutrition.kcal)[0];
const LINHA_PADRAO = maior(GELATOS, "protein");
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const semAcento = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// O cardápio abre de vários pontos (doca, abertura, atalho, busca, rodapé):
// um evento da página evita descer a mesma função por cinco componentes. O
// href continua valendo sozinho (nova aba, sem JS): /?cardapio.
const abrirCardapio = (e) => { if (e && e.preventDefault) e.preventDefault(); window.dispatchEvent(new CustomEvent("novo:cardapio")); };
const abrirEvento = (e, n) => { if (e && e.preventDefault) e.preventDefault(); window.dispatchEvent(new CustomEvent("novo:evento", { detail: n })); };
const abrirQuiz = (e) => { if (e && e.preventDefault) e.preventDefault(); window.dispatchEvent(new CustomEvent("novo:quiz")); };
const zap = (texto) => `https://wa.me/${ZAP}?text=${encodeURIComponent(texto)}`;
const TABELA = [
  ["Valor energético", "kcal", "kcal"], ["Carboidratos", "carbs", "g"], ["Açúcares totais", "sugars", "g"],
  ["Açúcares adicionados", "addedSugars", "g"], ["Proteínas", "protein", "g"], ["Gorduras totais", "fat", "g"],
  ["Gorduras saturadas", "satFat", "g"], ["Gorduras trans", "transFat", "g"], ["Fibras alimentares", "fiber", "g"],
  ["Sódio", "sodium", "mg"],
];

/* ---------- utilitários de movimento ---------- */
// Progresso 0–1 de uma seção alta atravessando a tela (base do pin + scrub).
function useProgresso(ref, aoMudar) {
  const cb = useRef(aoMudar); cb.current = aoMudar;
  useEffect(() => {
    let raf = 0;
    const medir = () => {
      raf = 0;
      const el = ref.current; if (!el) return;
      const r = el.getBoundingClientRect(), curso = r.height - window.innerHeight;
      cb.current(curso > 0 ? Math.min(1, Math.max(0, -r.top / curso)) : 0);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); };
  }, [ref]);
}

// Entrada ao rolar: a classe liga a transição; sem JS ou sem suporte, tudo já está visível.
function Revela({ as: Tag = "div", className = "", atraso = 0, children, ...resto }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el || !("IntersectionObserver" in window)) return;
    el.classList.add("n-revela");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("is-dentro"); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={className} style={{ "--atraso": `${atraso}ms` }} {...resto}>{children}</Tag>;
}

// Botão magnético: só onde existe ponteiro fino; no toque é um botão normal.
function Magnetico({ as: Tag = "a", className = "", children, ...resto }) {
  const ref = useRef(null);
  const mover = (e) => {
    const el = ref.current; if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${(e.clientX - (r.left + r.width / 2)) * 0.22}px`);
    el.style.setProperty("--my", `${(e.clientY - (r.top + r.height / 2)) * 0.3}px`);
  };
  const soltar = () => { const el = ref.current; if (el) { el.style.setProperty("--mx", "0px"); el.style.setProperty("--my", "0px"); } };
  return <Tag ref={ref} className={"n-btn n-magnetico " + className} onPointerMove={mover} onPointerLeave={soltar} {...resto}><span className="n-btn-dentro">{children}</span></Tag>;
}

// Seta dos botões principais: mora num disco próprio, no fim da pílula.
const Seta = ({ reta = false }) => <i className="n-seta" aria-hidden="true">{reta ? <ArrowRight size={16} /> : <ArrowUpRight size={16} />}</i>;

/* ---------- número de proteína: todo ele é tocável (segredo "proteina") ---------- */
function Proteina({ g, aoTocar, className = "" }) {
  return (
    <button type="button" className={"n-prot " + className} onClick={() => aoTocar(g)} aria-label={`${br(g)} gramas de proteína. Tocar para ver em aminoácidos.`}>
      {br(g)}<small>g</small>
    </button>
  );
}

/* ====================== NAVEGAÇÃO ====================== */
// Na ordem em que aparecem ao rolar (ORDEM_PAGINA): a seção ativa anda da
// esquerda para a direita, na barra e na doca.
const SECOES = [
  { id: "eventos", rotulo: "Eventos", Icone: PartyPopper },
  ...(RESERVAS.ativa ? [{ id: "reservas", rotulo: "Reservas", titulo: "Pré-reservas de fim de ano", termos: ["encomenda", "fim de ano", "natal", "torta", "semifreddo", "aperol", "kit"], Icone: Gift }] : []),
  { id: "sabores", rotulo: "Sabores", Icone: IceCream },
  { id: "shakes", rotulo: "Shakes", titulo: "Nossos shakes", termos: ["shake", "whey", "copo", "vitamina"], Icone: CupSoda },
  { id: "lojas", rotulo: "Lojas", Icone: MapPin },
  { id: "fabrica", rotulo: "Fábrica", Icone: Factory },
];
// A doca leva os destinos mais usados: cardápio, sabores, busca, lojas e pedir.
const NA_DOCA = ["sabores", "lojas"];
const irPara = (id) => {
  const el = document.getElementById(id); if (!el) return;
  el.scrollIntoView({ behavior: reduzMovimento() ? "auto" : "smooth", block: "start" });
};

function Navegacao({ ativa, aoBuscar, aoSelo }) {
  const nav = useRef(null), doca = useRef(null);
  // O fio de progresso da barra e o reflexo da doca andam com a rolagem: é
  // gesto de quem rola, então seguem ligados com "Reduzir Movimento".
  useEffect(() => {
    let raf = 0;
    const medir = () => {
      raf = 0;
      const y = window.scrollY, curso = document.documentElement.scrollHeight - window.innerHeight;
      if (nav.current) nav.current.style.setProperty("--prog", (curso > 0 ? Math.min(1, Math.max(0, y / curso)) : 0).toFixed(4));
      if (doca.current) doca.current.style.setProperty("--brilho", `${(50 - 62 * Math.cos(y / 240)).toFixed(1)}%`);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); };
  }, []);
  const item = ({ id, rotulo, Icone }) => (
    <a key={id} href={`#${id}`} className={ativa === id ? "is-ativa" : ""} aria-current={ativa === id ? "true" : undefined} onClick={(e) => { e.preventDefault(); irPara(id); }}><Icone size={21} aria-hidden="true" /><span>{rotulo}</span></a>
  );
  const naDoca = SECOES.filter((s) => NA_DOCA.includes(s.id));
  return (
    <>
      <header ref={nav} className="n-nav">
        <button type="button" className="n-selo" onClick={aoSelo} aria-label="Bentô Gelatos">
          <img src="/bento-logo.webp" alt="" width="40" height="40" />
          <span className="n-selo-nome">Bentô<small>Gelatos</small></span>
        </button>
        <nav className="n-nav-links" aria-label="Seções">
          <a href="?cardapio" onClick={abrirCardapio}>Cardápio</a>
          {SECOES.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={ativa === s.id ? "is-ativa" : ""} onClick={(e) => { e.preventDefault(); irPara(s.id); }}>{s.rotulo}</a>
          ))}
        </nav>
        <div className="n-nav-acoes">
          <button type="button" className="n-busca" onClick={aoBuscar} aria-label="Buscar sabor, loja ou seção">
            <Search size={16} aria-hidden="true" /><span>Buscar</span><kbd>/</kbd>
          </button>
          <a className="n-btn n-btn-pist n-btn-seta n-nav-pedir" href={PEDIR_URL}><span className="n-btn-dentro">Pedir <Seta /></span></a>
        </div>
      </header>
      {/* No celular a navegação mora na zona do polegar: vidro dourado, com
          o reflexo andando junto com a rolagem. */}
      <nav ref={doca} className="n-doca" aria-label="Navegação principal">
        <a href="?cardapio" onClick={abrirCardapio}><BookOpen size={21} aria-hidden="true" /><span>Cardápio</span></a>
        {naDoca.slice(0, 1).map(item)}
        <button type="button" onClick={aoBuscar} className="n-doca-busca" aria-label="Buscar"><Search size={23} aria-hidden="true" /></button>
        {naDoca.slice(1).map(item)}
        <a href={PEDIR_URL} className="n-doca-pedir"><ShoppingBag size={21} aria-hidden="true" /><span>Pedir</span></a>
      </nav>
    </>
  );
}

/* ====================== HERO ====================== */
function Hero({ aoProteina }) {
  const d = DESTAQUE, n = d.nutrition;
  return (
    <section className="n-hero" aria-label="Abertura">
      <Helice className="n-helice" />
      <div className="n-hero-grade" aria-hidden="true" />
      <div className="n-hero-texto">
        <p className="n-sobre">Fábrica de gelatos do futuro · Vitória-ES</p>
        <h1 className="n-titulo">Gelato com <em>propósito</em></h1>
        <p className="n-hero-sub">Sobremesas funcionais com estética premium. Sem adição de açúcares, alto padrão nutricional.</p>
        <div className="n-hero-acoes">
          <Magnetico className="n-btn-pist n-btn-seta" href={PEDIR_URL}>Pedir agora <Seta /></Magnetico>
          <a className="n-btn n-btn-linha n-btn-seta" href="?cardapio" onClick={abrirCardapio}><span className="n-btn-dentro">Ver cardápio <Seta reta /></span></a>
          <a className="n-link" href="#sabores" onClick={(e) => { e.preventDefault(); irPara("sabores"); }}>Tabelas & sabores <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
      <figure className="n-capsula-area">
        <div className="n-capsula"><img src={fotoAlta(d) || foto(d)} alt={`Bentôlé ${d.name}`} width="619" height="1100" fetchpriority="high" /></div>
        <figcaption className="n-specs">
          <span className="n-spec n-spec-1"><b className="n-mono">{d.name}</b><i>{d.portionLabel}</i></span>
          <span className="n-spec n-spec-2"><Proteina g={n.protein} aoTocar={aoProteina} /><i>proteína</i></span>
          <span className="n-spec n-spec-3"><b>{br(n.kcal)}<small>kcal</small></b><i>por porção</i></span>
          <span className="n-spec n-spec-4"><b>{br(n.addedSugars)}<small>g</small></b><i>açúcares adicionados</i></span>
        </figcaption>
      </figure>
      <div className="n-esteira-letras" aria-hidden="true">
        <div>
          {[0, 1].map((k) => (
            <span key={k}>
              {["GELATO", "WHEY", "PISTACHE", "LEITE", "GELATO", "WHEY", "PISTACHE", "LEITE"].map((w, i) => (
                <b key={i}>{sintetizar(w).formula}<i>·</i></b>
              ))}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ====================== HISTÓRIA (pin + scrub) ====================== */
function Historia({ aoProteina, aoAbrir }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const barra = useRef(null);
  useProgresso(ref, (p) => {
    setI(Math.min(MINIS.length - 1, Math.floor(p * MINIS.length)));
    if (barra.current) barra.current.style.transform = `scaleY(${p})`;
  });
  const p = MINIS[i], n = p.nutrition, acucar = sugarClaim(p), prot = proteinClaim(p);
  return (
    <section ref={ref} className="n-historia" style={{ "--passos": MINIS.length }} aria-label="A linha Bentôlé, sabor a sabor">
      <div className="n-historia-fixa">
        <div className="n-historia-trilho" aria-hidden="true"><i ref={barra} /></div>
        <div className="n-historia-foto">
          {MINIS.map((m, k) => (
            <img key={m.id} src={fotoAlta(m) || foto(m)} alt={k === i ? `Bentôlé ${m.name}` : ""} className={k === i ? "is-ativa" : ""} loading="lazy" width="619" height="1100" />
          ))}
        </div>
        <div className="n-historia-texto">
          <p className="n-sobre">Bentôlé · {String(i + 1).padStart(2, "0")}/{String(MINIS.length).padStart(2, "0")}</p>
          <h2 className="n-historia-nome" key={p.id}>{p.name}</h2>
          <p className="n-historia-sub">{p.sub}</p>
          <dl className="n-numeros">
            <div><dt>Proteína</dt><dd><Proteina g={n.protein} aoTocar={aoProteina} /></dd></div>
            <div><dt>Energia</dt><dd>{br(n.kcal)}<small>kcal</small></dd></div>
            <div><dt>Açúcares adicionados</dt><dd>{br(n.addedSugars)}<small>g</small></dd></div>
          </dl>
          <p className="n-historia-porcao n-mono">por {p.portionLabel}{acucar ? ` · ${acucar.label}` : ""}{prot ? ` · ${prot}` : ""}</p>
          <button type="button" className="n-btn n-btn-linha n-btn-seta" onClick={() => aoAbrir(p.id)}><span className="n-btn-dentro">Abrir ficha <Seta reta /></span></button>
        </div>
      </div>
    </section>
  );
}

/* ====================== BENTO GRID ====================== */
function Bento({ aoProteina, aoAbrir }) {
  const [n, setN] = useState(EV_CONVIDADOS_INICIAL);
  const formato = EV_SUGERE(n), ev = calcEvento(n, "Mix (gelatos + picolés)", [], null, formato), fmt = EV_FMT(formato);
  const topo = maior(PRODUCTS, "protein"), leve = menor(PRODUCTS, "kcal");
  const rotulo = (sobre, nome) => <span className="n-tile-rotulo"><i className="n-sobre">{sobre}</i><b>{nome}</b><ArrowUpRight size={18} aria-hidden="true" /></span>;
  // Cada atalho é uma função (atraso de entrada) => bloco; a ordem vem de ORDEM_ATALHOS.
  const atalhos = {
    pedir: (atraso) => (
      <Revela key="pedir" as="a" className="n-tile n-tile-capa" atraso={atraso} href={PEDIR_URL}>
        {/* No celular a faixa é deitada: entra a foto sem texto, em vez do banner cortado. */}
        <picture className="n-tile-arte">
          <source media="(max-width: 720px)" srcSet="/banners/push-entrega.webp" />
          <img className="n-tile-fundo" src="/banners/cardapio.webp" alt="" loading="lazy" />
        </picture>
        <div className="n-tile-vidro">
          <p className="n-sobre">Entrega própria · retirada em loja</p>
          <h3>Peça pelo site, pague no Pix</h3>
          <span className="n-btn n-btn-pist n-btn-seta"><span className="n-btn-dentro">Pedir agora <Seta /></span></span>
        </div>
      </Revela>
    ),
    eventos: (atraso) => (
      <Revela key="eventos" as="article" className="n-tile n-tile-evento" atraso={atraso} id="eventos">
        {/* O recorte de cada foto é por formato (novo.css): o que precisa aparecer é a estrutura com a marca. */}
        <img className="n-tile-fundo" data-formato={formato} src={fmt.img} alt={fmt.alt} loading="lazy" />
        <div className="n-tile-vidro">
          <p className="n-sobre">Eventos · orçamento na hora</p>
          <h3>{brl(EV_PRECO_PESSOA)} por pessoa, em qualquer formato</h3>
          <label className="n-faixa">
            <span><b className="n-mono">{n}</b> convidados</span>
            <input type="range" min={EV_MIN} max={300} step={5} value={n} onChange={(e) => setN(+e.target.value)} aria-label="Número de convidados" />
          </label>
          <p className="n-evento-saida"><span>{ev.formatoNome}</span><b className="n-mono">{brl(ev.total)}</b></p>
          <p className="n-evento-nota">{ev.servico}. Logística calculada à parte, no orçamento.</p>
          <a className="n-btn n-btn-pist n-btn-seta" href="?evento" onClick={(e) => abrirEvento(e, n)}><span className="n-btn-dentro">Orçamento em 3 passos <Seta reta /></span></a>
        </div>
      </Revela>
    ),
    parceria: (atraso) => (
      <Revela key="parceria" as="a" className="n-tile n-tile-foto n-tile-centro n-tile-larga" atraso={atraso} href="/?parceria">
        <img className="n-tile-fundo" src="/tiles/parceria.webp" alt="" loading="lazy" />
        {rotulo("Revenda · franquia", "Seja um parceiro")}
      </Revela>
    ),
    studio: (atraso) => (
      <Revela key="studio" as="a" className="n-tile n-tile-foto" atraso={atraso} href={STUDIO_URL}>
        <img className="n-tile-fundo" src="/banners/studio.webp" alt="" loading="lazy" />
        {rotulo("Pequenas edições personalizadas", "Bentô Meu Studio")}
      </Revela>
    ),
    bytes: (atraso) => (
      <Revela key="bytes" as="a" className="n-tile n-tile-foto" atraso={atraso} href="/bytes/">
        <img className="n-tile-fundo" src="/banners/bytes.webp" alt="" loading="lazy" />
        {rotulo("Sabores em edição limitada", "BentôBytes")}
      </Revela>
    ),
    tabelas: (atraso) => (
      <Revela key="tabelas" as="article" className="n-tile n-tile-tabela" atraso={atraso}>
        <p className="n-sobre">Tabelas nutricionais</p>
        <h3>{PRODUCTS.length} produtos, cada número à mostra</h3>
        <div className="n-recordes">
          <button type="button" onClick={() => aoAbrir(topo.id)}>
            <img src={foto(topo)} alt="" loading="lazy" width="96" height="96" />
            <span><i>Mais proteína por porção</i><b>{topo.name}</b><em className="n-mono">{br(topo.nutrition.protein)} g · {topo.portionLabel}</em></span>
          </button>
          <button type="button" onClick={() => aoAbrir(leve.id)}>
            <img src={foto(leve)} alt="" loading="lazy" width="96" height="96" />
            <span><i>Menos calorias por porção</i><b>{leve.name}</b><em className="n-mono">{br(leve.nutrition.kcal)} kcal · {leve.portionLabel}</em></span>
          </button>
        </div>
        <a className="n-link" href="#sabores" onClick={(e) => { e.preventDefault(); irPara("sabores"); }}>Explorar todos <ArrowRight size={16} aria-hidden="true" /></a>
      </Revela>
    ),
    proteina: (atraso) => (
      <Revela key="proteina" as="article" className="n-tile n-tile-escuro" atraso={atraso}>
        <p className="n-sobre">Proteína, em escala de fábrica</p>
        <p className="n-tile-grande"><Proteina g={DESTAQUE.nutrition.protein} aoTocar={aoProteina} /></p>
        <p className="n-tile-nota">de proteína em um Bentôlé {DESTAQUE.name} · {DESTAQUE.portionLabel}. Toque no número.</p>
        <Cadeia texto="WHEY" escura pequena />
      </Revela>
    ),
    cardapio: (atraso) => (
      <Revela key="cardapio" as="a" className="n-tile n-tile-capa n-tile-capa-larga" atraso={atraso} href="?cardapio" onClick={abrirCardapio}>
        <span className="n-tile-trio" aria-hidden="true">
          <img src="/portfolio/heros/framboesa-duo.jpg" alt="" loading="lazy" />
          <img src="/novo/sabores/doce-de-leite.jpg" alt="" loading="lazy" />
          <img src="/cardapio/acai-banana.jpg" alt="" loading="lazy" />
        </span>
        <div className="n-tile-vidro">
          <p className="n-sobre">Bentôlé · gelatos · shakes · cafeteria</p>
          <h3>O cardápio do pedido, com os preços de lá</h3>
          <span className="n-btn n-btn-pist n-btn-seta"><span className="n-btn-dentro">Ver cardápio e pedir <Seta reta /></span></span>
        </div>
      </Revela>
    ),
  };
  return (
    <section className="n-secao n-clara" aria-labelledby="n-bento-t">
      <Revela className="n-cabeca">
        <p className="n-sobre">Comece por aqui</p>
        <h2 id="n-bento-t" className="n-h2">Uma caixa <em>bentô</em> de tudo o que a Bentô faz</h2>
      </Revela>
      <div className="n-bento">{ORDEM_ATALHOS.map((id, k) => atalhos[id](k * 70))}</div>
    </section>
  );
}

/* ====================== EXPLORADOR DE SABORES ====================== */
const ORDENS = [
  { id: "padrao", rotulo: "Ordem do cardápio", fn: null },
  { id: "prot", rotulo: "Mais proteína", fn: (a, b) => b.nutrition.protein - a.nutrition.protein },
  { id: "kcal", rotulo: "Menos calorias", fn: (a, b) => a.nutrition.kcal - b.nutrition.kcal },
];
function Explorador({ aoAbrir }) {
  const [grupo, setGrupo] = useState("mini");
  const [ordem, setOrdem] = useState("padrao");
  const [semLactose, setSemLactose] = useState(false);
  const [semGluten, setSemGluten] = useState(false);
  const itens = useMemo(() => {
    let l = GRUPOS.find((g) => g.id === grupo).itens;
    if (semLactose) l = l.filter((p) => !p.flags.lactose);
    if (semGluten) l = l.filter((p) => !p.flags.gluten);
    const o = ORDENS.find((x) => x.id === ordem).fn;
    return o ? [...l].sort(o) : l;
  }, [grupo, ordem, semLactose, semGluten]);
  return (
    <section id="sabores" className="n-secao n-clara n-explorador" aria-labelledby="n-sab-t">
      <Revela className="n-cabeca">
        <p className="n-sobre">Tabelas & sabores</p>
        <h2 id="n-sab-t" className="n-h2">Escolha pelo sabor. <em>Decida pelo número.</em></h2>
        <button type="button" className="n-btn n-btn-linha-clara n-btn-seta n-quiz-chama" onClick={abrirQuiz}><span className="n-btn-dentro">Qual é o meu sabor? <Seta reta /></span></button>
      </Revela>
      <div className="n-filtros">
        <div className="n-abas" role="tablist" aria-label="Linha">
          {GRUPOS.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={grupo === g.id} className={grupo === g.id ? "is-ativa" : ""} onClick={() => setGrupo(g.id)}>
              {g.rotulo}<small className="n-mono">{g.itens.length}</small>
            </button>
          ))}
        </div>
        <div className="n-chips">
          <button type="button" aria-pressed={semLactose} className={"n-chip" + (semLactose ? " is-ativa" : "")} onClick={() => setSemLactose((v) => !v)}>{semLactose && <Check size={14} aria-hidden="true" />}Zero Lactose</button>
          <button type="button" aria-pressed={semGluten} className={"n-chip" + (semGluten ? " is-ativa" : "")} onClick={() => setSemGluten((v) => !v)}>{semGluten && <Check size={14} aria-hidden="true" />}Não Contém Glúten</button>
          <label className="n-ordem"><span className="n-so-leitor">Ordenar</span>
            <select value={ordem} onChange={(e) => setOrdem(e.target.value)}>{ORDENS.map((o) => <option key={o.id} value={o.id}>{o.rotulo}</option>)}</select>
          </label>
        </div>
      </div>
      <p className="n-contagem n-mono" aria-live="polite">{itens.length} {itens.length === 1 ? "produto" : "produtos"}</p>
      {itens.length === 0 ? <p className="n-vazio">Nenhum produto com esses dois filtros nesta linha. Tire um filtro ou troque a linha.</p> : (
        <ul className="n-grade">
          {itens.map((p) => { const alta = fotoAlta(p); return (
            <li key={p.id}>
              <button type="button" className="n-cartao" onClick={() => aoAbrir(p.id)}>
                {/* Picolé inteiro no quadrado: a foto em pé cabe por dentro e a mesma foto, desfocada, completa as laterais. */}
                <span className={"n-cartao-foto" + (alta ? " is-alta" : "")} style={alta ? { "--fundo": `url(${alta})` } : undefined}><img src={alta || foto(p)} alt="" loading="lazy" width="360" height="360" /></span>
                <span className="n-cartao-nome">{p.name}</span>
                <span className="n-cartao-sub">{p.sub}</span>
                <span className="n-cartao-num n-mono"><b>{br(p.nutrition.protein)} g</b> prot.<i /><b>{br(p.nutrition.kcal)}</b> kcal<i />{p.portionLabel.split(" (")[0]}</span>
              </button>
            </li>
          ); })}
        </ul>
      )}
    </section>
  );
}

/* ====================== FICHA (folha lateral / de baixo) ====================== */
function Ficha({ id, lista, aoFechar, aoTrocar, aoProteina, aoLinha }) {
  const p = PRODUCTS.find((x) => x.id === id);
  const ref = useRef(null);
  useModal(aoFechar); usePrendeFoco(ref);
  useEffect(() => { if (ref.current) ref.current.focus(); }, []);
  const pos = lista.indexOf(id);
  const vizinho = useCallback((d) => { if (pos >= 0 && lista.length > 1) aoTrocar(lista[(pos + d + lista.length) % lista.length]); }, [pos, lista, aoTrocar]);
  useEffect(() => {
    const h = (e) => { if (e.key === "ArrowRight") vizinho(1); if (e.key === "ArrowLeft") vizinho(-1); };
    document.addEventListener("keydown", h); return () => document.removeEventListener("keydown", h);
  }, [vizinho]);
  if (!p) return null;
  const n = p.nutrition, acucar = sugarClaim(p), prot = proteinClaim(p), alerg = ALLERGENS[p.id];
  return (
    <div className="n-fundo" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={ref} className="n-ficha" role="dialog" aria-modal="true" aria-label={`Ficha de ${p.name}`} tabIndex={-1}>
        <div className="n-ficha-topo">
          <button type="button" className="n-icone" onClick={() => vizinho(-1)} aria-label="Sabor anterior"><ChevronLeft size={20} aria-hidden="true" /></button>
          <span className="n-mono">{String(pos + 1).padStart(2, "0")} / {String(lista.length).padStart(2, "0")}</span>
          <button type="button" className="n-icone" onClick={() => vizinho(1)} aria-label="Próximo sabor"><ChevronRight size={20} aria-hidden="true" /></button>
          <button type="button" className="n-icone n-ficha-x" onClick={aoFechar} aria-label="Fechar"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="n-ficha-corpo" key={p.id}>
          <img className={"n-ficha-foto" + (fotoAlta(p) ? " is-alta" : "")} src={fotoAlta(p) || foto(p)} alt={p.name} width="720" height="720" />
          <p className="n-sobre">{p.category === "gelato" ? "Gelato" : "Bentôlé"} · {p.portionLabel}</p>
          <h2 className="n-ficha-nome">{p.name}</h2>
          <p className="n-ficha-desc">{p.description}</p>
          <div className="n-selos">
            {acucar && <span className="n-selo-ok">{acucar.label}</span>}
            {prot && <span className="n-selo-ok">{prot}</span>}
            <span className={p.flags.gluten ? "n-selo-aviso" : "n-selo-ok"}>{p.flags.gluten ? "Contém Glúten" : "Não Contém Glúten"}</span>
            {!p.flags.lactose && <span className="n-selo-ok">Zero Lactose</span>}
          </div>
          <div className="n-trio">
            <div><Proteina g={n.protein} aoTocar={aoProteina} /><i>proteína</i></div>
            <div><b>{br(n.kcal)}<small>kcal</small></b><i>energia</i></div>
            <div><b>{br(n.addedSugars)}<small>g</small></b><i>açúcares adicionados</i></div>
          </div>
          <table className="n-tabela">
            <caption>Informação nutricional · porção de {p.portionLabel}</caption>
            <tbody>
              {TABELA.map(([rotulo, campo, un]) => (
                <tr key={campo}><th scope="row">{rotulo}</th><td className="n-mono">{br(n[campo])} {un}</td></tr>
              ))}
            </tbody>
          </table>
          {acucar && acucar.note && <p className="n-ficha-nota">{acucar.note}</p>}
          {p.hasPolyols && <p className="n-ficha-nota">{AVISO_POLIOL}</p>}
          {alerg && alerg.length > 0 && <p className="n-ficha-alergia"><b>Contém:</b> {alerg.join(", ")}.</p>}
          <p className="n-ficha-nota">Alérgicos, “pode conter” e lista de ingredientes completa estão na <a href="/?tabelas">ficha oficial</a>. Em caso de alergia, <a href={zap(`Olá! Tenho uma alergia e quero confirmar o sabor ${p.name}.`)}>confirme com a equipe</a>.</p>
          <div className="n-ficha-peptideo">
            <span className="n-mono">{p.name.split(" ")[0]} como peptídeo</span>
            <Cadeia texto={p.name.split(" ")[0]} pequena />
          </div>
        </div>
        <div className="n-ficha-pe">
          {p.ingredients && <button type="button" className="n-btn n-btn-linha-clara" onClick={() => aoLinha(p.id)}><span className="n-btn-dentro"><Factory size={16} aria-hidden="true" /> Ver na fábrica</span></button>}
          <a className="n-btn n-btn-escuro n-btn-seta" href={PEDIR_URL}><span className="n-btn-dentro">Pedir <Seta /></span></a>
        </div>
      </div>
    </div>
  );
}

/* ====================== FÁBRICA (esteira horizontal comandada pela rolagem) ====================== */
function Fabrica({ idLinha, aoTrocarLinha, aoSintetizar, aoProteina }) {
  const p = PRODUCTS.find((x) => x.id === idLinha) || LINHA_PADRAO;
  const ings = useMemo(() => orderIngredients(p.ingredients || []), [p]);
  const ref = useRef(null), trilho = useRef(null), janela = useRef(null), luz = useRef(null);
  useProgresso(ref, (prog) => {
    const t = trilho.current, j = janela.current; if (!t || !j) return;
    const sobra = Math.max(0, t.scrollWidth - j.clientWidth);
    t.style.transform = `translate3d(${-sobra * prog}px,0,0)`;
    if (luz.current) luz.current.style.transform = `scaleX(${prog})`;
  });
  const n = p.nutrition, acucar = sugarClaim(p), prot = proteinClaim(p);
  const opcoes = useMemo(() => [...GELATOS].sort((a, b) => b.nutrition.protein - a.nutrition.protein).slice(0, 5), []);
  return (
    <section id="fabrica" className="n-fabrica" aria-labelledby="n-fab-t">
      <div className="n-secao n-fabrica-cabeca">
        <Revela className="n-cabeca">
          <p className="n-sobre">Linha de montagem</p>
          <h2 id="n-fab-t" className="n-h2">A receita inteira, <em>estação por estação</em></h2>
          <p className="n-lead">Nada de caixa-preta: role para acompanhar cada ingrediente entrando na linha, na ordem do rótulo, até sair a tabela nutricional.</p>
        </Revela>
        <div className="n-chips n-chips-escuro" role="group" aria-label="Sabor na linha">
          {(opcoes.some((o) => o.id === p.id) ? opcoes : [p, ...opcoes.slice(0, 4)]).map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === p.id} className={"n-chip" + (o.id === p.id ? " is-ativa" : "")} onClick={() => aoTrocarLinha(o.id)}>{o.name}</button>
          ))}
        </div>
      </div>
      <div ref={ref} className="n-esteira" style={{ "--estacoes": ings.length + 2 }}>
        <div ref={janela} className="n-esteira-fixa">
          <div className="n-esteira-luz" aria-hidden="true"><i ref={luz} /></div>
          <ol ref={trilho} className="n-trilho">
            <li className="n-estacao n-estacao-abre">
              <img src={foto(p)} alt={p.name} loading="lazy" width="360" height="360" />
              <p className="n-sobre">Em produção</p>
              <h3>{p.name}</h3>
              <p>{p.sub}</p>
            </li>
            {ings.map((ing, k) => (
              <li key={k} className="n-estacao">
                <span className="n-estacao-n n-mono">Estação {String(k + 1).padStart(2, "0")}</span>
                <h3>{ing.name}</h3>
                {ing.note && <p>{ing.note}</p>}
                {/whey|prote[ií]na/i.test(ing.name) && <Cadeia texto="WHEY" escura pequena />}
              </li>
            ))}
            <li className="n-estacao n-estacao-saida">
              <span className="n-estacao-n n-mono">Saída · {p.portionLabel}</span>
              <dl className="n-numeros">
                <div><dt>Proteína</dt><dd><Proteina g={n.protein} aoTocar={aoProteina} /></dd></div>
                <div><dt>Energia</dt><dd>{br(n.kcal)}<small>kcal</small></dd></div>
                <div><dt>Açúcares adicionados</dt><dd>{br(n.addedSugars)}<small>g</small></dd></div>
              </dl>
              <p className="n-mono">{[acucar && acucar.label, prot].filter(Boolean).join(" · ")}</p>
            </li>
          </ol>
        </div>
      </div>
      <div className="n-secao n-fabrica-lab">
        <Revela><Sintetizador aoSintetizar={aoSintetizar} /></Revela>
        <Revela className="n-lab-texto" atraso={90}>
          <p className="n-sobre">Bancada</p>
          <h3 className="n-h3">Proteína é uma palavra comprida, escrita com vinte letras</h3>
          <p>Cada conta é um aminoácido; cada traço, uma ligação peptídica. Proteína hidrolisada, como o whey que entra na linha, é essa cadeia cortada em pedaços menores: os peptídeos.</p>
          <p className="n-lab-dica">Há segredos espalhados pela fábrica. O rodapé conta quantos você achou.</p>
        </Revela>
      </div>
    </section>
  );
}

/* ====================== LOJAS ====================== */
function Lojas() {
  const [agora, setAgora] = useState(() => lojasAgora(null));
  useEffect(() => { const t = setInterval(() => setAgora(lojasAgora(null)), 60000); return () => clearInterval(t); }, []);
  return (
    <section id="lojas" className="n-secao n-clara" aria-labelledby="n-loj-t">
      <Revela className="n-cabeca">
        <p className="n-sobre">Nossas lojas · Vitória-ES</p>
        <h2 id="n-loj-t" className="n-h2">Venha nos <em>visitar</em></h2>
      </Revela>
      <div className="n-lojas">
        <Revela className="n-loja-foto"><img src="/lojas/praia-do-canto.jpg" alt="Loja Bentô da Praia do Canto" loading="lazy" /></Revela>
        {LOJAS.map((l, k) => {
          const e = agora.find((x) => x.id === l.id);
          return (
            <Revela as="article" key={l.id} className="n-loja" atraso={80 + k * 80}>
              <p className={"n-estado" + (e.aberta ? " is-aberta" : "")}><i aria-hidden="true" />{e.aberta ? `Aberta agora · fecha às ${e.fecha_as}` : e.abre ? `Fechada · abre ${e.abre}` : "Fechada"}</p>
              <h3>{l.nome}</h3>
              <p className="n-loja-end">{l.endereco}</p>
              <dl className="n-horas">{l.resumo.map(([d, h]) => <div key={d}><dt>{d}</dt><dd className="n-mono">{h}</dd></div>)}</dl>
              <div className="n-loja-acoes">
                <a className="n-btn n-btn-escuro" href={l.maps} target="_blank" rel="noreferrer"><span className="n-btn-dentro"><MapPin size={16} aria-hidden="true" /> Como chegar</span></a>
                <a className="n-btn n-btn-linha-clara" href={`https://wa.me/${l.zap}`} target="_blank" rel="noreferrer"><span className="n-btn-dentro"><MessageCircle size={16} aria-hidden="true" /> {l.zapLabel}</span></a>
              </div>
            </Revela>
          );
        })}
      </div>
    </section>
  );
}

/* ====================== RODAPÉ ====================== */
function Rodape({ achados, prototipo }) {
  const [dicas, setDicas] = useState(false);
  return (
    <footer className="n-rodape">
      <div className="n-secao">
        <div className="n-rodape-topo">
          <div className="n-segredos">
            <p className="n-sobre">Segredos da fábrica</p>
            <p className="n-segredos-conta"><b className="n-mono">{achados.length}/{SEGREDOS.length}</b>
              <span aria-hidden="true">{SEGREDOS.map((s) => <i key={s.id} className={achados.includes(s.id) ? "is-achado" : ""} />)}</span>
            </p>
            <button type="button" className="n-link" aria-expanded={dicas} onClick={() => setDicas((v) => !v)}>{dicas ? "Esconder dicas" : "Quero dicas"}</button>
            {dicas && <ul className="n-dicas">{SEGREDOS.map((s) => <li key={s.id} className={achados.includes(s.id) ? "is-achado" : ""}>{s.dica}</li>)}</ul>}
          </div>
          <nav className="n-rodape-links" aria-label="Rodapé">
            <a href={PEDIR_URL}>Pedir</a><a href="?cardapio" onClick={abrirCardapio}>Cardápio</a><a href="/?tabelas">Tabelas nutricionais</a><a href="/?eventos">Eventos</a>
            <a href="/sorvete-proteico-vitoria">Sorvete proteico em Vitória</a>
            <a href="/?parceria">Seja Bentô</a><a href="/?vagas">Trabalhe conosco</a><a href="/?privacidade">Privacidade</a><a href="/?termos">Termos</a>
            <a href="/?classico">Site anterior</a>
            {prototipo && <a href="?painel">Telas internas (protótipo)</a>}
          </nav>
        </div>
        <div className="n-marca">
          <img src="/marca/selo-bento-gelatos.webp" alt="Bentô Gelatos. Indulgência sem comprometer o que entra no corpo." width="220" height="220" loading="lazy" />
          <p>Mais que gelato, <em>um estilo de vida.</em></p>
        </div>
        <p className="n-legal">© 2026 ABB Gelateria Ltda — Bentô Gelatos · CNPJ 61.590.463/0001-45{prototipo ? " · Protótipo de repaginação, fora de produção." : ""}</p>
      </div>
    </footer>
  );
}

/* ====================== PALETA DE COMANDOS ====================== */
function Paleta({ aoFechar, aoAbrirSabor, aoSintese }) {
  const ref = useRef(null), campo = useRef(null);
  const [q, setQ] = useState(""), [sel, setSel] = useState(0);
  useModal(aoFechar); usePrendeFoco(ref);
  useEffect(() => { if (campo.current) campo.current.focus(); }, []);
  const itens = useMemo(() => {
    const k = semAcento(q.trim());
    const bate = (...t) => !k || t.some((x) => semAcento(x).includes(k));
    const l = [];
    for (const s of SECOES) if (bate(s.rotulo, ...(s.termos || []))) l.push({ tipo: "Seção", titulo: s.titulo || s.rotulo, Icone: s.Icone, fn: () => irPara(s.id) });
    if (bate("quiz", "qual sabor", "meu sabor", "indicar", "sugestão", "não sei")) l.push({ tipo: "Ação", titulo: "Qual é o meu sabor? Quiz de 3 perguntas", Icone: IceCream, fn: () => abrirQuiz() });
    if (bate("cardápio", "menu", "preço", "valor", "shake", "café", "bebida")) l.push({ tipo: "Ação", titulo: "Ver cardápio e preços", Icone: BookOpen, fn: () => abrirCardapio() });
    if (bate("pedir", "entrega", "retirada", "comprar")) l.push({ tipo: "Ação", titulo: "Pedir agora", Icone: ShoppingBag, fn: () => { window.location.href = PEDIR_URL; } });
    if (bate("evento", "orçamento", "festa", "casamento")) l.push({ tipo: "Ação", titulo: "Orçamento de evento em 3 passos", Icone: PartyPopper, fn: () => abrirEvento() });
    if (bate("whatsapp", "falar", "contato", "equipe")) l.push({ tipo: "Ação", titulo: "Falar com a equipe no WhatsApp", Icone: MessageCircle, fn: () => { window.location.href = `https://wa.me/${ZAP}`; } });
    for (const lj of LOJAS) if (bate(lj.nome, lj.endereco, "loja")) l.push({ tipo: "Loja", titulo: lj.nome, sub: lj.bairro, Icone: MapPin, fn: () => irPara("lojas") });
    // Quem casa pelo nome vem antes de quem casa só pela descrição.
    const noNome = (p) => (k && semAcento(p.name).includes(k) ? 0 : 1);
    const sabores = PRODUCTS.filter((p) => bate(p.name, p.sub)).sort((x, y) => noNome(x) - noNome(y)).slice(0, k ? 12 : 5);
    for (const p of sabores) l.push({ tipo: p.category === "gelato" ? "Gelato" : "Bentôlé", titulo: p.name, sub: `${br(p.nutrition.protein)} g prot. · ${br(p.nutrition.kcal)} kcal · ${p.portionLabel}`, img: foto(p), fn: () => aoAbrirSabor(p.id) });
    if (k && sintetizar(q).n > 0) l.push({ tipo: "Laboratório", titulo: `Sintetizar “${q.trim()}” como peptídeo`, sub: sintetizar(q).formula, Icone: FlaskConical, fn: () => aoSintese(q.trim()) });
    return l;
  }, [q, aoAbrirSabor, aoSintese]);
  useEffect(() => { setSel(0); }, [q]);
  const escolher = (it) => { aoFechar(); setTimeout(it.fn, 0); };
  const tecla = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(itens.length - 1, s + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    if (e.key === "Enter" && itens[sel]) { e.preventDefault(); escolher(itens[sel]); }
  };
  useEffect(() => { const el = ref.current && ref.current.querySelector(".is-sel"); if (el) el.scrollIntoView({ block: "nearest" }); }, [sel]);
  return (
    <div className="n-fundo n-fundo-topo" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={ref} className="n-paleta" role="dialog" aria-modal="true" aria-label="Buscar">
        <div className="n-paleta-campo">
          <Search size={20} aria-hidden="true" />
          <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={tecla} placeholder="Buscar sabor, loja, evento…" aria-label="Buscar" autoComplete="off" spellCheck="false"
            role="combobox" aria-expanded="true" aria-controls="n-paleta-lista" aria-activedescendant={itens[sel] ? `n-op-${sel}` : undefined} />
          <button type="button" className="n-icone" onClick={aoFechar} aria-label="Fechar busca"><X size={20} aria-hidden="true" /></button>
        </div>
        <ul id="n-paleta-lista" className="n-paleta-lista" role="listbox">
          {itens.length === 0 && <li className="n-paleta-vazio">Nada com “{q}”. Tente o nome de um sabor.</li>}
          {itens.map((it, k) => (
            <li key={k} id={`n-op-${k}`} role="option" aria-selected={k === sel} className={k === sel ? "is-sel" : ""} onMouseMove={() => setSel(k)} onClick={() => escolher(it)}>
              {it.img ? <img src={it.img} alt="" width="40" height="40" loading="lazy" /> : <span className="n-paleta-ic"><it.Icone size={18} aria-hidden="true" /></span>}
              <span className="n-paleta-txt"><b>{it.titulo}</b>{it.sub && <i className="n-mono">{it.sub}</i>}</span>
              <em className="n-mono">{it.tipo}</em>
            </li>
          ))}
        </ul>
        <p className="n-paleta-pe n-mono"><span><kbd>↑</kbd><kbd>↓</kbd> navegar</span><span><kbd><CornerDownLeft size={12} aria-hidden="true" /></kbd> abrir</span><span><kbd>esc</kbd> fechar</span></p>
      </div>
    </div>
  );
}

/* ====================== PÁGINA ====================== */
export default function Novo({ prototipo = false }) {
  // As telas internas de exemplo só existem na entrada de protótipo (/novo.html).
  const painel = useMemo(() => { try { return prototipo && new URLSearchParams(window.location.search).has("painel"); } catch { return false; } }, [prototipo]);
  const [busca, setBusca] = useState(false);
  const [cardapio, setCardapio] = useState(() => { try { const u = new URL(window.location.href); return u.searchParams.has("cardapio") || u.hash === "#cardapio"; } catch { return false; } });
  useEffect(() => { const h = () => setCardapio(true); window.addEventListener("novo:cardapio", h); return () => window.removeEventListener("novo:cardapio", h); }, []);
  const [quiz, setQuiz] = useState(false);
  const [evento, setEvento] = useState(() => { try { return new URLSearchParams(window.location.search).has("evento") ? {} : null; } catch { return null; } });
  useEffect(() => { const h = (e) => setEvento({ n: e.detail }); window.addEventListener("novo:evento", h); return () => window.removeEventListener("novo:evento", h); }, []);
  useEffect(() => { const h = () => setQuiz(true); window.addEventListener("novo:quiz", h); return () => window.removeEventListener("novo:quiz", h); }, []);
  const [ficha, setFicha] = useState(null);
  const [linha, setLinha] = useState(LINHA_PADRAO.id);
  const [ativa, setAtiva] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [chuva, setChuva] = useState(null);
  const [planta, setPlanta] = useState(false);
  const [achados, achar] = useSegredos();
  const toques = useRef({ n: 0, t: 0 });

  const avisar = useCallback((titulo, texto, cadeia) => setAviso({ titulo, texto, cadeia, k: Date.now() }), []);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(null), 9000); return () => clearTimeout(t); }, [aviso]);

  const palavra = useCallback((w) => {
    const p = sintetizar(w);
    if (w === "whey") { achar("whey"); setChuva({ letras: "WHEY", dourada: false }); avisar("W-H-E-Y é um tetrapeptídeo de verdade", `${p.residuos.map((r) => r.nome).join(" · ")}. Três ligações peptídicas, três águas liberadas.`, "WHEY"); }
    if (w === "gelato") { achar("gelato"); setChuva({ letras: "GELATO", dourada: false }); avisar("G-E-L-A-T-O também é um peptídeo", `${p.formula}. O “O” final é a pirrolisina, o raro 22º aminoácido.`, "GELATO"); }
  }, [achar, avisar]);
  useTeclasSecretas(useMemo(() => ["whey", "gelato"], []), palavra, () => {
    achar("konami"); setChuva({ letras: "LIVKMFTWH", dourada: true });
    avisar("Turno extra na fábrica", "Chuva dos nove aminoácidos essenciais: os que o corpo não fabrica e precisam vir da comida.", "LIVKMFTWH");
  });

  const aoProteina = useCallback((g) => {
    const r = residuosEm(g); if (!r) return;
    achar("proteina");
    avisar(`${br(g)} g de proteína ≈ ${br(r.mantissa)} × 10^${r.exp} aminoácidos`, `Conta: ${br(g)} g ÷ ${DA_POR_RESIDUO} Da (massa média de um resíduo) × 6,022 × 10²³. Ordem de grandeza, não medida de laboratório.`, null);
  }, [achar, avisar]);

  const aoSintetizar = useCallback((texto, p) => {
    if (p.n > 0) achar("sintese");
    const w = semAcento(texto).trim();
    if (w === "whey" || w === "gelato") palavra(w);
  }, [achar, palavra]);

  const aoSelo = () => {
    const agora = Date.now(), t = toques.current;
    t.n = agora - t.t < 600 ? t.n + 1 : 1; t.t = agora;
    if (t.n >= 5) { t.n = 0; achar("planta"); setPlanta((v) => !v); avisar("Modo planta baixa", "A grade de construção da página fica à mostra. Cinco toques no selo desligam.", null); }
    else if (t.n === 1) window.scrollTo({ top: 0, behavior: reduzMovimento() ? "auto" : "smooth" });
  };

  // "/" ou ⌘K / Ctrl+K abre a busca de qualquer lugar.
  useEffect(() => {
    const h = (e) => {
      const t = e.target, digitando = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !digitando)) { e.preventDefault(); setBusca(true); }
    };
    document.addEventListener("keydown", h); return () => document.removeEventListener("keydown", h);
  }, []);

  // Seção ativa na navegação.
  useEffect(() => {
    if (painel || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setAtiva(e.target.id); }, { rootMargin: "-45% 0px -50% 0px" });
    for (const s of SECOES) { const el = document.getElementById(s.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [painel]);

  useEffect(() => {
    try {
      console.log("%cG–E–L–A–T–O  ·  Gly–Glu–Leu–Ala–Thr–Pyl", "font:600 13px monospace;color:#7C8C66");
      console.log("%cVocê abriu o console: é do time da fábrica. Digite whey na página.", "color:#5E6353");
    } catch { /* */ }
  }, []);

  const listaFicha = useMemo(() => {
    if (!ficha) return [];
    const g = GRUPOS.slice(1).find((x) => x.itens.some((p) => p.id === ficha));
    return (g ? g.itens : PRODUCTS).map((p) => p.id);
  }, [ficha]);

  if (painel) return <Painel />;

  const blocos = {
    atalhos: <Bento key="atalhos" aoProteina={aoProteina} aoAbrir={setFicha} />,
    sabores: <Explorador key="sabores" aoAbrir={setFicha} />,
    bentole: <Historia key="bentole" aoProteina={aoProteina} aoAbrir={setFicha} />,
    fabrica: <Fabrica key="fabrica" idLinha={linha} aoTrocarLinha={setLinha} aoSintetizar={aoSintetizar} aoProteina={aoProteina} />,
    shakes: <Shakes key="shakes" />,
    lojas: <Lojas key="lojas" />,
    reservas: <Reservas key="reservas" />,
    wellpro: <WellPro key="wellpro" />,
  };

  return (
    <div className={"n-raiz" + (planta ? " is-planta" : "")}>
      <a className="n-pular" href="#sabores">Pular para os sabores</a>
      <Navegacao ativa={ativa} aoBuscar={() => setBusca(true)} aoSelo={aoSelo} />
      <main>
        <Hero aoProteina={aoProteina} />
        {ORDEM_PAGINA.map((id) => blocos[id])}
      </main>
      <Rodape achados={achados} prototipo={prototipo} />
      {ficha && <Ficha id={ficha} lista={listaFicha} aoFechar={() => setFicha(null)} aoTrocar={setFicha} aoProteina={aoProteina}
        aoLinha={(id) => { setFicha(null); setLinha(id); setTimeout(() => irPara("fabrica"), 60); }} />}
      {busca && <Paleta aoFechar={() => setBusca(false)} aoAbrirSabor={setFicha}
        aoSintese={(w) => { const p = sintetizar(w); achar("sintese"); avisar(`“${w}” como peptídeo`, `${p.formula} · ${p.tipo}, ${p.ligacoes} ${p.ligacoes === 1 ? "ligação peptídica" : "ligações peptídicas"}.`, w); const k = semAcento(w); if (k === "whey" || k === "gelato") palavra(k); }} />}
      {cardapio && <Cardapio aoFechar={() => setCardapio(false)} />}
      {evento && <Evento aoFechar={() => setEvento(null)} convidadosInicial={evento.n} />}
      {quiz && <Quiz aoFechar={() => setQuiz(false)} fotoDe={foto} aoFicha={(id) => { setQuiz(false); setFicha(id); }} />}
      {chuva && <Chuva letras={chuva.letras} dourada={chuva.dourada} aoFim={() => setChuva(null)} />}
      <div className="n-aviso-area" aria-live="polite">
        {aviso && (
          <div className="n-aviso" key={aviso.k}>
            <div><b>{aviso.titulo}</b><p>{aviso.texto}</p>{aviso.cadeia && <Cadeia texto={aviso.cadeia} escura pequena />}</div>
            <button type="button" className="n-icone" onClick={() => setAviso(null)} aria-label="Fechar aviso"><X size={18} aria-hidden="true" /></button>
          </div>
        )}
      </div>
      {planta && <div className="n-planta" aria-hidden="true"><span className="n-mono">PLANTA BAIXA · grade de 12 colunas · 5 toques no selo para sair</span></div>}
      {prototipo && <a className="n-atalho-painel" href="?painel"><LayoutDashboard size={16} aria-hidden="true" /><span>Telas internas</span></a>}
    </div>
  );
}
