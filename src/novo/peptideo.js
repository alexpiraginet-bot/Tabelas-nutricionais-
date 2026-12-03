// Brinquedo de laboratório do protótipo /novo: transforma texto em peptídeo.
// Sem JSX e sem DOM, para o teste (scripts/test-peptideo.mjs) importar direto.
//
// Só entra aqui o que é nomenclatura padrão (IUPAC-IUB, código de uma letra):
// os 20 aminoácidos proteinogênicos, mais U (selenocisteína) e O (pirrolisina),
// que existem de verdade e são raros. B, J, X e Z são códigos de ambiguidade —
// não nomeiam um aminoácido, então não entram na cadeia.
//
// NADA aqui é alegação nutricional ou de saúde: é química de livro-texto, sem
// número de produto. O que fala de produto vem de data.js.

export const AMINO = {
  A: { nome: "Alanina", tri: "Ala" },
  R: { nome: "Arginina", tri: "Arg" },
  N: { nome: "Asparagina", tri: "Asn" },
  D: { nome: "Ácido aspártico", tri: "Asp" },
  C: { nome: "Cisteína", tri: "Cys" },
  E: { nome: "Ácido glutâmico", tri: "Glu" },
  Q: { nome: "Glutamina", tri: "Gln" },
  G: { nome: "Glicina", tri: "Gly" },
  H: { nome: "Histidina", tri: "His" },
  I: { nome: "Isoleucina", tri: "Ile" },
  L: { nome: "Leucina", tri: "Leu" },
  K: { nome: "Lisina", tri: "Lys" },
  M: { nome: "Metionina", tri: "Met" },
  F: { nome: "Fenilalanina", tri: "Phe" },
  P: { nome: "Prolina", tri: "Pro" },
  S: { nome: "Serina", tri: "Ser" },
  T: { nome: "Treonina", tri: "Thr" },
  W: { nome: "Triptofano", tri: "Trp" },
  Y: { nome: "Tirosina", tri: "Tyr" },
  V: { nome: "Valina", tri: "Val" },
  U: { nome: "Selenocisteína", tri: "Sec", raro: true },
  O: { nome: "Pirrolisina", tri: "Pyl", raro: true },
};

// Os nove que o corpo humano não sintetiza, e os três de cadeia ramificada.
export const ESSENCIAIS = ["H", "I", "L", "K", "M", "F", "T", "W", "V"];
export const BCAA = ["L", "I", "V"];

export const AMBIGUOS = {
  B: "Asp ou Asn",
  J: "Leu ou Ile",
  X: "qualquer aminoácido",
  Z: "Glu ou Gln",
};

// "Pistáche & Cia" → "PISTACHECIA": sem acento, só letras, em maiúsculas.
export const soLetras = (texto) =>
  String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]/g, "");

export const MAX_RESIDUOS = 40;

export function sintetizar(texto) {
  const letras = soLetras(texto).slice(0, MAX_RESIDUOS).split("");
  const residuos = [], fora = [];
  for (const l of letras) {
    const a = AMINO[l];
    if (!a) { if (!fora.includes(l)) fora.push(l); continue; }
    residuos.push({ l, nome: a.nome, tri: a.tri, raro: !!a.raro, essencial: ESSENCIAIS.includes(l), bcaa: BCAA.includes(l) });
  }
  const n = residuos.length;
  // Cada ligação peptídica (–CO–NH–) une dois resíduos e libera uma água.
  const ligacoes = Math.max(0, n - 1);
  return {
    residuos, fora, n, ligacoes, aguas: ligacoes,
    formula: residuos.map((r) => r.tri).join("–"),
    essenciais: residuos.filter((r) => r.essencial).length,
    tipo: n === 0 ? null : n === 1 ? "aminoácido" : n === 2 ? "dipeptídeo" : n === 3 ? "tripeptídeo" : n === 4 ? "tetrapeptídeo" : n <= 20 ? "oligopeptídeo" : "polipeptídeo",
  };
}

// Ordem de grandeza de quantos resíduos há em N gramas de proteína.
// Duas constantes, as duas à vista de quem lê o card: massa média de um
// resíduo ≈ 110 Da (aproximação usual de bioquímica) e o número de Avogadro.
export const DA_POR_RESIDUO = 110;
export const AVOGADRO = 6.02214076e23;
export function residuosEm(gramas) {
  const g = Number(gramas);
  if (!Number.isFinite(g) || g <= 0) return null;
  const total = (g / DA_POR_RESIDUO) * AVOGADRO;
  const exp = Math.floor(Math.log10(total));
  return { total, mantissa: Math.round((total / 10 ** exp) * 10) / 10, exp };
}
