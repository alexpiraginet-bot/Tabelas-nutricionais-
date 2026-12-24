/* Tudo o que o site diz, num lugar só. Regra: nada inventado. Preço, número,
   prazo e alegação vêm do cadastro ou do dono; o que faltar fica "[FALTA DADO]"
   (scripts/conferir.cjs lista) ou some da tela (null).

   Já existe cadastro (banco, API, planilha)? Importe dele e monte ITENS a partir
   dele, em vez de copiar: número copiado envelhece sem ninguém ver. */
export const TEXTOS = {
  marca: "[MARCA]", titulo: "[Frase da marca]", apoio: "[O que é, em uma frase.]",
  linha: "[Título da linha]", sobre: "[Título]", sobreTexto: "[Texto curto.]",
  precoDe: "a partir de", // preço único? null
  fecho: "[Chamada final]", legal: "[Razão social, CNPJ, endereço]",
};
/* Uma ação principal no site inteiro: o mesmo nome e o mesmo destino em todo botão. */
export const ACAO = { rotulo: "[AÇÃO]", href: "#contato" };
export const RODAPE = []; // [["Instagram", "https://…"], …]
export const FOTOS = { sobre: null }; // foto real, ou null (o espaço some)

/* Tela das fotos recortadas (a --tela do recorte.py). Picolé, garrafa: [620, 1500].
   Copo: [820, 1400]. Caixa, prato: [1200, 1200]. Tamanho, inclinação e cartões se
   ajustam por ela. */
export const TELA = [620, 1500];

/* 3 a 7 itens. `foto`: recorte com transparência, feito por scripts/recorte.py;
   null mostra "Falta a foto". `palavra`: curta (até 9 letras), vai atrás do produto.
   `pecas`: até 6 imagens soltas do que o produto leva de verdade; `perto`: duas, já
   desfocadas (recorte.py --peca faz as duas versões). */
export const ITENS = [
  { id: "um", nome: "[Produto 1]", palavra: "Um", frase: null, fundo: [206, 216, 156], tinta: [35, 43, 18], foto: null, mini: null, textura: null, pecas: [], perto: [], preco: null, numeros: [], texto: null, detalhes: [] },
  { id: "dois", nome: "[Produto 2]", palavra: "Dois", frase: null, fundo: [243, 193, 205], tinta: [66, 14, 32], foto: null, mini: null, textura: null, pecas: [], perto: [], preco: null, numeros: [], texto: null, detalhes: [] },
  { id: "tres", nome: "[Produto 3]", palavra: "Três", frase: null, fundo: [190, 213, 221], tinta: [24, 36, 46], foto: null, mini: null, textura: null, pecas: [], perto: [], preco: null, numeros: [], texto: null, detalhes: [] },
];
/* numeros: [{ rotulo: "de proteína", valor: "10", unidade: "g", maior: true }]
   detalhes: [["Peso", "55 g"], …]   preco: em centavos, inteiro. */
