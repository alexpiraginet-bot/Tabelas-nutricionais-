// Portfólio de parceiros: quais produtos entram e o que se diz de cada um. Fonte
// única da página (?portfolio) e do PDF (`npm run portfolio:pdf`). Sem JSX, para
// o gerador e o teste importarem.
//
// Nada é digitado: o PDF antigo tinha a lista escrita à mão e saiu dizendo "sem
// glúten" de sabor que contém glúten e "sem lactose" de três que contêm.
import { PRODUCTS, ALLERGENS, PODE_CONTER, AVISO_POLIOL, avisoValidacao, semTabela, sugarClaim, proteinClaim, textoGluten, glutenAConfirmar, avisoMarcas } from "./data.js";

const acha = (id) => PRODUCTS.find((p) => p.id === id);
export const PICOLES = ["pistache-cb", "choco-dubai", "kinder-bueno", "ninho-nutella", "chocolate-belga", "opereta", "snickers", "prestigio", "framboesa-duo"].map((id) => acha(`bentole-${id}`)).filter(Boolean);

// Pote selado de 140 ml: sem peso, tabela nem alérgicos, por decisão do dono
// (24/12/2026). A receita leva mescla e granela, que a ficha do gelato não tem,
// então o número do gelato não serve para o pote. O texto é o da tampa.
export const POTES_CONDICAO = "Sob consulta e sob encomenda";
export const POTES_NOTA = "Peso, tabela nutricional e alérgicos de cada pote são informados na consulta.";
export const POTES = [
  { id: "chocolate-dubai", nome: "Chocolate Dubai", texto: "Chocolate com creme crocante e granela crocante" },
  { id: "pistache", nome: "Pistache", texto: "Pistache mesclado e granela" },
  { id: "doce-de-leite", nome: "Doce de Leite", texto: "Doce de leite mesclado e granela" },
];

const uma = (v) => Math.round(v * 10) / 10;
const numeros = (p) => {
  if (semTabela(p)) return { porcao: p.serving };
  const n = p.nutrition;
  return {
    porcao: p.serving, proteina: uma(n.protein), kcal: Math.round(n.kcal), carboidratos: uma(n.carbs), acucares: uma(n.sugars), adicionados: uma(n.addedSugars),
    gorduras: uma(n.fat), saturadas: uma(n.satFat), fibras: uma(n.fiber),
    // Abaixo de 5 mg por porção declara 0, como na ficha do site.
    sodio: n.sodium < 5 ? 0 : Math.round(n.sodium),
  };
};

/* O que o PDF mostra de um picolé. O teste compara com a cópia salva na última
   geração (scripts/portfolio-pdf.json): cadastro mudou, PDF tem de ser refeito. */
export function fichaPortfolio(p) {
  const g = acha(`${p.id}-g`), acucar = sugarClaim(p);
  return {
    id: p.id, nome: p.name, sub: p.sub, descricao: p.description,
    alegacoes: [proteinClaim(p), acucar?.label].filter(Boolean),
    // A alegação de açúcares não sai sem as frases que a acompanham na ficha.
    notaAcucar: acucar ? [acucar.note, "Este não é um alimento baixo ou reduzido em valor energético."].filter(Boolean).join(" ") : null,
    tamanhos: [p, g].filter(Boolean).map(numeros),
    ingredientes: p.ingredients.map((i) => i.name),
    contem: ALLERGENS[p.id] || [], podeConter: PODE_CONTER,
    // Ficha em validação ou estimada: o parceiro lê isso na página do sabor.
    situacao: p.emValidacao ? avisoValidacao(p) : p.estimated ? "Valores nutricionais estimados, sujeitos a confirmação por análise." : null,
    emValidacao: !!p.emValidacao, semTabela: semTabela(p), textoGluten: textoGluten(p), glutenAConfirmar: glutenAConfirmar(p),
    gluten: p.flags.gluten, lactose: p.flags.lactose, aviso: p.hasPolyols ? AVISO_POLIOL : null,
  };
}
export const MARCAS_NOTA = avisoMarcas(PICOLES);
export const fichasPortfolio = () => PICOLES.map(fichaPortfolio);
