// Aviso da caça aos vouchers na home nova. Só aparece com a campanha ligada no
// painel (/missoes/painel) e com missão no ar ou agendada; sem resposta da
// API, não aparece nada.
import { useEffect, useState } from "react";

const CHAVE = "bento:missoes:aviso-fechado";

export default function AvisoMissoes() {
  const [c, setC] = useState(null);
  const [fechado, setFechado] = useState(() => { try { return sessionStorage.getItem(CHAVE) === "1"; } catch { return false; } });
  useEffect(() => {
    if (fechado) return undefined;
    let vivo = true;
    const t = setTimeout(() => {
      fetch("/api/missoes").then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j && j.ativa) setC(j); }).catch(() => {});
    }, 1200); // depois da primeira pintura: não disputa com o topo da home
    return () => { vivo = false; clearTimeout(t); };
  }, [fechado]);
  if (fechado || !c || !(c.ativas || c.proxima)) return null;
  const fechar = () => { setFechado(true); try { sessionStorage.setItem(CHAVE, "1"); } catch { /* */ } };
  const texto = c.ativas
    ? `${c.ativas === 1 ? "1 cartão" : c.ativas + " cartões"} de ${c.recompensa} escondido${c.ativas === 1 ? "" : "s"} pela cidade agora.`
    : "Nova missão chegando. Veja o mapa.";
  return (
    <aside className="n-missoes" role="status" aria-label={c.titulo}>
      <a href="/missoes" className="n-missoes-link">
        <b>{c.titulo}</b>
        <span>{texto}</span>
        <i>Ver o mapa</i>
      </a>
      <button type="button" aria-label="Fechar aviso" onClick={fechar}>×</button>
    </aside>
  );
}
