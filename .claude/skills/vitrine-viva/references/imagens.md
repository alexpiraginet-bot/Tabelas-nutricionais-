# Imagens da Vitrine Viva

A foto do produto é metade do resultado. Um motor perfeito com foto ruim parece um site ruim.

## Produto

- **Real, sempre.** Foto do próprio produto, de frente, luz lateral suave, sem corte. Mínimo: 1.400 px de altura no produto.
- Pode limpar, recortar, corrigir cor e ampliar. Editar ou gerar a aparência só com a descrição do dono em mãos, e dizendo a ele que é edição, não foto. Quando a foto real chegar, ela entra no lugar.
- Inclua o que faz reconhecer o produto inteiro: palito, tampa, base, alça.
- Recorte com transparência de verdade, borda limpa. Vidro e plástico transparente precisam de transparência parcial, senão o fundo antigo aparece por dentro. Fundo que troca de cor denuncia qualquer sobra: confira o recorte sobre a cor mais clara e a mais escura da paleta.
- Todas as fotos da vitrine no mesmo ângulo, mesma luz e mesma tela:

```bash
python3 scripts/recorte.py foto-sem-fundo.png img --id pistache --tela 620x1500
```

| Produto | `--tela` |
|---|---|
| Picolé, garrafa, frasco | 620x1500 |
| Copo, pote alto | 820x1400 |
| Pacote, sachê, lata | 900x1400 |
| Caixa, prato, pote baixo | 1200x1200 |

A mesma tela vai em `TELA` (`conteudo.js`) ou na propriedade `tela` do React. Tamanho, inclinação, corpo da palavra e desenho dos cartões saem dela; só mexa em `forma` ou `--vv-alt` se, olhando, algo ainda estiver errado.

Foto que já chega na razão da tela mantém o enquadramento. É de propósito: num copo com canudo mais alto, recentrar encolheria o copo.

**Marca na foto.** Se o produto traz o nome de outra marca, um selo antigo ou uma alegação que o cadastro não sustenta, não apague nem redesenhe por conta própria: monte com ela para o dono ver, diga que a foto não pode ir ao ar e peça outra.

## Palavra gigante e textura

- Até 9 letras, o nome que a pessoa usa para o produto ("Dubai", não "Chocolate Dubai 55 g"). Palavra longa encolhe até sumir atrás do produto.
- A textura é uma faixa macro da superfície do produto, dentro das letras. Fuja da marca impressa: `--textura x,y,largura,altura`, em % da foto, escolhe a faixa. Se a cor da textura for parecida com a do fundo, a palavra some: escureça a textura ou use `textura: null`, que pinta a palavra com a tinta.

## Peças soltas

- Seis por item, e só do que o produto leva ou é: ingrediente, matéria-prima, acessório que vem junto. A posição padrão (`LUGARES`) já deixa livre o texto.
- Objeto inteiro, fundo transparente, luz do mesmo lado do produto. `python3 scripts/recorte.py fruta.png img --peca` faz as duas versões: a nítida (`pecas`) e a desfocada (`perto`).
- `perto` são duas peças bem maiores, em primeiro plano. O desfoque vem no arquivo, não no CSS: filtro em peça que se mexe pesa no celular.
- Alergênico (castanha, leite, trigo) só entra se o cadastro confirmar que o produto leva: a imagem também informa.
- Pode gerar por IA (é objeto comum, não o produto da marca), desde que venha sem marca, sem embalagem e sem texto.

### Espinha de estilo para gerar o conjunto

Use o mesmo bloco em todos os pedidos e troque só o objeto. É o que faz as peças pertencerem ao mesmo mundo:

> Single [OBJETO], floating, whole object in frame, studio product photography, 85mm lens, soft key light from upper left, gentle fill, crisp focus, natural color, plain pure white background, no shadow on ground, no text, no logo, no packaging.

Depois recorte o fundo e confira na cor do item.

## Peso

Foto da vitrine até 150 KB, peça até 40 KB, textura até 80 KB, em WebP. A primeira foto é o maior elemento da primeira tela: se o site tiver build, ponha `<link rel="preload" as="image" fetchpriority="high">` para ela no `<head>`.

## Prévia de link

Imagem de 1200×630 com o produto e a marca, sem texto pequeno. Ao trocar, mude o nome do arquivo: WhatsApp e redes guardam a prévia pelo endereço.
