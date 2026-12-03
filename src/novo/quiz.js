// "Qual é o meu sabor?" — a regra do quiz, separada da tela para o teste
// importar. É a MESMA do QuizModal em produção (src/modals.jsx): objetivo vale
// 3, momento vale 2, e um sorteio pequeno desempata. Quando o site novo for
// para produção, as duas telas devem passar a usar esta função.
//
// Uma diferença de propósito: com restrição e nenhum sabor que a atenda, aqui
// volta null (a tela diz que não achou). Lá voltava o primeiro do catálogo,
// que podia justamente ter o que a pessoa pediu para evitar.
import { PRODUCTS, QUIZ } from "../data.js";

export const PERGUNTAS = QUIZ.map((q) => ({ pergunta: q.q, opcoes: q.opts.map((o) => ({ rotulo: o.label, valor: o.val })) }));

const HUMOR = { proteina: "proteina", refrescante: "refrescante", indulgente: "indulgente", premium: "premium", postreino: "postreino", comfort: "comfort", lanche: "leve", surprise: null };

export function saborIdeal([objetivo, restricao, momento], sorteio = Math.random) {
  let lista = PRODUCTS;
  if (restricao === "nogluten" || restricao === "both") lista = lista.filter((p) => !p.flags.gluten);
  if (restricao === "nolactose" || restricao === "both") lista = lista.filter((p) => !p.flags.lactose);
  if (!lista.length) return null;
  const a = HUMOR[objetivo], b = HUMOR[momento];
  return lista
    .map((p) => ({ p, n: (a && p.moods.includes(a) ? 3 : 0) + (b && p.moods.includes(b) ? 2 : 0) + sorteio() * 0.5 }))
    .sort((x, y) => y.n - x.n)[0].p;
}
