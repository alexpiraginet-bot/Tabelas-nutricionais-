/* Vitrine Viva pronta em React: a abertura, a folha de detalhe e os ganchos da página.
   Copie junto: useVitrine.jsx, vitrine.js, rolagem.js, vitrine.css e marca.css.

   import { Vitrine, Folha, Cartao, useRolagem } from "./vitrine/VitrineViva.jsx";
   const [aberto, setAberto] = useState(null); useRolagem();
   <Vitrine itens={ITENS} tela={TELA} textos={TEXTOS} acao={ACAO} aoAbrir={setAberto} linha="#linha" />
   <div className="grade">{ITENS.map((x) => <Cartao key={x.id} x={x} aoAbrir={setAberto} />)}</div>
   <Folha item={aberto} tela={TELA} acao={ACAO} aoFechar={() => setAberto(null)} />

   ITENS, TELA, TEXTOS e ACAO têm o formato de modelo/conteudo.js e ficam fora do
   componente. Produto fino (TELA de picolé ou garrafa): className="grade is-fina". */
"use client";
import { useEffect, useRef, useState } from "react";
import { corInicial, useVitrine } from "./useVitrine.jsx";
import { hex } from "./vitrine.js";
import { ligarRolagem } from "./rolagem.js";

export const reais = (centavos) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const capa = (x) => x.foto || [x.pecas?.[0]].flat()[0];
const Icone = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const temDetalhe = (x) => !!(x.texto || x.detalhes?.length);

/* Movimento comandado pela rolagem: [data-rola] recebe --r (rolagem.js). */
export const useRolagem = () => useEffect(() => ligarRolagem(), []);

/* A barra do navegador acompanha a cor do item enquanto a abertura está no topo. */
function useCorDaBarra(raiz, item) {
  const noTopo = useRef(true), atual = useRef(item), pintar = useRef(() => {});
  useEffect(() => {
    const tema = document.querySelector('meta[name="theme-color"]'), papel = getComputedStyle(document.documentElement).getPropertyValue("--papel").trim();
    pintar.current = () => tema?.setAttribute("content", noTopo.current ? hex(atual.current.fundo) : papel);
    const io = new IntersectionObserver(([e]) => { noTopo.current = e.isIntersecting; pintar.current(); }, { rootMargin: "0px 0px -96% 0px" });
    io.observe(raiz.current);
    return () => io.disconnect();
  }, [raiz]);
  useEffect(() => { atual.current = item; pintar.current(); }, [item]);
}

export function Vitrine({ itens, tela, forma, textos, acao, aoAbrir, aoArrastar, linha = "#linha", rotuloLinha = "Ver a linha", id = "vitrine", rotulo = "Produtos em destaque" }) {
  const { raiz, palco, ativo, irAte, mudar } = useVitrine({ itens, forma, proporcao: tela, aoArrastar }), x = itens[ativo];
  useCorDaBarra(raiz, x);
  return (
    <section ref={raiz} className="vv" id={id} aria-label={rotulo} style={corInicial(itens[0])}>
      <h1 className="vv-titulo">{textos.titulo}</h1>
      <div ref={palco} className="vv-palco" />
      <div className="vv-lado">
        <div className="vv-nome">
          <h2>{x.nome}</h2>
          {x.preco != null && <p className="vv-preco">{textos.precoDe && <span>{textos.precoDe}</span>} <b>{reais(x.preco)}</b></p>}
          {x.frase && <p>{x.frase}</p>}
        </div>
        <div className="vv-ficha">
          {x.numeros?.length > 0 && <dl>{x.numeros.map((q) => <div key={q.rotulo} className={q.maior ? "is-maior" : undefined}><dt>{q.rotulo}</dt><dd>{q.valor}{q.unidade && <small>{q.unidade}</small>}</dd></div>)}</dl>}
          {aoAbrir && temDetalhe(x) && <button type="button" className="elo" onClick={() => aoAbrir(x)}>Ver detalhes</button>}
        </div>
      </div>
      <div className="vv-acoes">
        {textos.apoio && <p>{textos.apoio}</p>}
        <a className="btn btn-cheio" href={acao.href}>{acao.rotulo}</a>
        {linha && <a className="btn btn-vazado" href={linha}>{rotuloLinha}</a>}
      </div>
      {itens.length > 1 && (
        <div className="vv-fila" role="group" aria-label="Escolher o produto">
          <button type="button" className="icone" aria-label="Anterior" onClick={() => mudar(-1)}><Icone d="M15 5l-7 7 7 7" /></button>
          {itens.map((i, k) => (
            <button key={i.id} type="button" className={`vv-mini${k === ativo ? " is-ativa" : ""}`} aria-label={i.nome} aria-current={k === ativo ? "true" : undefined} style={i.foto ? undefined : { background: `rgb(${i.fundo.join(" ")})` }} onClick={() => irAte(k)}>
              {(i.mini || capa(i)) && <img src={i.mini || capa(i)} alt="" draggable="false" loading="lazy" />}
            </button>
          ))}
          <button type="button" className="icone" aria-label="Próximo" onClick={() => mudar(1)}><Icone d="M9 5l7 7-7 7" /></button>
          <p>Arraste para trocar</p>
        </div>
      )}
      <p className="so-leitor" aria-live="polite">{x.nome}</p>
    </section>
  );
}

export function Cartao({ x, aoAbrir }) {
  return (
    <button type="button" className="cartao campo" data-rola="" style={corInicial(x)} onClick={() => aoAbrir(x)}>
      {capa(x) && <img src={capa(x)} alt="" loading="lazy" />}
      <h3>{x.nome}</h3>{x.frase && <p>{x.frase}</p>}
    </button>
  );
}

/* Detalhe em <dialog>: prende o Tab e fecha no Esc. Quem rola é o <html>, então a trava
   é fixar o body onde ele está e devolver a pessoa ao mesmo ponto. `x` guarda o último
   item para a folha não esvaziar enquanto fecha. */
export function Folha({ item, tela = [620, 1500], acao, aoFechar, children }) {
  const ref = useRef(null), [x, setX] = useState(item);
  if (item && item !== x) setX(item);
  useEffect(() => {
    if (!item) return;
    const d = ref.current, corpo = document.body.style, volta = window.scrollY;
    Object.assign(corpo, { position: "fixed", top: `-${volta}px`, left: "0", right: "0" });
    d.showModal(); d.scrollTop = 0;
    return () => {
      if (d.open) d.close();
      Object.assign(corpo, { position: "", top: "", left: "", right: "" }); window.scrollTo({ top: volta, behavior: "instant" });
    };
  }, [item]);
  return (
    <dialog ref={ref} className="folha" aria-labelledby="folha-nome" style={{ "--vv-prop": (tela[0] / tela[1]).toFixed(4) }} onClose={aoFechar} onClick={(e) => { if (e.target === ref.current) aoFechar(); }}>
      {x && <>
        <div className="folha-topo campo" style={corInicial(x)}>
          <button type="button" className="icone folha-fechar" aria-label="Fechar" onClick={aoFechar}><Icone d="M6 6l12 12M18 6L6 18" /></button>
          <h2 className="t3" id="folha-nome">{x.nome}</h2>
          {capa(x) && <img src={capa(x)} alt="" />}
        </div>
        <div className="folha-corpo">
          {(x.texto || x.frase) && <p>{x.texto || x.frase}</p>}
          {x.detalhes?.length > 0 && <dl>{x.detalhes.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
          {children}
          <a className="btn btn-cheio" href={acao.href}>{acao.rotulo}</a>
        </div>
      </>}
    </dialog>
  );
}
