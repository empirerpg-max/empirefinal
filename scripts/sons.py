"""Efeitos sonoros da cerimônia, sintetizados: nada baixado, nada com direito de terceiro.

Cada função devolve um vetor mono em 48 kHz. `mixar` põe cada som no instante
pedido por cima da música e grava em WAV; o volume final é do ffmpeg.
"""
import wave
import numpy as np

SR = 48000


def _t(s):
    return np.arange(int(s * SR)) / SR


def _faixa(x, a, b):
    f = np.fft.rfft(x)
    h = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (a / np.maximum(h, 1)) ** 6) / (1 + (h / b) ** 6)
    return np.fft.irfft(f, len(x))


def _ruido(n, semente):
    return np.random.default_rng(semente).standard_normal(n)


def lampada(semente=0, tom=1.0):
    """O estalo de um refletor: contato, corpo grave e um fio de zumbido."""
    t = _t(0.7)
    contato = _faixa(_ruido(len(t), semente), 1400, 7000) * np.exp(-t * 150)
    corpo = np.sin(2 * np.pi * (68 * tom * t + 14 * (1 - np.exp(-t * 26)) / 26 * 4)) * np.exp(-t * 13)
    zumbido = sum(np.sin(2 * np.pi * 120 * tom * k * t) / k for k in (1, 2, 3)) * np.exp(-t * 6) * 0.05
    return 0.5 * contato + 0.8 * corpo + zumbido


def apagao():
    """A sala inteira desliga: a chave cai e o zumbido desce junto."""
    t = _t(1.6)
    fase = 2 * np.pi * np.cumsum(150 * np.exp(-t * 2.4) + 28) / SR
    desce = (np.sin(fase) + 0.4 * np.sin(2 * fase)) * np.exp(-t * 2.6)
    chave = _faixa(_ruido(len(t), 7), 300, 4200) * np.exp(-t * 60)
    return 0.65 * desce + 0.7 * chave


def impacto(s=2.6):
    """O golpe grave de uma chegada, com a sala respondendo."""
    t = _t(s)
    fase = 2 * np.pi * np.cumsum(38 + 85 * np.exp(-t * 17)) / SR
    golpe = np.sin(fase) * np.exp(-t * 2.5)
    sala = _faixa(_ruido(len(t), 3), 90, 1600) * np.exp(-t * 3.4) * 0.16
    ataque = _faixa(_ruido(len(t), 4), 800, 6000) * np.exp(-t * 70) * 0.3
    return np.tanh(1.5 * (golpe + sala + ataque))


def sopro(s=1.6, pico=0.7, de=200, ate=5000, semente=11):
    """Vento de passagem: cresce até `pico` (fração) e some."""
    t = _t(s)
    r = _ruido(len(t), semente)
    k = np.clip(t / s, 0, 1)
    env = np.where(k < pico, (k / pico) ** 2.4, np.clip((1 - k) / (1 - pico), 0, 1) ** 1.7)
    aberto = _faixa(r, de, ate)
    fechado = _faixa(r, de, de * 5)
    return (fechado * (1 - env) + aberto * env) * env * 0.5


def subida(s=2.0):
    """Tensão antes de uma entrada: um tom que sobe com ar em volta."""
    t = _t(s)
    k = t / s
    fase = 2 * np.pi * np.cumsum(110 * 2 ** (2 * k)) / SR
    return (0.25 * np.sin(fase) + 0.12 * np.sin(1.5 * fase) + 0.4 * _faixa(_ruido(len(t), 5), 1500, 9000)) * k**2.6


def brilho(raiz=880, semente=0):
    """Um sino curto e limpo, para uma luz que nasce."""
    t = _t(1.8)
    return sum(a * np.sin(2 * np.pi * raiz * m * t) * np.exp(-t * d) for m, a, d in ((1, 0.5, 3), (2.01, 0.25, 4.5), (3.02, 0.14, 7), (5.4, 0.06, 12))) * (1 - np.exp(-t * 400))


def batida(tom=1.0, semente=20):
    """Uma peça que assenta na mesa: seco, grave e curto."""
    t = _t(0.35)
    fase = 2 * np.pi * np.cumsum(70 * tom + 130 * np.exp(-t * 45)) / SR
    return np.sin(fase) * np.exp(-t * 17) + 0.28 * _faixa(_ruido(len(t), semente), 900, 5200) * np.exp(-t * 95)


def toque():
    """O dedo no vidro."""
    t = _t(0.16)
    return 0.7 * np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 75) + 0.5 * _faixa(_ruido(len(t), 31), 2000, 9000) * np.exp(-t * 160)


def vira():
    """Uma tela que desliza para o lado."""
    return sopro(0.42, 0.35, 500, 7000, 41)


def passagem():
    """A cor que toma a tela."""
    return sopro(0.8, 0.45, 140, 4200, 43)


def tampa():
    """A caixinha abre: o trinco solta e a tampa corre."""
    s = np.zeros(int(0.9 * SR))
    for quando, som, v in ((0.0, toque(), 0.8), (0.05, sopro(0.6, 0.3, 260, 3600, 47), 0.8), (0.34, batida(0.8, 23), 0.55)):
        i = int(quando * SR)
        s[i : i + len(som)] += som[: len(s) - i] * v
    return s


