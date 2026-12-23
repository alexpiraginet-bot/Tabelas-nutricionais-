// Vitrine dos shakes na home nova: quais sabores, com que cor, palavra e fruta.
// Sem JSX, para o teste importar.
//
// Imagens em public/novo/shakes/: `<id>.webp` é a foto do dono recortada (tampa
// com transparência real), `<id>-textura.webp` é a faixa macro da mesma foto (a
// do maracujá foi escurecida: amarelo sobre amarelo não se lia) e o resto são
// as frutas e os chocolates soltos.
//
// O que NÃO mora aqui, de propósito:
// · preço e bases: vêm do cardápio do pedido online (o mesmo de Cardapio.jsx),
//   casados pelo id do item no totem. Item que sair do pedido sai da vitrine.
//   Na tela o preço é sempre "a partir de", sem o acréscimo de cada base
//   (pedido do dono em 23/12/2026);
// · caloria e proteína: vêm das fichas de SHAKES (data.js), por líquido. Sabor
//   sem ficha fica SEM número: o "25g proteína" do cadastro do totem não é
//   igual ao da ficha (21,1 a 28,6 g conforme a base), e dois números para o
//   mesmo copo é pior que nenhum. "Creamy Chocolate" não é o "Choco Power" da
//   ficha: receitas diferentes, a tabela de um não serve para o outro.
import { SHAKES } from "../data.js";
import { alergicosShakeTexto } from "../ia/catalogo.js";

/* `frase` é o texto que o dono escreveu na arte de cada shake.
   `pecas`: [arquivo, x, y, tamanho, profundidade, giro]. x e y saem do centro do
   copo (x em metade da largura útil, y em altura do copo), tamanho em altura do
   copo; profundidade > 1 passa na frente do copo e anda mais no arrasto.
   `perto`: as duas fora de foco, em primeiro plano (o desfoque já vem no arquivo). */
export const VITRINE = [
  {
    id: "framboesa-duo", item: "6b7bd7a9-05e6-4442-836d-cb3384f5691b", nome: "Framboesa Duo", palavra: "Framboesa",
    frase: "Chocolate branco e preto", ficha: null, fundo: [243, 193, 205], tinta: [66, 14, 32],
    pecas: [["framboesas", -.8, -.05, .24, .7, -14], ["choco-branco", .86, -.1, .2, .55, 18], ["framboesa", .8, .19, .2, 1.35, 10], ["choco-preto", -.88, .21, .2, .8, 24], ["framboesa-oca", -.62, .42, .17, 1.45, -20], ["raspa", .6, .42, .16, .9, 30]],
    perto: ["framboesa", "choco-branco"],
  },
  {
    id: "creamy-chocolate", item: "97f6451e-eb51-407a-906b-0bdb0a34eeca", nome: "Creamy Chocolate", palavra: "Chocolate",
    frase: "Chocolate e avelã", ficha: null,
    // No pedido este custa menos (R$ 27,90 em 23/12/2026), mas o dono quer um
    // preço só na vitrine ("todos"): mostra o da linha, não o dele.
    precoDaLinha: true, fundo: [221, 189, 157], tinta: [52, 26, 14],
    pecas: [["avela", -.8, -.05, .19, .7, -10], ["choco-leite", .84, -.1, .22, .55, 16], ["avela-meia", .8, .19, .18, 1.35, 12], ["choco-quadrado", -.88, .21, .2, .85, -18], ["choco-lasca", -.58, .43, .17, 1.45, 20], ["raspa-grande", .58, .42, .17, .9, -24]],
    perto: ["avela", "choco-leite"],
  },
  {
    id: "morango-maracuja", item: "8f71f350-6e31-4e3f-bed1-62744f3caf07", nome: "Morango com Maracujá", palavra: "Maracujá",
    frase: "Fresco e proteico", ficha: "shake-morango-maracuja", fundo: [247, 211, 116], tinta: [70, 30, 8],
    pecas: [["maracuja", -.8, -.05, .25, .7, -12], ["morango", .84, -.1, .2, .55, 18], ["morango-meio", .8, .19, .2, 1.35, 14], ["maracuja-gomo", -.88, .21, .2, .85, 22], ["maracuja-polpa", -.6, .43, .16, 1.45, -16], ["morango-fatia", .6, .42, .17, .9, -22]],
    perto: ["maracuja", "morango"],
  },
  {
    id: "frutas-vermelhas", item: "8fd32105-508e-4de3-8cb2-496fa1307b43", nome: "Frutas Vermelhas", palavra: "Vermelhas",
    frase: "Cremoso e frutado", ficha: "shake-frutas-vermelhas", fundo: [190, 204, 164], tinta: [38, 34, 18],
    pecas: [["morango-b", -.8, -.05, .22, .7, -14], ["mirtilos", .84, -.1, .19, .55, 10], ["amora", .8, .19, .2, 1.35, 16], ["framboesa-b", -.88, .21, .19, .85, -20], ["mirtilo", -.6, .42, .15, 1.45, 12], ["morango-meio-b", .6, .42, .18, .9, 24]],
    perto: ["morango-b", "mirtilos"],
  },
];

