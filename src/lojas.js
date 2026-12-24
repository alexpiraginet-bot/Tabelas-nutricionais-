// Lojas físicas — FONTE ÚNICA de endereço, contato e horário.
//
// Por que este arquivo existe separado de shared.jsx: shared.jsx contém JSX, e
// arquivo com JSX não pode ser importado por um script Node puro. O horário
// precisava chegar ao painel admin (public/painel.html, HTML+JS sem build), e
// enquanto ele vivia lá dentro a única saída era copiar os horários na mão para
// o painel. Duas cópias do mesmo horário, divergindo em silêncio.
//
// Agora scripts/generate-painel-padroes.mjs importa DAQUI e escreve o padrão
// que o painel carrega. O painel não tem mais horário escrito: recebe o que
// está aqui. shared.jsx reexporta LOJAS, então nada muda para o site.
//
// dias: 0=Dom … 6=Sáb · [abre, fecha] em horas (24h) · null = fechado.
// Endereços, horários e coordenadas = os mesmos do JSON-LD de SEO local no
// index.html (manter em sincronia ao mudar; scripts/check-seo-lojas.mjs trava).
// lat/lng são os do Perfil da Empresa no Google de cada loja (lidos em
// 23/12/2026), não um ponto aproximado do bairro. Horário da Praia do Canto
// conferido em 23/12/2026 com o do pedido online (totem, /api/delivery/estado).
//
// Shopping Vitória (decisão do dono, 23/12/2026): é o ponto de venda Bentô no
// piso 2 do shopping, em frente à Bio Mundo, divulgado como terceira loja.
// `ponto: true` marca que ele é só balcão: não recebe pedido online, não é
// ponto de retirada de encomenda nem base de logística de evento (por isso
// LOJAS_OPERACAO, abaixo). Endereço e resumo de horário são os que o dono
// escreveu. `dias` serve só ao "aberta agora": seg a sáb é o horário de lojas
// que o site do shopping publica (10h–22h, lido em 23/12/2026) e domingo é o
// do dono (13h–21h; o site do shopping diz 14h–21h para lojas). `excecoes` são
// as datas do "horário especial de fim de ano" que o shopping publicou para
// lojas e stands (lido em 23/12/2026): sem elas, o site diria "aberta agora" em
// 25/12 e 01/01, com o shopping fechado. Passada a data, a linha pode sair.
// As datas da Praia do Canto e de Jardim Camburi são as do comunicado do dono
// (24/12/2026): 24 e 31/12 até as 16h, 25/12 e 01/01 fechadas. A abertura às
// 11h é a de quinta-feira das duas. O pedido online segue o horário do totem.
// lat/lng são os da ficha "Bio Mundo shopping Vitória" no Google Maps (não há
// ficha da Bentô no shopping): servem ao mapa e à rota, nada mais.
export const LOJAS = [
  {id:"praia-do-canto",nome:"Praia do Canto",bairro:"Praia do Canto · Vitória-ES",
   endereco:"R. Joaquim Lírio, 455, Quiosque 02 — Praia do Canto, Vitória – ES, 29055-460",
   lat:-20.297442,lng:-40.2931064,zap:"5527999159995",zapLabel:"(27) 99915-9995",
   dias:{0:[12,17],1:[11,19],2:[11,19],3:[11,19],4:[11,19],5:[11,19],6:[12,20]},
   excecoes:{"2026-12-24":[11,16],"2026-12-25":null,"2026-12-31":[11,16],"2027-01-01":null},
   resumo:[["Seg a Sex","11h–19h"],["Sáb","12h–20h"],["Dom","12h–17h"]],
   ifood:"https://www.ifood.com.br/delivery/vitoria-es/bento-gelatos-saudaveis-praia-do-canto/fcfff152-838e-4743-88f3-0e18eff6b867?utm_medium=share"},
  {id:"jardim-camburi",nome:"Jardim Camburi",bairro:"Jardim Camburi · Vitória-ES",
   endereco:"Rua Silvino Grecco, 800, Loja 17 — Jardim Camburi, Vitória – ES",
   lat:-20.2593357,lng:-40.2689271,zap:"5527999159995",zapLabel:"(27) 99915-9995",
   dias:{0:[12,17],1:null,2:[11,19],3:[11,19],4:[11,19],5:[11,19],6:[12,20]},
   excecoes:{"2026-12-24":[11,16],"2026-12-25":null,"2026-12-31":[11,16],"2027-01-01":null},
   resumo:[["Seg","fechado"],["Ter a Sex","11h–19h"],["Sáb","12h–20h"],["Dom","12h–17h"]],
   ifood:"https://www.ifood.com.br/delivery/vitoria-es/bento-gelatos-jardim-camburi/e654e388-ebc8-480c-bb0d-7d0c31f6cc3a?utm_medium=share"},
  {id:"shopping-vitoria",nome:"Shopping Vitória",bairro:"Enseada do Suá · Vitória-ES",ponto:true,
   endereco:"Piso 2, em frente à Bio Mundo — Av. Américo Buaiz, 200, Enseada do Suá, Vitória – ES",
   mapsBusca:"Shopping Vitória, Av. Américo Buaiz, 200 — Enseada do Suá, Vitória – ES",
   lat:-20.3127135,lng:-40.2877412,zap:"5527999159995",zapLabel:"(27) 99915-9995",
   dias:{0:[13,21],1:[10,22],2:[10,22],3:[10,22],4:[10,22],5:[10,22],6:[10,22]},
   excecoes:{"2026-12-23":[10,23],"2026-12-24":[10,18],"2026-12-25":null,"2026-12-31":[10,18],"2027-01-01":null},
   resumo:[["Seg a Sáb","horário do shopping"],["Dom","13h–21h"]]},
];

