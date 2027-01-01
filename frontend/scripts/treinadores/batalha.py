"""
Sprites de batalha dos treinadores da Masmorra: personagens originais, de corpo
inteiro, virados em 3/4 para a esquerda, com pose, dobras de roupa e sombreado em faixas,
no estilo dos sprites de treinador dos jogos de DS.

Grade de 56×96, sem suavização. Cada peça (perna, calça, tronco, casaco, braço,
cabeça, cabelo, chapéu...) é uma forma; o acabamento é automático:
- sombreado cilíndrico: em cada linha da peça, brilho na borda esquerda e dois
  tons de sombra na direita (a luz vem da esquerda, de cima);
- sombra projetada logo abaixo de peças que ficam na frente;
- linha escura onde uma peça encontra outra que está na frente;
- contorno externo num tom bem escuro da cor vizinha.

Uso: python batalha.py → public/masmorra/treinadores/<id>.png (e uma galeria em /tmp/batalha.png)
"""

from pathlib import Path
from PIL import Image, ImageDraw
import math

W, H = 56, 96
SAIDA = Path(__file__).resolve().parents[2] / "public" / "masmorra" / "treinadores"


def rgb(h):
    if isinstance(h, tuple):
        return h
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def escuro(c, f):
    r, g, b = c  # sombra levemente fria, como nos jogos
    return (int(r * f * 0.95), int(g * f * 0.97), int(min(255, b * f * 1.05 + 8 * (1 - f))))


def claro(c, f):
    return tuple(int(v + (255 - v) * f) for v in c)


def pele_sombra(c, f):
    r, g, b = c
    return (int(r * (0.5 + f * 0.5)), int(g * f * 0.93), int(b * f * 0.9))


class Figura:
    def __init__(self):
        self.camadas = []  # (nome, cor, material, mascara)

    def camada(self, nome, cor, material="tecido"):
        m = Image.new("1", (W, H), 0)
        self.camadas.append((nome, rgb(cor), material, m))
        return ImageDraw.Draw(m)

    def dobra(self, prefixo, pts, forte=False):
        """Dobra de roupa: linha de sombra (com um fio de luz do lado esquerdo),
        só onde a peça de nome `prefixo` estiver por cima."""
        if not hasattr(self, "dobras"):
            self.dobras = []
        m = Image.new("1", (W, H), 0)
        ImageDraw.Draw(m).line(pts, fill=1, width=1)
        self.dobras.append((prefixo, m.load(), forte))

    def render(self):
        masc = [m.load() for (_, _, _, m) in self.camadas]
        dono = [[None] * W for _ in range(H)]
        for k, px in enumerate(masc):
            for y in range(H):
                for x in range(W):
                    if px[x, y]:
                        dono[y][x] = k

        def da(k, x, y):
            return 0 <= x < W and 0 <= y < H and masc[k][x, y]

        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out = img.load()
        for y in range(H):
            for x in range(W):
                k = dono[y][x]
                if k is None:
                    continue
                nome, cor, mat, _ = self.camadas[k]
                if mat == "plano":
                    out[x, y] = cor + (255,)
                    continue
                # onde começa e termina esta peça nesta linha
                lx = x
                while da(k, lx - 1, y):
                    lx -= 1
                rx = x
                while da(k, rx + 1, y):
                    rx += 1
                larg = rx - lx
                t = (x - lx) / larg if larg else 0.5
                sombra = pele_sombra if mat == "pele" else escuro
                c = cor
                if larg >= 3:
                    if t >= 0.84 or x == rx:
                        c = sombra(cor, 0.66)
                    elif t >= 0.6:
                        c = sombra(cor, 0.82)
                    elif t <= 0.16 and mat != "pele":
                        c = claro(cor, 0.24 if mat != "brilho" else 0.45)
                    elif t <= 0.12:
                        c = claro(cor, 0.12)
                elif x == rx and larg:
                    c = sombra(cor, 0.78)
                if not da(k, x, y + 1) and c == cor:
                    c = sombra(cor, 0.84)
                # sombra projetada por peça da frente logo acima (1 ou 2 pixels)
                for dy in (1, 2):
                    a = dono[y - dy][x] if y - dy >= 0 else None
                    if a is not None and a > k and self.camadas[a][2] != "plano" and not da(k, x, y - dy):
                        c = sombra(cor, 0.7 if dy == 1 else 0.8)
                        break
                # linha onde encontra peça da frente de outra cor
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H:
                        v = dono[ny][nx]
                        if v is not None and v > k and self.camadas[v][2] != "plano" and self.camadas[v][1] != cor and self.camadas[v][0] != nome and not (self.camadas[v][0].startswith("cabelo") and nome.startswith("cabelo")):
                            c = sombra(cor, 0.48)
                out[x, y] = c + (255,)
        # dobras por cima do sombreado
        for prefixo, mp, forte in getattr(self, "dobras", []):
            for y in range(H):
                for x in range(W):
                    k = dono[y][x]
                    if not mp[x, y] or k is None or not self.camadas[k][0].startswith(prefixo):
                        continue
                    cor = self.camadas[k][1]
                    sombra = pele_sombra if self.camadas[k][2] == "pele" else escuro
                    out[x, y] = sombra(cor, 0.58 if forte else 0.7) + (255,)
                    if x > 0 and dono[y][x - 1] == k and not mp[x - 1, y]:
                        r, g, b, _ = out[x - 1, y]
                        out[x - 1, y] = claro((r, g, b), 0.14) + (255,)
        cont = img.copy()
        cp = cont.load()
        for y in range(H):
            for x in range(W):
                if out[x, y][3]:
                    continue
                viz = [out[x + dx, y + dy] for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0))
                       if 0 <= x + dx < W and 0 <= y + dy < H and out[x + dx, y + dy][3]]
                if viz:
                    r, g, b, _ = min(viz, key=lambda c: c[0] + c[1] + c[2])
                    cp[x, y] = (int(r * 0.3) + 10, int(g * 0.27) + 8, int(b * 0.32) + 16, 255)
        return cont


