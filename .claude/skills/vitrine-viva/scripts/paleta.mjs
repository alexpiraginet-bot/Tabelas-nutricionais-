#!/usr/bin/env node
/* Escolhe a tinta de cada campo de cor e mede o contraste.
   Uso: node paleta.mjs "#E5BA6A" "#F3C1CD" ...        → sugere a tinta
        node paleta.mjs "#E5BA6A:#301A0A" ...           → só mede o par
   A tinta sai do mesmo tom do fundo (nunca preto nem branco puro) e passa de 7:1.
   Fundo de tom médio não alcança 7:1 com nada: o script dá a cor mais próxima que
   alcança, e diz onde a cor exata ainda serve (letra grande). */
const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const gam = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
const lum = (c) => { const [r, g, b] = c.map(lin); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const ler = (h) => { const s = h.replace("#", ""); if (!/^[0-9a-f]{6}$/i.test(s)) throw new Error(`cor inválida: ${h}`); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const lab = (c) => { const [r, g, b] = c.map(lin); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s]; };
const rgb = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(gam); };
const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
function tinta1(fundo, min) {
  const [L, a, b] = lab(fundo), C = Math.hypot(a, b) || 1e-6, escura = contraste(fundo, [0, 0, 0]) >= contraste(fundo, [255, 255, 255]);
  const alvo = Math.min(C, escura ? .055 : .022);
  for (let i = 0; i <= 60; i++) { const l = escura ? .30 - i * .005 : .93 + i * .0012; const t = rgb([l, a / C * alvo, b / C * alvo]); if (contraste(fundo, t) >= min) return t; }
  return null;
}
// Com folga se der; sem folga se for o que a cor permite.
export const tintaPara = (fundo, min = 7) => tinta1(fundo, min + .4) || tinta1(fundo, min + .02);
// A cor de mesmo tom mais perto da pedida que alcança o contraste.
export function vizinha(fundo) {
  const [L, a, b] = lab(fundo);
  for (let d = .004; d < .6; d += .004) for (const l of [L - d, L + d]) if (l > 0 && l < 1) { const c = rgb([l, a, b]); if (tintaPara(c)) return c; }
  return null;
}
let ruim = 0;
for (const arg of process.argv.slice(2)) {
  const [f, t] = arg.split(":").map(ler), tinta = t || tintaPara(f);
  if (!tinta) { ruim++; const p = vizinha(f), q = p && tintaPara(p), nota = (x) => contraste(f, x).toFixed(1).replace(".", ","); console.log(`${hex(f)}  tom médio: nenhuma tinta chega a 7:1.` + (p ? `\n         Para campo com texto, a mais próxima que passa: ${hex(p)} com tinta ${hex(q)}   fundo: [${p.join(", ")}], tinta: [${q.join(", ")}]` : "") + `\n         A cor exata serve em logo, detalhe e letra de 24px ou mais: ${nota([255, 255, 255])}:1 com branco, ${nota([0, 0, 0])}:1 com preto (mínimo 4,5:1). Avise o dono da diferença.`); continue; }
  const c = contraste(f, tinta); if (c < 7) ruim++;
  console.log(`${hex(f)}  tinta ${hex(tinta)}  ${c.toFixed(1).replace(".", ",")}:1 ${c < 7 ? "REPROVA (mínimo 7:1)" : "ok"}   fundo: [${f.join(", ")}], tinta: [${tinta.join(", ")}]`);
}
if (process.argv.length < 3) console.log("Uso: node paleta.mjs \"#E5BA6A\" [\"#FUNDO:#TINTA\" ...]");
process.exitCode = ruim ? 1 : 0;
