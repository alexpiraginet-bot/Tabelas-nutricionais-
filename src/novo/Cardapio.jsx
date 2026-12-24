/* ============================================================================
   Cardápio do site novo = o cardápio do PEDIDO ONLINE, com o pedido dentro.

   Por que existe: no site antigo, "cardápio" abria uma lista genérica, sem
   caminho para comprar, e com preço que já não batia com o do pedido. Quem
   queria pedir se perdia ali. Aqui a lista é a do totem (itens, sabores e
   preços que estão à venda) e o botão de pedir fica preso no rodapé da folha,
   à vista o tempo todo.

   De onde vem cada coisa:
   · itens, sabores e preços: /api/cardapio (lido do totem); sem resposta, a
     cópia conferida em cardapio-oficial.json. Nada digitado neste arquivo;
   · "dá para pedir agora?": /api/delivery/estado do totem, via pedidoAgora.
     Sem resposta, a tela não afirma nada e o botão só leva ao pedido.
   ========================================================================== */
import { useEffect, useMemo, useRef, useState } from "react";
import { X, ArrowUpRight } from "lucide-react";
import { PEDIR_URL } from "../ia/catalogo.js";
import { ENTREGA_ESTADO_URL, tk, useModal, usePrendeFoco } from "../shared.jsx";
import { fotoOficial } from "../../lib/cardapio-oficial.js";
import { pedidoAgora, linhaLoja } from "./pedido-agora.js";
import { NATAL, temNatal } from "./natal.js";
import COPIA from "./cardapio-oficial.json";

const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = (centavos) => REAIS.format(centavos / 100);
const QUANDO = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const FOTO_DA_COPIA = new Map(COPIA.categorias.flatMap((c) => c.itens.map((i) => [i.id, i.foto])));
const semMovimento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

/* O cadastro do totem mistura CAIXA ALTA e normal ("SHAKES PROTEICOS", "BENTÔLÉ
MEGA"). Só a caixa muda na tela: palavra de 4 letras ou mais toda em maiúsculas. */
const caixa = (t) => t.replace(/\p{Lu}{4,}/gu, (p) => p[0] + p.slice(1).toLowerCase());

/* Resposta de /api/cardapio só vale se tiver a forma certa; senão fica a cópia. */
function valido(d) {
  return !!d && d.ok === true && Array.isArray(d.categorias) && d.categorias.length > 0
    && d.categorias.every((c) => c && typeof c.id === "string" && Array.isArray(c.itens) && c.itens.length > 0
      && c.itens.every((i) => i && typeof i.nome === "string" && Number.isInteger(i.centavos) && i.centavos > 0));
}

/* `ligado`: quem mora no meio da página (Shakes.jsx) só consulta ao chegar perto. */
export function useCardapio(ligado = true) {
  const [dados, setDados] = useState(COPIA);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    fetch("/api/cardapio", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null))
      .then((d) => { if (vivo && valido(d)) setDados(d); })
      .catch(() => { /* fica a cópia conferida */ });
    return () => { vivo = false; };
  }, [ligado]);
  return dados;
}

