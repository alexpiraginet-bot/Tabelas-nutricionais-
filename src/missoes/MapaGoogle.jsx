// Mapa da campanha sobre o Google Maps (estilizado, sem nomes nem ícones).
// Mesma interface do MapaOsm: `desenhar(geo)` pinta as áreas por cima, e o
// ref oferece voar() e enquadrar(). As áreas são desenhadas numa camada do
// próprio Google (OverlayView), então acompanham o arrasto e o zoom.
// Sem chave válida, quem chama cai de volta no MapaOsm (ver Mapa.jsx).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ESTILO_GOOGLE, CORES } from "./estilo-google.js";
import { metrosPorPixel } from "./MapaOsm.jsx";

const CHAVE = import.meta.env.VITE_GOOGLE_MAPS_KEY || "";
const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "";
export const temGoogle = !!CHAVE;

let carregando = null;
function carregarGoogle() {
  if (typeof window === "undefined") return Promise.reject(new Error("sem janela"));
  if (window.google && window.google.maps && window.google.maps.Map) return Promise.resolve(window.google);
  if (carregando) return carregando;
  carregando = new Promise((ok, falha) => {
    window.__mxGoogleOk = () => ok(window.google);
    const s = document.createElement("script");
    const q = new URLSearchParams({ key: CHAVE, v: "weekly", callback: "__mxGoogleOk", language: "pt-BR", region: "BR" });
    s.src = "https://maps.googleapis.com/maps/api/js?" + q.toString();
    s.async = true;
    s.onerror = () => falha(new Error("Google Maps não carregou"));
    document.head.appendChild(s);
  });
  return carregando;
}

const MapaGoogle = forwardRef(function MapaGoogle({ inicio, desenhar, onToque, className = "", rotulo = "Mapa", onFalha }, ref) {
  const caixa = useRef(null);
  const mapa = useRef(null);
  const toque = useRef(onToque);
  toque.current = onToque;
  const [camada, setCamada] = useState(null);
  const [geo, setGeo] = useState(null);

  useEffect(() => {
    let vivo = true;
    // O Google chama esta função quando a chave é recusada (domínio, cota, cobrança).
    window.gm_authFailure = () => { if (onFalha) onFalha(); };
    carregarGoogle().then((g) => {
      if (!vivo || !caixa.current) return;
      const opcoes = {
        center: { lat: inicio.lat, lng: inicio.lng },
        zoom: Math.round(inicio.zoom || 13),
        disableDefaultUI: true,
        gestureHandling: "greedy",
        clickableIcons: false,
        keyboardShortcuts: true,
        backgroundColor: CORES.mar,
      };
      if (MAP_ID) opcoes.mapId = MAP_ID; else opcoes.styles = ESTILO_GOOGLE;
      const m = new g.maps.Map(caixa.current, opcoes);
      mapa.current = m;
      class Camada extends g.maps.OverlayView {
        onAdd() {
          const d = document.createElement("div");
          d.style.position = "absolute"; d.style.left = "0"; d.style.top = "0";
          g.maps.OverlayView.preventMapHitsAndGesturesFrom(d);
          this.getPanes().overlayMouseTarget.appendChild(d);
          this.div = d;
          setCamada(d);
        }
        draw() {
          const p = this.getProjection();
          if (!p) return;
          const z = m.getZoom();
          const el = m.getDiv();
          setGeo({
            z, w: el.clientWidth, h: el.clientHeight, semCorte: true,
            proj: (lat, lng) => { const q = p.fromLatLngToDivPixel(new g.maps.LatLng(lat, lng)); return { x: q.x, y: q.y }; },
            px: (metros, lat) => metros / metrosPorPixel(lat, z),
          });
        }
        onRemove() { if (this.div) this.div.remove(); }
      }
      new Camada().setMap(m);
      m.addListener("click", (e) => { if (toque.current && e.latLng) toque.current({ lat: e.latLng.lat(), lng: e.latLng.lng() }); });
    }).catch(() => { if (vivo && onFalha) onFalha(); });
    return () => { vivo = false; };
  }, []); // o mapa nasce uma vez

  useImperativeHandle(ref, () => ({
    voar: (alvo, z) => { const m = mapa.current; if (!m) return; if (z) m.setZoom(Math.round(z)); m.panTo(alvo); },
    enquadrar: (centro, raioM, { folga = 2.6, subir = 0 } = {}) => {
      const m = mapa.current; if (!m) return;
      const el = m.getDiv();
      const alvoPx = Math.min(el.clientWidth, el.clientHeight * (1 - subir)) / folga;
      const z = Math.floor(Math.min(17, Math.log2((156543.03392 * Math.cos((centro.lat * Math.PI) / 180) * alvoPx) / (raioM * 2))));
      m.setZoom(z);
      m.setCenter(centro);
      if (subir) m.panBy(0, (el.clientHeight * subir) / 2);
    },
    vista: () => { const m = mapa.current; if (!m) return null; const c = m.getCenter(); return { lat: c.lat(), lng: c.lng(), z: m.getZoom() }; },
  }), []);

  const zoom = (d) => { const m = mapa.current; if (m) m.setZoom(m.getZoom() + d); };
  return (
    <div className={"mx-mapa mx-google " + className} aria-label={rotulo}>
      <div ref={caixa} className="mx-google-caixa" />
      {camada && geo && desenhar && createPortal(
        <svg className="mx-camada mx-camada-google" width="1" height="1">{desenhar(geo)}</svg>,
        camada,
      )}
      <div className="mx-zoom">
        <button type="button" aria-label="Aproximar" onClick={() => zoom(1)}>+</button>
        <button type="button" aria-label="Afastar" onClick={() => zoom(-1)}>−</button>
      </div>
    </div>
  );
});

export default MapaGoogle;
