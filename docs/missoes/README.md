# Caça aos Vouchers

Cartões-voucher da Bentô escondidos pela Grande Vitória, revelados como missões num
mapa do site.

- **Mapa público:** `/missoes` (demonstração com dados fictícios: `/missoes?demo`)
- **Painel interno:** `/missoes/painel`, com a mesma senha do painel do site
- **API:** `api/missoes.js` · **regras:** `lib/missoes.mjs` · **teste:** `npm run test:missoes`
- **Aviso na home nova:** `src/novo/AvisoMissoes.jsx`
- **Roteiro dos vídeos:** `ROTEIRO-VIDEOS.md`

## Como funciona

1. No lugar do esconderijo, abra o painel e toque **Nova missão → Usar onde estou
   agora**. Também dá para tocar no mapa ou colar um link do Google Maps.
2. Escolha o raio (padrão 200 m), o nome, o bairro, a dica, o vídeo e o número do
   cartão. Publique agora, agende ou guarde como rascunho.
3. O site mostra um **círculo deslocado**: o centro cai a 25–70% do raio do ponto real,
   e o cartão está sempre dentro dele. O ponto exato nunca sai do painel.
4. Quem acha toca **Achei o cartão** e manda nome, sobrenome e foto (obrigatórios),
   WhatsApp e Instagram (opcionais).
   - **Com número do cartão cadastrado:** a pessoa digita o número impresso. Se bater,
     a missão fecha sozinha, com um vencedor só. Errar cinco vezes trava por uma hora.
   - **Sem número:** o registro fica na aba **Quem achou** para a equipe conferir a foto
     e confirmar.
5. O resgate continua como já é na loja, com o cartão físico. O site nunca pede o
   código de resgate.

A campanha nasce **desligada**. Enquanto estiver desligada no painel, o site não mostra
nada: nem o mapa, nem o aviso da home.

## Dados (LGPD)

- **Para que serve:** nome e foto servem para confirmar quem achou o cartão.
  - O nome só aparece no mapa (primeiro nome e inicial) com o aceite opcional.
  - A foto nunca aparece no site. Uso nas redes só com o aceite separado
    "Autorizo a Bentô a usar esta foto".
- **Onde fica:** a foto é reduzida no celular (cerca de 150 a 450 KB), fica no Redis e
  expira sozinha em 180 dias. O painel tem **Apagar dados** por registro.
- **Quem pode participar:** só maiores de 18 anos, por declaração no envio.
- **IP:** guardado só como hash, para limitar tentativas.

## Formato da campanha

O voucher é um cartão real que já existe, ligado ao sistema de pedidos da
Bentô. Não é sorteio nem prêmio: a Bentô espalha os próprios cartões pela
cidade (decisão do Alex, 09/12/2026). Os textos do mapa e do roteiro seguem
esse formato e não usam "prêmio" nem "sorteio".

## Pendências do dono

- Quantos cartões, a cadência (por dia ou por semana) e a data de início.
- Se os cartões físicos trazem o número impresso (série BG + número). Se trazem, a
  missão fecha sozinha. Se não, a equipe confere cada foto.
- As regras de resgate atuais (validade, uso parcial, quais lojas), para a tela de regras.
- O provedor do mapa.
  - Hoje os blocos vêm do OpenStreetMap, com crédito na tela. Para muito acesso, o
    certo é um provedor com chave (por exemplo, MapTiler ou Stadia).
  - A troca é por variável de ambiente, sem mexer no código: `VITE_MISSOES_TILES` e
    `VITE_MISSOES_TILES_CREDITO`.
- Se quiser uma página de regras completa, o link entra no painel, no campo "Link do regulamento" (opcional).
