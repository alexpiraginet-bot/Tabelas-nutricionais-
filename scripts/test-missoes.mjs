// Trava a caça aos vouchers: o ponto exato nunca sai para o público, o círculo
// sempre contém o esconderijo, missão agendada não aparece, e o "achei" só
// derruba a missão com o número certo, uma vez só. Sem rede: o Redis é falso.
import assert from "node:assert/strict";
import {
  areaPublica, distanciaM, raioValido, lerCoordenadas, montarMissao, campanhaPublica, missaoPublica,
  validarAchado, primeiroNome, RAIO_MIN_M, RAIO_MAX_M, DESLOC_MAX,
} from "../lib/missoes.mjs";

let n = 0;
const caso = async (nome, fn) => { await fn(); n++; console.log(`  ok  ${nome}`); };
const PONTO = { lat: -20.297612, lng: -40.295811 };
const FOTO = "data:image/jpeg;base64," + "A".repeat(2000);

console.log("Regras");
await caso("o círculo público sempre contém o esconderijo e nunca centra nele", () => {
  for (let i = 0; i < 2000; i++) {
    const r = 80 + (i % 700);
    const a = areaPublica(PONTO, r);
    const d = distanciaM(a.centro, PONTO);
    assert.ok(d < a.raioM * (DESLOC_MAX + 0.01), `ponto fora do círculo: ${d} de ${a.raioM}`);
    assert.ok(d > a.raioM * 0.2, `centro em cima do ponto: ${d}`);
  }
});
await caso("raio fica entre o mínimo e o máximo", () => {
  assert.equal(raioValido(5), RAIO_MIN_M); assert.equal(raioValido(99999), RAIO_MAX_M); assert.equal(raioValido("x"), 200);
});
await caso("lê coordenadas e links de mapa", () => {
  assert.deepEqual(lerCoordenadas("-20.2976, -40.2958"), { lat: -20.2976, lng: -40.2958 });
  assert.deepEqual(lerCoordenadas("https://www.google.com/maps/@-20.31,-40.29,17z"), { lat: -20.31, lng: -40.29 });
  assert.deepEqual(lerCoordenadas("https://maps.google.com/?q=-20.31,-40.29"), { lat: -20.31, lng: -40.29 });
  assert.deepEqual(lerCoordenadas("https://www.google.com/maps/place/X/data=!3d-20.3!4d-40.28"), { lat: -20.3, lng: -40.28 });
  assert.equal(lerCoordenadas("praia do canto"), null);
});
await caso("editar só o texto não move o círculo; mudar o ponto move", () => {
  const a = montarMissao({ ...PONTO, codinome: "Farol", raioM: 200 }, null, { novoId: "m1" }).missao;
  const b = montarMissao({ ...PONTO, codinome: "Farol 2", raioM: 200 }, a).missao;
  assert.deepEqual(b.centro, a.centro);
  const c = montarMissao({ lat: -20.31, lng: -40.29, codinome: "Farol", raioM: 200 }, a).missao;
  assert.notDeepEqual(c.centro, a.centro);
});
await caso("o público não recebe ponto exato, número do cartão nem dados de quem achou", () => {
  const m = montarMissao({ ...PONTO, codinome: "Farol", numeroCartao: "BG 987654", status: "ativa" }, null, { novoId: "m1" }).missao;
  const p = missaoPublica({ ...m, achadoPor: "a1", status: "encontrada", achadorPublico: "Ana S." });
  const txt = JSON.stringify(p);
  assert.ok(!("lat" in p) && !("lng" in p) && !("numeroCartao" in p) && !("achadoPor" in p));
  assert.ok(!txt.includes(String(PONTO.lat)) && !txt.includes("987654"));
});
await caso("campanha desligada não mostra nada; agendada só conta", () => {
  const agora = 1_000_000;
  const ativa = { ...montarMissao({ ...PONTO, codinome: "A", status: "ativa" }, null, { novoId: "a", agora }).missao };
  const futura = { ...montarMissao({ ...PONTO, codinome: "B", status: "ativa", liberarEm: agora + 5000 }, null, { novoId: "b", agora }).missao };
  const rasc = montarMissao({ ...PONTO, codinome: "C" }, null, { novoId: "c", agora }).missao;
  assert.deepEqual(campanhaPublica({ ativa: false }, [ativa], agora), { ativa: false });
  const c = campanhaPublica({ ativa: true }, [ativa, futura, rasc], agora);
  assert.deepEqual(c.missoes.map((m) => m.id), ["a"]);
  assert.equal(c.proxima, agora + 5000); assert.equal(c.agendadas, 1);
  assert.equal(campanhaPublica({ ativa: true }, [futura], agora + 6000).missoes.length, 1);
});
await caso("achei exige nome e sobrenome, foto, regulamento e 18 anos", () => {
  assert.ok(validarAchado({}).erros.length >= 4);
  const ok = validarAchado({ nome: "Ana Souza", foto: FOTO, regulamento: true, maior18: true, instagram: "@@ana.s", numero: "BG 0042" });
  assert.equal(ok.dados.instagram, "@ana.s"); assert.equal(ok.dados.numero, "42"); assert.equal(ok.dados.mostrarNome, false);
  assert.ok(validarAchado({ nome: "Ana Souza", foto: "data:text/html;base64,AAAA", regulamento: true, maior18: true }).erros);
});
await caso("nome público é o primeiro nome e a inicial", () => {
  assert.equal(primeiroNome("ana maria souza"), "Ana S."); assert.equal(primeiroNome("Bruno"), "Bruno");
});

