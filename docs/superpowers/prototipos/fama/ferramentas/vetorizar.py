"""Vetoriza o logo do Empire (silhueta de cor unica com alfa) para SVG.

Marching squares com interpolacao subpixel no canal alfa -> contornos suaves,
deteccao de cantos (os bicos da coroa nao podem virar curva) e ajuste de
curvas cubicas de Bezier (Schneider) em cada trecho entre cantos.
"""
import json
import math
import sys

import numpy as np
from PIL import Image

# ---------------------------------------------------------------- contornos

_CASOS = {
    1: [("top", "left")],
    2: [("right", "top")],
    3: [("right", "left")],
    4: [("left", "bottom")],
    5: [("top", "bottom")],
    7: [("right", "bottom")],
    8: [("bottom", "right")],
    10: [("bottom", "top")],
    11: [("bottom", "left")],
    12: [("left", "right")],
    13: [("top", "right")],
    14: [("left", "top")],
}


def contornos(arr, nivel=0.5):
    """Marching squares com interpolacao. Devolve listas de pontos (x, y)."""
    alt, larg = arr.shape
    ul = arr[:-1, :-1]
    ur = arr[:-1, 1:]
    ll = arr[1:, :-1]
    lr = arr[1:, 1:]
    caso = (
        (ul > nivel).astype(np.uint8)
        + 2 * (ur > nivel).astype(np.uint8)
        + 4 * (ll > nivel).astype(np.uint8)
        + 8 * (lr > nivel).astype(np.uint8)
    )
    media = (ul + ur + ll + lr) / 4.0

    def interp(a, b):
        d = b - a
        t = np.where(np.abs(d) < 1e-12, 0.5, (nivel - a) / np.where(np.abs(d) < 1e-12, 1.0, d))
        return np.clip(t, 0.0, 1.0)

    t_top = interp(ul, ur)
    t_bottom = interp(ll, lr)
    t_left = interp(ul, ll)
    t_right = interp(ur, lr)

    segmentos = {}

    def ponto(nome, r, c):
        if nome == "top":
            return (c + float(t_top[r, c]), float(r))
        if nome == "bottom":
            return (c + float(t_bottom[r, c]), float(r) + 1.0)
        if nome == "left":
            return (float(c), r + float(t_left[r, c]))
        return (float(c) + 1.0, r + float(t_right[r, c]))

    rs, cs = np.nonzero((caso > 0) & (caso < 15))
    for r, c in zip(rs.tolist(), cs.tolist()):
        k = int(caso[r, c])
        if k == 6:
            pares = (
                [("left", "top"), ("right", "bottom")]
                if media[r, c] > nivel
                else [("right", "top"), ("left", "bottom")]
            )
        elif k == 9:
            pares = (
                [("top", "right"), ("bottom", "left")]
                if media[r, c] > nivel
                else [("top", "left"), ("bottom", "right")]
            )
        else:
            pares = _CASOS[k]
        for a, b in pares:
            pa, pb = ponto(a, r, c), ponto(b, r, c)
            segmentos.setdefault(pa, []).append(pb)

    saida = []
    while segmentos:
        inicio = next(iter(segmentos))
        caminho = [inicio]
        atual = inicio
        while True:
            seguintes = segmentos.get(atual)
            if not seguintes:
                break
            prox = seguintes.pop()
            if not seguintes:
                del segmentos[atual]
            caminho.append(prox)
            atual = prox
            if atual == inicio:
                break
        if len(caminho) > 8:
            saida.append(np.array(caminho, dtype=float))
    return saida


