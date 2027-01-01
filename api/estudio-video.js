// Relay do estúdio de vídeo (/estudio) para a fila de modelos de vídeo da fal.ai.
//
// A fal pede que o navegador não fale direto com ela. Este relay só repassa o pedido com a chave
// que a própria pessoa digitou no aparelho (cabeçalho x-fal-key). Não há chave guardada no
// servidor, nada é registrado e só os endereços abaixo são aceitos: sem a chave de alguém,
// a função não gasta nada de ninguém.

import { Readable } from "node:stream";

export const ALLOWED_MODELS = [
  "alibaba/wan-3.0/text-to-video",
  "alibaba/wan-3.0/image-to-video",
  "fal-ai/wan/v2.2-5b/text-to-video",
  "fal-ai/wan/v2.2-5b/image-to-video",
  "fal-ai/kling-video/v3/standard/text-to-video",
  "fal-ai/kling-video/v3/standard/image-to-video",
  "bytedance/seedance-2.0/fast/text-to-video",
  "bytedance/seedance-2.0/fast/image-to-video",
  "minimax/h3/text-to-video",
  "minimax/h3/image-to-video",
];

const QUEUE = "https://queue.fal.run/";
const PRICING = "https://api.fal.ai/v1/models/pricing";

// Só endereços de acompanhamento que a própria fila devolve.
export function isQueueUrl(value) {
  try {
    const u = new URL(value);
    return u.origin === "https://queue.fal.run" && /\/requests\/[\w-]+(\/(status|cancel))?$/.test(u.pathname) && !u.search && !u.username;
  } catch {
    return false;
  }
}

// O vídeo pronto fica na CDN da fal.
export function isMediaUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.hostname === "fal.media" || u.hostname.endsWith(".fal.media")) && !u.username && !u.port;
  } catch {
    return false;
  }
}

async function relay(res, url, init) {
  const upstream = await fetch(url, { ...init, redirect: "error" });
  const text = await upstream.text();
  res.status(upstream.status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.send(text || "{}");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ relay: "estudio-video" });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const { op, model, input, url } = body;

  try {
    if (op === "file") {
      if (!isMediaUrl(url)) return res.status(400).json({ error: "url" });
      const upstream = await fetch(url, { redirect: "error" });
      if (!upstream.ok || !upstream.body) return res.status(502).json({ error: "file" });
      res.status(200);
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
      return Readable.fromWeb(upstream.body).pipe(res);
    }

    const key = String(req.headers["x-fal-key"] || "");
    if (!/^[\x21-\x7e]{8,300}$/.test(key)) return res.status(401).json({ error: "key" });
    const headers = { Authorization: "Key " + key };

    if (op === "price") {
      const query = ALLOWED_MODELS.map(encodeURIComponent).join(",");
      return await relay(res, `${PRICING}?endpoint_id=${query}`, { headers });
    }
    if (op === "submit") {
      if (!ALLOWED_MODELS.includes(model) || !input || typeof input !== "object") return res.status(400).json({ error: "model" });
      return await relay(res, QUEUE + model, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(input) });
    }
    if (op === "status" || op === "result" || op === "cancel") {
      if (!isQueueUrl(url)) return res.status(400).json({ error: "url" });
      return await relay(res, url, { method: op === "cancel" ? "PUT" : "GET", headers });
    }
    return res.status(400).json({ error: "op" });
  } catch {
    // Sem detalhes do erro: ele poderia carregar o cabeçalho com a chave.
    return res.status(502).json({ error: "upstream" });
  }
}