export const imagem = (nome) => `/novo/shakes/${nome}.webp`;

/* Distância do sabor k até a posição p numa volta de n, no caminho mais curto:
   do último para o primeiro é um passo, não a volta inteira. */
export function distancia(k, p, n) {
  const d = (((k - p) % n) + n) % n;
  return d >= n / 2 ? d - n : d;
}
export const indice = (p, n) => ((Math.round(p) % n) + n) % n;

/* Onde o gesto para: o passo mais perto de onde a mão ia chegar, sem pular
   mais de um sabor por arrasto. `v` em passos por milissegundo. */
export function paradaDo(p, inicio, v) {
  const alvo = Math.round(p + Math.max(-.6, Math.min(.6, v * 180)));
  const base = Math.round(inicio);
  return Math.max(base - 1, Math.min(base + 1, alvo));
}

const LIQUIDO = [[/am[êe]ndoa/i, "Leite de amêndoas"], [/integral/i, "Leite integral"], [/[áa]gua/i, "Água"]];
/* "Leite amêndoas" do pedido e "Leite de amêndoas" da ficha são o mesmo líquido. */
export const liquidoDa = (base) => (LIQUIDO.find(([re]) => re.test(base)) || [null, null])[1];

/* Cardápio + ficha → o que a seção mostra. Sem o item no cardápio, sem o sabor. */
export function montarVitrine(cardapio) {
  const itens = new Map(((cardapio && cardapio.categorias) || []).flatMap((c) => c.itens.map((i) => [i.id, i])));
  const vitrine = VITRINE.filter((v) => itens.has(v.item));
  // Um "a partir de" para todos: o menor da linha, com a base mais barata.
  const minimo = (v) => { const i = itens.get(v.item); return i.centavos + Math.min(...(i.bases && i.bases.length ? i.bases.map((b) => b.centavos) : [0])); };
  const linha = vitrine.filter((v) => !v.precoDaLinha).map(minimo);
  const centavos = linha.length ? Math.min(...linha) : null;
  return vitrine.map((v) => {
    const item = itens.get(v.item), ficha = SHAKES.find((s) => s.id === v.ficha) || null;
    const bases = (item.bases || []).map((b) => {
      const liquido = liquidoDa(b.nome), linha = ficha && ficha.nutrition.find((r) => r.liquid === liquido);
      return { nome: liquido || b.nome, ...(linha ? { kcal: linha.kcal, proteina: linha.prot } : {}) };
    });
    return {
      ...v, centavos, bases,
      opcoes: item.sabores && item.sabores.length > 1 ? item.sabores : null,
      alergicos: ficha ? alergicosShakeTexto(ficha) : null,
    };
  });
}