# ---------------- formas ----------------

def elipse(d, cx, cy, rx, ry, clip=None):
    for y in range(H):
        for x in range(W):
            if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and (clip is None or clip(x, y)):
                d.point((x, y), 1)


def poli(d, pts):
    d.polygon(pts, fill=1)


def membro(d, pts, raios):
    """Braço ou perna: segmentos que afinam, com juntas redondas."""
    for (x0, y0), (x1, y1), r0, r1 in zip(pts, pts[1:], raios, raios[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) * 2))
        for i in range(n + 1):
            f = i / n
            x, y, r = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, r0 + (r1 - r0) * f
            elipse_rapida(d, x, y, r)


def elipse_rapida(d, cx, cy, r):
    for y in range(int(cy - r) - 1, int(cy + r) + 2):
        for x in range(int(cx - r) - 1, int(cx + r) + 2):
            if 0 <= x < W and 0 <= y < H and (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r:
                d.point((x, y), 1)


# ---------------- esqueleto e poses (corpo em 3/4, virado para a esquerda) ----------------
# A luz vem da esquerda e da frente. O lado esquerdo da tela é o lado "de trás"
# do corpo (ombro, braço e perna mais finos); o direito é o que está mais perto.
CX = 28
OMBRO_E, OMBRO_D = (21, 25), (35.5, 25)
POSES = {
    # braço de trás (esquerda da tela), braço da frente (direita): ombro → cotovelo → mão
    # atras: quais braços ficam atrás do tronco
    "punho": dict(e=[OMBRO_E, (14, 35), (16, 28.5)], d=[OMBRO_D, (39, 37), (38.5, 48)], atras=()),
    "aponta": dict(e=[OMBRO_E, (13, 30), (5, 33)], d=[OMBRO_D, (39, 37), (38.5, 48)], atras=()),
    "cintura": dict(e=[OMBRO_E, (18, 36), (18.5, 47)], d=[OMBRO_D, (43, 34), (36, 43)], atras=("e",)),
    "reza": dict(e=[OMBRO_E, (19, 37), (25, 34)], d=[OMBRO_D, (37, 38), (28.5, 34.5)], atras=()),
    "prancheta": dict(e=[OMBRO_E, (17, 38), (22, 40)], d=[OMBRO_D, (39, 37), (38.5, 48)], atras=()),
}
PERNAS = {
    # perna de trás (esquerda), perna da frente (direita): quadril → joelho → tornozelo
    "firme": ([(24.5, 48), (22, 69), (20.5, 86)], [(31, 48), (32, 69), (32.5, 87)]),
    "passo": ([(24.5, 48), (19.5, 68), (15.5, 85)], [(31, 48), (32.5, 69), (33.5, 87)]),
    "junta": ([(25, 48), (24.5, 69), (24, 86)], [(30.5, 48), (30.5, 69), (30.5, 87)]),
}
RAIO_PERNA_TRAS, RAIO_PERNA_FRENTE = [4.1, 3.4, 2.8], [4.7, 3.9, 3.2]


def treinador(v):
    f = Figura()
    pele = v.get("pele", "#f4c8a0")
    cab = v.get("cabelo", "#5a3a22")
    chapeu = v.get("chapeu") or {}
    t = chapeu.get("tipo")
    estilo = v.get("estilo", "curto")
    casaco = v.get("casaco")
    manga = casaco["cor"] if casaco else v["camisa"]
    curta = v.get("manga_curta")
    pose = v.get("pose", "punho")
    P = POSES[pose]
    pe, pd = PERNAS[v.get("pernas", "firme")]
    HY = 12
    FX = 25.5  # linha do meio do rosto e do peito (deslocada para a esquerda por causa do giro)

    # ---- bem atrás
    if v.get("capa"):
        d = f.camada("capa", v["capa"]); poli(d, [(20, 22), (37, 22), (51, 88), (40, 84), (30, 89), (10, 90)])
        for pts in ([(33, 30), (39, 70), (41, 84)], [(26, 34), (24, 70), (22, 88)], [(38, 28), (47, 80)]):
            f.dobra("capa", pts)
    if t == "capuz":
        d = f.camada("capuz", chapeu["cor"]); elipse(d, 28.5, HY, 9.8, 10.4, lambda x, y: y <= 25)
    d = f.camada("cabelo-tras", cab, "cabelo")
    if estilo != "careca":
        elipse(d, 29, HY - 0.5, 8.2, 8, lambda x, y: x >= 27 and y <= HY + 7)
    if estilo == "longo":
        poli(d, [(22, 8), (36, 8), (38.5, 35), (35, 39), (31, 36), (27, 38), (19, 34)])
    if estilo == "maria":
        elipse(d, 17.5, 26, 3.2, 9.5); elipse(d, 39, 27, 3.8, 10.2)
        poli(d, [(20, 9), (23, 9), (19.5, 18)]); poli(d, [(34, 9), (37.5, 10), (38, 18)])
    if estilo == "rabo":
        poli(d, [(33, 5), (40, 8), (44, 17), (43, 30), (39.5, 24), (36, 13)])
        f.dobra("cabelo-tras", [(37, 9), (41, 18), (42, 27)])
    if v.get("mochila"):
        d = f.camada("mochila", v["mochila"]); poli(d, [(33, 23), (42, 24), (44, 43), (35, 45)])
        f.dobra("mochila", [(36, 33), (42, 33)])

    # ---- braço de trás, quando fica atrás do tronco
    mao, mat_mao = (v["luvas"], "tecido") if v.get("luvas") else (pele, "pele")

    def braco(nome, pts, grosso):
        r = [3.4, 3.0, 2.6] if grosso else [3.0, 2.7, 2.4]
        cot = pts[1]
        if curta:
            meio = ((pts[0][0] * 2 + cot[0]) / 3, (pts[0][1] * 2 + cot[1]) / 3)
            d = f.camada(nome, manga); membro(d, [pts[0], meio], [r[0], r[0] - 0.3])
            d = f.camada(nome + "-pele", pele, "pele"); membro(d, [meio, cot, pts[2]], [r[1] - 0.5, r[1] - 0.6, r[2] - 0.5])
        else:
            d = f.camada(nome, manga); membro(d, pts, r)
            # dobras no cotovelo (um "V" na parte de dentro) e no punho
            ux, uy = pts[2][0] - cot[0], pts[2][1] - cot[1]
            f.dobra(nome, [(cot[0] - 1.5, cot[1] - 1.5), (cot[0] + 0.3, cot[1] + 0.2), (cot[0] - 0.8, cot[1] + 2)])
            f.dobra(nome, [(cot[0] + ux * 0.75 - 1.5, cot[1] + uy * 0.75), (cot[0] + ux * 0.75 + 1.5, cot[1] + uy * 0.75 + 0.5)])
        d = f.camada(nome + "-mao", mao, mat_mao); elipse(d, pts[2][0], pts[2][1] + 1.2, 2.8 if grosso else 2.6, 2.7)
        if not v.get("luvas"):
            d = f.camada(nome + "-dedo", pele_sombra(rgb(pele), 0.72), "plano"); d.point((round(pts[2][0]) - 1, round(pts[2][1] + 1)), 1)

    if "e" in P["atras"]:
        braco("braco-e", P["e"], False)

    # ---- pernas (a de trás primeiro)
    meia = v.get("meia")
    saia, short = v.get("saia"), v.get("short")
    if saia or short:
        d = f.camada("perna", pele, "pele")
        membro(d, pe, [3.5, 2.9, 2.3]); membro(d, pd, [3.9, 3.2, 2.6])
        if meia:
            d = f.camada("meia", meia)
            for (a, b, c), r in ((pe, 2.9), (pd, 3.2)):
                membro(d, [(b[0], b[1] + 1.5), c], [r, r - 0.6])
            f.dobra("meia", [(pe[1][0] - 2, pe[1][1] + 3), (pe[1][0] + 2, pe[1][1] + 3)])
            f.dobra("meia", [(pd[1][0] - 2, pd[1][1] + 3), (pd[1][0] + 2.5, pd[1][1] + 3)])
    if not saia:
        d = f.camada("calca", v["calca"])
        if short:
            poli(d, [(22, 43), (35, 43), (37.5, 58), (30.5, 58.5), (28.5, 52), (26.5, 58), (18.5, 57)])
            f.dobra("calca", [(28, 51), (27, 56)]); f.dobra("calca", [(33, 52), (35, 57)])
        else:
            membro(d, pe, RAIO_PERNA_TRAS); membro(d, pd, RAIO_PERNA_FRENTE)
            poli(d, [(22, 43), (35, 43), (36, 52), (21, 52)])
            # dobras: virilha, joelho e a barra amontoada no tornozelo
            f.dobra("calca", [(28, 50), (26, 57)]); f.dobra("calca", [(29, 51), (31, 57)])
            for (h, k, a), r in ((pe, 3.4), (pd, 3.9)):
                f.dobra("calca", [(k[0] - r + 1, k[1] - 2), (k[0] + 0.5, k[1]), (k[0] + r - 1, k[1] - 2.5)])
                f.dobra("calca", [(a[0] - r + 1, a[1] - 4), (a[0] + r - 1, a[1] - 2)])
                f.dobra("calca", [(k[0] + r - 1.2, k[1] + 4), (a[0] + r - 1.6, a[1] - 6)])
    if v.get("botas"):
        d = f.camada("bota", v["sapato"])
        for (h, k, a), r in ((pe, 3.0), (pd, 3.4)):
            membro(d, [(k[0] + (a[0] - k[0]) * 0.3, k[1] + (a[1] - k[1]) * 0.3), a], [r + 0.3, r])
        f.dobra("bota", [(pd[2][0] - 2, pd[2][1] - 4), (pd[2][0] + 2.5, pd[2][1] - 3)])
    # sapatos apontando para a esquerda (o lado para onde o corpo está virado)
    d = f.camada("sapato", v["sapato"], "brilho")
    elipse(d, pe[2][0] - 1.8, pe[2][1] + 3.1, 4.2, 2.5)
    elipse(d, pd[2][0] - 1.6, pd[2][1] + 3.2, 4.8, 2.7)
    d = f.camada("sola", escuro(rgb(v["sapato"]), 0.45), "plano")
    for x, y, rx in ((pe[2][0] - 1.8, pe[2][1] + 5.4, 3.6), (pd[2][0] - 1.6, pd[2][1] + 5.7, 4.2)):
        d.line((x - rx + 0.5, y, x + rx - 0.5, y), fill=1)

    # ---- tronco
    d = f.camada("corpo", v["camisa"])
    poli(d, [(21.5, 22), (34, 22), (37, 26), (36, 34), (34.5, 45), (22, 45), (21, 34), (19.5, 27)])
    f.dobra("corpo", [(33, 29), (31.5, 38)])
    if saia:
        d = f.camada("saia", saia); poli(d, [(22, 41), (35, 41), (41, 60), (16, 60)])
        for x0, x1 in ((24, 21), (28, 28), (32, 35.5), (35, 39)):
            f.dobra("saia", [(x0, 44), (x1, 59)])
    if v.get("cinto"):
        d = f.camada("cinto", v["cinto"], "brilho"); d.rectangle((22, 43, 35, 44), fill=1)
        d = f.camada("fivela", claro(rgb(v["cinto"]), 0.5), "plano"); d.rectangle((FX - 1, 43, FX + 1, 44), fill=1)
    if casaco:
        d = f.camada("casaco", casaco["cor"])
        fim = casaco.get("fim", 64 if casaco.get("longo") else 47)
        longo = fim > 50
        if casaco.get("aberto"):
            poli(d, [(19.5, 24), (FX - 2, 22), (FX - 1.5, fim), (16 if longo else 20, fim)])
            poli(d, [(FX + 2.5, 22), (36.5, 24), (40.5 if longo else 36, fim), (FX + 3, fim)])
            f.dobra("casaco", [(FX + 4, 27), (FX + 5, 33)], True)
        else:
            poli(d, [(19.5, 24), (36.5, 24), (40 if longo else 36, fim), (16 if longo else 20, fim)])
            f.dobra("casaco", [(FX, 24), (FX - 0.5, fim)], True)
        f.dobra("casaco", [(34, 28), (32, 38)]); f.dobra("casaco", [(21.5, 30), (22.5, 38)])
        if longo:
            for x0, x1 in ((21, 18), (30, 31), (35, 38.5)):
                f.dobra("casaco", [(x0, 48), (x1, fim - 1)])
        if casaco.get("cinto"):
            d = f.camada("casaco-cinto", casaco["cinto"]); d.rectangle((20, 42, 37, 44), fill=1)
        if casaco.get("gola"):
            d = f.camada("casaco-gola", casaco["gola"]); poli(d, [(21, 21), (FX, 22), (FX - 1.5, 28)]); poli(d, [(FX + 1, 22), (34, 21), (FX + 4, 28)])
    if v.get("alca"):
        d = f.camada("alca", v["alca"]); poli(d, [(22.5, 22), (24.5, 22), (24, 44), (22, 44)]); poli(d, [(31.5, 22), (33.5, 22), (33, 44), (31, 44)])
    if v.get("gola"):
        d = f.camada("gola", v["gola"]); poli(d, [(22, 21), (30, 21), (28, 25), (FX, 27), (23.5, 25)])

    # ---- braços da frente
    if "e" not in P["atras"]:
        if pose == "prancheta":
            braco("braco-d", P["d"], True)
            d = f.camada("prancheta", "#a0683a"); d.rectangle((17, 33, 27, 47), fill=1)
            d = f.camada("papel", "#f4f4ee"); d.rectangle((18, 35, 26, 46), fill=1)
            d = f.camada("escrita", "#7a8aa0", "plano")
            for yy in (37, 39, 41, 43):
                d.line((19, yy, 24 if yy % 4 else 25, yy), fill=1)
            d = f.camada("clipe", "#c8c8d0", "plano"); d.rectangle((20, 33, 24, 34), fill=1)
            braco("braco-e", P["e"], False)
        elif pose == "reza":
            braco("braco-d", P["d"], True); braco("braco-e", P["e"], False)
        else:
            braco("braco-d", P["d"], True); braco("braco-e", P["e"], False)
    else:
        braco("braco-d", P["d"], True)

    # ---- pescoço e cabeça (rosto virado para a esquerda)
    d = f.camada("pescoco", pele, "pele"); d.rectangle((24, 17, 29, 23), fill=1)
    d = f.camada("rosto", pele, "pele")
    elipse(d, 27.6, HY - 0.6, 7.2, 6.8)
    poli(d, [(20.6, HY + 1), (34, HY + 1), (32.5, HY + 4.5), (28.5, HY + 7), (24.5, HY + 7.8), (22, HY + 5.5)])
    d = f.camada("orelha", pele, "pele"); elipse(d, 34.2, HY + 1.4, 1.6, 2.2)
    d = f.camada("orelha-dentro", pele_sombra(rgb(pele), 0.75), "plano"); d.point((34, HY + 1), 1); d.point((34, HY + 2), 1)
    if v.get("cachecol"):
        d = f.camada("cachecol", v["cachecol"]); poli(d, [(21.5, 19), (33, 19), (35.5, 24.5), (20, 24.5)])
        poli(d, [(FX - 1, 22), (FX + 4, 22), (FX + 5, 36), (FX, 35)])
        f.dobra("cachecol", [(23, 21.5), (33, 21.5)]); f.dobra("cachecol", [(FX + 2, 25), (FX + 2.5, 34)])
    if v.get("barba"):
        d = f.camada("barba", v["barba"], "cabelo")
        poli(d, [(20.8, HY), (22.5, HY), (23.5, HY + 4), (28.5, HY + 4), (31.5, HY + 1), (33.5, HY + 1), (32.5, HY + 5), (28.5, HY + 8.5), (24.5, HY + 9), (21.5, HY + 6)])
        d = f.camada("bigode-boca", pele_sombra(rgb(pele), 0.5), "plano"); d.line((23.5, HY + 5, 26.5, HY + 5), fill=1)

    # ---- rosto: olho da frente inteiro, olho de trás mais estreito
    iris = rgb(v.get("olhos", "#4a3428"))
    ey = HY
    d = f.camada("olho-branco", "#ffffff", "plano"); d.rectangle((21.5, ey, 22, ey + 2), fill=1); d.rectangle((27, ey, 29, ey + 2), fill=1)
    d = f.camada("iris", iris, "plano"); d.rectangle((22, ey, 22, ey + 2), fill=1); d.rectangle((27, ey, 28, ey + 2), fill=1)
    d = f.camada("pupila", escuro(iris, 0.45), "plano"); d.point((22, ey + 1), 1); d.rectangle((27, ey + 1, 27, ey + 2), fill=1)
    d = f.camada("olho-luz", "#ffffff", "plano"); d.point((28, ey), 1)
    d = f.camada("cilio", "#22161e", "plano"); d.line((21, ey - 1, 22.5, ey - 1), fill=1); d.line((26, ey - 1, 29.5, ey - 1), fill=1)
    if v.get("cilios"):
        d.point((30, ey), 1); d.point((20, ey - 1), 1)
    d = f.camada("sobrancelha", escuro(rgb(cab), 0.62), "plano"); d.line((21, ey - 3, 22.5, ey - 3), fill=1); d.line((26.5, ey - 3, 29.5, ey - 3), fill=1)
    d = f.camada("nariz", pele_sombra(rgb(pele), 0.74), "plano"); d.point((23, ey + 3), 1); d.point((23, ey + 4), 1)
    if not v.get("barba"):
        d = f.camada("boca", pele_sombra(rgb(pele), 0.52), "plano"); d.line((23.5, ey + 6, 25.5, ey + 6), fill=1)
    if v.get("bochecha"):
        d = f.camada("bochecha", v["bochecha"], "plano"); d.point((21, ey + 3), 1); d.rectangle((29, ey + 3, 30, ey + 3), fill=1)

    # ---- cabelo da frente
    if estilo != "careca":
        d = f.camada("cabelo", cab, "cabelo")
        elipse(d, 28.4, HY - 2.4, 8.4, 7.4, lambda x, y: y <= HY - 3)
        # franja em mechas, caindo um pouco para a esquerda
        for i, x0 in enumerate(range(19, 33, 2)):
            ponta = HY - (1 if i % 3 == 1 else 2 if i % 3 == 0 else 3)
            poli(d, [(x0, HY - 4), (x0 + 3, HY - 4), (x0 + 0.5, ponta)])
        poli(d, [(19.6, HY - 5), (21.8, HY - 5), (21.4, HY + 3), (19.8, HY + 1)])  # mecha da frente
        poli(d, [(32, HY - 5), (35.8, HY - 5), (35.2, HY + 0), (33.4, HY + 2)])  # costeleta perto da orelha
        if estilo == "espetado":  # varrido para trás (para a direita)
            for pts in ([(20, 7), (25, 4), (16, 0)], [(23, 3), (29, 2), (27, -3)], [(27, 2), (33, 3), (38, -3)],
                        [(31, 4), (36, 6), (45, 2)], [(34, 7), (37, 11), (46, 9)], [(35, 12), (37, 15), (43, 15)]):
                poli(d, pts)
        if estilo == "bagunca":
            for pts in ([(20, 8), (23, 5), (16, 4)], [(23, 4), (27, 3), (24, -1)], [(28, 3), (32, 3), (33, -1)],
                        [(32, 5), (35, 6), (40, 2)], [(35, 9), (37, 12), (41, 9)], [(19, 12), (21, 9), (16, 11)]):
                poli(d, pts)
        if estilo in ("longo", "maria"):
            poli(d, [(19.6, HY - 4), (21.6, HY - 4), (21.2, HY + 12), (18.6, HY + 14)])
        # fios de cabelo: linhas escuras curvas do alto da cabeça para a franja
        for pts in ([(27, 5), (24, 8), (23, 10)], [(31, 5), (29, 8), (28, 10)], [(34, 7), (33.5, 11)]):
            f.dobra("cabelo", pts)
        d = f.camada("cabelo-luz", claro(rgb(cab), 0.42), "plano")
        for x, y in ((22, 7), (23, 6), (24, 5), (25, 5), (26, 4), (27, 4), (22, 8)):
            d.point((x, y), 1)
        if estilo == "maria":
            d = f.camada("laco", v.get("laco", "#e0588a"), "brilho"); elipse(d, 18.5, 17, 2.1, 1.8); elipse(d, 38.2, 17.5, 2.4, 2)

    # ---- chapéus
    if t == "bone":
        d = f.camada("chapeu", chapeu["cor"]); elipse(d, 28.6, HY - 3, 8.4, 7.2, lambda x, y: y <= HY - 4)
        f.dobra("chapeu", [(26, HY - 9.5), (25, HY - 5)])
        d = f.camada("aba", escuro(rgb(chapeu["cor"]), 0.82)); poli(d, [(20.5, HY - 5.5), (29, HY - 4.5), (26, HY - 2), (15, HY - 2), (14.5, HY - 3)])
        d = f.camada("botao", escuro(rgb(chapeu["cor"]), 0.7), "plano"); d.point((29, HY - 10), 1)
    if t == "gorro":
        d = f.camada("chapeu", chapeu["cor"]); elipse(d, 28.4, HY - 3, 8.4, 7.6, lambda x, y: y <= HY - 3)
        d = f.camada("aba", chapeu["cor2"]); poli(d, [(19.6, HY - 6), (37, HY - 6), (37, HY - 3), (19.6, HY - 3)])
        for x in (22, 25, 28, 31, 34):
            f.dobra("aba", [(x, HY - 6), (x, HY - 3)])
        d = f.camada("pompom", chapeu["cor2"]); elipse(d, 30, HY - 11, 2.7, 2.4)
    if t == "aba":
        d = f.camada("chapeu", chapeu["cor"]); poli(d, [(22, HY - 11), (34, HY - 11.5), (35.5, HY - 4), (21, HY - 4)])
        f.dobra("chapeu", [(28, HY - 11), (28.5, HY - 8)])
        d = f.camada("fita", chapeu["cor2"]); d.rectangle((21, HY - 6, 35, HY - 5), fill=1)
        d = f.camada("aba", chapeu["cor"]); elipse(d, 27.4, HY - 3.6, 13.2, 2.5)
    if t == "touca":
        d = f.camada("chapeu", chapeu["cor"]); elipse(d, 28.4, HY - 1.6, 8, 7.6, lambda x, y: y <= HY - 2)
        d = f.camada("listra", chapeu["cor2"]); poli(d, [(26, HY - 9.5), (28, HY - 9.5), (27.5, HY - 3), (25.5, HY - 3)])
        d = f.camada("elastico", "#2a2a38", "plano"); d.line((20, HY - 4, 36, HY - 4), fill=1)
        d = f.camada("lente", v.get("oculos", "#9fe3ff"), "brilho"); elipse(d, 22.5, HY - 4.5, 2, 2); elipse(d, 28.5, HY - 4.5, 2.6, 2.1)
    if t == "capuz":
        d = f.camada("capuz-frente", chapeu["cor"])
        elipse(d, 28.5, HY, 9.8, 10.4, lambda x, y: y <= 25 and ((x + 0.5 - 26) / 6.6) ** 2 + ((y + 0.5 - HY - 1) / 8.2) ** 2 > 1)
        f.dobra("capuz-frente", [(33, HY - 7), (36, HY + 2), (35, HY + 9)])

    if v.get("oculos") and t != "touca":
        d = f.camada("armacao", "#2a2a38", "plano")
        d.rectangle((20, HY - 1, 23, HY + 3), outline=1); d.rectangle((25.5, HY - 1, 30, HY + 3), outline=1)
        d.line((23, HY, 25.5, HY), fill=1); d.line((30, HY, 33.5, HY + 0.5), fill=1)
        d = f.camada("lente", v["oculos"], "plano"); d.rectangle((21, HY, 22, HY + 2), fill=1); d.rectangle((26.5, HY, 29, HY + 2), fill=1)
        d = f.camada("olho2", "#2b1d2e", "plano"); d.rectangle((22, HY, 22, HY + 2), fill=1); d.rectangle((27, HY, 27, HY + 2), fill=1)
        d = f.camada("brilho2", "#ffffff", "plano"); d.point((21, HY), 1); d.point((28.5, HY), 1); d.point((29, HY + 1), 1)
    return f.render()


TREINADORES = {
    "novato": {"olhos": "#5a3a22", "pose": "punho", "pernas": "passo", "cabelo": "#4a2e1c", "chapeu": {"tipo": "bone", "cor": "#f08a24", "cor2": "#fff4e0"},
               "camisa": "#f4f4f4", "casaco": {"cor": "#2fa39a", "aberto": True}, "calca": "#35406a", "sapato": "#d23b3b"},
    "gelo": {"olhos": "#2f7fc8", "pose": "cintura", "estilo": "longo", "cabelo": "#a9d4f0", "chapeu": {"tipo": "gorro", "cor": "#f4fbff", "cor2": "#5ab4e6"},
             "camisa": "#5ab4e6", "casaco": {"cor": "#e6f3ff", "longo": True, "cinto": "#2f7fc8"}, "cachecol": "#2f7fc8", "calca": "#2f5a78", "sapato": "#eef6ff", "botas": True, "luvas": "#2f7fc8"},
    "montanhista": {"pose": "cintura", "cabelo": "#3a2616", "barba": "#4a3020", "pele": "#dca47c", "chapeu": {"tipo": "aba", "cor": "#9a7440", "cor2": "#c4122f"},
                    "camisa": "#c0503a", "casaco": {"cor": "#5f7f3a", "aberto": True}, "mochila": "#a8743a", "alca": "#7a5228", "calca": "#6a5a3a", "sapato": "#4a3220", "botas": True},
    "nadador": {"pose": "punho", "estilo": "careca", "pele": "#e8b086", "chapeu": {"tipo": "touca", "cor": "#2f6fdb", "cor2": "#f4f4f4"}, "oculos": "#9fe3ff",
                "camisa": "#ffd24a", "manga_curta": True, "short": True, "calca": "#2f6fdb", "sapato": "#f4f4f4"},
    "cientista": {"pose": "prancheta", "estilo": "bagunca", "cabelo": "#b4b4c6", "oculos": "#d6f1ff", "camisa": "#3a6a9a", "gola": "#ffd24a",
                  "casaco": {"cor": "#f6f6fb", "longo": True, "aberto": True}, "calca": "#3a3f55", "sapato": "#26262e", "luvas": "#ffd24a"},
    "medium": {"olhos": "#8a4ac0", "pose": "reza", "pernas": "junta", "estilo": "longo", "cabelo": "#ece8f6", "pele": "#f2d4c4", "chapeu": {"tipo": "capuz", "cor": "#5a2a7a"},
               "camisa": "#3a1a4a", "casaco": {"cor": "#6e3e90", "longo": True, "fim": 88, "gola": "#b36bff"}, "calca": "#2a1a3a", "sapato": "#22102e"},
    "dragoes": {"olhos": "#c4122f", "pose": "aponta", "pernas": "passo", "estilo": "espetado", "cabelo": "#6a3ae0", "capa": "#c4122f", "camisa": "#2a2446", "gola": "#ffd24a",
                "calca": "#1c1c2c", "sapato": "#121220", "botas": True, "luvas": "#2a2446", "cinto": "#ffd24a"},
    "gemeas": [
        {"olhos": "#3a7a4a", "pose": "punho", "estilo": "maria", "cabelo": "#e8823e", "camisa": "#f8f0f4", "saia": "#e0588a", "meia": "#ffffff",
         "sapato": "#8a2a52", "gola": "#e0588a", "laco": "#e0588a", "bochecha": "#f59a9a", "manga_curta": True},
        {"olhos": "#3a7a4a", "pose": "cintura", "estilo": "maria", "cabelo": "#e8823e", "camisa": "#f8f0f4", "saia": "#7c4dcc", "meia": "#ffffff",
         "sapato": "#4a2a7a", "gola": "#7c4dcc", "laco": "#7c4dcc", "bochecha": "#f59a9a", "manga_curta": True},
    ],
    "campistas": [
        {"pose": "punho", "pernas": "passo", "cabelo": "#6a4a2a", "chapeu": {"tipo": "bone", "cor": "#5fae3a", "cor2": "#e8f4d8"}, "camisa": "#e8c24a",
         "manga_curta": True, "short": True, "calca": "#5a6a3a", "sapato": "#5a3a22", "mochila": "#c0503a", "alca": "#8a3a2a"},
        {"pose": "cintura", "estilo": "rabo", "cabelo": "#a0522d", "chapeu": {"tipo": "aba", "cor": "#f0dca0", "cor2": "#5fae3a"}, "camisa": "#5fae3a",
         "manga_curta": True, "saia": "#8a6a3a", "meia": "#f0dca0", "sapato": "#5a3a22", "bochecha": "#f0a080"},
    ],
}

LARG_PAR = W * 2 - 16


def montar(nome):
    v = TREINADORES[nome]
    if isinstance(v, list):
        a, b = treinador(v[0]), treinador(v[1])
        img = Image.new("RGBA", (LARG_PAR, H), (0, 0, 0, 0))
        img.alpha_composite(b, (W - 16, 0)); img.alpha_composite(a, (0, 0))
        return img
    return treinador(v)


if __name__ == "__main__":
    import sys
    nomes = sys.argv[1:] or list(TREINADORES)
    imgs = {n: montar(n) for n in nomes}
    for n, im in imgs.items():
        im.save(SAIDA / f"{n}.png")
    esc = 4
    larg = sum(im.width * esc + 16 for im in imgs.values()) + 16
    gal = Image.new("RGBA", (larg, H * esc + 24), (233, 239, 230, 255)); x = 16
    for im in imgs.values():
        gal.alpha_composite(im.resize((im.width * esc, H * esc), Image.NEAREST), (x, 12)); x += im.width * esc + 16
    gal.save("/tmp/batalha.png"); print("ok", {n: im.size for n, im in imgs.items()})
