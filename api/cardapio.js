// Cardápio oficial ao vivo — o catálogo do pedido online, lido do totem.
//
// O navegador não consegue ler a página do totem (outro domínio, sem CORS), e
// o totem ainda não expõe o catálogo em JSON. Esta função lê a página `/pedir`
// no servidor, tira dela o catálogo e devolve só o que o site mostra.
//
// SÓ LEITURA: nenhuma regra de preço, item ou horário nasce aqui. Sem resposta
// do totem, ou com o formato mudado, devolve 502 e o site segue com a cópia
// conferida (`src/novo/cardapio-oficial.json`) — nunca com um cardápio vazio.
//
// Cache na borda: 10 minutos frescos e até um dia servindo o último bom
// enquanto revalida. Preço muda poucas vezes por semana, e o totem não pode
// receber uma leitura por visitante.
import { PEDIR_PAGINA, cardapioDaPagina } from "../lib/cardapio-oficial.js";

const UA = "BentoGelatos/1.0 (+https://bentogelateria.com; cardapio do site)";

export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ ok: false }); }
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    let html;
    try {
      const r = await fetch(PEDIR_PAGINA, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!r.ok) throw new Error(`totem respondeu ${r.status}`);
      html = await r.text();
    } finally { clearTimeout(t); }
    const cardapio = cardapioDaPagina(html);
    if (!cardapio) throw new Error("catálogo fora do formato esperado");
    res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=86400");
    return res.status(200).json({ ok: true, ...cardapio });
  } catch (e) {
    console.error("[cardapio]", e && e.message);
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ ok: false });
  }
}
