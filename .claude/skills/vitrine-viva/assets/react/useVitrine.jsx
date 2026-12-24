/* Vitrine Viva em React (Vite, Next). Copie vitrine.js e vitrine.css junto.
   No Next, este arquivo é de cliente: mantenha a linha "use client".

   const { raiz, palco, ativo, irAte, mudar } = useVitrine({ itens: ITENS, forma: { carga: true } });
   <section ref={raiz} className="vv" style={corInicial(ITENS[0])}>
     <h1 className="vv-titulo">…</h1>
     <div ref={palco} className="vv-palco" />
     <div className="vv-nome"><h2>{ITENS[ativo].nome}</h2>…</div>
   </section>

   `proporcao`: a tela das fotos, [620, 1500] picolé, [820, 1400] copo, [1200, 1200] caixa.
   `itens` tem de ser estável (constante fora do componente ou useMemo): trocar a
   lista remonta o palco. O texto é do React; o que se move é do motor. */
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { criarVitrine, montarPalco } from "./vitrine.js";

export const corInicial = (x) => ({ "--vv-fundo": `rgb(${x.fundo.join(" ")})`, "--vv-tinta": `rgb(${x.tinta.join(" ")})` });

export function useVitrine({ itens, forma, proporcao, aoArrastar }) {
  const raiz = useRef(null), palco = useRef(null), motor = useRef(null);
  const cfg = useRef(null); cfg.current = { forma, proporcao, aoArrastar };
  const [ativo, setAtivo] = useState(0);
  useEffect(() => {
    if (!raiz.current || !palco.current) return;
    const el = raiz.current, carregar = montarPalco(palco.current, itens, { proporcao: cfg.current.proporcao });
    setAtivo(0);
    const m = motor.current = criarVitrine(el, { itens, forma: cfg.current.forma, aoMudar: setAtivo, aoArrastar: () => cfg.current.aoArrastar?.() });
    let t = 0; const depois = () => { t = setTimeout(carregar, 250); };
    if (document.readyState === "complete") depois(); else window.addEventListener("load", depois, { once: true });
    el.addEventListener("pointerdown", carregar, { once: true, capture: true });
    return () => { clearTimeout(t); window.removeEventListener("load", depois); el.removeEventListener("pointerdown", carregar, { capture: true }); m.destruir(); motor.current = null; };
  }, [itens]);
  return { raiz, palco, ativo: Math.min(ativo, itens.length - 1), irAte: useCallback((k) => motor.current?.irAte(k), []), mudar: useCallback((d) => motor.current?.mudar(d), []) };
}
