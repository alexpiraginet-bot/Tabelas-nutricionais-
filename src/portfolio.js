// Portfólio de parceiros: quais produtos entram e o que se diz de cada um. Fonte
// única da página (?portfolio) e do PDF (`npm run portfolio:pdf`). Sem JSX, para
// o gerador e o teste importarem.
//
// Nada é digitado: o PDF antigo tinha a lista escrita à mão e saiu dizendo "sem
// glúten" de sabor que contém glúten e "sem lactose" de três que contêm.
import { PRODUCTS, ALLERGENS, PODE_CONTER, AVISO_POLIOL, sugarClaim, proteinClaim } from "./data.js";

const acha = (id) => PRODUCTS.find((p) => p.id === id);
export const PICOLES = ["pistache-cb", "choco-dubai", "opereta", "snickers", "prestigio", "framboesa-duo"].map((id) => acha(`bentole-${id}`)).filter(Boolean);
export const POTES = ["chocolate-dubai", "pistache", "doce-de-leite"].map(acha).filter(Boolean);

const uma = (v) => Math.round(v * 10) / 10;
const numeros = (p) => {
  const n = p.nutrition;
  return {
    porcao: p.serving, proteina: uma(n.protein), kcal: Math.round(n.kcal), carboidratos: uma(n.carbs), acucares: uma(n.sugars), adicionados: uma(n.addedSugars),
    gorduras: uma(n.fat), saturadas: uma(n.satFat), fibras: uma(n.fiber),
    // Abaixo de 5 mg por porção declara 0, como na ficha do site.
    sodio: n.sodium < 5 ? 0 : Math.round(n.sodium),
  };
};

/* O que o PDF mostra de um produto. O teste compara com a cópia salva na última
   geração (scripts/portfolio-pdf.json): cadastro mudou, PDF tem de ser refeito. */
export function fichaPortfolio(p) {
  const g = p.category === "bentole" ? acha(`${p.id}-g`) : null, acucar = sugarClaim(p);
  return {
    id: p.id, nome: p.name, sub: p.sub, descricao: p.description,
    alegacoes: [proteinClaim(p), acucar?.label].filter(Boolean),
    // A alegação de açúcares não sai sem as frases que a acompanham na ficha.
    notaAcucar: acucar ? [acucar.note, "Este não é um alimento baixo ou reduzido em valor energético."].filter(Boolean).join(" ") : null,
    tamanhos: [p, g].filter(Boolean).map(numeros),
    ingredientes: p.ingredients.map((i) => i.name),
    contem: ALLERGENS[p.id] || [], podeConter: PODE_CONTER,
    gluten: p.flags.gluten, lactose: p.flags.lactose, aviso: p.hasPolyols ? AVISO_POLIOL : null,
  };
}
export const fichasPortfolio = () => [...PICOLES, ...POTES].map(fichaPortfolio);
