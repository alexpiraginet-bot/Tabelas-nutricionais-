#!/usr/bin/env node
/* Junta o modelo num HTML único: CSS, JS e (com --imagens) as imagens.
   Uso: node juntar.mjs pasta/index.html saida.html [--imagens]
   Só entende os módulos do modelo: import { x } from "./arquivo.js" e export no
   começo da linha. Site com build (Vite, Next) não precisa disto. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, extname } from "node:path";
const [entrada, saida, ...op] = process.argv.slice(2);
if (!entrada || !saida) { console.error("Uso: node juntar.mjs pasta/index.html saida.html [--imagens]"); process.exit(1); }
const base = dirname(entrada), ler = (a) => readFileSync(join(base, a), "utf8"), vistos = new Set();
const modulo = (arq) => {
  if (vistos.has(arq)) return ""; vistos.add(arq);
  let antes = ""; const s = ler(arq);
  const corpo = s.replace(/^import\s*\{([^}]*)\}\s*from\s*["'](.+?)["'];?[^\S\n]*$/gm, (tudo, nomes, de) => {
    if (/\sas\s/.test(nomes)) throw new Error(`${arq}: "import … as" não é aceito aqui`);
    antes += modulo(join(dirname(arq), de)); return "";
  }).replace(/^export\s+(?=(?:const|let|function|class|async)\b)/gm, "");
  if (/^\s*(import|export)\b/m.test(corpo.replace(/\/\*[\s\S]*?\*\//g, ""))) throw new Error(`${arq}: sobrou import ou export que este script não entende`);
  // Cada arquivo no seu bloco daria nomes separados, mas esconderia os exports: nome
  // repetido entre arquivos vira erro do próprio navegador, e o conferir.cjs acusa.
  return `${antes}\n/* ${arq} */\n${corpo}`;
};
let html = readFileSync(entrada, "utf8");
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)">/g, (_, a) => `<style>\n${ler(a)}\n</style>`);
html = html.replace(/<script type="module" src="(?!https?:)([^"]+)"><\/script>/g, (_, a) => `<script type="module">\n${modulo(a).replace(/<\/script/gi, "<\\/script")}\n</script>`);
if (op.includes("--imagens")) {
  const TIPO = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".avif": "image/avif", ".woff2": "font/woff2" };
  html = html.replace(/(["'(])((?:\.\/)?[\w\-./]+\.(?:webp|png|jpe?g|svg|avif|woff2))(?=["')])/g, (tudo, ab, a) => existsSync(join(base, a)) ? `${ab}data:${TIPO[extname(a).toLowerCase()]};base64,${readFileSync(join(base, a)).toString("base64")}` : tudo);
}
writeFileSync(saida, html);
console.log(`${saida}: ${Math.round(html.length / 1024)} KB`);
