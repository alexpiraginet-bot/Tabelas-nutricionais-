---
name: vitrine-viva
description: Modelo de site "Vitrine Viva" - abertura em tela cheia com o produto recortado que a pessoa arrasta, fundo que muda de cor junto, palavra gigante atrás, peças soltas em volta e o resto do site em campos chapados de cor. É o estilo do bentogelateria.com, pronto para outras marcas. Use sempre que o pedido for criar ou repaginar site, landing page, página de produto, cardápio, catálogo ou hero "com motion", "no estilo da Bentô", "igual ao site novo", "com vitrine", "arrastável", "com o produto girando ou trocando de cor", ou quando pedirem um site premium de marca com 3 ou mais produtos físicos para mostrar, mesmo que não digam o nome do modelo. Traz motor de movimento sem dependências (HTML puro ou React), modelo de página, scripts de paleta, recorte de foto e conferência no navegador. Não use para painel interno, sistema, dashboard, apresentação de slides ou documento.
---

# Vitrine Viva

Um site em que o produto é a interface. A pessoa arrasta, e tudo responde junto: fundo, palavra, produto, peças e texto são função de uma posição só. É isso que faz parecer uma coisa viva, e não um carrossel com efeitos.

O que é fixo entre as marcas: o motor, a estrutura e as regras daqui. O que muda sempre: cor, fonte, foto, palavra e texto. Um site feito com esta skill não pode parecer "o da Bentô com outro logo".

## O que está na pasta

| Arquivo | Para quê |
|---|---|
| `assets/modelo/` | Página pronta em HTML puro: `marca.css` (cor e fonte), `conteudo.js` (tudo o que se diz), `vitrine.css`, `vitrine.js` (motor), `rolagem.js`, `pagina.js` |
| `assets/react/` | O mesmo em React (Vite ou Next): `VitrineViva.jsx` traz abertura, cartão e folha prontos; `useVitrine.jsx` é só o motor |
| `scripts/paleta.mjs` | Calcula a tinta de cada cor de fundo com contraste de 7:1; se a cor não alcança, dá a vizinha que alcança |
| `scripts/recorte.py` | Padroniza a foto recortada e gera cartão, miniatura e textura; com `--peca`, prepara os objetos soltos |
| `scripts/conferir.cjs` | Abre o site em seis larguras, faz o gesto e reprova o que está errado |
| `scripts/juntar.mjs` | Junta tudo num HTML único |
| `references/imagens.md` | Leia antes de pedir, recortar ou gerar qualquer foto |
| `references/movimento.md` | Leia para mexer no motor, pôr uma segunda vitrine ou usar React |
| `references/armadilhas.md` | Leia antes de criar modal, rolagem presa ou teste de navegador |

## Passo a passo

### 1. Levantar o que é real

Procure primeiro no projeto (cadastro, site atual, pasta da marca) e só depois pergunte, tudo numa mensagem:

- logo e cores da marca, medidas do arquivo oficial, e o nome da fonte;
- 3 a 7 produtos, com foto real em boa resolução;
- preço, números e alegações, com a fonte de cada um;
- a ação principal do site (pedir, reservar, agendar) e o endereço dela.

O que faltar entra como `[FALTA DADO]` ou some da tela. Não invente preço, número, depoimento, selo nem foto de produto: o site vai para cliente de verdade, e quem responde pela informação errada é o dono. Alimento, suplemento e cosmético têm regra de alegação da Anvisa: "zero", "fonte de" e "rico em" só saem com o cadastro que os sustenta.

### 2. Escolher as cores

Uma cor por produto, tirada do próprio produto (a fruta, a embalagem, o ingrediente), e a tinta calculada:

```bash
node scripts/paleta.mjs "#E5BA6A" "#3E5032"
```

**Cor da marca de tom médio** (azul puro, laranja, vermelho vivo) não dá 7:1 com letra nenhuma. O script mostra a cor vizinha que dá: use essa nos campos e botões, e a exata no logo, em detalhe e em letra grande. Conte ao dono a troca e o motivo; não mude a cor da marca calado.

Na sequência, alterne quente e frio, claro e escuro: é a diferença entre uma e outra que faz o arrasto valer a pena. Cores opostas (azul e amarelo) passam por um cinza no meio do caminho: ponha entre elas uma cor que faça a ponte. O primeiro item é o mais importante; a cor dele pinta a primeira tela e a barra do navegador.

### 3. Preparar as fotos

Leia `references/imagens.md`. Em resumo: recorte com transparência de verdade, todas na mesma tela, e as peças soltas são coisas que o produto leva mesmo. Olhe cada foto antes de usar: rótulo de outra marca, assinatura antiga ou aparência errada trava a publicação e vai em destaque no recado ao dono. Sem foto real, deixe `foto: null`: aparece "Falta a foto" no lugar, e o dono vê o que precisa mandar.

### 4. Montar

