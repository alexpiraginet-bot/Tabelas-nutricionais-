# O motor

Uma posição contínua `p` (0 é o primeiro item, 1 o segundo, 1,4 é a mão no meio do caminho). A função `pintar` calcula tudo a partir dela. Para criar um efeito novo, faça-o depender de `p`; animação solta, com tempo próprio, descola do dedo e quebra a ilusão.

## Contrato

`montarPalco(palco, itens, { proporcao })` cria as camadas e devolve `carregar()`, que pede as imagens restantes.
`criarVitrine(raiz, { itens, forma, aoMudar, aoArrastar })` liga o gesto e devolve `{ irAte(k), mudar(±1), medir(), ativo, destruir() }`.

O motor escreve estas variáveis em `raiz`; o CSS só as lê:

| Variável | O que é |
|---|---|
| `--vv-fundo` | cor misturada entre os dois itens |
| `--vv-tinta` | vira depressa na metade do caminho; misturada no mesmo passo do fundo, o título sumia entre um campo claro e um escuro |
| `--vv-luz` | força do clarão atrás do produto (`luz` do item; o padrão já é fraco em campo escuro, porque ele come o contraste) |
| `--vv-texto` | opacidade do texto: some no meio da troca |
| `--vv-desvio` | deslocamento lateral do texto durante a troca |

O texto troca em `aoMudar(i)`, quando a posição passa da metade. Nesse ponto ele está invisível, então a troca não pisca.

## Ajustes que costumam ser pedidos

- **Mais pesado ou mais solto:** a mola é `-150 * distância - 20 * velocidade`. Menos rigidez (110) deixa preguiçoso; mais amortecimento (26) tira o balanço final.
- **Peças longe ou perto demais:** `forma.util(W, C, largo)` devolve o alcance em px. O padrão (`alcance`, em `vitrine.js`) já para antes da coluna do título no computador.
- **Palavra grande ou pequena demais:** `forma.palavra: [celular, computador]`, em alturas do produto.
- **Produto:** `forma.meia` (metade da largura visível, em alturas dele) e `forma.giro` (graus) saem da proporção da foto; passe os seus só se a foto pedir.
- **Título comprido:** o modelo reserva a coluna esquerda para até 4 palavras. Com mais, diminua a fonte antes de invadir o produto.

## Segunda vitrine na mesma página

Chame de novo com `forma: { carga: false }`: ela entra conforme a rolagem a traz, em vez de entrar ao carregar. Mesmo motor, outro formato de produto. Duas é o limite; três cansam.

## Movimento no resto da página

Um só, e comandado pela rolagem. Ponha `data-rola` no elemento e ele recebe `--r`: 0 ao entrar por baixo, .5 no meio da tela, 1 ao sair por cima. O CSS decide o que fazer:

```css
.fecho img { transform: translateY(calc((.5 - var(--r, .5)) * 90px)) rotate(calc((var(--r, .5) - .5) * 14deg)); }
```

Os cartões da grade já inclinam assim. Cursos curtos (até 120px, até 25 graus) e nunca por cima de texto ou botão. Aparecer com fade ao rolar, em toda seção, não entra: é o efeito padrão de todo site e atrasa a leitura.

## Quantos itens

De 3 a 7. Com 2, o vizinho pula de lado na borda do celular. Com mais de 7, a fila de miniaturas não cabe: ponha os principais na vitrine e o resto na grade.

## React e Next

`useVitrine` cria as camadas fora do React e só avisa quando o item muda, para não renderizar a cada quadro. Por isso:

- a lista precisa ser estável (constante do módulo ou `useMemo`);
- não ponha filhos React dentro do `ref={palco}`;
- no primeiro HTML, use `style={corInicial(ITENS[0])}` na seção, para não piscar sem cor;
- no Next, é componente de cliente; o resto da página pode ser de servidor.

`VitrineViva.jsx` já resolve isso. Se for montar a sua com o hook, ele não desenha a fila nem o texto: faça-os com `ativo`, `irAte` e `mudar`, com `aria-current="true"` na miniatura da vez: leitor de tela e `conferir.cjs` dependem disso.
