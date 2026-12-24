#!/usr/bin/env python3
"""Padroniza a foto recortada de um produto para a Vitrine Viva.

Uso:  python3 recorte.py entrada.png pasta/saida [--id nome] [--tela 620x1500]
      [--centro-textura 0.45 | --textura 20,40,60,12] [--sem-textura] [--recentrar]
      python3 recorte.py fruta.png pasta/saida --peca

Entrada: imagem COM transparência (o fundo já removido). Sai:
  <id>.webp          foto da vitrine: produto centrado, 2% de folga em cima e embaixo
  <id>-cartao.webp   metade do tamanho, para cartões e folha
  <id>-mini.webp     para a fila de miniaturas
  <id>-textura.webp  faixa macro da superfície, vai dentro da palavra gigante

Todas as fotos de uma vitrine usam a MESMA --tela: é o que mantém os produtos do
mesmo tamanho na troca. Foto que já chega nessa razão mantém o enquadramento (senão
um canudo mais alto encolheria o copo); --recentrar refaz.

--peca: ingrediente ou objeto solto. Sai <id>.webp (400x400) e <id>-perto.webp, já
desfocada, para o primeiro plano.

Picolé e garrafa: 620x1500. Copo: 820x1400. Caixa ou prato:
1200x1200. A mesma tela vai em TELA (conteudo.js) ou em `proporcao` (React)."""
import argparse
import sys
from pathlib import Path

try:
    from PIL import Image, ImageFilter
except ImportError:
    sys.exit("Falta o Pillow: pip install pillow")

ap = argparse.ArgumentParser()
ap.add_argument("entrada", type=Path)
ap.add_argument("saida", type=Path)
ap.add_argument("--id")
ap.add_argument("--tela", default="620x1500")
ap.add_argument("--centro-textura", type=float, default=.45)
ap.add_argument("--textura", help="caixa da textura em %% da foto final: x,y,largura,altura (fuja da marca impressa)")
ap.add_argument("--sem-textura", action="store_true")
ap.add_argument("--recentrar", action="store_true")
ap.add_argument("--peca", action="store_true")
a = ap.parse_args()
L, A = (int(v) for v in a.tela.lower().split("x"))
nome = a.id or a.entrada.stem

im = Image.open(a.entrada).convert("RGBA")
alfa = im.getchannel("A")
if alfa.getextrema()[0] > 8:
    sys.exit(f"{a.entrada}: a imagem não tem transparência. Remova o fundo antes (recorte de verdade, com a borda limpa).")
caixa = alfa.point(lambda v: 255 if v > 12 else 0).getbbox()
if not caixa:
    sys.exit(f"{a.entrada}: imagem toda transparente.")

def salvar(img, suf, q):
    p = a.saida / f"{nome}{suf}.webp"
    img.save(p, quality=q, method=6)
    print(f"{p}  {img.width}x{img.height}  {p.stat().st_size // 1024} KB")

a.saida.mkdir(parents=True, exist_ok=True)
if a.peca:
    im = im.crop(caixa)
    def quadro(lado, ocupa, desfoque=0):
        e = lado * ocupa / max(im.size)
        q = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
        r = im.resize((max(1, round(im.width * e)), max(1, round(im.height * e))), Image.LANCZOS)
        q.alpha_composite(r, ((lado - r.width) // 2, (lado - r.height) // 2))
        if not desfoque:
            return q
        # Desfoca com a cor multiplicada pela transparência: sem isso a borda escurece.
        return q.convert("RGBa").filter(ImageFilter.GaussianBlur(desfoque)).convert("RGBA")
    salvar(quadro(400, .96), "", 86)
    salvar(quadro(360, .8, 9), "-perto", 80)
    sys.exit()

manter = not a.recentrar and abs(im.width / im.height - L / A) < .01
if manter:
    print("A foto já está na razão da tela: enquadramento mantido (--recentrar refaz).")
else:
    im = im.crop(caixa)
esc = L / im.width if manter else min(L / im.width, A * .96 / im.height)
if esc > 1.15:
    print(f"Aviso: a foto será ampliada {esc:.1f}x e vai perder nitidez. Peça uma maior (produto com {int(A * .96)} px de altura).", file=sys.stderr)
novo = im.resize((max(1, round(im.width * esc)), max(1, round(im.height * esc))), Image.LANCZOS)
tela = Image.new("RGBA", (L, A), (0, 0, 0, 0))
tela.alpha_composite(novo, ((L - novo.width) // 2, (A - novo.height) // 2))

salvar(tela, "", 88)
salvar(tela.resize((L // 2, A // 2), Image.LANCZOS), "-cartao", 86)
salvar(tela.resize((round(L * .3), round(A * .3)), Image.LANCZOS), "-mini", 84)
if not a.sem_textura:
    # Faixa do miolo do produto, só onde ele é opaco, ampliada para 1400 px.
    if a.textura:
        x, y, lg, al = (float(v) / 100 for v in a.textura.split(","))
        faixa = tela.crop((round(L * x), round(A * y), round(L * (x + lg)), round(A * (y + al))))
    else:
        cy, alt = round(novo.height * a.centro_textura), max(24, round(novo.width * .2))
        faixa = novo.crop((round(novo.width * .2), max(0, cy - alt // 2), round(novo.width * .8), min(novo.height, cy + alt // 2)))
    print("Olhe a textura: marca ou texto impresso na faixa vai aparecer dentro da palavra (--textura escolhe outra).")
    if faixa.getchannel("A").getextrema()[0] < 250:
        print("Aviso: a faixa da textura pega um pedaço transparente. Mude --centro-textura (0 = topo, 1 = base).", file=sys.stderr)
    f = faixa.convert("RGB")
    salvar(f.resize((1400, round(1400 * f.height / f.width)), Image.LANCZOS), "-textura", 80)