await caso("repintura: água some, avenida azul-noite, rua lilás, nome e textura viram terra", async () => {
  const { repintar, PALETA } = await import("../src/missoes/recolorir.js");
  const W = 15;
  const bloco = (pinta) => { const d = new Uint8ClampedArray(W * W * 4); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = pinta(x, y); d.set([...c, 255], (y * W + x) * 4); } return { data: d, width: W, height: W }; };
  const px = (img, x, y) => [...img.data.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
  const liso = (c) => repintar(bloco(() => c));
  assert.equal(px(liso([170, 211, 223]), 7, 7)[3], 0, "água do OSM fica transparente");
  assert.deepEqual(px(liso([252, 214, 164]), 7, 7).slice(0, 3), PALETA.noite, "avenida primária");
  assert.equal(px(liso([170, 224, 203]), 7, 7)[3], 255, "quadra esportiva não vira mar");
  assert.deepEqual(px(liso([242, 239, 233]), 7, 7).slice(0, 3), PALETA.terra, "terra");
  assert.deepEqual(px(liso([224, 223, 223]), 7, 7).slice(0, 3), PALETA.terra, "área urbana vira terra lisa");
  assert.deepEqual(px(liso([217, 208, 201]), 7, 7).slice(0, 3), PALETA.terra, "prédios viram terra lisa");
  assert.deepEqual(px(liso([173, 209, 158]), 7, 7).slice(0, 3), PALETA.terra, "mata no tom da terra");
  // Rua fina fica; contorno branco colado numa letra escura some.
  const misto = repintar(bloco((x, y) => (y === 7 ? [255, 255, 255] : x === 2 && y < 4 ? [30, 30, 30] : x === 3 && y < 4 ? [255, 255, 255] : [242, 239, 233])));
  assert.deepEqual(px(misto, 10, 7).slice(0, 3), PALETA.rua, "rua de 1 px fica");
  assert.deepEqual(px(misto, 3, 1).slice(0, 3), PALETA.terra, "contorno de letra some");
  assert.deepEqual(px(misto, 2, 1).slice(0, 3), PALETA.terra, "letra some");
  assert.deepEqual(px(liso([40, 40, 40]), 7, 7).slice(0, 3), PALETA.terra, "texto escuro some");
});

// ---------- API com Redis falso ----------
const db = new Map();
const exec = (c) => {
  const [op, k, ...a] = c; const O = op.toUpperCase();
  const h = () => { if (!db.has(k)) db.set(k, new Map()); return db.get(k); };
  if (O === "GET") return db.has(k) ? db.get(k) : null;
  if (O === "SET") { if (a.includes("NX") && db.has(k)) return null; db.set(k, a[0]); return "OK"; }
  if (O === "DEL") return db.delete(k) ? 1 : 0;
  if (O === "INCR") { const v = Number(db.get(k) || 0) + 1; db.set(k, String(v)); return v; }
  if (O === "EXPIRE") return 1;
  if (O === "HSET") { h().set(a[0], a[1]); return 1; }
  if (O === "HGET") return db.has(k) ? db.get(k).get(a[0]) ?? null : null;
  if (O === "HDEL") return db.has(k) && db.get(k).delete(a[0]) ? 1 : 0;
  if (O === "HGETALL") return db.has(k) ? [...db.get(k)].flat() : [];
  throw new Error("comando não simulado: " + O);
};
globalThis.fetch = async (url, init) => {
  const corpo = JSON.parse(init.body);
  const out = String(url).endsWith("/pipeline") ? corpo.map((c) => ({ result: exec(c) })) : { result: exec(corpo) };
  return { ok: true, status: 200, json: async () => out, text: async () => JSON.stringify(out) };
};
process.env.KV_REST_API_URL = "https://kv.falso";
process.env.KV_REST_API_TOKEN = "t";
process.env.PANEL_KEY = "senha";
const { default: handler } = await import("../api/missoes.js");

const chamar = async ({ method = "GET", query = {}, body, key, ip = "1.1.1.1" }) => {
  const req = { method, query, body, headers: { authorization: key ? "Bearer " + key : "", "x-forwarded-for": ip } };
  let status = 200, json; const headers = {};
  const res = { setHeader: (k, v) => { headers[k] = v; }, status(s) { status = s; return this; }, json(j) { json = j; return this; }, end() { return this; } };
  await handler(req, res);
  return { status, json, headers };
};

