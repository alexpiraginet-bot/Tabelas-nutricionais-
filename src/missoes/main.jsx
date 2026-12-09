// Entrada da caça aos vouchers (missoes.html): /missoes é o mapa público,
// /missoes/painel é o painel interno (mesma senha do painel do site).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./missoes.css";
import Publico from "./Publico.jsx";
import Painel from "./Painel.jsx";

const ehPainel = /^\/missoes\/painel\/?$/.test(location.pathname) || new URLSearchParams(location.search).has("painel");
if (ehPainel) {
  document.title = "Missões · painel da Bentô";
  const robots = document.createElement("meta");
  robots.name = "robots"; robots.content = "noindex, nofollow";
  document.head.appendChild(robots);
  document.documentElement.style.overflow = "auto";
}
createRoot(document.getElementById("missoes")).render(<StrictMode>{ehPainel ? <Painel /> : <Publico />}</StrictMode>);
