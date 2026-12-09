// Caça aos vouchers: missões no mapa + "achei" de quem encontrou o cartão.
//
// GET  público                → a campanha como o site mostra (sem ponto exato).
// GET  ?admin=1   (PANEL_KEY) → tudo, para o painel: missões completas e achados (sem foto).
// GET  ?foto=<id> (PANEL_KEY) → a foto de um achado.
// POST público {action:"achei"} → registra quem achou (nome + foto obrigatórios).
// POST (PANEL_KEY) {action: "salvar" | "status" | "excluir" | "campanha" | "conferir" | "apagarAchado"}.
//
// Regras puras (área pública, validação, o que sai para o público) em lib/missoes.mjs.
// Dados no mesmo Redis do resto do site:
//   missoes:campanha        JSON da campanha (ativa, título, recompensa, regulamento)
//   missoes:m               HASH id → missão (com o ponto exato: só o painel lê)
//   missoes:achados         HASH id → achado (sem a foto)
//   missoes:foto:<achado>   data URL da foto, expira em 180 dias
//   missoes:vencedor:<id>   trava: só o primeiro achado confirmado leva a missão
import crypto from "node:crypto";
import { sendTelegram, esc } from "../lib/telegram.js";
import {
  campanhaPublica, montarMissao, validarAchado, liberada, primeiroNome, normalizarNumero, STATUS, FOTO_DIAS,
} from "../lib/missoes.mjs";

function findKV() {
  let url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  let token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    for (const k of Object.keys(process.env)) {
      if (!url && /REST_API_URL$/.test(k)) url = process.env[k];
      if (!token && /REST_API_TOKEN$/.test(k) && !/READ_ONLY/.test(k)) token = process.env[k];
    }
  }
  return { url, token };
}
const { url: KV_URL, token: KV_TOKEN } = findKV();
const PANEL_KEY = process.env.PANEL_KEY;

const K_CAMPANHA = "missoes:campanha";
const K_MISSOES = "missoes:m";
const K_ACHADOS = "missoes:achados";
const kFoto = (id) => "missoes:foto:" + id;
const kVencedor = (id) => "missoes:vencedor:" + id;

