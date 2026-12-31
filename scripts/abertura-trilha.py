"""A trilha da abertura, composta e sintetizada aqui: nada de terceiro.

120 batidas por minuto, lá menor resolvendo em dó maior no instante em que o
"2026" se forma. Os instantes são os de video/src/despertar/roteiro.ts.
Uso: python3 scripts/abertura-trilha.py saida.wav
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

import sons as s

SR = s.SR
RAIZ = Path(__file__).resolve().parent.parent
R = json.loads(subprocess.check_output(["bun", "-e", f'import * as R from "{RAIZ}/video/src/despertar/roteiro"; console.log(JSON.stringify({{ d: R.DURACAO, acorda: R.ACORDA, abre: R.ABRE, recua: R.RECUA, revela: R.REVELA, lado: R.LUGAR_DA_FAMA, pisca: R.PISCA, apaga: R.APAGA, paradas: R.PARADAS.map((p) => p.chega) }}))']))
N = int((R["d"] + 0.5) * SR)
rng = np.random.default_rng(2026)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)


def por(dest, onde, som, vol=1.0, lado=0.0):
    i = int(onde * SR)
    if som.ndim == 1:
        a = (lado + 1) * np.pi / 4
        som = np.stack([som * np.cos(a), som * np.sin(a)], 1) * 1.414
    fim = min(len(dest), i + len(som))
    if fim > i:
        dest[i:fim] += som[: fim - i] * vol


def serra(notas, dura, corte, vozes=5, abre=0.013, ataque=0.01, solta=0.08):
    """Um acorde largo: várias vozes desafinadas por nota, com o brilho andando.

    `corte` é a função do tempo que diz até que frequência se ouve.
    """
    t = np.arange(int((dura + solta) * SR)) / SR
    x = np.zeros((len(t), 2))
    c = corte(t)
    alto = c.max() * 2.2
    for n in notas:
        for v in range(vozes):
            d = (v - (vozes - 1) / 2) / max(1, (vozes - 1) / 2)
            f = hz(n) * (1 + abre * d * 0.5)
            fase = rng.random() * 2 * np.pi
            som = np.zeros(len(t))
            for k in range(1, int(min(alto, 15000) / f) + 1):
                som += np.sin(2 * np.pi * f * k * t + fase * k) / k / (1 + (f * k / c) ** 4)
            lado = 0.5 + 0.42 * d * (1 if v % 2 else -1)
            x += np.stack([som * np.sqrt(1 - lado), som * np.sqrt(lado)], 1)
    env = np.minimum(1, t / ataque) * np.minimum(1, np.maximum(0, (dura + solta - t) / solta))
    return x * env[:, None] / (len(notas) * vozes) ** 0.6


def bumbo():
    t = s._t(0.45)
    fase = 2 * np.pi * np.cumsum(46 + 150 * np.exp(-t * 32)) / SR
    return np.tanh(1.8 * np.sin(fase) * np.exp(-t * 7.5)) + 0.18 * s._faixa(s._ruido(len(t), 1), 2000, 9000) * np.exp(-t * 260)


def palma():
    t = s._t(0.32)
    r = s._faixa(s._ruido(len(t), 2), 900, 7500)
    e = sum(np.where(t >= a, np.exp(-(t - a) * d), 0) for a, d in ((0, 260), (0.011, 260), (0.024, 19)))
    return r * e * 0.6


def chimbal(aberto=False, k=0):
    t = s._t(0.26 if aberto else 0.07)
    return s._faixa(s._ruido(len(t), 100 + k), 7000, 17000) * np.exp(-t * (14 if aberto else 75)) * 0.5


def caixa(k=0):
    t = s._t(0.2)
    return (0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) + 0.6 * s._faixa(s._ruido(len(t), 200 + k), 700, 9000) * np.exp(-t * 24))


def dedilhada(n, brilho=1.0):
    t = s._t(0.5)
    f = hz(n)
    return sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (6 + 5 * k / brilho)) for k in range(1, 9) if f * k < 15000) * np.minimum(1, t * 900)


def sala(x, segundos=2.6, semente=9):
    """Reverberação: ruído que morre, com o agudo morrendo antes."""
    t = np.arange(int(segundos * SR)) / SR
    y = np.zeros((len(x) + len(t) - 1, 2))
    for c in range(2):
        r = s._ruido(len(t), semente + c)
        i = s._faixa(r, 250, 2600) * np.exp(-t * 2.4) + s._faixa(r, 2600, 9000) * np.exp(-t * 5.5) * 0.7
        i[: int(0.018 * SR)] = 0
        i /= np.sqrt((i**2).sum())
        m = 2 ** int(np.ceil(np.log2(len(y))))
        y[:, c] = np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(i, m), m)[: len(y)]
    return y[: len(x)]


AM, F, C, G = [57, 60, 64, 71], [53, 57, 60, 67], [55, 60, 64, 67], [55, 59, 62, 69]
BAIXO = {id(AM): 33, id(F): 29, id(C): 36, id(G): 31}
tambores, harmonia, baixo, efeitos = (np.zeros((N, 2)) for _ in range(4))

# 0 a 4: o sono. Um acorde abafado e o coração dela.
por(harmonia, 0, serra([45, 57, 64, 71], 4.0, lambda t: 260 + 90 * np.sin(t * 1.3) + 1500 * np.clip((t - 2.5) / 1.5, 0, 1) ** 3, ataque=1.4, solta=0.05), 0.75)
for b in (0.5, 1.5):
    por(tambores, b, bumbo(), 0.34)
    por(tambores, b + 0.22, bumbo(), 0.2)
por(efeitos, 1.0, s.brilho(hz(76)), 0.07, -0.4)
por(efeitos, 2.0, s.brilho(hz(83)), 0.06, 0.4)
por(efeitos, R["acorda"], s.impacto(1.4), 0.34)
por(efeitos, R["acorda"], s.brilho(hz(88)), 0.13)
por(efeitos, R["abre"] - 1.45, s.subida(1.45), 0.5)
por(efeitos, R["abre"] - 0.9, s.sopro(1.1, 0.8, 200, 7000, 12), 0.5)

# 4 a 14: a corrida pelos clipes.
por(efeitos, R["abre"], s.impacto(), 0.62)
progressao = [(4, AM), (6, F), (8, C), (10, G), (12, F)]
for ini, ac in progressao:
    raiz = BAIXO[id(ac)]
    for k in range(16):
        q = ini + k * 0.125
        # O arpejo sobe e desce pelo acorde, em semicolcheias.
        nota = (ac + [ac[0] + 12, ac[1] + 12])[[0, 2, 4, 1, 3, 5, 2, 4][k % 8]] + 12
        por(harmonia, q, dedilhada(nota, 0.8 + (q - 4) * 0.12), 0.2 if k % 4 else 0.26, -0.5 if k % 2 else 0.5)
        if k % 2 == 1 or k % 4 == 2:
            t = s._t(0.12)
            f = hz(raiz + 12)
            por(baixo, q, sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 7)) * np.minimum(1, t * 600) * np.minimum(1, (0.12 - t) * 60), 0.3)
    por(harmonia, ini, serra(ac, 1.9, lambda t: 900 + 2600 * np.exp(-((t % 0.5) * 7))), 0.42)
for b in np.arange(4, 13.5, 0.5):
    por(tambores, b, bumbo(), 0.92)
    por(tambores, b + 0.25, chimbal(True, int(b * 2)), 0.34, 0.25)
    for k in range(4):
        por(tambores, b + k * 0.125, chimbal(False, k), 0.16, -0.3)
for b in np.arange(4.5, 13.5, 1):
    por(tambores, b, palma(), 0.62)
for b in np.arange(12, 13.5, 0.25):
    por(tambores, b, caixa(int(b * 4)), 0.24 + (b - 12) * 0.12)
# Cada chegada da câmera: o sopro antes, o golpe na batida.
for i, b in enumerate(R["paradas"][1:]):
    por(efeitos, b - 0.34, s.sopro(0.5, 0.62, 300, 8000, 50 + i), 0.5, 0.5 if i % 2 else -0.5)

# 14 a 20: o recuo. Tudo se segura e cresce.
R0, R1 = 14.0, R["revela"]
por(efeitos, 13.5, s.impacto(3.2), 0.5)
for ini, ac, d in ((14, F, 2), (16, G, 2), (18, [55, 60, 62, 67], 1.78)):
    por(harmonia, ini, serra(ac + [ac[-1] + 12], d, lambda t, i=ini: 420 * 2 ** (np.clip((i + t - 14) / 5.8, 0, 1) * 4.3), ataque=0.03, solta=0.06), 0.72)
    por(baixo, ini, serra([BAIXO.get(id(ac), 31)], d, lambda t: 190 + 0 * t, vozes=2), 0.62)
q, k = 14.0, 0
while q < 19.75:
    ac = F if q < 16 else G
    por(harmonia, q, dedilhada(ac[k % 4] + 12 * (1 + (k // 4) % 2) + (12 if q > 18 else 0), 0.7 + (q - 14) * 0.2), 0.12 + (q - 14) * 0.02, np.sin(k * 0.9) * 0.6)
    q, k = q + 0.125, k + 1
for b in (14, 15, 16, 17):
    por(tambores, b, bumbo(), 0.5)
# O rufo dobra a cada compasso até o silêncio.
b = 16.0
while b < 19.7:
    por(tambores, b, caixa(int(b * 16)), 0.05 + 0.3 * ((b - 16) / 3.7) ** 1.6, 0.15)
    b += 0.25 if b < 18 else 0.125 if b < 19 else 0.0625
por(efeitos, R1 - 4.2, s.subida(4.0), 0.62)
por(efeitos, R1 - 2.6, s.sopro(2.45, 0.93, 300, 9000, 77), 0.6)

# 20 em diante: o ano aparece.
por(efeitos, R1, s.impacto(3.6), 1.0)
prato = s._t(3.5)
por(efeitos, R1, s._faixa(s._ruido(len(prato), 88), 3500, 15000) * np.exp(-prato * 1.7), 0.22)
grande = [(20, C, 1.98), (22, F, 0.98), (23, G, 0.98), (24, AM, 0.98), (25, G, 0.98), (26, [48, 55, 60, 64, 67, 72], 1.7)]
for ini, ac, d in grande:
    fim = ini == 26
    por(harmonia, ini, serra(ac + ([] if fim else [ac[1] + 12]), d, lambda t, f=fim: (5200 * np.exp(-t * (1.5 if f else 0.5))) + 500, solta=0.5 if fim else 0.05), 0.86)
    por(baixo, ini, serra([BAIXO.get(id(ac), 36), BAIXO.get(id(ac), 36) + 12], d, lambda t: 330 + 0 * t, vozes=2, solta=0.4 if fim else 0.04), 0.66)
# O tema: quatro notas que sobem quando o número se forma e voltam na piscada.
for b, n in ((20, 72), (20.5, 76), (21, 79), (21.5, 84), (22, 81), (22.75, 79), (23, 74), (23.75, 76), (24, 76), (24.75, 79), (25, 79), (25.5, 83), (26, 84)):
    por(harmonia, b, dedilhada(n, 2.2), 0.5)
    por(harmonia, b, dedilhada(n + 12, 1.4), 0.16)
for b in np.arange(20, 26, 0.5):
    por(tambores, b, bumbo(), 1.0)
    por(tambores, b + 0.25, chimbal(True, int(b)), 0.36, 0.25)
for b in np.arange(20.5, 26, 1):
    por(tambores, b, palma(), 0.72)
por(tambores, 26, bumbo(), 1.0)
por(efeitos, 26, s.impacto(2.0), 0.6)
por(efeitos, R["lado"], s.sopro(0.9, 0.4, 250, 6000, 91), 0.34, -0.4)
por(efeitos, R["pisca"] + 0.4, s.brilho(hz(91)), 0.26, -0.5)

# O bumbo abre espaço: harmonia e baixo respiram com ele.
x = np.arange(N) / SR
respiro = np.ones(N)
for a, b in ((4, 13.5), (20, 26.1)):
    m = (x >= a) & (x < b)
    respiro[m] = 0.32 + 0.68 * np.clip(((x[m] - a) % 0.5) / 0.3, 0, 1) ** 1.3
harmonia *= respiro[:, None]
baixo *= respiro[:, None]
seco = tambores * 0.8 + harmonia * 0.46 + baixo * 0.62 + efeitos * 0.62
molhado = sala(harmonia * 0.3 + efeitos * 0.16 + tambores * 0.05)
# Um quarto de segundo de nada antes do número: é o silêncio que faz o golpe.
corta = np.clip((x - (R1 - 0.2)) / 0.02, 0, 1) * (x < R1)
tudo = (seco * (1 - corta)[:, None]) + molhado * (1 - 0.85 * corta)[:, None]
tudo *= np.minimum(1, x / 0.03)[:, None] * np.clip((R["d"] - x) / 0.7, 0, 1)[:, None]
tudo = np.tanh(tudo * 1.15)
tudo /= np.abs(tudo).max() * 1.06
s.mixar(tudo[: int(R["d"] * SR)], [], sys.argv[1])
