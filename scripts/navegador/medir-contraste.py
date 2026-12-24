"""Mede o contraste do texto de um quadro contra o que está atrás dele.

Separado do script que renderiza para poder ser provado sem renderizar nada:
scripts/titulo-contraste.test.ts dá a ele casos construídos à mão, com a
resposta conhecida. Isso existe porque este medidor já me enganou três vezes
seguidas — dizendo 1,00:1 no interior de uma letra que não faz fronteira com
nada, 1,19:1 num halo que ninguém tenta ler, e 36% ilegível num título branco
sobre preto, por contar a borda suavizada da fonte como se fosse letra. Um
medidor que não é testado mede a si mesmo.

Uso: python3 -I medir-contraste.py COM_TEXTO.png SEM_TEXTO.png
Imprime: pixels pior_1% mediana %_abaixo_de_4,5:1  — ou "SEM_TEXTO n".
"""
import sys
import numpy as np
from PIL import Image


def luz(a):
    """Luminância relativa da WCAG."""
    c = a / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def desloca(m, dy, dx):
    return np.roll(np.roll(m, dy, axis=0), dx, axis=1)


def engorda(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= desloca(m, dy, dx)
    return out


def afina(m, r):
    return ~engorda(~m, r)


def medir(com, sem):
    """com e sem são arrays RGB (h, w, 3) do mesmo quadro, com e sem o texto."""
    Lcom, Lsem = luz(com), luz(sem)

    # Onde a peça muda quando o texto entra: letra, halo e borda suavizada.
    mancha = np.abs(com - sem).max(axis=2) > 40
    if mancha.sum() < 500:
        return None

    # De que lado está o núcleo depende da peça: texto escuro sobre fundo claro
    # tem núcleo escuro; texto claro sobre fundo escuro tem núcleo claro.
    # Descobre sozinho — fixar um dos dois mede o halo no lugar da letra quando
    # o esquema inverte, e o esquema desta peça inverte no fim.
    claro = np.median(Lcom[mancha]) > np.median(Lsem[mancha])
    bruta = mancha & (
        (Lcom >= np.percentile(Lcom[mancha], 65)) if claro
        else (Lcom <= np.percentile(Lcom[mancha], 35))
    )

    # O CORPO da letra é essa mancha sem os dois pixels de borda. Esses pixels
    # SÃO a média entre a letra e o que está atrás, então o contraste deles com
    # o vizinho é baixo por construção, em qualquer tipografia do mundo.
    letra = afina(bruta, 2)
    if letra.sum() < 300:
        return None

    # O fundo contra o qual ela se lê: o que está em volta e não faz parte da
    # mancha do título, a até dezesseis pixels — a vizinhança que o olho usa
    # para separar figura de fundo.
    #
    # Dezesseis e não dez porque uma letra com borda suave larga empurra o
    # fundo para longe do corpo: com dez, um caso de teste com transição de
    # oito pixels não encontrava fundo nenhum e o medidor dizia "sem texto"
    # sobre uma imagem cheia de texto.
    fora = ~engorda(mancha, 2)
    viz = np.zeros_like(Lcom)
    conta = np.zeros_like(Lcom)
    for dy in range(-16, 17):
        for dx in range(-16, 17):
            if dx == 0 and dy == 0:
                continue
            m = desloca(fora, dy, dx)
            viz += np.where(m, desloca(Lcom, dy, dx), 0.0)
            conta += m
    entorno = viz / np.maximum(conta, 1)

    # Só a borda do corpo da letra: o interior de um "2026" de 330 px não faz
    # fronteira com nada, e medir ali dá 1,00:1 sem dizer nada sobre leitura.
    borda = letra & (conta > 0)
    if borda.sum() < 200:
        return None

    lt, lf = Lcom[borda], entorno[borda]
    razao = (np.maximum(lt, lf) + 0.05) / (np.minimum(lt, lf) + 0.05)
    return {
        "pixels": int(borda.sum()),
        "pior": float(np.percentile(razao, 1)),
        "mediana": float(np.median(razao)),
        "ruins": float((razao < 4.5).mean() * 100),
    }


if __name__ == "__main__":
    com = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(float)
    sem = np.asarray(Image.open(sys.argv[2]).convert("RGB")).astype(float)
    r = medir(com, sem)
    if r is None:
        print("SEM_TEXTO 0")
    else:
        print(f"{r['pixels']} {r['pior']:.2f} {r['mediana']:.2f} {r['ruins']:.1f}")