function usePedidoAgora() {
  const [estado, setEstado] = useState(null);
  const [, bater] = useState(0);
  useEffect(() => {
    let vivo = true;
    const ler = () => fetch(ENTREGA_ESTADO_URL, { mode: "cors" })
      .then((r) => (r.ok ? r.json() : null)).then((e) => { if (vivo) setEstado(e); }).catch(() => { if (vivo) setEstado(null); });
    ler();
    const t = setInterval(() => { ler(); bater((n) => n + 1); }, 60000);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  return pedidoAgora(estado);
}

function Foto({ item }) {
  const [falhou, setFalhou] = useState(false);
  const src = item.foto || FOTO_DA_COPIA.get(item.id) || fotoOficial(item.imagem, 256);
  if (!src || falhou) return <span className="n-menu-foto is-vazia" aria-hidden="true"><img src="/bento-logo.webp" alt="" width="34" height="34" loading="lazy" /></span>;
  return <span className="n-menu-foto"><img src={src} alt="" width="88" height="88" loading="lazy" decoding="async" onError={() => setFalhou(true)} /></span>;
}

/* Dez sabores numa linha só empurram o preço para fora da tela do celular:
   com mais de quatro, a linha abre e fecha no toque. */
function Sabores({ lista }) {
  const [aberto, setAberto] = useState(false);
  if (lista.length <= 4) return <p className="n-menu-sabores"><span>Sabores</span> {lista.join(", ")}</p>;
  return (
    <button type="button" className="n-menu-sabores" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
      <span>{lista.length} sabores</span> {aberto ? lista.join(", ") : `${lista.slice(0, 3).join(", ")} `}<em>{aberto ? " mostrar menos" : `e mais ${lista.length - 3}`}</em>
    </button>
  );
}

export default function Cardapio({ aoFechar }) {
  const ref = useRef(null), corpo = useRef(null);
  const dados = useCardapio();
  const pedido = usePedidoAgora();
  const [ativa, setAtiva] = useState(dados.categorias[0].id);
  useModal(aoFechar); usePrendeFoco(ref);
  useEffect(() => { if (ref.current) ref.current.focus(); tk("Novo · Cardápio · Abrir"); }, []);

  // Categoria ativa = a que está sob a faixa de categorias enquanto se rola.
  useEffect(() => {
    const raiz = corpo.current;
    if (!raiz || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setAtiva(e.target.dataset.cat); }, { root: raiz, rootMargin: "-8% 0px -80% 0px" });
    raiz.querySelectorAll("[data-cat]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [dados]);
  // A pílula ativa acompanha, sem mexer na rolagem da página.
  useEffect(() => {
    const el = ref.current && ref.current.querySelector(".n-menu-cats .is-ativa");
    if (el && el.parentElement) el.parentElement.scrollTo({ left: el.offsetLeft - 16, behavior: semMovimento() ? "auto" : "smooth" });
  }, [ativa]);

  const irCategoria = (id) => {
    const el = corpo.current && corpo.current.querySelector(`[data-cat="${id}"]`);
    if (el) corpo.current.scrollTo({ top: el.offsetTop - 8, behavior: semMovimento() ? "auto" : "smooth" });
    setAtiva(id);
  };

  const conferido = useMemo(() => { try { return QUANDO.format(new Date(dados.conferidoEm)).replace(",", " às"); } catch { return null; } }, [dados]);
  const titulo = !pedido ? "Peça pelo pedido online" : pedido.aberto ? "Pedido online aberto agora" : "Pedido online fechado agora";
  const rotulo = pedido && pedido.aberto ? "Pedir agora" : pedido ? "Abrir o pedido online" : "Pedir online";
  const temMarca = dados.marcas === true;

  return (
    <div className="n-fundo n-fundo-meio" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={ref} className="n-menu" role="dialog" aria-modal="true" aria-label="Cardápio" tabIndex={-1}>
        <div className="n-cor is-rosa">
        <header className="n-menu-topo">
          <div>
            <h2>Cardápio</h2>
            <p>O mesmo do pedido online: o que está à venda, com os preços de lá.</p>
          </div>
          <button type="button" className="n-icone" onClick={aoFechar} aria-label="Fechar cardápio"><X size={20} aria-hidden="true" /></button>
        </header>

        <nav className="n-menu-cats" aria-label="Categorias do cardápio">
          {dados.categorias.map((c) => (
            <button key={c.id} type="button" className={ativa === c.id ? "is-ativa" : ""} aria-current={ativa === c.id ? "true" : undefined} onClick={() => irCategoria(c.id)}>{caixa(c.curto || c.nome)}</button>
          ))}
        </nav>
        </div>

        <div ref={corpo} className="n-menu-corpo">
          {pedido && (
            <div className={"n-menu-estado" + (pedido.aberto ? " is-aberto" : "")}>
              <b><i aria-hidden="true" />{titulo}</b>
              <ul>{pedido.lojas.map((l) => <li key={l.id}>{linhaLoja(l)}</li>)}</ul>
            </div>
          )}

          {dados.categorias.map((c) => (
            <section key={c.id} data-cat={c.id} className="n-menu-secao" aria-labelledby={`n-menu-${c.id}`}>
              <h3 id={`n-menu-${c.id}`}>{caixa(c.nome)}<span>{c.itens.length} {c.itens.length === 1 ? "item" : "itens"}</span></h3>
              <ul>
                {c.itens.map((it) => (
                  <li key={it.id} className="n-menu-item">
                    <Foto item={it} />
                    <div className="n-menu-txt">
                      <b>{caixa(it.nome)}</b>
                      {it.info && <p>{it.info}</p>}
                      {it.sabores && <Sabores lista={it.sabores} />}
                      {temNatal(it) && <p>{NATAL.sabor}: edição limitada de Natal. {NATAL.gluten}.</p>}
                    </div>
                    <div className="n-menu-preco">
                      {it.aPartir && <small>a partir de</small>}
                      {it.centavosDe && <s>{reais(it.centavosDe)}</s>}
                      <b>{reais(it.centavos)}</b>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <p className="n-menu-nota">
            Itens e preços lidos do pedido online{conferido ? `, conferidos em ${conferido}` : ""}. Sabores e disponibilidade mudam ao longo do dia: o que vale é o que aparece na hora de pedir.
            {temMarca && " Nomes de marcas de terceiros são referência de sabor, sem vínculo com a Bentô."}
          </p>
        </div>

        <footer className="n-menu-pe">
          <p><b>{titulo}</b>{pedido && !pedido.aberto && pedido.lojas.some((l) => l.abre) && <span>{linhaLoja(pedido.lojas.find((l) => l.abre))}</span>}</p>
          <a className="n-btn n-btn-escuro n-btn-seta" href={PEDIR_URL} onClick={() => tk("Novo · Cardápio · Pedir")}>
            <span className="n-btn-dentro">{rotulo} <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span>
          </a>
        </footer>
      </div>
    </div>
  );
}
