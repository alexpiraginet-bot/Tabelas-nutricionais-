// Traduz o snapshot congelado do servidor para o formato que o ContratoPage lê.
// Módulo sem JSX, para o teste importar.
//
// Snapshot versão 1 (contratos emitidos até dez/2026) passa EXATAMENTE como
// passava: aquele texto foi lido e assinado, e mudar a exibição agora faria o
// documento deixar de bater com o que a pessoa viu. O que é novo só vale para
// contrato emitido a partir da versão 2.
export function dadosDoContrato(snapshot){
  const s=snapshot||{};
  // O ContratoPage recebe `total` como SUBTOTAL e aplica `desconto` ele mesmo.
  if(!(Number(s.versao)>=2)) return {...s,total:s.subtotal};
  return {...s,...(s.detalhe||{}),hora:s.horario,total:s.subtotal};
}
