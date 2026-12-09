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

- **Para que serve:** nome e foto servem para confirmar o achado e entregar o prêmio.
  - O nome só aparece no mapa (primeiro nome e inicial) com o aceite opcional.
  - A foto nunca aparece no site. Uso nas redes só com o aceite separado
    "Autorizo a Bentô a usar esta foto".
- **Onde fica:** a foto é reduzida no celular (cerca de 150 a 450 KB), fica no Redis e
  expira sozinha em 180 dias. O painel tem **Apagar dados** por registro.
- **Quem pode participar:** só maiores de 18 anos, por declaração no envio.
- **IP:** guardado só como hash, para limitar tentativas.

## Antes de lançar (validar com advogado)

Pesquisa feita em 09/12/2026, com fontes. Não é parecer jurídico.

### O que dizem as fontes

- **Lei 5.768/1971, art. 1º:** distribuir prêmios grátis como propaganda, por sorteio,
  vale-brinde, concurso ou operação assemelhada, depende de autorização prévia do
  Ministério da Fazenda.
  - O prêmio não pode ser em dinheiro nem convertido em dinheiro (§3º).
  - Fonte: https://www2.camara.leg.br/legin/fed/lei/1970-1979/lei-5768-20-dezembro-1971-357812-normaatualizada-pl.pdf
- **Lei 5.768/1971, art. 3º, II:** fica de fora o concurso exclusivamente cultural,
  artístico, desportivo ou recreativo, sem álea (sorte) e sem pagamento.
- **Lei 5.768/1971, art. 12 (sem autorização):** multa de até 100% do valor dos prêmios,
  proibição de promover por até 2 anos, ou advertência.
- **Quem autoriza hoje:** a Secretaria de Prêmios e Apostas do Ministério da Fazenda,
  pelo sistema SCPC.
  - Fonte: https://www.gov.br/pt-br/servicos/obter-autorizacao-para-atividades-de-distribuicao-gratuita-de-premios-a-titulo-de-propaganda-ou-de-captacao-de-poupanca-popular
- **Portaria SEAE/ME nº 7.638/2022** (citada pelo gov.br):
  - Pedido de 40 a 120 dias antes do início (art. 20).
  - Concurso cultural perde a isenção quando o prêmio é produto da própria empresa
    (art. 26).
  - Prêmio entregue em até 30 dias (art. 66). Não reclamado em 180 dias, caduca
    (art. 64).
  - Fonte: https://www.normaslegais.com.br/legislacao/portaria-seae-me-7638-2022.htm
- **Taxa de autorização:** R$ 34 até R$ 1.000 em prêmios e R$ 166 de R$ 1.000,01 a
  R$ 5.000 (MP 2.158-35, Anexo I).
  - Fonte: https://planalto.gov.br/ccivil_03/mpv/2158-35.htm
- **Imposto de Renda:** 20% sobre o total dos prêmios (gov.br, mesma página acima).
- **Não conferido por mim:** uma portaria nova, a SPA/MF nº 1.818/2026, que repete as
  sanções. A fonte é secundária: https://www.legisweb.com.br/legislacao/?id=497376

### Leitura (a conferir com o advogado)

- **Isenção de concurso cultural:** provavelmente não se aplica. Achar o cartão depende
  de sorte e de chegar primeiro, e o prêmio é crédito na própria Bentô.
- **Caminho provável:** pedir autorização como promoção comercial (operação
  assemelhada a concurso) com regulamento.
- **Pergunta aberta:** se crédito de consumo na loja é aceito como prêmio e como
  descrevê-lo.
- **Espaço público:** não achei regra específica de Vitória. Vale olhar o Código de
  Posturas do município.
- **Exemplo:** 10 cartões de R$ 100 somam R$ 1.000. Isso dá taxa de R$ 34 mais 20% de
  IR (R$ 200).

## Pendências do dono

- Quantos cartões, a cadência (por dia ou por semana) e a data de início.
- Se os cartões físicos trazem o número impresso (série BG + número). Se trazem, a
  missão fecha sozinha. Se não, a equipe confere cada foto.
- As regras de resgate atuais (validade, uso parcial, quais lojas), para o regulamento.
- O provedor do mapa.
  - Hoje os blocos vêm do OpenStreetMap, com crédito na tela. Para muito acesso, o
    certo é um provedor com chave (por exemplo, MapTiler ou Stadia).
  - A troca é por variável de ambiente, sem mexer no código: `VITE_MISSOES_TILES` e
    `VITE_MISSOES_TILES_CREDITO`.
- O link do regulamento. Ele entra no painel, no campo "Link do regulamento".
