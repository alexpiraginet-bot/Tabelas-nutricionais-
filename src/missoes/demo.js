// Demonstração (/missoes?demo): missões de mentira para ver o visual na prévia
// sem gravar nada no banco. Os pontos são áreas genéricas, não esconderijos.
export const DEMO = (agora) => ({
  ok: true,
  demo: true,
  ativa: true,
  titulo: "Caça aos Vouchers",
  recompensa: "R$ 100",
  regulamento: "",
  ativas: 2,
  encontradas: 1,
  proxima: agora + 26 * 3600 * 1000,
  agendadas: 1,
  missoes: [
    { id: "demo1", codinome: "Maré Alta", bairro: "Praia do Canto", dica: "Onde o mar encontra a pedra e os corredores passam cedo. Olhe para baixo.", video: "", centro: { lat: -20.2992, lng: -40.2948 }, raioM: 200, status: "ativa", liberadaEm: agora - 2 * 3600 * 1000, encontradaEm: null, achador: "", conferindo: false, pedeNumero: true },
    { id: "demo2", codinome: "Sombra do Ipê", bairro: "Jardim Camburi", dica: "Banco, sombra e muito movimento no fim da tarde.", video: "", centro: { lat: -20.2635, lng: -40.2665 }, raioM: 250, status: "ativa", liberadaEm: agora - 30 * 60 * 1000, encontradaEm: null, achador: "", conferindo: true, pedeNumero: false },
    { id: "demo3", codinome: "Ponte Neon", bairro: "Enseada do Suá", dica: "", video: "", centro: { lat: -20.3135, lng: -40.2905 }, raioM: 180, status: "encontrada", liberadaEm: agora - 30 * 3600 * 1000, encontradaEm: agora - 26 * 3600 * 1000, achador: "Ana S.", conferindo: false, pedeNumero: true },
  ],
});
