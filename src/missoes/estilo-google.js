// Estilo do Google Maps no visual da campanha (pôr do sol, terra roxa, ruas
// lilás, avenidas azul-noite), sem nomes, ícones nem transporte.
// Serve de duas formas:
//  - sem Map ID: vai direto na opção `styles` do mapa;
//  - com Map ID: é o mesmo desenho para montar no estilo da nuvem
//    (Google Cloud → Gerenciamento de mapas → Estilos), ver docs/missoes/README.md.
export const CORES = {
  mar: "#e98597",
  terra: "#7f5b98",
  cidade: "#8a86cc",
  mata: "#6c5590",
  rua: "#d2ccfa",
  avenida: "#2e1a59",
};

export const ESTILO_GOOGLE = [
  { elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: CORES.terra }] },
  { featureType: "landscape.man_made", elementType: "geometry", stylers: [{ color: CORES.cidade }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }, { color: CORES.mata }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: CORES.rua }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ visibility: "off" }] },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: [{ color: CORES.avenida }] },
  { featureType: "road.arterial", elementType: "geometry.fill", stylers: [{ color: CORES.rua }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: CORES.mar }] },
];