**HTML puro:** copie `assets/modelo/` para o projeto e preencha `marca.css` e `conteudo.js`. Ajuste `TELA` ao formato do produto: tamanho, inclinação e cartões seguem por ela. No `index.html`, troque título, descrição, `theme-color` e o par `--vv-fundo`/`--vv-tinta` pela cor do primeiro item, para a página já nascer na cor certa, e também os textos [entre colchetes]: são o que aparece antes do JavaScript, no buscador e na prévia de arquivo do celular.

**React ou Next:** copie para uma pasta só `vitrine.js`, `rolagem.js`, `vitrine.css`, `marca.css`, `useVitrine.jsx` e `VitrineViva.jsx`; o cabeçalho deste mostra o uso, e os dados têm o formato de `conteudo.js`. No `index.html` do Vite (ou no `metadata`/`viewport` do Next) vão título, descrição e `theme-color` na cor do primeiro item. Siga as convenções do projeto para o resto.

**Fonte:** hospede junto do site em vez de chamar outro servidor: o `.woff2` vem do dono ou do pacote `@fontsource/<nome>` no npm (confira a licença) e entra em `marca.css` com `@font-face`. O `juntar.mjs --imagens` embute também a fonte.

**Projeto que já tem marca definida:** as cores e fontes do projeto mandam. Ligue-as às variáveis de `marca.css` em vez de criar outra paleta.

Dado que já mora num cadastro ou API é importado de lá, nunca copiado para `conteudo.js`: preço copiado envelhece sem ninguém ver.

### 5. O resto do site

O modelo traz o mínimo (linha, um assunto, fecho). Acrescente só o que a marca precisa, sempre na mesma língua:

- um assunto por faixa, e a cor muda quando o assunto muda;
- título grande, leve e apertado; texto curto embaixo; uma ação;
- produto sempre recortado, no campo de cor dele;
- detalhe abre em folha (`<dialog>`), com o topo na cor do item;
- uma ação principal no site inteiro, com o mesmo nome em todo botão, de até 3 palavras;
- movimento, só o da rolagem: `data-rola` num elemento dá a ele `--r`, de 0 a 1 (veja `references/movimento.md`).

Pelo menos uma dessas seções deve nascer do assunto da marca, com algo que só ela teria: a moagem do café, a nuvem do shake chamado Nuvem. É o que separa este site do anterior.

Não repita o recurso da vitrine em toda seção. Uma na abertura, no máximo outra para uma segunda linha de produtos; o resto fica quieto para ela aparecer.

### 6. Conferir

```bash
NODE_PATH=$(npm root -g) node scripts/conferir.cjs http://localhost:5173/ /tmp/fotos
```

Ele cobra: erro de JavaScript, arquivo que falta, estouro lateral, contraste de 7:1 em cada item (e sob o clarão), link para trecho que não existe, letra de 13px ou mais, alvo de toque de 44px, troca no arrasto, na seta e na miniatura, e o mesmo gesto com "Reduzir Movimento" ligado. Avisa, sem reprovar, quando uma peça ou o produto passa por cima de texto e o que ainda falta de dado e foto. **Depois abra as fotos e olhe**: o script não vê palavra ilegível, foto feia nem composição torta. Corrija e rode de novo até passar.

### 7. Entregar

Mande ao dono as fotos de celular e computador, a lista do que falta (`[FALTA DADO]`, foto) e o que você supôs. Publicar é com o sim dele. Para entregar num arquivo só: `node scripts/juntar.mjs pasta/index.html site.html --imagens`.

## Regras, e por que existem

- **Arrasto e rolagem nunca desligam**, nem com "Reduzir Movimento". Rolar é gesto de quem usa, não animação. O dono usa iPhone nesse modo e por três vezes achou o site quebrado porque o movimento sumia. Só o que anima sozinho (balanço, entrada) respeita o modo.
- **Desenhe primeiro para o celular em pé.** É por onde o cliente chega. Arte deitada cortada no celular já foi reprovada mais de uma vez.
- **A página rola na vertical por cima da vitrine.** O gesto só "pega" depois de 8px na horizontal. Sem isso o celular trava na primeira tela.
- **Contraste de 7:1 em todo campo.** O cliente lê no sol, no celular, com brilho baixo.
- **A primeira tela carrega uma foto só.** As outras esperam a página terminar ou o primeiro toque.
- **Botão, fio e texto secundário saem de `--vv-fundo` e `--vv-tinta`.** Não crie preto, cinza nem degradê novo.

## Já reprovado, não repita

Cada item custou uma rodada de retrabalho com o dono:

- sobretítulo pequeno em caixa alta acima do título; palavra em itálico ou de outra cor no meio dele;
- letra de 9 a 12px; número ou rótulo em fonte de código;
- vidro escuro com texto por cima de foto; cartão dentro de cartão; ícone em quadradinho colorido;
- vídeo de produto gerado por IA: fica borrado, o fundo não pertence à cena e o objeto muda entre cortes;
- fila de recortes sem luz nem sombra na capa: parece amador. Poucos produtos, grandes;
- emoji no lugar de ícone;
- foto que não corresponde ao produto de verdade (cobertura, recheio, corte). Confirme a aparência com o dono antes de gerar ou editar imagem;
- texto que promete pela linha inteira ("todos sem açúcar") quando o cadastro diz que é a maioria.
