// Cardápio oficial = o catálogo do PEDIDO ONLINE (totem). Fonte única: o totem.
//
// POR QUE ESTE ARQUIVO EXISTE
// O site tinha um cardápio próprio, escrito à mão em `src/modals.jsx`, e ele
// envelheceu em silêncio: medido em 03/12/2026, o Gelato Box aparecia a
// R$ 99,90 no site e era vendido a R$ 89,90 no pedido, e os shakes a R$ 29,90
// e R$ 37,90 contra R$ 28,90 no pedido. Duas cópias do mesmo preço divergem.
//
// Aqui não há cópia escrita à mão: o que o site mostra é o que o totem vende.
// O totem ainda não expõe o catálogo em JSON (só `/api/delivery/estado`), então
// lemos o catálogo que a página `/pedir` entrega já renderizada. É frágil de
// propósito declarado: se o formato mudar, `extrairCatalogo` devolve null e
// quem chama usa a última cópia conferida (`src/novo/cardapio-oficial.json`).
// O conserto definitivo é o totem expor `GET /api/cardapio`.
//
// Módulo sem JSX e sem dependência: o script de cópia, a função serverless e o
// teste importam daqui.

export const PEDIR_ORIGEM = "https://totem.bentogelateria.com";
export const PEDIR_PAGINA = `${PEDIR_ORIGEM}/pedir`;

/* Lê um valor JSON a partir de `inicio`, respeitando strings e escapes. */
function lerJson(txt, inicio) {
  const abre = txt[inicio];
  if (abre !== "[" && abre !== "{") return null;
  let nivel = 0, emTexto = false;
  for (let i = inicio; i < txt.length; i++) {
    const c = txt[i];
    if (emTexto) { if (c === "\\") i++; else if (c === '"') emTexto = false; continue; }
    if (c === '"') emTexto = true;
    else if (c === "[" || c === "{") nivel++;
    else if (c === "]" || c === "}") { nivel--; if (nivel === 0) { try { return JSON.parse(txt.slice(inicio, i + 1)); } catch { return null; } } }
  }
  return null;
}

/* Catálogo bruto que a página /pedir carrega (`initialCatalog`), ou null. */
export function extrairCatalogo(html) {
  if (typeof html !== "string" || !html) return null;
  let txt = "";
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  for (let m; (m = re.exec(html)); ) { try { txt += JSON.parse(m[1]); } catch { /* pedaço ilegível: segue */ } }
  const chave = '"initialCatalog":';
  const i = txt.indexOf(chave);
  if (i < 0) return null;
  const cat = lerJson(txt, i + chave.length);
  return Array.isArray(cat) && cat.length ? cat : null;
}

const limpo = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const visivel = (x) => !x || !x.show_in || x.show_in.app !== false;
/* Dinheiro em centavos inteiros: o totem manda 14.9 (número) ou "14.9" (texto). */
export const centavos = (v) => { const n = Math.round(Number(String(v ?? "").replace(",", ".")) * 100); return Number.isFinite(n) && n > 0 ? n : null; };

/* TEXTO EM CAIXA ALTA vira frase: o cadastro do totem mistura os dois. */
function frase(s) {
  const t = limpo(s);
  const letras = t.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const altas = letras.replace(/[^A-ZÀ-Þ]/g, "").length;
  if (letras.length < 6 || altas / letras.length < 0.8) return t;
  const b = t.toLowerCase();
  return b.charAt(0).toUpperCase() + b.slice(1);
}

/* Nota interna de operação que vazou no cadastro ("COLOCAR NAS OBS"). */
const NOTA_INTERNA = /\b(colocar nas obs|obs\.?:|nao vender|não vender|interno)\b/i;
/* Alegação funcional/de saúde: sai a frase inteira (negar por padrão, como na
   Bentô IA). Composição ("11 g de proteína", "110 mg de cafeína") fica. */
const ALEGACAO = /\b(energia|foco|saciedade|imunidade|emagrec\w*|queima\w*|detox|previne|cura|trata|melhora|reduz|ansiedade|sono|relax\w*|disposi[cç][aã]o|concentra[cç][aã]o)\b/i;

export function infoSegura(texto) {
  const t = limpo(String(texto ?? "").replace(/\n+/g, " · "));
  if (!t || NOTA_INTERNA.test(t)) return "";
  const partes = t.split(/(?<=[.!?])\s+/).filter((p) => !ALEGACAO.test(p));
  return frase(partes.join(" "));
}

const slug = (s) => limpo(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* Endereço da foto servido pelo próprio totem, já reduzido. */
export function fotoOficial(imagem, largura = 384) {
  const u = limpo(imagem);
  if (!u) return null;
  if (!/^https:\/\//.test(u) && !u.startsWith("/")) return null;
  return `${PEDIR_ORIGEM}/_next/image?url=${encodeURIComponent(u)}&w=${largura}&q=75`;
}

/* Catálogo bruto → o que o site mostra. Nada aqui inventa item, preço ou sabor. */
export function resumirCatalogo(catalogo) {
  if (!Array.isArray(catalogo)) return null;
  const categorias = [];
  let marcas = false; // sabor que cita marca de terceiro: a tela avisa uma vez
  for (const c of [...catalogo].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    if (!c || c.open === false || !visivel(c) || !Array.isArray(c.products)) continue;
    const itens = [];
    for (const p of [...c.products].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
      if (!p || !visivel(p) || p.coming_soon) continue;
      const base = centavos(p.price);
      // Complemento de sabor: lista o que dá para escolher. Quando o sabor
      // "substitui" o preço, o totem cobra por sabor o MAIOR entre o preço do
      // sabor e o do item (sabor a R$ 0 custa o preço do item). Mostramos o
      // menor desses valores, com "a partir de" quando há mais de um.
      const grupo = (p.complements || []).find((g) => g && g.is_flavor && visivel(g));
      const opcoes = grupo ? [...(grupo.items || [])].filter(visivel).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : [];
      const sabores = opcoes.map((o) => limpo(o.name)).filter(Boolean);
      if (opcoes.some((o) => o.marca_de_terceiro === true)) marcas = true;
      let preco = base, aPartir = false;
      if (grupo && grupo.flavor_pricing === "substitui" && opcoes.length) {
        const ps = opcoes.map((o) => Math.max(centavos(o.price) || 0, base || 0)).filter(Boolean);
        if (ps.length) { preco = Math.min(...ps); aPartir = Math.max(...ps) !== preco; }
      }
      if (!preco) continue; // sem preço não entra: não se mostra "R$ 0,00"
      const de = centavos(p.preco_de);
      itens.push({
        id: String(p.id || slug(p.name)),
        nome: limpo(p.name),
        info: infoSegura(p.details),
        centavos: preco,
        ...(aPartir ? { aPartir: true } : {}),
        ...(de && de > preco ? { centavosDe: de } : {}),
        ...(sabores.length ? { sabores } : {}),
        ...(limpo(p.image) ? { imagem: limpo(p.image) } : {}),
      });
    }
    if (!itens.length) continue;
    const nome = limpo(c.name);
    categorias.push({ id: slug(nome), nome, curto: limpo(nome.split(" - ")[0]), itens });
  }
  return categorias.length ? { ...(marcas ? { marcas: true } : {}), categorias } : null;
}

/* Página → cardápio pronto, com a hora da conferência. null se não deu para ler. */
export function cardapioDaPagina(html, agora = new Date()) {
  const r = resumirCatalogo(extrairCatalogo(html));
  return r ? { fonte: PEDIR_PAGINA, conferidoEm: agora.toISOString(), ...r } : null;
}
