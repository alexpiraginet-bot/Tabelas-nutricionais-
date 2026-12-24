// Sabor de Natal do Bistrô (24/12/2026): o que o dono mandou na arte e na
// mensagem. Sem JSX, para o teste importar.
//
// A seção só aparece enquanto o PEDIDO ONLINE listar o sabor: desligou no
// totem, some daqui sozinha, sem deploy. O preço também é o de lá. Não há ficha
// técnica deste sabor, então nada de proteína, caloria ou alegação na tela.
// "Pode conter glúten" é pedido do dono, pela cobertura com confeitos.
import { ITEM_MINI } from "./picoles.js";

export const NATAL = {
  sabor: "Cheesecake com Frutas Vermelhas e Amarena", // o nome no cadastro do totem
  resumo: "Edição limitada de Natal",
  gluten: "Pode conter glúten",
  lojas: "Praia do Canto e Jardim Camburi",
  foto: "/novo/natal/cheesecake.webp",
};

export const temNatal = (item) => !!item && item.id === ITEM_MINI && Array.isArray(item.sabores) && item.sabores.includes(NATAL.sabor);

/* Cardápio do pedido → o sabor de Natal com o preço de lá, ou null. */
export function natalNoPedido(cardapio) {
  const item = ((cardapio && cardapio.categorias) || []).flatMap((c) => c.itens || []).find(temNatal);
  return item ? { ...NATAL, centavos: item.centavos } : null;
}
