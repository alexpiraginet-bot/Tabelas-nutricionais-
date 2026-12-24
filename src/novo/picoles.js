// Vitrine dos picolés proteicos na abertura da home nova: quais sabores, com
// que cor, palavra e ingredientes. Sem JSX, para o teste importar.
//
// Imagens em public/novo/picoles/: `<id>.webp` é a foto do Bentôlé (a mesma de
// public/portfolio/heros), recortada com o palito inteiro; `-mini` é a
// mesma, menor; `-textura` é a faixa macro da cobertura (a do pistache foi
// escurecida: verde sobre verde não se lia). O resto são os ingredientes
// soltos, sempre do que o sabor leva (ver `sub` e ALLERGENS em data.js).
//
// Só entra sabor com `proteinClaim` nas fichas: a vitrine diz "picolé proteico".
// Por isso o Framboesa Duo (1,2 g de proteína, sem a alegação) não está aqui;
// ele segue nas tabelas. O Chocolate Dubai está em validação (data.js) e fica fora
// até a ficha ser aprovada; aí volta sozinho. Número, porção e alegação vêm de data.js e o preço, do
// cardápio do pedido. Nada digitado.
import { PRODUCTS, sugarClaim, proteinClaim } from "../data.js";

/* O mini no pedido online ("BENTÔLÉ P Proteico 55g"): um preço para todos os sabores. */
export const ITEM_MINI = "c2047cd7-88c0-410e-81c5-ffb4d63382ca";

/* `pecas`: [arquivo, x, y, tamanho, profundidade, giro]. x em metade da largura
   útil e y em altura do picolé, a partir do centro; tamanho em altura do picolé;
   profundidade > 1 passa na frente dele e anda mais no arrasto.
   `perto`: as duas fora de foco, em primeiro plano. `luz`: força do clarão atrás
   do picolé (no fundo escuro, quase nada: branco sobre verde fechado vira névoa). */
export const PICOLES = [
  {
    id: "pistache-cb", palavra: "Pistache", fundo: [206, 216, 156], tinta: [35, 43, 18],
    pecas: [["pistache-casca", -.82, -.1, .2, .7, -14], ["branco-lasca", .86, -.16, .18, .55, 18], ["pistache-grao", .78, .16, .15, 1.35, 10], ["pistache-concha", -.88, .2, .17, .85, 24], ["pistache-meio", -.5, .41, .14, 1.45, -20], ["branco-raspa", .56, .4, .15, .9, 24]],
    perto: ["pistache-casca", "branco-lasca"],
  },
  {
    id: "choco-dubai", palavra: "Dubai", fundo: [229, 186, 106], tinta: [48, 26, 10],
    pecas: [["kadaif", -.82, -.1, .23, .7, -10], ["amargo-lasca", .86, -.16, .18, .55, 16], ["pistache-verde", .78, .16, .15, 1.35, 12], ["pistache-moido", -.88, .2, .17, .85, -18], ["cacau", -.5, .41, .14, 1.45, 20], ["kadaif-fio", .56, .4, .16, .9, -24]],
    perto: ["kadaif", "amargo-lasca"],
  },
  {
    id: "snickers", palavra: "Snickers", fundo: [240, 178, 122], tinta: [58, 24, 8],
    pecas: [["amendoim-casca", -.82, -.1, .22, .7, -12], ["caramelo", .86, -.16, .18, .55, 14], ["amendoim", .78, .16, .15, 1.35, 14], ["leite-lasca", -.88, .2, .17, .85, 22], ["amendoim-meio", -.5, .41, .14, 1.45, -16], ["caramelo-fita", .56, .4, .17, .9, 12]],
    perto: ["amendoim-casca", "caramelo"],
  },
  {
    id: "opereta", palavra: "Opereta", fundo: [62, 80, 50], tinta: [248, 241, 222], luz: .1,
    pecas: [["caju", -.82, -.1, .19, .7, -14], ["branco-quadrado", .86, -.16, .18, .55, 12], ["amendoa", .78, .16, .15, 1.35, 16], ["castanha-para", -.88, .2, .17, .85, -20], ["avela", -.5, .41, .14, 1.45, 12], ["amendoa-meia", .56, .4, .15, .9, 24]],
    perto: ["caju", "amendoa"],
  },
  {
    id: "prestigio", palavra: "Prestígio", fundo: [190, 213, 221], tinta: [44, 22, 14],
    pecas: [["coco", -.82, -.1, .22, .7, -12], ["amargo-quadrado", .86, -.16, .17, .55, 16], ["coco-lascas", .78, .16, .16, 1.35, 12], ["coco-gomo", -.88, .2, .18, .85, 18], ["amargo-raspa", -.5, .41, .14, 1.45, -18], ["coco-raspa", .56, .4, .17, .9, -16]],
    perto: ["coco-gomo", "amargo-quadrado"],
  },
];

/* Cor e recorte de qualquer Bentôlé, mini ou G (é o mesmo picolé, maior). O
   Framboesa Duo não está na vitrine proteica, mas tem cor e recorte para os cards. */
const FORA_DA_VITRINE = [
  { id: "framboesa-duo", fundo: [243, 193, 205], tinta: [66, 14, 32] },
  // Em validação: sem alegação de proteína, então sem lugar na vitrine "proteica". O
  // Chocolate Belga ainda não tem foto: o cartão é de chocolate e cacau, sem picolé.
  { id: "chocolate-belga", fundo: [229, 172, 144], tinta: [52, 20, 12] },
  { id: "kinder-bueno", fundo: [214, 172, 124], tinta: [42, 19, 8] },
  { id: "ninho-nutella", fundo: [243, 226, 192], tinta: [58, 26, 14] },
];
export function visualPicole(idProduto) {
  const id = String(idProduto).replace(/^bentole-/, "").replace(/-g$/, "");
  const v = String(idProduto).startsWith("bentole-") && [...PICOLES, ...FORA_DA_VITRINE].find((x) => x.id === id);
  return v ? { foto: imagem(`${id}-cartao`), estilo: { "--vt-fundo": `rgb(${v.fundo.join(" ")})`, "--vt-tinta": `rgb(${v.tinta.join(" ")})` } } : null;
}

export const imagem = (nome) => `/novo/picoles/${nome}.webp`;
export const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

/* Fichas + cardápio → o que a abertura mostra. Sabor sem ficha ou sem a
   alegação de proteína sai; mini fora do pedido, sai o preço. */
export function montarPicoles(cardapio) {
  const mini = ((cardapio && cardapio.categorias) || []).flatMap((c) => c.itens).find((i) => i.id === ITEM_MINI);
  return PICOLES.flatMap((v) => {
    const p = PRODUCTS.find((x) => x.id === `bentole-${v.id}`), proteina = p && proteinClaim(p);
    if (!proteina) return [];
    const acucar = sugarClaim(p);
    return [{ luz: .34, ...v, produto: p.id, nome: p.name, frase: p.sub, porcao: p.portionLabel, n: p.nutrition, alegacoes: [proteina, ...(acucar ? [acucar.label] : [])], centavos: mini ? mini.centavos : null }];
  });
}
