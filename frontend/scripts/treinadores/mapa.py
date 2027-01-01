"""
Bonequinhos do mapa no estilo dos personagens que andam pelo mundo nos jogos
de GBA: cabeça grande, contorno escuro em volta, olhos de risquinho, corpo curto.

Cada bonequinho é desenhado à mão numa grade de 16×22, letra por letra.
Maiúscula = cor base, minúscula = sombra (gerada), '+' depois da letra no
dicionário de cores permite dar um brilho próprio. O contorno externo é
colocado sozinho em volta da silhueta; '#' marca linhas internas.

Uso: python mapa.py → gera public/masmorra/treinadores/mapa-*.png (e uma galeria em /tmp/mini2.png)
"""

from pathlib import Path
from PIL import Image

SAIDA = Path(__file__).resolve().parents[2] / "public" / "masmorra" / "treinadores"
CONTORNO = (28, 20, 30)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def sombra(c):
    r, g, b = c
    return (int(r * 0.7), int(g * 0.72), int(min(255, b * 0.78 + 18)))


def brilho(c):
    return tuple(int(v + (255 - v) * 0.45) for v in c)


def desenhar(linhas, cores):
    """linhas: 22 strings de 16 letras. cores: letra maiúscula → hex.
    Minúscula = sombra da maiúscula; a letra seguida de '!' no dicionário
    (ex.: 'H!') define o brilho, usado no desenho com o caractere '1' a '9'."""
    assert len(linhas) <= 22, len(linhas)
    linhas = list(linhas) + ["." * 16] * (22 - len(linhas))
    pal = {"#": CONTORNO, "e": CONTORNO, "w": (250, 250, 250)}
    for k, v in cores.items():
        if len(k) == 1 and k.isupper():
            pal[k] = rgb(v)
            pal[k.lower()] = sombra(rgb(v))
    if "S" in cores:  # pele: sombra quente, sem puxar para o cinza
        r, g, b = rgb(cores["S"]); pal["s"] = (int(r * 0.86), int(g * 0.72), int(b * 0.66))
    for k, v in cores.items():
        if not (len(k) == 1 and k.isupper()):
            pal[k] = rgb(v)  # cores extras (dígitos = brilhos, ou sombras manuais)
    # todos pisam na mesma linha (pés na 18, contorno na 19)
    fundo = max(y for y, l in enumerate(linhas) if l.strip("."))
    linhas = ["." * 16] * (18 - fundo) + linhas[:fundo + 1] + ["." * 16] * 3
    linhas = linhas[:22]
    img = Image.new("RGBA", (16, 22), (0, 0, 0, 0))
    px = img.load()
    cheio = set()
    for y, l in enumerate(linhas):
        assert len(l) == 16, (y, l, len(l))
        for x, ch in enumerate(l):
            if ch == ".":
                continue
            if ch not in pal:
                raise KeyError(f"cor '{ch}' sem definição (linha {y})")
            px[x, y] = pal[ch] + (255,)
            cheio.add((x, y))
    # contorno externo em volta da silhueta (4 vizinhos), num tom bem escuro
    # da parte vizinha, como nos jogos (boné laranja → contorno marrom-escuro)
    for y in range(22):
        for x in range(16):
            if (x, y) in cheio:
                continue
            viz = [px[x + dx, y + dy][:3] for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0)) if (x + dx, y + dy) in cheio]
            if viz:
                c = min(viz, key=sum)
                px[x, y] = tuple(int(v * 0.28 + k * 0.72) for v, k in zip(c, CONTORNO)) + (255,)
    return img


