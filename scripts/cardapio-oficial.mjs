// Atualiza a cópia conferida do cardápio oficial (o do pedido online).
//
//   npm run cardapio:oficial            lê totem.bentogelateria.com/pedir
//   npm run cardapio:oficial -- a.html  lê uma página já baixada
//
// Escreve src/novo/cardapio-oficial.json e as fotos em public/novo/cardapio/.
// A cópia é o que a tela mostra enquanto /api/cardapio não responde (e o que
// roda em ambiente sem função serverless). Não entra no build de propósito:
// build não pode depender de outro sistema estar no ar.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PEDIR_PAGINA, cardapioDaPagina, fotoOficial } from "../lib/cardapio-oficial.js";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SAIDA = path.join(raiz, "src/novo/cardapio-oficial.json");
const FOTOS = path.join(raiz, "public/novo/cardapio");
const EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/avif": "avif" };

const arquivo = process.argv[2];
let html;
if (arquivo) html = fs.readFileSync(arquivo, "utf8");
else {
  const r = await fetch(PEDIR_PAGINA, { headers: { "User-Agent": "BentoGelatos/1.0 (+https://bentogelateria.com; cardapio do site)" } });
  if (!r.ok) { console.error(`FALHOU: ${PEDIR_PAGINA} respondeu ${r.status}. A cópia anterior foi mantida.`); process.exit(1); }
  html = await r.text();
}

const cardapio = cardapioDaPagina(html);
if (!cardapio) { console.error("FALHOU: a página não trouxe o catálogo no formato esperado. A cópia anterior foi mantida."); process.exit(1); }

fs.mkdirSync(FOTOS, { recursive: true });
const usadas = new Set();
let baixadas = 0, semFoto = 0;
for (const c of cardapio.categorias) {
  for (const it of c.itens) {
    const origem = fotoOficial(it.imagem);
    delete it.imagem; // o endereço de origem não vai para o site: vai a cópia local
    if (!origem) { semFoto++; continue; }
    try {
      const r = await fetch(origem, { headers: { Accept: "image/webp,image/jpeg" } });
      const ext = EXT[(r.headers.get("content-type") || "").split(";")[0]];
      if (!r.ok || !ext) throw new Error(`HTTP ${r.status}`);
      const nome = `${it.id}.${ext}`;
      fs.writeFileSync(path.join(FOTOS, nome), Buffer.from(await r.arrayBuffer()));
      it.foto = `/novo/cardapio/${nome}`; usadas.add(nome); baixadas++;
    } catch (e) { semFoto++; console.warn(`sem foto: ${it.nome} (${e.message})`); }
  }
}
// Foto de item que saiu do cardápio não fica para trás.
for (const f of fs.readdirSync(FOTOS)) if (!usadas.has(f)) fs.unlinkSync(path.join(FOTOS, f));

fs.writeFileSync(SAIDA, JSON.stringify(cardapio, null, 1) + "\n");
const itens = cardapio.categorias.reduce((n, c) => n + c.itens.length, 0);
console.log(`OK  cardápio oficial: ${cardapio.categorias.length} categorias, ${itens} itens, ${baixadas} fotos (${semFoto} sem foto) → ${path.relative(raiz, SAIDA)}`);