def area_assinada(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


# ------------------------------------------------------- simplificar/cantos


def rdp(pts, eps):
    """Douglas-Peucker iterativo."""
    n = len(pts)
    if n < 3:
        return list(range(n))
    manter = np.zeros(n, dtype=bool)
    manter[0] = manter[n - 1] = True
    pilha = [(0, n - 1)]
    while pilha:
        i, j = pilha.pop()
        if j <= i + 1:
            continue
        a, b = pts[i], pts[j]
        ab = b - a
        norma = math.hypot(ab[0], ab[1])
        seg = pts[i + 1 : j]
        if norma < 1e-12:
            d = np.hypot(seg[:, 0] - a[0], seg[:, 1] - a[1])
        else:
            d = np.abs(ab[0] * (a[1] - seg[:, 1]) - (a[0] - seg[:, 0]) * ab[1]) / norma
        k = int(np.argmax(d))
        if d[k] > eps:
            k += i + 1
            manter[k] = True
            pilha.append((i, k))
            pilha.append((k, j))
    return list(np.nonzero(manter)[0])


def cantos(pts, graus=38.0, janela=4.0, aglomerado=3.0):
    """Indices onde a direcao muda mais que `graus` dentro de `janela` px."""
    n = len(pts)
    d = np.hypot(*(np.roll(pts, -1, axis=0) - pts).T)
    s = np.concatenate([[0.0], np.cumsum(d)])
    total = s[-1]
    achados = []
    limite = math.radians(graus)

    def arco(idx):
        """Comprimento de arco com volta: funciona para idx fora de [0, n)."""
        return s[idx % n] + total * (idx // n)

    for i in range(n):
        alvo_tras = s[i] - janela
        alvo_frente = s[i] + janela
        j = i
        while arco(j) > alvo_tras and j > i - n // 2:
            j -= 1
        k = i
        while arco(k) < alvo_frente and k < i + n // 2:
            k += 1
        a = pts[j % n]
        b = pts[k % n]
        v1 = pts[i] - a
        v2 = b - pts[i]
        n1, n2 = math.hypot(*v1), math.hypot(*v2)
        if n1 < 1e-9 or n2 < 1e-9:
            continue
        cos = float(np.clip(np.dot(v1, v2) / (n1 * n2), -1.0, 1.0))
        if math.acos(cos) > limite:
            achados.append((math.acos(cos), i))
    # Um canto por aglomerado, medido em PIXELS de arco (nao em indices): depois
    # do RDP um trecho reto de 47 px vira 2 pontos vizinhos, e medir por indice
    # descartava um dos dois cantos do fundo da fenda da boca.
    achados.sort(key=lambda t: -t[0])
    escolhidos = []
    for ang, i in achados:
        perto = False
        for j in escolhidos:
            dist = abs(s[i] - s[j])
            if min(dist, total - dist) < aglomerado:
                perto = True
                break
        if not perto:
            escolhidos.append(i)
    return sorted(escolhidos)


# -------------------------------------------------------------- Bezier fit


def _q(bez, t):
    mt = 1 - t
    return (
        mt**3 * bez[0] + 3 * mt**2 * t * bez[1] + 3 * mt * t**2 * bez[2] + t**3 * bez[3]
    )


def _q1(bez, t):
    mt = 1 - t
    return 3 * mt**2 * (bez[1] - bez[0]) + 6 * mt * t * (bez[2] - bez[1]) + 3 * t**2 * (bez[3] - bez[2])


def _q2(bez, t):
    mt = 1 - t
    return 6 * mt * (bez[2] - 2 * bez[1] + bez[0]) + 6 * t * (bez[3] - 2 * bez[2] + bez[1])


def _normalizar(v):
    n = math.hypot(v[0], v[1])
    return v / n if n > 1e-12 else np.array([0.0, 0.0])


def _parametrizar(pts):
    d = np.concatenate([[0.0], np.cumsum(np.hypot(*(np.diff(pts, axis=0)).T))])
    return d / d[-1] if d[-1] > 1e-12 else np.linspace(0, 1, len(pts))


def _gerar(pts, u, t1, t2):
    a = np.empty((len(u), 2, 2))
    mt = 1 - u
    a[:, 0] = np.outer(3 * mt**2 * u, t1)
    a[:, 1] = np.outer(3 * mt * u**2, t2)
    p0, p3 = pts[0], pts[-1]
    c = np.zeros((2, 2))
    x = np.zeros(2)
    for i, ui in enumerate(u):
        c[0, 0] += np.dot(a[i, 0], a[i, 0])
        c[0, 1] += np.dot(a[i, 0], a[i, 1])
        c[1, 0] = c[0, 1]
        c[1, 1] += np.dot(a[i, 1], a[i, 1])
        mti = 1 - ui
        base = p0 * mti**3 + p0 * 3 * mti**2 * ui + p3 * 3 * mti * ui**2 + p3 * ui**3
        tmp = pts[i] - base
        x[0] += np.dot(a[i, 0], tmp)
        x[1] += np.dot(a[i, 1], tmp)
    det = c[0, 0] * c[1, 1] - c[1, 0] * c[0, 1]
    if abs(det) > 1e-12:
        alpha1 = (x[0] * c[1, 1] - c[0, 1] * x[1]) / det
        alpha2 = (c[0, 0] * x[1] - x[0] * c[1, 0]) / det
    else:
        alpha1 = alpha2 = 0.0
    seg = math.hypot(*(p3 - p0))
    eps = 1e-6 * seg
    if alpha1 < eps or alpha2 < eps:
        alpha1 = alpha2 = seg / 3.0
    return np.array([p0, p0 + t1 * alpha1, p3 + t2 * alpha2, p3])


def _erro(pts, bez, u):
    pior, onde = 0.0, len(pts) // 2
    for i in range(1, len(pts) - 1):
        d = _q(bez, u[i]) - pts[i]
        e = d[0] * d[0] + d[1] * d[1]
        if e > pior:
            pior, onde = e, i
    return pior, onde


def _reparam(bez, pts, u):
    novo = u.copy()
    for i, ui in enumerate(u):
        d = _q(bez, ui) - pts[i]
        d1 = _q1(bez, ui)
        d2 = _q2(bez, ui)
        num = d[0] * d1[0] + d[1] * d1[1]
        den = d1[0] ** 2 + d1[1] ** 2 + d[0] * d2[0] + d[1] * d2[1]
        if abs(den) > 1e-12:
            novo[i] = ui - num / den
    return np.clip(novo, 0.0, 1.0)


def _tangente(pts, janela=6.0):
    """Direcao de saida do primeiro ponto, medida numa janela de ARCO.

    Usar so o ponto vizinho faz um degrau de 1 px no fim de uma aresta reta
    virar tangente vertical, e o ajuste curva a aresta inteira pra obedece-la
    (foi o que abaulava a fenda da boca). Com janela, o degrau some na media.
    """
    p0 = pts[0]
    andado = 0.0
    for i in range(1, len(pts)):
        andado += math.hypot(*(pts[i] - pts[i - 1]))
        if andado >= janela:
            return _normalizar(pts[i] - p0)
    return _normalizar(pts[-1] - p0)


def ajustar(pts, erro, t1=None, t2=None):
    """Schneider: lista de curvas cubicas que seguem `pts` dentro de `erro` px."""
    if len(pts) < 2:
        return []
    if t1 is None:
        t1 = _tangente(pts)
    if t2 is None:
        t2 = _tangente(pts[::-1])
    return _ajustar(pts, t1, t2, erro)


def _reta(p0, p1):
    """Cubica que E uma reta: controles em 1/3 e 2/3 da corda. Nunca abauia."""
    return np.array([p0, p0 + (p1 - p0) / 3.0, p0 + 2.0 * (p1 - p0) / 3.0, p1])


def _desvio_da_corda(pts):
    a, b = pts[0], pts[-1]
    ab = b - a
    n = math.hypot(ab[0], ab[1])
    if n < 1e-12:
        return float(np.max(np.hypot(pts[:, 0] - a[0], pts[:, 1] - a[1])))
    return float(np.max(np.abs(ab[0] * (a[1] - pts[:, 1]) - (a[0] - pts[:, 0]) * ab[1]) / n))


def _ajustar(pts, t1, t2, erro, profundidade=0):
    if len(pts) == 2:
        return [_reta(pts[0], pts[-1])]
    # Trecho reto (a fenda da boca, as laterais do corpo): vira reta de verdade.
    if _desvio_da_corda(pts) < globals().get("_LIMIAR_RETA", 0.35):
        return [_reta(pts[0], pts[-1])]
    u = _parametrizar(pts)
    bez = _gerar(pts, u, t1, t2)
    e, onde = _erro(pts, bez, u)
    if e < erro * erro:
        return [bez]
    if profundidade < 24 and e < (erro * 4) ** 2:
        for _ in range(12):
            u = _reparam(bez, pts, u)
            bez = _gerar(pts, u, t1, t2)
            e, onde = _erro(pts, bez, u)
            if e < erro * erro:
                return [bez]
    if profundidade >= 24 or onde <= 0 or onde >= len(pts) - 1:
        return [bez]
    tc = _normalizar(pts[onde - 1] - pts[onde + 1])
    esq = _ajustar(pts[: onde + 1], t1, tc, erro, profundidade + 1)
    dir_ = _ajustar(pts[onde:], -tc, t2, erro, profundidade + 1)
    return esq + dir_


# ------------------------------------------------------------------ saida


def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def contorno_para_path(pontos, eps_rdp, erro_fit, graus_canto):
    idx = rdp(pontos, eps_rdp)
    simples = pontos[idx]
    if len(simples) > 3 and np.allclose(simples[0], simples[-1]):
        simples = simples[:-1]
    cs = cantos(simples, graus=graus_canto)
    n = len(simples)
    if not cs:
        cs = [0]
    curvas = []
    for a, b in zip(cs, cs[1:] + [cs[0] + n]):
        trecho = np.array([simples[i % n] for i in range(a, b + 1)])
        curvas.extend(ajustar(trecho, erro_fit))
    d = [f"M{num(curvas[0][0][0])} {num(curvas[0][0][1])}"]
    for c in curvas:
        d.append(
            f"C{num(c[1][0])} {num(c[1][1])} {num(c[2][0])} {num(c[2][1])} {num(c[3][0])} {num(c[3][1])}"
        )
    d.append("Z")
    return "".join(d), len(curvas)


def main(origem, destino_svg, destino_json):
    im = Image.open(origem).convert("RGBA")
    alfa = np.asarray(im)[:, :, 3].astype(np.float64) / 255.0
    larg, alt = im.size
    # moldura de zeros: contorno fechado mesmo se a forma toca a borda
    campo = np.zeros((alt + 2, larg + 2))
    campo[1:-1, 1:-1] = alfa

    cs = contornos(campo, 0.5)
    cs = [c - 1.0 for c in cs]  # desfaz a moldura
    cs.sort(key=lambda c: -abs(area_assinada(c)))
    cs = [c for c in cs if abs(area_assinada(c)) > 40.0]

    paths = []
    total_curvas = 0
    for c in cs:
        d, k = contorno_para_path(c, eps_rdp=0.28, erro_fit=0.40, graus_canto=36.0)
        paths.append({"d": d, "area": area_assinada(c)})
        total_curvas += k

    corpo = "".join(p["d"] for p in paths)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {larg} {alt}">'
        f'<path fill="#957AF8" fill-rule="evenodd" d="{corpo}"/></svg>'
    )
    with open(destino_svg, "w") as f:
        f.write(svg)
    with open(destino_json, "w") as f:
        json.dump(
            {
                "largura": larg,
                "altura": alt,
                "contornos": [
                    {"d": p["d"], "area": p["area"], "buraco": p["area"] < 0} for p in paths
                ],
            },
            f,
        )
    print(f"contornos: {len(cs)} · curvas: {total_curvas} · bytes svg: {len(svg)}")
    for i, p in enumerate(paths):
        print(f"  [{i}] area={p['area']:>12.1f}  curvas~{p['d'].count('C')}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
