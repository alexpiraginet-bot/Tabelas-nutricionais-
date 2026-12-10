// Escolhe o mapa: Google Maps estilizado quando há chave (VITE_GOOGLE_MAPS_KEY)
// e ela funciona; senão, o mapa próprio sobre o OpenStreetMap. A troca é por
// variável de ambiente na Vercel, sem mexer no código.
import { forwardRef, useState } from "react";
import MapaOsm from "./MapaOsm.jsx";
import MapaGoogle, { temGoogle } from "./MapaGoogle.jsx";

const Mapa = forwardRef(function Mapa(props, ref) {
  const [falhou, setFalhou] = useState(false);
  if (temGoogle && !falhou) return <MapaGoogle ref={ref} {...props} onFalha={() => setFalhou(true)} />;
  return <MapaOsm ref={ref} {...props} />;
});

export default Mapa;
