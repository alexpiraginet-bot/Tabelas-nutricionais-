// Trava o brinquedo de peptídeos do protótipo /novo: letra → aminoácido,
// contagem de ligações e a ordem de grandeza de resíduos por grama.
import assert from "node:assert/strict";
import { AMINO, ESSENCIAIS, BCAA, sintetizar, soLetras, residuosEm, MAX_RESIDUOS } from "../src/novo/peptideo.js";

assert.equal(Object.keys(AMINO).length, 22, "20 proteinogênicos + U + O");
assert.equal(Object.values(AMINO).filter((a) => !a.raro).length, 20);
assert.equal(new Set(Object.values(AMINO).map((a) => a.tri)).size, 22, "código de três letras não repete");
assert.equal(ESSENCIAIS.length, 9);
assert.ok(BCAA.every((l) => ESSENCIAIS.includes(l)), "BCAA são essenciais");

assert.equal(soLetras("Pistáche & Cia. 3"), "PISTACHECIA");

const whey = sintetizar("whey");
assert.equal(whey.formula, "Trp–His–Glu–Tyr");
assert.equal(whey.tipo, "tetrapeptídeo");
assert.equal(whey.ligacoes, 3);
assert.equal(whey.aguas, 3);
assert.equal(whey.essenciais, 2, "W e H");

const gelato = sintetizar("Gelato");
assert.equal(gelato.formula, "Gly–Glu–Leu–Ala–Thr–Pyl");
assert.equal(gelato.residuos[5].raro, true, "O é pirrolisina, rara");

const bento = sintetizar("Bentô");
assert.deepEqual(bento.fora, ["B"], "B é código ambíguo, fica de fora");
assert.equal(bento.formula, "Glu–Asn–Thr–Pyl");

assert.equal(sintetizar("").tipo, null);
assert.equal(sintetizar("123 !").n, 0);
assert.equal(sintetizar("a".repeat(500)).n, MAX_RESIDUOS);

assert.equal(residuosEm(0), null);
assert.equal(residuosEm("x"), null);
const dez = residuosEm(10);
assert.ok(Math.abs(dez.total - (10 / 110) * 6.02214076e23) < 1e9);
assert.equal(dez.exp, 22);
assert.equal(dez.mantissa, 5.5);

console.log("OK  peptídeos: nomenclatura, ligações e ordem de grandeza");
