"""Gera o Fama em pecas a partir do logo, pronto pro rig do Motion.

A silhueta do logo tem TRES vazios, e so um deles e buraco de verdade:
  - janela da coroa: buraco fechado
  - lua (olho) e fenda (boca): bolsoes encostados na borda DIREITA da imagem
Por isso a vetorizacao direta so achava dois contornos. Aqui cada vazio e
isolado por preenchimento por varredura (fundo com 4 vizinhos, que e o par
correto do primeiro plano com 8) e vira uma peca propria:

  silhueta  corpo cheio (sem olho e sem boca) + coroa, com a janela como buraco
  lua       o recorte do olho, pra animar fechando/arregalando
  boca      a fenda, gerada por formula no app (3 numeros do rig)
"""
import json
import sys
from collections import deque

import numpy as np
from PIL import Image

sys.path.insert(0, "/tmp/claude-0/s/733921184496/scratchpad/vetorizar")
import vetorizar as V  # noqa: E402

ORIGEM = "/home/user/empirefinal/src/assets/logo-icon.png"
DESTINO = "/tmp/claude-0/s/733921184496/scratchpad/vetorizar/fama-pecas.json"
EPS, ERRO, GRAUS = 0.20, 0.25, 32.0

im = Image.open(ORIGEM).convert("RGBA")
L, A = im.size
alfa = np.asarray(im)[:, :, 3].astype(float) / 255.0
cheio = alfa > 0.5


def preencher(vazio, semente):
    """Flood fill por varredura de linha. Devolve mascara do que foi alcancado."""
    visto = np.zeros_like(vazio)
    fila = deque([semente])
    while fila:
        x, y = fila.popleft()
        if visto[y, x] or not vazio[y, x]:
            continue
        xe = x
        while xe > 0 and vazio[y, xe - 1] and not visto[y, xe - 1]:
            xe -= 1
        xd = x
        while xd < vazio.shape[1] - 1 and vazio[y, xd + 1] and not visto[y, xd + 1]:
            xd += 1
        visto[y, xe : xd + 1] = True
        for ny in (y - 1, y + 1):
            if 0 <= ny < vazio.shape[0]:
                linha = vazio[ny, xe : xd + 1] & ~visto[ny, xe : xd + 1]
                for dx in np.nonzero(linha)[0]:
                    fila.append((xe + int(dx), ny))
    return visto


vazio = ~cheio
fundo = preencher(vazio, (0, 0))
vazios_fechados = vazio & ~fundo
print(f"vazios fechados: {vazios_fechados.sum():,} px")

# separa cada vazio fechado em sua propria regiao
regioes = []
restante = vazios_fechados.copy()
while restante.any():
    ys, xs = np.nonzero(restante)
    r = preencher(restante, (int(xs[0]), int(ys[0])))
    restante &= ~r
    ys, xs = np.nonzero(r)
    regioes.append(
        {
            "mascara": r,
            "px": int(r.sum()),
            "caixa": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
        }
    )
regioes.sort(key=lambda d: -d["px"])
for i, r in enumerate(regioes):
    x0, y0, x1, y1 = r["caixa"]
    print(
        f"  [{i}] {r['px']:>9,} px  x {x0:>4}..{x1:<4} ({100*x0/L:.0f}%..{100*x1/L:.0f}%)"
        f"  y {y0:>4}..{y1:<4} ({100*y0/A:.0f}%..{100*y1/A:.0f}%)"
    )


def de(regiao_idx):
    return regioes[regiao_idx]["mascara"]


# Identifica pelas coordenadas do rig: janela (y ate ~34%), lua (y 37-71%),
# boca (y 82-86%).
def achar(y_min_pct, y_max_pct):
    for i, r in enumerate(regioes):
        cy = (r["caixa"][1] + r["caixa"][3]) / 2 / A * 100
        if y_min_pct <= cy <= y_max_pct:
            return i
    raise SystemExit(f"nao achei regiao com centro em y {y_min_pct}-{y_max_pct}%")


i_janela, i_lua, i_boca = achar(18, 32), achar(45, 62), achar(80, 88)
print(f"janela=[{i_janela}] lua=[{i_lua}] boca=[{i_boca}]")


def dilatar(m, n):
    for _ in range(n):
        d = m.copy()
        d[1:] |= m[:-1]
        d[:-1] |= m[1:]
        d[:, 1:] |= m[:, :-1]
        d[:, :-1] |= m[:, 1:]
        m = d
    return m


def vetorizar(campo_alfa, so_externo=False):
    """Vetoriza um campo de alfa CONTINUO (nao binario): o subpixel do
    antialiasing e o que mantem o contorno suave e o path pequeno."""
    campo = np.zeros((A + 2, L + 2))
    campo[1:-1, 1:-1] = campo_alfa
    cs = [c - 0.5 for c in V.contornos(campo, 0.5)]
    cs = sorted([c for c in cs if abs(V.area_assinada(c)) > 40.0], key=lambda c: -abs(V.area_assinada(c)))
    if so_externo:
        cs = cs[:1]
    return "".join(V.contorno_para_path(c, EPS, ERRO, GRAUS)[0] for c in cs), len(cs)


# Corpo cheio: alfa original com o olho e a boca TAPADOS (a janela da coroa
# continua buraco). Tapa com a mascara dilatada pra cobrir o anel de
# antialiasing inteiro e nao deixar degrau.
tapar = dilatar(de(i_lua) | de(i_boca), 3)
silhueta, n_sil = vetorizar(np.maximum(alfa, tapar.astype(float)))

# Lua: o contorno dela e a borda INTERNA do corpo, entao vetoriza o alfa
# invertido dentro da regiao (dilatada, onde 1-alfa ja e ~0: sem borda falsa).
lua, _ = vetorizar(np.where(dilatar(de(i_lua), 3), 1.0 - alfa, 0.0), so_externo=True)

# corte coroa/corpo: ultima linha em que a coroa ainda e uma faixa so
def faixas(y):
    r = (cheio | tapar)[y]
    out, i = [], 0
    while i < L:
        if r[i]:
            j = i
            while j < L and r[j]:
                j += 1
            out.append((i, j - 1))
            i = j
        else:
            i += 1
    return out


corte = max(y for y in range(200, 600) if len(faixas(y)) == 1) + 0.5

bx0, by0, bx1, by1 = regioes[i_boca]["caixa"]
pecas = {
    "viewBox": [0, 0, L, A],
    "cor": "#957AF8",
    "silhueta": silhueta,
    "lua": lua,
    "corte_coroa": corte,
    "pivos": {"coroa": [round(0.55 * L, 1), corte], "corpo": [round(0.5 * L, 1), A]},
    "lua_caixa": regioes[i_lua]["caixa"],
    "boca": {"x0": bx0, "topo": by0, "base": by1 + 1, "x1": L},
}
with open(DESTINO, "w") as f:
    json.dump(pecas, f, indent=1)

print()
print(f"corte coroa/corpo: y = {corte} ({100*corte/A:.2f}%)")
print(f"silhueta: {n_sil} contornos, {silhueta.count('C')} curvas, {len(silhueta)} B")
print(f"lua: {lua.count('C')} curvas, {len(lua)} B")
print(f"boca: x {bx0}..{L} · y {by0}..{by1+1} (espessura {by1+1-by0} px)")