console.log("API");
let m1, m2;
await caso("sem senha não salva missão", async () => {
  const r = await chamar({ method: "POST", body: { action: "salvar", missao: { ...PONTO, codinome: "X" } } });
  assert.equal(r.status, 401);
});
await caso("painel cria missões e liga a campanha", async () => {
  m1 = (await chamar({ method: "POST", key: "senha", body: { action: "salvar", missao: { ...PONTO, codinome: "Farol", bairro: "Praia do Canto", numeroCartao: "0042", status: "ativa", raioM: 150 } } })).json.missao;
  m2 = (await chamar({ method: "POST", key: "senha", body: { action: "salvar", missao: { lat: -20.27, lng: -40.3, codinome: "Píer", status: "ativa" } } })).json.missao;
  const c = await chamar({ method: "POST", key: "senha", body: { action: "campanha", campanha: { ativa: true, titulo: "Caça Bentô" } } });
  assert.equal(c.json.campanha.ativa, true);
});
await caso("GET público não traz o ponto exato nem o número", async () => {
  const r = await chamar({});
  const txt = JSON.stringify(r.json);
  assert.equal(r.json.ativas, 2);
  assert.ok(!txt.includes(String(PONTO.lat)) && !txt.includes("numeroCartao") && !txt.includes('"lat":-20.27,'));
  assert.match(r.headers["Cache-Control"], /s-maxage/);
});
await caso("número errado não derruba a missão", async () => {
  const r = await chamar({ method: "POST", body: { action: "achei", missaoId: m1.id, nome: "Ana Souza", foto: FOTO, regulamento: true, maior18: true, numero: "41" } });
  assert.equal(r.status, 400);
  assert.equal((await chamar({})).json.ativas, 2);
});
await caso("número certo confirma e a missão vira encontrada, só com o primeiro nome se autorizado", async () => {
  const r = await chamar({ method: "POST", body: { action: "achei", missaoId: m1.id, nome: "Ana Souza", foto: FOTO, regulamento: true, maior18: true, numero: "42", mostrarNome: true } });
  assert.equal(r.json.status, "confirmado");
  const pub = (await chamar({})).json.missoes.find((m) => m.id === m1.id);
  assert.equal(pub.status, "encontrada"); assert.equal(pub.achador, "Ana S.");
});
await caso("segundo achei na mesma missão é recusado", async () => {
  const r = await chamar({ method: "POST", ip: "2.2.2.2", body: { action: "achei", missaoId: m1.id, nome: "Beto Lima", foto: FOTO, regulamento: true, maior18: true, numero: "42" } });
  assert.equal(r.status, 409);
});
await caso("sem número cadastrado, o achei fica para a equipe conferir", async () => {
  const r = await chamar({ method: "POST", body: { action: "achei", missaoId: m2.id, nome: "Caio Reis", foto: FOTO, regulamento: true, maior18: true } });
  assert.equal(r.json.status, "pendente");
  const pub = (await chamar({})).json.missoes.find((m) => m.id === m2.id);
  assert.equal(pub.status, "ativa"); assert.equal(pub.conferindo, true); assert.equal(pub.achador, "");
  const dup = await chamar({ method: "POST", body: { action: "achei", missaoId: m2.id, nome: "Caio Reis", foto: FOTO, regulamento: true, maior18: true } });
  assert.equal(dup.status, 409);
});
await caso("painel vê os achados sem a foto, pega a foto à parte e confirma", async () => {
  const adm = (await chamar({ query: { admin: "1" }, key: "senha" })).json;
  assert.equal(adm.achados.length, 2);
  assert.ok(!JSON.stringify(adm.achados).includes("base64"));
  const pend = adm.achados.find((a) => a.status === "pendente");
  assert.equal((await chamar({ query: { foto: pend.id }, key: "senha" })).json.foto, FOTO);
  assert.equal((await chamar({ query: { foto: pend.id } })).status, 401);
  const c = await chamar({ method: "POST", key: "senha", body: { action: "conferir", achadoId: pend.id, decisao: "confirmar" } });
  assert.equal(c.json.achado.status, "confirmado");
  const pub = (await chamar({})).json.missoes.find((m) => m.id === m2.id);
  assert.equal(pub.status, "encontrada"); assert.equal(pub.achador, "", "sem autorização, o nome não aparece");
});
await caso("apagar o registro apaga a foto (LGPD)", async () => {
  const adm = (await chamar({ query: { admin: "1" }, key: "senha" })).json;
  const a = adm.achados[0];
  await chamar({ method: "POST", key: "senha", body: { action: "apagarAchado", achadoId: a.id } });
  assert.equal((await chamar({ query: { foto: a.id }, key: "senha" })).json.foto, null);
});
await caso("campanha desligada: o site não mostra nada e o achei é recusado", async () => {
  await chamar({ method: "POST", key: "senha", body: { action: "campanha", campanha: { ativa: false } } });
  assert.deepEqual(Object.keys((await chamar({})).json).sort(), ["agora", "ativa", "ok"]);
  const m3 = (await chamar({ method: "POST", key: "senha", body: { action: "salvar", missao: { ...PONTO, codinome: "Z", status: "ativa" } } })).json.missao;
  const r = await chamar({ method: "POST", ip: "3.3.3.3", body: { action: "achei", missaoId: m3.id, nome: "Ana Souza", foto: FOTO, regulamento: true, maior18: true } });
  assert.equal(r.status, 404);
});

console.log(`\n${n} casos ok`);
