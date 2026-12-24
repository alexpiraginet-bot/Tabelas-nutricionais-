/* ============================================================================
   Abertura da home: os picolés proteicos em tela cheia, trocados no arrasto.
   Mesmo motor dos shakes (vitrine.js); dados em picoles.js.

   O primeiro sabor é o maior elemento da primeira tela: o index.html já pede a
   foto dele e pinta o fundo com a cor dele antes de o JS chegar. Os outros
   quatro só são pedidos com a página carregada, ou no primeiro toque.
   ========================================================================== */
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PEDIR_URL } from "../ia/catalogo.js";
import { br, tk } from "../shared.jsx";
import { useCardapio, reais } from "./Cardapio.jsx";
import { montarPicoles, imagem, hex } from "./picoles.js";
import { useVitrine } from "./vitrine.js";
import { Palco, Fila } from "./VitrineCamadas.jsx";

// As alegações vêm de data.js em caixa alta (rótulo); aqui viram frase.
const frase = (t) => t[0] + t.slice(1).toLowerCase();
/* No computador o título ocupa a coluna da esquerda, embaixo: os ingredientes
   param antes dele. As contas repetem o CSS (margem, corpo do título em alturas
   do picolé e as ~4 larguras de letra de "Gelato com"). */
const util = (W, C, largo) => {
  if (!largo) return Math.min(W * .46, C * .5);
  const margem = Math.max(W * .04, (W - 1600) / 2), titulo = 4.05 * Math.min(W * .06, C * .154, 100);
  return Math.min(C * .5, Math.max(C * .3, (W / 2 - margem - titulo - C * .085 - 14) / .88));
};
const FORMA = { carga: true, meia: .26, giro: 10, palavra: [.5, .45], util };

// No computador o título fica à esquerda, embaixo: a peça desse lado vai para o alto.
const CAMERA = [[-1.06, .3, -.4, .4], [1, -.47, -.42, .34]];

export default function Hero({ aoAbrir, abrirCardapio, Proteina, aoProteina }) {
  const [tudo, setTudo] = useState(false);
  const dados = useCardapio(tudo);
  const lista = useMemo(() => montarPicoles(dados), [dados]);
  const { raiz, medida, ativo, irAte, mudar, gestos } = useVitrine({ lista, forma: FORMA, pronto: tudo, aoArrastar: () => tk("Novo · Picolés · Arrastar") });
  const s = lista[ativo];

  useEffect(() => {
    let t = 0;
    const pedir = () => { t = setTimeout(() => setTudo(true), 250); };
    if (document.readyState === "complete") pedir(); else window.addEventListener("load", pedir, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", pedir); };
  }, []);

  // A barra do navegador acompanha a cor do sabor enquanto a abertura está no topo.
  const cor = s && hex(s.fundo);
  useEffect(() => {
    const el = raiz.current, meta = document.querySelector('meta[name="theme-color"]');
    if (!el || !meta || !cor || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => meta.setAttribute("content", e.isIntersecting ? cor : "#F1EADC"), { rootMargin: "0px 0px -96% 0px" });
    io.observe(el); return () => io.disconnect();
  }, [cor, raiz]);

  if (!s) return null;
  return (
    <section id="picoles" ref={raiz} className="n-vit n-hero is-perto" aria-label="Bentôlé, os picolés proteicos da Bentô" {...gestos} onPointerDownCapture={() => setTudo(true)}>
      <h1 className="n-hero-t">Gelato com propósito</h1>

      <Palco lista={lista} medida={medida} imagem={imagem} mostra={(k) => k === 0 || tudo} medidaFoto={[620, 1500]} urgente camera={CAMERA} />

      <div className="n-vit-nome">
        <h2>{s.nome}</h2>
        <p>{s.frase}</p>
        {s.centavos && <p className="n-vit-preco"><span>a partir de</span> <b className="n-mono">{reais(s.centavos)}</b></p>}
      </div>

      <div className="n-hero-acoes">
        <p>Bentôlé é o picolé proteico da Bentô, feito na nossa fábrica em Vitória-ES.</p>
        <a className="n-btn n-btn-tinta n-btn-seta" href={PEDIR_URL} onClick={() => tk("Novo · Picolés · Pedir")}><span className="n-btn-dentro">Pedir agora <i className="n-seta" aria-hidden="true"><ArrowUpRight size={16} /></i></span></a>
        <a className="n-btn n-btn-vazado" href="?cardapio" onClick={abrirCardapio}><span className="n-btn-dentro">Ver cardápio</span></a>
      </div>

      <div className="n-hero-ficha">
        <dl>
          <div className="is-maior"><dt>de proteína</dt><dd><Proteina g={s.n.protein} aoTocar={aoProteina} /></dd></div>
          <div><dt>calorias</dt><dd>{br(s.n.kcal)}<small>kcal</small></dd></div>
          <div><dt>açúcares adicionados</dt><dd>{br(s.n.addedSugars)}<small>g</small></dd></div>
        </dl>
        <p>Por {s.porcao}. {s.alegacoes.map(frase).join(". ")}.</p>
        <button type="button" className="n-link" onClick={() => aoAbrir(s.produto)}>Abrir a tabela nutricional <ArrowRight size={16} aria-hidden="true" /></button>
      </div>

      <Fila lista={lista} ativo={ativo} rotulo="Escolher o picolé" item="Picolé" mudar={mudar} escolher={(k) => { irAte(k); tk("Novo · Picolés · Miniatura"); }} mini={(id) => imagem(`${id}-mini`)} mostra={tudo} dica="Arraste para trocar de sabor" />
      <p className="n-so-leitor" aria-live="polite">{s.nome}, {br(s.n.protein)} gramas de proteína</p>
    </section>
  );
}
