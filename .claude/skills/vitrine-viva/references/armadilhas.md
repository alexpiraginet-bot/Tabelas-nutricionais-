# Armadilhas já pagas

## Página e rolagem

- **Quem rola é o `<html>`.** `overflow: hidden` no `body` não trava a página atrás do modal. Fixe o `body` no deslocamento atual (`position: fixed; top: -Ypx`) e devolva a pessoa ao mesmo ponto ao fechar. Se um modal abre outro, conte quantos estão abertos.
- **Nada de `overflow-x` no `html` ou no `body`.** Vira contêiner de rolagem e mata `position: sticky` e o movimento pela rolagem. Se há estouro, ache quem estoura.
- **Medir estouro:** `scrollWidth - innerWidth` dá 0 mesmo estourando, porque o navegador do celular alarga os dois. Compare `scrollWidth` com a largura pedida.
- `overscroll-behavior: contain` no modal, senão o gesto continua na página de trás.
- `aria-modal` não prende o Tab. O `<dialog>` com `showModal()` prende; modal feito à mão precisa prender.
- Esc fecha só o modal de cima.

## iPhone

- Campo de texto com 16px ou mais: abaixo disso o Safari dá zoom ao tocar.
- `100vh` conta a barra do navegador. Use `svh` na abertura e `dvh` na folha.
- "Reduzir Movimento" é comum. Teste com ele ligado antes de dizer que está pronto.
- `-webkit-background-clip: text` ainda é necessário na palavra gigante.

## CSS

- Reset com `:where()`: sem isso, `.site button` ganha de `.btn` e as classes parecem não funcionar.
- `text-transform: uppercase` muda também o `innerText`: teste que procura o texto precisa ignorar maiúsculas.
- Fio e texto secundário com `color-mix` da tinta e do fundo: funcionam em qualquer campo.

## Dados na tela

- Formate em pt-BR só na exibição (`toLocaleString`). Valor cru já publicou "66,6666…".
- Preço em centavos inteiros. "A partir de" só com o menor preço de verdade.
- "Aberto agora", "entrega grátis" e parecidos só com resposta do sistema dono do dado. Sem resposta, não afirme nada.
- Alergênico: "sem lactose" não é "sem leite", e "a confirmar" não é "não contém".

## Teste e produção

- Conferir não pode enviar pedido nem lead. `conferir.cjs` bloqueia tudo que não é GET; em teste seu, faça o mesmo.
- Muitas aberturas seguidas num site da Vercel fazem a proteção contra robôs devolver 403 em alguns arquivos. Não é defeito do site: confirme com `curl` antes de caçar erro.
- Logo depois de publicar, parte dos arquivos ainda é a antiga. Espere o deploy terminar e compare o conteúdo, não só o código 200.
- O navegador de teste não carrega fontes de um servidor bloqueado: a foto sai com a fonte reserva. Confira o título com a fonte certa antes de julgar o tamanho.