def catraca():
    """Um dente da roleta."""
    t = _t(0.07)
    return (0.6 * np.sin(2 * np.pi * 420 * t) + 0.6 * _faixa(_ruido(len(t), 29), 1500, 7000)) * np.exp(-t * 110)


def corrida(n=49, passo=0.021):
    """Uma fileira de semanas acendendo, um grão por semana, subindo de tom."""
    s = np.zeros(int((n * passo + 0.2) * SR))
    t = _t(0.05)
    for k in range(n):
        i = int(k * passo * SR)
        g = np.sin(2 * np.pi * (520 + 13 * k) * t) * np.exp(-t * 120) + 0.35 * _faixa(_ruido(len(t), 60 + k), 2500, 9000) * np.exp(-t * 220)
        s[i : i + len(t)] += g * (0.45 + 0.55 * k / n)
    return s


def nota(i):
    """Um degrau: cada andar é a nota seguinte de um acorde que sobe."""
    s = 0.55 * brilho(392 * 2 ** ([0, 2, 4, 7, 9, 12][i] / 12))
    b = batida(1 + i * 0.06)
    s[: len(b)] += 0.5 * b
    return s


def salto(semente=0, forca=1.0):
    """Um passo de salto alto em piso de pedra: a ponta fina do salto, seca e aguda,
    e a sola que assenta logo depois. O corpo é da pedra: poucos modos, bem curtos."""
    r = np.random.default_rng(900 + semente)
    t = _t(0.42)
    s = np.zeros(len(t))
    v = 1 + r.uniform(-0.05, 0.05)
    for hz, a, d in ((430, 0.35, 150), (980, 0.4, 260), (1730, 0.42, 380), (2650, 0.34, 480), (3900, 0.26, 620)):
        s += a * r.uniform(0.6, 1.3) * np.sin(2 * np.pi * hz * v * r.uniform(0.92, 1.08) * t + r.uniform(0, 6)) * np.exp(-t * d)
    # O estalo é ruído, não nota: com os modos mais longos o passo virava xilofone.
    s += 2.2 * _faixa(_ruido(len(t), 910 + semente), 900, 6500) * np.exp(-t * 300)
    s += 0.9 * _faixa(_ruido(len(t), 925 + semente), 350, 1800) * np.exp(-t * 130)
    s += 0.8 * np.sin(2 * np.pi * 118 * t) * np.exp(-t * 48)
    # A sola: 85 ms depois, mais surda, com um grão de atrito.
    i = int(r.uniform(0.078, 0.094) * SR)
    u = t[: len(t) - i]
    sola = 0.3 * _faixa(_ruido(len(u), 940 + semente), 500, 3400) * np.exp(-u * 85) + 0.22 * np.sin(2 * np.pi * 260 * v * u) * np.exp(-u * 70)
    s[i:] += sola
    s *= np.minimum(1, t / 0.0004)
    return forca * s / np.abs(s).max()


def sala(x, tempo=2.2, molhado=0.35, semente=70):
    """O mesmo som dentro de um corredor comprido e vazio. Entra mono ou estéreo, sai estéreo."""
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    n = int(tempo * 1.3 * SR)
    t = np.arange(n) / SR
    saida = np.zeros((len(x) + n, 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    for c in range(2):
        cauda = np.zeros(n)
        # Quanto mais agudo, mais cedo some.
        for a, b, d in ((120, 700, 1.0), (700, 2600, 0.8), (2600, 8000, 0.45)):
            cauda += _faixa(_ruido(n, semente + c + a), a, b) * np.exp(-6.9 * t / (tempo * d))
        cauda *= 1 - np.exp(-t / 0.03)
        cauda /= np.sqrt((cauda**2).sum())
        # As duas paredes e o fundo devolvem o estalo antes da cauda.
        for ms, g in ((11 + 3 * c, 0.5), (19 - 2 * c, 0.4), (37 + 5 * c, 0.3), (71 + 4 * c, 0.22)):
            cauda[int(ms * SR / 1000)] += g
        y = np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(cauda, m), m)[: len(saida)]
        saida[: len(x), c] += x[:, c]
        saida[:, c] += molhado * y
    return saida


def ler(caminho):
    with wave.open(caminho) as w:
        assert w.getframerate() == SR and w.getnchannels() == 2
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2) / 32768


def mixar(musica, eventos, saida):
    """`eventos`: (segundo, som, volume, lado de -1 a 1)."""
    m = musica.copy()
    for quando, som, volume, lado in eventos:
        i = int(quando * SR)
        if i < 0:
            som, i = som[-i:], 0
        n = min(len(som), len(m) - i)
        if n <= 0:
            continue
        ganho = np.array([np.sqrt((1 - lado) / 2), np.sqrt((1 + lado) / 2)]) * 1.414 * volume
        m[i : i + n] += som[:n, None] * ganho
    pico = np.abs(m).max()
    m = m / max(1, pico * 1.02)
    with wave.open(saida, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((m * 32767).astype(np.int16).tobytes())