function getKey(req) {
  const h = req.headers.authorization || "";
  if (h.startsWith("Bearer ")) return h.slice(7);
  return "";
}
function authed(req) {
  if (!PANEL_KEY) return false;
  const a = Buffer.from(String(getKey(req))), b = Buffer.from(String(PANEL_KEY));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const LIMITE_CORPO = 900_000; // foto já reduzida no aparelho + campos
function readRaw(req) {
  if (req.body !== undefined && req.body !== null) return Promise.resolve(req.body);
  return new Promise((resolve) => {
    let d = ""; let grande = false;
    req.on("data", (c) => { if (grande) return; d += c; if (d.length > LIMITE_CORPO) { grande = true; d = ""; } });
    req.on("end", () => resolve(grande ? { __grande: true } : d)); req.on("error", () => resolve(""));
  });
}

// Banco que recusa comando não pode parecer banco vazio (mesma regra do sorteio).
const KV_RECUSOU = (s, corpo) => new Error(
  "O banco recusou o comando (HTTP " + s + "). Isto NÃO significa que os dados sumiram. " + String(corpo || "").slice(0, 200));
async function pipeline(cmds) {
  const r = await fetch(KV_URL + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + KV_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!r.ok) throw KV_RECUSOU(r.status, await r.text().catch(() => ""));
  const j = await r.json();
  for (const x of j) if (x && x.error) throw new Error("kv: " + x.error);
  return j.map((x) => (x && "result" in x ? x.result : x));
}
async function cmd(args) {
  const r = await fetch(KV_URL, { method: "POST", headers: { Authorization: "Bearer " + KV_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw KV_RECUSOU(r.status, await r.text().catch(() => ""));
  const j = await r.json();
  if (j && j.error) throw new Error("kv: " + j.error);
  return j.result;
}
const parse = (x) => { try { return JSON.parse(x); } catch { return null; } };
function hashParaLista(flat) {
  // HGETALL da Upstash vem como [campo, valor, campo, valor…]
  const out = [];
  if (Array.isArray(flat)) for (let i = 1; i < flat.length; i += 2) { const v = parse(flat[i]); if (v) out.push(v); }
  else if (flat && typeof flat === "object") for (const v of Object.values(flat)) { const p = parse(v); if (p) out.push(p); }
  return out;
}
async function lerMissoes() { return hashParaLista(await cmd(["HGETALL", K_MISSOES])); }
async function lerMissao(id) { return parse(await cmd(["HGET", K_MISSOES, id])); }
async function gravarMissao(m) { await cmd(["HSET", K_MISSOES, m.id, JSON.stringify(m)]); }
async function lerAchados() { return hashParaLista(await cmd(["HGETALL", K_ACHADOS])); }
async function lerCampanha() { return parse(await cmd(["GET", K_CAMPANHA])) || { ativa: false }; }

function corsOrigin(req) {
  const o = req.headers.origin || "";
  try { const h = new URL(o).hostname; if (h === "bentogelateria.com" || h.endsWith(".bentogelateria.com") || h.endsWith(".vercel.app")) return o; } catch { /* */ }
  return "";
}
function ipOf(req) { return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(); }
const ipHash = (ip) => crypto.createHash("sha256").update("missoes|" + ip).digest("hex").slice(0, 16);
async function contar(chave, janelaS) {
  const [n] = await pipeline([["INCR", chave], ["EXPIRE", chave, janelaS]]);
  return Number(n);
}
const novoId = (p) => p + crypto.randomBytes(5).toString("hex");

async function recontarPendentes(missaoId, achados) {
  const m = await lerMissao(missaoId);
  if (!m) return;
  const lista = achados || await lerAchados();
  m.pendentes = lista.filter((a) => a.missaoId === missaoId && a.status === "pendente").length;
  await gravarMissao(m);
}

async function marcarEncontrada(m, achado) {
  // A trava garante um vencedor só, mesmo com dois "achei" no mesmo segundo.
  const ok = await cmd(["SET", kVencedor(m.id), achado.id, "NX"]);
  if (ok !== "OK") return false;
  const atual = (await lerMissao(m.id)) || m;
  atual.status = "encontrada";
  atual.encontradaEm = Date.now();
  atual.achadoPor = achado.id;
  atual.achadorPublico = achado.mostrarNome ? primeiroNome(achado.nome) : "";
  await gravarMissao(atual);
  return true;
}

export default async function handler(req, res) {
  const origin = corsOrigin(req);
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (!KV_URL || !KV_TOKEN) { res.status(503).json({ ok: false, error: "Banco (Redis/KV) não configurado." }); return; }

  try {
    if (req.method === "GET") return await get(req, res);
    if (req.method === "POST") return await post(req, res);
    res.status(405).end();
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    res.status(500).json({ ok: false, error: String((e && e.message) || e) });
  }
}

async function get(req, res) {
  const q = req.query || {};
  if (q.admin || q.foto) {
    res.setHeader("Cache-Control", "no-store");
    if (!authed(req)) { res.status(401).json({ ok: false, error: "Senha incorreta." }); return; }
    if (q.foto) {
      const foto = await cmd(["GET", kFoto(String(q.foto).slice(0, 40))]);
      res.status(200).json({ ok: true, foto: foto || null });
      return;
    }
    const [campanha, missoes, achados] = await Promise.all([lerCampanha(), lerMissoes(), lerAchados()]);
    missoes.sort((a, b) => Number(b.criadaEm || 0) - Number(a.criadaEm || 0));
    achados.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
    res.status(200).json({ ok: true, campanha, missoes, achados, agora: Date.now() });
    return;
  }
  const [campanha, missoes] = await Promise.all([lerCampanha(), lerMissoes()]);
  // Cache curto na borda: a home inteira pergunta isto, e o "achei" aparece em segundos.
  res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=45");
  res.status(200).json({ ok: true, ...campanhaPublica(campanha, missoes), agora: Date.now() });
}

async function post(req, res) {
  res.setHeader("Cache-Control", "no-store");
  let body = await readRaw(req);
  if (body && body.__grande) { res.status(413).json({ ok: false, error: "A foto ficou grande demais. Tente de novo." }); return; }
  if (typeof body === "string") body = parse(body) || {};
  if (!body || typeof body !== "object") body = {};

  if (body.action === "achei") return achei(req, res, body);
  if (!authed(req)) { res.status(401).json({ ok: false, error: "Senha incorreta." }); return; }

  if (body.action === "campanha") {
    const c = body.campanha || {};
    const atual = await lerCampanha();
    const nova = {
      ...atual,
      ativa: c.ativa === true,
      titulo: String(c.titulo ?? atual.titulo ?? "").trim().slice(0, 60),
      recompensa: String(c.recompensa ?? atual.recompensa ?? "R$ 100").trim().slice(0, 30),
      regulamento: /^https:\/\//.test(String(c.regulamento || "")) ? String(c.regulamento).slice(0, 300) : "",
      atualizadaEm: Date.now(),
    };
    await cmd(["SET", K_CAMPANHA, JSON.stringify(nova)]);
    res.status(200).json({ ok: true, campanha: nova });
    return;
  }

  if (body.action === "salvar") {
    const e = body.missao || {};
    const anterior = e.id ? await lerMissao(String(e.id)) : null;
    if (e.id && !anterior) { res.status(404).json({ ok: false, error: "Missão não encontrada." }); return; }
    if (anterior && anterior.status === "encontrada" && e.status && e.status !== "encontrada") {
      res.status(409).json({ ok: false, error: "Missão já encontrada não volta a ficar ativa." }); return;
    }
    const r = montarMissao(e, anterior, { novoId: novoId("m") });
    if (r.erros) { res.status(400).json({ ok: false, error: r.erros.join(" ") }); return; }
    await gravarMissao(r.missao);
    res.status(200).json({ ok: true, missao: r.missao, aviso: r.aviso || "" });
    return;
  }

  if (body.action === "status") {
    const m = await lerMissao(String(body.id || ""));
    if (!m) { res.status(404).json({ ok: false, error: "Missão não encontrada." }); return; }
    const st = String(body.status || "");
    if (!STATUS.includes(st) || st === "encontrada") { res.status(400).json({ ok: false, error: "Status inválido." }); return; }
    if (m.status === "encontrada") { res.status(409).json({ ok: false, error: "Missão já encontrada." }); return; }
    m.status = st;
    if (st === "ativa") {
      if (body.agora) m.liberarEm = null;
      if (!m.publicadaEm) m.publicadaEm = m.liberarEm && m.liberarEm > Date.now() ? m.liberarEm : Date.now();
    }
    m.atualizadaEm = Date.now();
    await gravarMissao(m);
    res.status(200).json({ ok: true, missao: m });
    return;
  }

  if (body.action === "excluir") {
    const id = String(body.id || "");
    await pipeline([["HDEL", K_MISSOES, id], ["DEL", kVencedor(id)]]);
    res.status(200).json({ ok: true });
    return;
  }

  if (body.action === "conferir") {
    const a = parse(await cmd(["HGET", K_ACHADOS, String(body.achadoId || "")]));
    if (!a) { res.status(404).json({ ok: false, error: "Registro não encontrado." }); return; }
    const m = await lerMissao(a.missaoId);
    if (body.decisao === "confirmar") {
      if (!m) { res.status(404).json({ ok: false, error: "A missão deste registro foi excluída." }); return; }
      if (!(await marcarEncontrada(m, a))) { res.status(409).json({ ok: false, error: "Esta missão já tem um achado confirmado." }); return; }
      a.status = "confirmado";
    } else if (body.decisao === "recusar") {
      a.status = "recusado";
    } else { res.status(400).json({ ok: false, error: "Decisão inválida." }); return; }
    a.conferidoEm = Date.now();
    await cmd(["HSET", K_ACHADOS, a.id, JSON.stringify(a)]);
    if (m) await recontarPendentes(m.id);
    res.status(200).json({ ok: true, achado: a });
    return;
  }

  if (body.action === "apagarAchado") {
    // LGPD: apagar a pedido do participante (ou depois da entrega do prêmio).
    const id = String(body.achadoId || "");
    const a = parse(await cmd(["HGET", K_ACHADOS, id]));
    await pipeline([["HDEL", K_ACHADOS, id], ["DEL", kFoto(id)]]);
    if (a) await recontarPendentes(a.missaoId);
    res.status(200).json({ ok: true });
    return;
  }

  res.status(400).json({ ok: false, error: "action" });
}

async function achei(req, res, body) {
  const ip = ipHash(ipOf(req) || "sem-ip");
  if ((await contar("rl:missoes-achei:" + ip, 600)) > 8) {
    res.status(429).json({ ok: false, error: "Muitas tentativas. Espere uns minutos e tente de novo." }); return;
  }
  const campanha = await lerCampanha();
  const m = await lerMissao(String(body.missaoId || "").slice(0, 40));
  if (!campanha.ativa || !m || !(liberada(m) || m.status === "encontrada")) {
    res.status(404).json({ ok: false, error: "Esta missão não está no ar." }); return;
  }
  if (m.status === "encontrada") { res.status(409).json({ ok: false, error: "Essa missão já foi encontrada. Fique de olho nas próximas." }); return; }

  const v = validarAchado(body);
  if (v.erros) { res.status(400).json({ ok: false, error: v.erros.join(" ") }); return; }
  const d = v.dados;

  const comNumero = !!m.numeroCartao;
  if (comNumero) {
    const kErro = "rl:missoes-numero:" + m.id + ":" + ip;
    const erros = Number(await cmd(["GET", kErro]) || 0);
    if (erros >= 5) { res.status(429).json({ ok: false, error: "Muitas tentativas com número errado. Tente de novo em uma hora." }); return; }
    if (d.numero !== normalizarNumero(m.numeroCartao)) {
      await contar(kErro, 3600);
      res.status(400).json({ ok: false, error: "O número não confere com o cartão desta missão. Confira o número impresso no cartão." }); return;
    }
  } else {
    // Sem número cadastrado, um registro por aparelho e missão (a equipe confere).
    const ok = await cmd(["SET", "missoes:pend:" + m.id + ":" + ip, "1", "NX", "EX", 86400 * 3]);
    if (ok !== "OK") { res.status(409).json({ ok: false, error: "Você já marcou esta missão. A equipe vai conferir e te chamar." }); return; }
  }

  const achado = {
    id: novoId("a"),
    missaoId: m.id,
    codinome: m.codinome,
    ts: Date.now(),
    nome: d.nome,
    whats: d.whats,
    instagram: d.instagram,
    numero: d.numero,
    mostrarNome: d.mostrarNome,
    usarImagem: d.usarImagem,
    regulamento: true,
    maior18: true,
    ip,
    status: comNumero ? "confirmado" : "pendente",
  };
  await pipeline([
    ["HSET", K_ACHADOS, achado.id, JSON.stringify(achado)],
    ["SET", kFoto(achado.id), d.foto, "EX", FOTO_DIAS * 86400],
  ]);

  if (comNumero && !(await marcarEncontrada(m, achado))) {
    achado.status = "recusado";
    achado.motivo = "Outra pessoa confirmou antes.";
    await cmd(["HSET", K_ACHADOS, achado.id, JSON.stringify(achado)]);
    res.status(409).json({ ok: false, error: "Por segundos: outra pessoa confirmou essa missão antes." }); return;
  }
  if (!comNumero) await recontarPendentes(m.id);

  try {
    await sendTelegram([
      comNumero ? "🎯 <b>Missão encontrada</b> (número confere)" : "🔎 <b>Alguém marcou que achou</b> (conferir no painel)",
      "Missão: " + esc(m.codinome) + (m.bairro ? " · " + esc(m.bairro) : ""),
      "Quem: " + esc(d.nome) + (d.whats ? " · " + esc(d.whats) : ""),
    ].join("\n"));
  } catch { /* aviso é opcional */ }

  res.status(200).json({ ok: true, status: achado.status });
}
