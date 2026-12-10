// Repinta cada bloco do mapa no visual da campanha (terra roxa, ruas lilás,
// avenidas azul-noite e mar transparente sobre o degradê de pôr do sol).
// Funciona sobre as cores do mapa padrão do OpenStreetMap: a água é a única
// área azulada e as avenidas são as únicas linhas alaranjadas.
// Se o provedor não liberar a leitura dos pixels (CORS), o bloco aparece cru.

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PALETA = {
  noite: hex("#2e1a59"), // avenidas, contornos e nomes
  mata: hex("#55467a"), // matas e áreas escuras
  terra: hex("#7f5b98"), // terra
  cidade: hex("#8a86cc"), // quarteirões e áreas urbanas
  rua: hex("#d2ccfa"), // ruas
};
// Rampa pela luminância do bloco original. Não é monotônica de propósito: no
// mapa padrão a área urbana (#e0dfdf) é mais escura que a terra (#f2efe9), e
// aqui ela tem de sair mais clara, como no mapa de referência.
const RAMPA = [
  [0.0, PALETA.noite], [0.56, PALETA.noite], [0.7, PALETA.mata], [0.8, PALETA.mata],
  [0.84, PALETA.cidade], [0.895, PALETA.cidade], [0.915, PALETA.terra], [0.972, PALETA.terra],
  [0.992, PALETA.rua], [1.01, PALETA.rua],
];
const LUT = new Uint8ClampedArray(256 * 3);
for (let i = 0; i < 256; i++) {
  const l = i / 255;
  let k = 0;
  while (k < RAMPA.length - 2 && RAMPA[k + 1][0] <= l) k++;
  const [l0, c0] = RAMPA[k], [l1, c1] = RAMPA[k + 1];
  const t = l1 > l0 ? Math.min(1, Math.max(0, (l - l0) / (l1 - l0))) : 0;
  for (let c = 0; c < 3; c++) LUT[i * 3 + c] = c0[c] + (c1[c] - c0[c]) * t;
}

export function repintar(dados) {
  const d = dados.data;
  const [nr, ng, nb] = PALETA.noite;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const azul = b - r;
    // Água some, com borda suave. Quadra esportiva é verde-água (g > b) e fica.
    if (azul > 24 && b > 150 && b >= g) { d[i + 3] = azul > 40 ? 0 : 255 - ((azul - 24) / 16) * 255; }
    if (r - b > 60) { d[i] = nr; d[i + 1] = ng; d[i + 2] = nb; continue; } // avenidas
    const l = (r * 77 + g * 150 + b * 29) >> 8;
    d[i] = LUT[l * 3]; d[i + 1] = LUT[l * 3 + 1]; d[i + 2] = LUT[l * 3 + 2];
  }
  return dados;
}

// Cache dos blocos já repintados (endereço → URL do blob). Limite para não
// segurar memória sem fim num passeio longo pelo mapa.
const cache = new Map();
const pendentes = new Map();
const LIMITE = 400;
export function blocoPintado(src) {
  if (cache.has(src)) return Promise.resolve(cache.get(src));
  if (pendentes.has(src)) return pendentes.get(src);
  const p = new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        ctx.putImageData(repintar(ctx.getImageData(0, 0, c.width, c.height)), 0, 0);
        c.toBlob((blob) => {
          const url = blob ? URL.createObjectURL(blob) : "";
          guardar(src, url ? { url } : { cru: true });
          ok(cache.get(src));
        });
      } catch { guardar(src, { cru: true }); ok(cache.get(src)); }
    };
    img.onerror = () => { pendentes.delete(src); ok({ cru: true, falhou: true }); };
    img.src = src;
  });
  pendentes.set(src, p);
  return p;
}
function guardar(src, v) {
  pendentes.delete(src);
  cache.set(src, v);
  if (cache.size > LIMITE) {
    const [velho, x] = cache.entries().next().value;
    cache.delete(velho);
    if (x && x.url) URL.revokeObjectURL(x.url);
  }
}
export const jaPintado = (src) => cache.get(src) || null;
