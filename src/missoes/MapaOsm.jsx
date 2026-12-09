// Mapa próprio, sem biblioteca: grade de blocos (tiles) em Web Mercator,
// arrastar, pinça, roda do mouse, toque duplo e botões de zoom. Por cima, uma
// camada SVG onde a tela desenha as áreas das missões com `desenhar(geo)`.
//
// Por que sem Leaflet: entraria dependência nova em produção só para isto, e o
// visual de HUD sai melhor com a camada toda nossa. O provedor dos blocos fica
// em TILES (trocável por env sem mexer no código).
import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { blocoPintado, jaPintado } from "./recolorir.js";

export const TILES = {
  url: import.meta.env.VITE_MISSOES_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  credito: import.meta.env.VITE_MISSOES_TILES_CREDITO || "© OpenStreetMap",
  creditoUrl: "https://www.openstreetmap.org/copyright",
  // A repintura lê as cores do mapa padrão do OpenStreetMap. Outro provedor
  // com outras cores: VITE_MISSOES_REPINTAR=0 e o bloco entra com o filtro CSS.
  repintar: import.meta.env.VITE_MISSOES_REPINTAR !== "0",
  zMin: 3,
  zMax: 19,
};
const T = 256;

// Web Mercator: grau ↔ pixel do mundo no zoom z.
export const paraMundo = (lat, lng, z) => {
  const s = T * 2 ** z;
  const sen = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sen) / (1 - sen)) / (4 * Math.PI)) * s };
};
export const doMundo = (x, y, z) => {
  const s = T * 2 ** z;
  const lng = (x / s) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / s;
  return { lat: (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng };
};
export const metrosPorPixel = (lat, z) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
const limitar = (z) => Math.max(TILES.zMin, Math.min(TILES.zMax, z));
const reduzir = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const MapaOsm = forwardRef(function MapaOsm({ inicio, desenhar, onToque, className = "", rotulo = "Mapa", children }, ref) {
  const caixa = useRef(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState(() => ({ lat: inicio.lat, lng: inicio.lng, z: inicio.zoom || 13 }));
  const vistaRef = useRef(vista);
  vistaRef.current = vista;
  const anim = useRef(0);

  useEffect(() => {
    const el = caixa.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setTam({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setTam({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // Ponto da tela → lat/lng com a vista dada.
  const telaParaGeo = useCallback((px, py, v = vistaRef.current) => {
    const c = paraMundo(v.lat, v.lng, v.z);
    return doMundo(c.x + px - tam.w / 2, c.y + py - tam.h / 2, v.z);
  }, [tam]);

  // Muda o zoom mantendo parado o ponto (px, py) da tela.
  const zoomEm = useCallback((novoZ, px, py) => {
    const v = vistaRef.current;
    const z = limitar(novoZ);
    const geo = telaParaGeo(px, py, v);
    const g = paraMundo(geo.lat, geo.lng, z);
    const c = doMundo(g.x - (px - tam.w / 2), g.y - (py - tam.h / 2), z);
    setVista({ lat: c.lat, lng: c.lng, z });
  }, [tam, telaParaGeo]);

  const voar = useCallback((alvo, zAlvo) => {
    cancelAnimationFrame(anim.current);
    const de = { ...vistaRef.current };
    const para = { lat: alvo.lat, lng: alvo.lng, z: limitar(zAlvo ?? de.z) };
    if (reduzir()) { setVista(para); return; }
    const t0 = performance.now(), dur = 650;
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      setVista({ lat: de.lat + (para.lat - de.lat) * e, lng: de.lng + (para.lng - de.lng) * e, z: de.z + (para.z - de.z) * e });
      if (k < 1) anim.current = requestAnimationFrame(passo);
    };
    anim.current = requestAnimationFrame(passo);
  }, []);

  // Enquadra um círculo (centro + raio em metros) com folga. `subir` (0 a 1)
  // empurra o círculo para cima, para não ficar atrás de um painel no rodapé.
  const enquadrar = useCallback((centro, raioM, { folga = 2.6, subir = 0 } = {}) => {
    if (!tam.w || !tam.h) { voar(centro, 16); return; }
    const alvoPx = Math.min(tam.w, tam.h * (1 - subir)) / folga;
    const z = Math.min(17.5, Math.log2((156543.03392 * Math.cos((centro.lat * Math.PI) / 180) * alvoPx) / (raioM * 2)));
    const c = paraMundo(centro.lat, centro.lng, z);
    voar(doMundo(c.x, c.y + (tam.h * subir) / 2, z), z);
  }, [tam, voar]);

  useImperativeHandle(ref, () => ({ voar, enquadrar, vista: () => vistaRef.current }), [voar, enquadrar]);

  // ---- gestos ----
  const ponteiros = useRef(new Map());
  const gesto = useRef(null);
  const ultimoToque = useRef(0);
  const local = (e) => { const r = caixa.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const aoDescer = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    cancelAnimationFrame(anim.current);
    caixa.current.setPointerCapture?.(e.pointerId);
    ponteiros.current.set(e.pointerId, local(e));
    const pts = [...ponteiros.current.values()];
    if (pts.length === 1) gesto.current = { tipo: "arrasto", ini: pts[0], ult: pts[0], t: performance.now(), moveu: 0 };
    if (pts.length === 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      gesto.current = { tipo: "pinca", d0: d, z0: vistaRef.current.z, moveu: 99 };
    }
  };
  const aoMover = (e) => {
    if (!ponteiros.current.has(e.pointerId)) return;
    const p = local(e);
    ponteiros.current.set(e.pointerId, p);
    const g = gesto.current;
    if (!g) return;
    if (g.tipo === "arrasto") {
      const dx = p.x - g.ult.x, dy = p.y - g.ult.y;
      g.ult = p; g.moveu += Math.abs(dx) + Math.abs(dy);
      const v = vistaRef.current;
      const c = paraMundo(v.lat, v.lng, v.z);
      const n = doMundo(c.x - dx, c.y - dy, v.z);
      setVista({ lat: n.lat, lng: n.lng, z: v.z });
    } else if (g.tipo === "pinca") {
      const pts = [...ponteiros.current.values()];
      if (pts.length < 2) return;
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const meio = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      zoomEm(g.z0 + Math.log2(d / g.d0), meio.x, meio.y);
    }
  };
  const aoSubir = (e) => {
    const g = gesto.current;
    const p = ponteiros.current.get(e.pointerId);
    ponteiros.current.delete(e.pointerId);
    if (ponteiros.current.size === 1 && g && g.tipo === "pinca") {
      const resto = [...ponteiros.current.values()][0];
      gesto.current = { tipo: "arrasto", ini: resto, ult: resto, t: performance.now(), moveu: 99 };
      return;
    }
    if (ponteiros.current.size) return;
    gesto.current = null;
    if (!g || g.tipo !== "arrasto" || g.moveu > 8 || !p) return;
    const agora = performance.now();
    if (agora - ultimoToque.current < 280) { ultimoToque.current = 0; zoomEm(vistaRef.current.z + 1, p.x, p.y); return; }
    ultimoToque.current = agora;
    if (onToque) onToque(telaParaGeo(p.x, p.y));
  };
  useEffect(() => {
    const el = caixa.current;
    if (!el) return undefined;
    const roda = (e) => { e.preventDefault(); const p = local(e); zoomEm(vistaRef.current.z - e.deltaY * (e.ctrlKey ? 0.01 : 0.0022), p.x, p.y); };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, [zoomEm]);

  const teclas = (e) => {
    const v = vistaRef.current; const passo = 80;
    const c = paraMundo(v.lat, v.lng, v.z);
    const mover = (dx, dy) => { const n = doMundo(c.x + dx, c.y + dy, v.z); setVista({ ...v, lat: n.lat, lng: n.lng }); };
    if (e.key === "ArrowLeft") mover(-passo, 0);
    else if (e.key === "ArrowRight") mover(passo, 0);
    else if (e.key === "ArrowUp") mover(0, -passo);
    else if (e.key === "ArrowDown") mover(0, passo);
    else if (e.key === "+" || e.key === "=") zoomEm(v.z + 1, tam.w / 2, tam.h / 2);
    else if (e.key === "-") zoomEm(v.z - 1, tam.w / 2, tam.h / 2);
    else return;
    e.preventDefault();
  };

  // ---- blocos ----
  const { w, h } = tam;
  const blocos = [];
  let geo = null;
  if (w && h) {
    const zi = Math.max(TILES.zMin, Math.min(TILES.zMax, Math.round(vista.z)));
    const esc = 2 ** (vista.z - zi);
    const c = paraMundo(vista.lat, vista.lng, zi);
    const esq = c.x - w / 2 / esc, topo = c.y - h / 2 / esc;
    const n = 2 ** zi;
    const x0 = Math.floor(esq / T), x1 = Math.floor((esq + w / esc) / T);
    const y0 = Math.max(0, Math.floor(topo / T)), y1 = Math.min(n - 1, Math.floor((topo + h / esc) / T));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const wx = ((tx % n) + n) % n;
        blocos.push({
          k: `${zi}/${tx}/${ty}`,
          src: TILES.url.replace("{z}", zi).replace("{x}", wx).replace("{y}", ty),
          left: (tx * T - esq) * esc,
          top: (ty * T - topo) * esc,
          size: T * esc,
        });
      }
    }
    const cz = paraMundo(vista.lat, vista.lng, vista.z);
    geo = {
      z: vista.z,
      w, h,
      proj: (lat, lng) => { const p = paraMundo(lat, lng, vista.z); return { x: p.x - cz.x + w / 2, y: p.y - cz.y + h / 2 }; },
      px: (metros, lat) => metros / metrosPorPixel(lat, vista.z),
    };
  }

  return (
    <div
      ref={caixa}
      className={"mx-mapa " + className}
      role="application"
      aria-label={rotulo + ". Arraste para mover, use + e − para aproximar."}
      tabIndex={0}
      onKeyDown={teclas}
      onPointerDown={aoDescer}
      onPointerMove={aoMover}
      onPointerUp={aoSubir}
      onPointerCancel={aoSubir}
    >
      <div className="mx-fundo" aria-hidden="true">
        <div className="mx-blocos">
          {blocos.map((b) => <Bloco key={b.k} src={b.src} style={{ left: b.left, top: b.top, width: b.size + 0.5, height: b.size + 0.5 }} />)}
        </div>
      </div>
      {geo && desenhar && (
        <svg className="mx-camada" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>{desenhar(geo)}</svg>
      )}
      <div className="mx-zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Aproximar" onClick={() => zoomEm(vista.z + 1, w / 2, h / 2)}>+</button>
        <button type="button" aria-label="Afastar" onClick={() => zoomEm(vista.z - 1, w / 2, h / 2)}>−</button>
      </div>
      <a className="mx-credito" href={TILES.creditoUrl} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()}>{TILES.credito}</a>
      {children}
    </div>
  );
});

export default MapaOsm;

// Um bloco do mapa já repintado. Enquanto pinta, fica vazio (aparece o mar);
// se o provedor não deixar ler os pixels, mostra o bloco cru com filtro.
function Bloco({ src, style }) {
  const [p, setP] = useState(() => (TILES.repintar ? jaPintado(src) : { cru: true }));
  useEffect(() => {
    if (p || !TILES.repintar) return undefined;
    let vivo = true;
    blocoPintado(src).then((r) => { if (vivo) setP(r); });
    return () => { vivo = false; };
  }, [src, p]);
  if (!p || p.falhou) return null;
  return <img src={p.url || src} alt="" draggable={false} decoding="async" className={p.cru ? "mx-cru" : undefined} style={style} />;
}
