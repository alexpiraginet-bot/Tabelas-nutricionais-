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
// Estilo "mapa limpo": só mar, terra, ruas e avenidas. Tudo o mais do mapa
// padrão (nomes, ícones, prédios, contornos, texturas) vira terra lisa.
//   água            → transparente (aparece o degradê do mar)
//   avenidas        → azul-noite (as linhas alaranjadas do mapa padrão)
//   ruas            → lilás claro (as linhas brancas)
//   matas e parques → um tom de terra mais escuro, para orientar
//   resto           → terra
// O contorno branco dos nomes também é branco: o que encosta numa letra some.
// Matas passam por uma "abertura" (erosão e dilatação) para não virar pontilhado.
export function repintar(dados) {
  const d = dados.data;
  const w = dados.width || 256;
  const h = dados.height || Math.round(d.length / 4 / w);
  const n = w * h;
  const tipo = new Uint8Array(n); // 0 terra, 1 rua, 2 avenida, 3 água, 4 mata
  const escuro = new Uint8Array(n); // letras e ícones
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (b - r > 24 && b > 150 && b >= g) tipo[p] = 3; // água (quadra esportiva é verde-água: g > b)
    else if (r - b > 60) tipo[p] = 2;
    else if (r >= 246 && g >= 246 && b >= 240) tipo[p] = 1;
    else if (g - r > 12 && g - b > 8) tipo[p] = 4;
    if (r * 77 + g * 150 + b * 29 < 120 * 256) escuro[p] = 1;
  }
  // O contorno branco das letras encosta nelas: branco a até 2 px de letra
  // vira terra. Rua comum encosta no contorno cinza, que não é escuro.
  const perto = dilatar(escuro, w, h, 2);
  for (let p = 0; p < n; p++) if (tipo[p] === 1 && perto[p]) tipo[p] = 0;
  abrir(tipo, w, h, 4);
  abrir(tipo, w, h, 4);
  // Mata no mesmo tom da terra: em tom próprio, os símbolos de mangue e
  // brejo do mapa padrão viravam pontilhado.
  const cor = [PALETA.terra, PALETA.rua, PALETA.noite, PALETA.terra, PALETA.terra];
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const c = cor[tipo[p]];
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    d[i + 3] = tipo[p] === 3 ? 0 : 255;
  }
  return dados;
}

function dilatar(m, w, h, raio) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue;
    for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) out[yy * w + xx] = 1;
    }
  }
  return out;
}

// Abertura morfológica 3×3 do tipo `t`: o que não sobrevive vira terra.
function abrir(tipo, w, h, t) {
  const n = w * h;
  const er = new Uint8Array(n);
  const em = (x, y) => tipo[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))] === t;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    er[y * w + x] = em(x, y) && em(x - 1, y) && em(x + 1, y) && em(x, y - 1) && em(x, y + 1) ? 1 : 0;
  }
  const de = (x, y) => er[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))] === 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (tipo[p] === t && !(de(x, y) || de(x - 1, y) || de(x + 1, y) || de(x, y - 1) || de(x, y + 1))) tipo[p] = 0;
  }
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