NOVATO = [
    "................",
    "................",
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "...H1HHHHHHHh...",
    "...HHHHHHHHHh...",
    "..BBBBBBBBBBbb..",
    "..RGGGGGGGGGGR..",
    "..RRrRRRRRRrRR..",
    "..RrSSeSSeSSrR..",
    "...RSSSSSSSsR...",
    "....JJTSSTjj....",
    "..JJJ#TTTT#jjj..",
    ".JJJ##TTTT##jjj.",
    ".SSs#JTTTTj#Sss.",
    "....PPPPPPpp....",
    "....PPp..PPp....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]


GELO = [
    ".......XX.......",
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "...H1HHHHHHHh...",
    "...HHHHHHHHHh...",
    "..BBBBBBBBBBbb..",
    "..RRRRRRRRRRrr..",
    "..RRrRRRRRRrRr..",
    "..RrSSeSSeSSrr..",
    "..RRSSSSSSSsrr..",
    "..RRCCCCCCccrr..",
    "..JJJCCCCccjjj..",
    ".JJJ#JJCcJj#jjj.",
    ".GGg#JJCcJj#Ggg.",
    "....JJJJJJjj....",
    "....JJJJJJjj....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]

GELO_COSTAS = [
    ".......XX.......",
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "...H1HHHHHHHh...",
    "...HHHHHHHHHh...",
    "..BBBBBBBBBBbb..",
    "..RRRRRRRRRRrr..",
    "..R1RRRRRRRRrr..",
    "..RRRRRRRRRrrr..",
    "..RRRRRRRRRrrr..",
    "..RRCCCCCCccrr..",
    "..JJJRRRRrrjjj..",
    ".JJJ#JRRrrj#jjj.",
    ".GGg#JJRrJj#Ggg.",
    "....JJJJJJjj....",
    "....JJJJJJjj....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]

MONTANHISTA = [
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "....XXXXXXxx....",
    ".BBBBBBBBBBBBbb.",
    "..GGGGGGGGGGGG..",
    "..RrSSeSSeSSrR..",
    "..RDSSSSSSSSdR..",
    "...DDDSSSSDdd...",
    "....DDDDDDdd....",
    "..JJJ#TDDT#jjj..",
    ".JMJ##TTTT##jmj.",
    ".SSs#JTTTTj#Sss.",
    "....PPPPPPpp....",
    "....PPp..PPp....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]

NADADOR = [
    ".....HHWWHH.....",
    "....H1HWWHHh....",
    "...H1HHWWHHHh...",
    "...HHHHWWHHHh...",
    "..HO2OHWWHO2Oh..",
    "..HHHHHHHHHHhh..",
    "..HSSSeSSeSSsh..",
    "...SSSSSSSSss...",
    "....sSSSSSss....",
    "..SSS#TTTT#sss..",
    ".SSS##TTTT##sss.",
    ".SSs#sTTTTs#Sss.",
    "....PPPPPPpp....",
    "....SSs..SSs....",
    "....SSs..SSs....",
    "....FFf..FFf....",
]

CIENTISTA = [
    ".........R......",
    "....RRR.RRRR....",
    "...R11RRRRRRr...",
    "..RR1RRRRRRRrr..",
    "..RRRRRRRRRRrr..",
    "..RRrRRRrRRRrR..",
    "..RSSSSSSSSSsR..",
    "..RSSLeLLeLSsR..",
    "...SSSSSSSSss...",
    "....JJTXXTjj....",
    "..JJJ#TXXT#jjj..",
    ".JJJ##TXXT##jjj.",
    ".GGg#JTTTTj#Ggg.",
    "....JJPPPPjj....",
    "....JJp..Pjj....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]

MEDIUM = [
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "...H1HHHHHHHh...",
    "..HHHHHHHHHHhh..",
    "..HHRRRRRRRRhh..",
    "..HRRrRRRRrRRh..",
    "..HRSSeSSeSSRh..",
    "..HRSSSSSSSsRh..",
    "..HRRsSSSSsRRh..",
    "..HHJXXXXXXjhh..",
    "..JJJJJSSJjjjj..",
    "..JJJJ#SS#jjjj..",
    "..JJJJJJJJjjjj..",
    "..JJJJJJJJjjjj..",
    "...JJJJJJJjjj...",
    "....FFf..FFf....",
]

DRAGOES = [
    ".......R........",
    "...R..RR..R.....",
    "...RR.RRRRRRr...",
    "..RR1RRRRRRRrr..",
    "..R11RRRRRRRrr..",
    "..RRRRRRRRRRrr..",
    "..RRRrRRRRrRRr..",
    "..RrRSRRRRSRrR..",
    "..RrSSeSSeSSrR..",
    "...RSSSSSSSsR...",
    "..CCJXXXXXXjcc..",
    ".CCJJ#TTTT#jjcc.",
    ".CJJ##TTTT##jjc.",
    ".CGGg#TTTTt#Ggc.",
    ".CCCPYYYYYYpccc.",
    ".CCCPPp..PPpccc.",
    "..CCPPp..PPpcc..",
    "....FFf..FFf....",
]

GEMEA = [
    ".....RRRRRR.....",
    "....R11RRRRr....",
    "...R1RRRRRRRr...",
    "...RRRRRRRRRr...",
    "..RRRRRRRRRRrr..",
    ".XRRrRRRRRRrRrX.",
    ".RRRRSrRRrSRRrr.",
    ".RRrSSeSSeSSrrr.",
    ".Rr.SBSSSSBs.rr.",
    "....TTXSSXtt....",
    "..TTT#TTTT#ttt..",
    ".TTT##TTTT##ttt.",
    ".SSs#XXXXXX#Sss.",
    "...XXXXXXXXxx...",
    "....WWw..WWw....",
    "....FFf..FFf....",
]

CAMPISTA = [
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "...H1HHHHHHHh...",
    "...HHHHHHHHHh...",
    "..BBBBBBBBBBbb..",
    "..RGGGGGGGGGGR..",
    "..RRrRRRRRRrRR..",
    "..RrSSeSSeSSrR..",
    "...RSSSSSSSsR...",
    "....TTMSSMtt....",
    "..TTT#MTTm#ttt..",
    ".SSS##MTTm##sss.",
    ".SSs#TTTTTt#Sss.",
    "....PPPPPPpp....",
    "....PPp..PPp....",
    "....PPp..PPp....",
    "....FFf..FFf....",
]

CAMPISTA_MENINA = [
    ".....HHHHHH.....",
    "....H11HHHHh....",
    "....XXXXXXxx....",
    ".BBBBBBBBBBBBbb.",
    "..GGGGGGGGGGGG..",
    "..RrSSeSSeSSrRR.",
    "..RRSKSSSSKsRRr.",
    "...RsSSSSSSs.Rr.",
    "....TTTSSTtt.rr.",
    "..TTT#TTTT#ttt..",
    ".SSS##TTTT##sss.",
    ".SSs#YYYYYY#Sss.",
    "...YYYYYYYYyy...",
    "....WWw..WWw....",
    "....WWw..WWw....",
    "....FFf..FFf....",
]

PELE = "#f4c8a0"
BONECOS = {
    "novato": [(NOVATO, {"H": "#f08a24", "1": "#ffc27a", "B": "#c8631a", "G": "#7a3a10", "R": "#5a3822", "S": PELE,
                         "J": "#2fa39a", "T": "#f4f4f4", "P": "#35406a", "F": "#d23b3b"})],
    "gelo": [(GELO, {"X": "#2f7fc8", "H": "#f4fbff", "1": "#ffffff", "B": "#5ab4e6", "R": "#a9d4f0", "S": PELE,
                     "C": "#2f7fc8", "J": "#e6f3ff", "G": "#2f7fc8", "P": "#2f5a78", "F": "#eef6ff"})],
    "montanhista": [(MONTANHISTA, {"H": "#9a7440", "1": "#c9a266", "X": "#c4122f", "B": "#86622f", "G": "#2a1a10",
                                   "R": "#3a2616", "S": "#dca47c", "D": "#4a3020", "J": "#5f7f3a", "T": "#c0503a",
                                   "M": "#a8743a", "P": "#6a5a3a", "F": "#4a3220"})],
    "nadador": [(NADADOR, {"H": "#2f6fdb", "1": "#7fb0ff", "W": "#f4f4f4", "O": "#9fe3ff", "2": "#ffffff",
                           "S": "#e8b086", "T": "#ffd24a", "P": "#2f6fdb", "F": "#f4f4f4"})],
    "cientista": [(CIENTISTA, {"R": "#b4b4c6", "1": "#e4e4f0", "S": PELE, "L": "#d6f1ff", "k": "#3a3f55",
                               "J": "#f6f6fb", "T": "#3a6a9a", "X": "#ffd24a", "G": "#ffd24a", "P": "#3a3f55", "F": "#26262e"})],
    "medium": [(MEDIUM, {"H": "#5a2a7a", "1": "#8a56b0", "R": "#ece8f6", "S": "#f2d4c4", "X": "#b36bff",
                         "J": "#6e3e90", "F": "#22102e"})],
    "dragoes": [(DRAGOES, {"R": "#6a3ae0", "1": "#a98af5", "S": PELE, "C": "#c4122f", "J": "#2a2446", "X": "#ffd24a",
                           "T": "#2a2446", "G": "#3e3666", "Y": "#ffd24a", "P": "#1c1c2c", "F": "#121220"})],
    "gemeas": [(GEMEA, {"R": "#e8823e", "1": "#ffb070", "X": "#e0588a", "S": PELE, "B": "#f59a9a", "T": "#f8f0f4",
                        "W": "#ffffff", "F": "#8a2a52"}),
               (GEMEA, {"R": "#e8823e", "1": "#ffb070", "X": "#7c4dcc", "S": PELE, "B": "#f59a9a", "T": "#f8f0f4",
                        "W": "#ffffff", "F": "#4a2a7a"})],
    "campistas": [(CAMPISTA, {"H": "#5fae3a", "1": "#a6dc7c", "B": "#3f8a26", "G": "#2a3a14", "R": "#6a4a2a", "S": PELE,
                              "T": "#e8c24a", "M": "#c0503a", "P": "#5a6a3a", "F": "#5a3a22"}),
                  (CAMPISTA_MENINA, {"H": "#f0dca0", "1": "#fff4cc", "X": "#5fae3a", "B": "#d8c080", "G": "#4a2a14",
                                     "R": "#a0522d", "S": PELE, "K": "#f0a080", "T": "#5fae3a", "Y": "#8a6a3a",
                                     "W": "#f0dca0", "F": "#5a3a22"})],
}


def boneco(nome):
    partes = [desenhar(l, c) for l, c in BONECOS[nome]]
    if len(partes) == 1:
        return partes[0]
    img = Image.new("RGBA", (26, 22), (0, 0, 0, 0))
    img.alpha_composite(partes[1], (10, 0)); img.alpha_composite(partes[0], (0, 0))
    return img


if __name__ == "__main__":
    esc = 8
    gal = Image.new("RGBA", (1900, 22 * esc + 30), (120, 112, 132, 255)); x = 10
    for n in BONECOS:
        im = boneco(n); im.save(SAIDA / f"mapa-{n}.png")
        gal.alpha_composite(im.resize((im.width * esc, 22 * esc), Image.NEAREST), (x, 15)); x += im.width * esc + 14
    c = desenhar(GELO_COSTAS, BONECOS["gelo"][0][1]); c.save(SAIDA / "mapa-gelo-costas.png")
    gal.alpha_composite(c.resize((16 * esc, 22 * esc), Image.NEAREST), (x, 15))
    gal.save("/tmp/mini2.png"); print("ok")