// Lojas com operação própria: recebem pedido online, servem de ponto de
// retirada de encomenda e de base para a logística de evento. O ponto do
// shopping fica de fora — usar LOJAS ali mandaria a equipe de evento sair de
// dentro do shopping e ofereceria retirada de torta num balcão.
export const LOJAS_OPERACAO = LOJAS.filter((l) => !l.ponto);

/* Horário que vale de hoje até daqui a 6 dias: o da semana (`dias`) com as
   datas de exceção da loja por cima (`excecoes`: "AAAA-MM-DD" → [abre, fecha]
   ou null = fechada). Devolve no mesmo formato de `dias` (0=Dom … 6=Sáb): numa
   janela de 7 dias cada dia da semana aparece uma vez, então quem já lê `dias`
   ("aberta agora", "abre amanhã às…") passa a respeitar a data sem mudar.
   A data é a de Vitória (America/Sao_Paulo, sem horário de verão). O horário
   do painel (aba Site) entra em `dias`; a exceção de data vale por cima dele. */
const FMT_DATA_SP = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const FMT_SEMANA_SP = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short" });
const DIA_SEMANA = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export function diasVigentes(dias, excecoes, agora = new Date()) {
  if (!excecoes) return dias;
  const out = { ...dias };
  for (let k = 0; k < 7; k++) {
    const d = new Date(agora.getTime() + k * 86400000);
    const data = FMT_DATA_SP.format(d);
    if (Object.prototype.hasOwnProperty.call(excecoes, data)) out[DIA_SEMANA[FMT_SEMANA_SP.format(d)]] = excecoes[data];
  }
  return out;
}

/* As datas de exceção que ainda não passaram, prontas para a tela, com as de
   mesmo horário juntas: [["24 e 31/12","11h–16h"],["25/12 e 01/01","fechado"]].
   Sem isto o cartão mostrava só a semana normal, e quem lia "Seg a Sex
   11h–19h" na véspera de Natal não via que a loja fecha às 16h. Passada a data,
   a linha some sozinha. */
const horaCurta = (h) => { const i = Math.floor(h), m = Math.round((h - i) * 60); return String(i).padStart(2, "0") + "h" + (m ? String(m).padStart(2, "0") : ""); };
export function datasEspeciais(excecoes, agora = new Date()) {
  const hoje = FMT_DATA_SP.format(agora), grupos = new Map();
  for (const data of Object.keys(excecoes || {}).sort()) {
    if (data < hoje) continue;
    const r = excecoes[data], txt = r ? `${horaCurta(r[0])}–${horaCurta(r[1])}` : "fechado";
    grupos.set(txt, [...(grupos.get(txt) || []), data]);
  }
  return [...grupos].map(([txt, datas]) => {
    // O mês só aparece na última data de cada mês: "24 e 31/12", "25/12 e 01/01".
    const rot = datas.map((d, i) => { const [, m, dia] = d.split("-"); return datas[i + 1] && datas[i + 1].slice(0, 7) === d.slice(0, 7) ? dia : `${dia}/${m}`; });
    return [rot.length > 1 ? `${rot.slice(0, -1).join(", ")} e ${rot[rot.length - 1]}` : rot[0], txt];
  });
}

/* Janela de entrega. A casa não entrega antes das 11h nem depois das 20h, então
   fora disso nada oferece entrega — só retirada e iFood.
   O horário é regra de negócio e, como o resto da entrega, deveria vir do totem:
   se o endpoint mandar horario:{abre,fecha}, é ele que vale. O padrão abaixo
   existe só enquanto o campo não for exposto lá — quando for, some daqui.
   Aqui, e não no App, porque a Bentô IA (src/ia/catalogo.js) aplica a mesma
   janela antes de dizer que há entrega agora: duas cópias divergiriam caladas. */
export const JANELA_ENTREGA_PADRAO = { abre: 11, fecha: 20 };
export function janelaEntrega(e) {
  const h = e && (e.horario || e.janela);
  const abre = Number(h && (h.abre ?? h.inicio ?? h.open));
  const fecha = Number(h && (h.fecha ?? h.fim ?? h.close));
  return Number.isFinite(abre) && Number.isFinite(fecha) && fecha > abre ? { abre, fecha } : JANELA_ENTREGA_PADRAO;
}

// Link "Ver no Google Maps": busca por nome + endereço completo — determinística
// (o endereço identifica o ponto) e abre a FICHA da loja (fotos, avaliações,
// horários), que coordenadas puras não abrem. A rota ("Como chegar") usa
// lat/lng exatos direto na dir API.
// O ponto do shopping não tem ficha própria: a busca vai pelo endereço do
// shopping (mapsBusca), e o andar e a referência ficam no texto do endereço.
for (const l of LOJAS) l.maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(l.mapsBusca || "Bentô Gelatos, " + l.endereco);
