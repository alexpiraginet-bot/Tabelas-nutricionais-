// Ponte com o WellPro: a cada N check-ins no app, um vale na Bentô.
//
// O que está confirmado pelo dono (03/12/2026): 7 check-ins liberam um vale de
// produto na loja. O que NÃO está no repositório e por isso fica vazio até ele
// responder: o endereço para baixar o app, qual produto o vale dá e a validade.
// Sem `url` o bloco aparece sem botão — nunca com link inventado.
export const WELLPRO = {
  ativa: true,
  checkins: 7,
  url: null, // endereço do app (loja de apps ou página do WellPro)
  falta: ["link para baixar o app", "qual produto o vale dá e a validade", "logo do WellPro"],
};
