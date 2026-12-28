#!/usr/bin/env python3
"""Mede o material de uma performance: os planos do video e as frases cantadas.

Roda uma vez por peca. A saida vai para dados/*.json e e lida pelo catalogo e
pelo motor de montagem, em TypeScript.

  medir.py planos  VIDEO SAIDA.json
  medir.py separar MODELO.onnx MUSICA.wav VOZ.wav BASE.wav [threads]
  medir.py frases  VOZ.wav BASE.wav SAIDA.json
  medir.py ritmo   MUSICA.wav SAIDA.json
  medir.py cor     VIDEO PLANOS.json SAIDA.json

Os arquivos de origem vivem fora do repositorio: todo caminho e argumento.

Depende de numpy e, so em `separar`, de onnxruntime. Nao usa scipy nem librosa,
que nao estao instalados no ambiente de nuvem.

A saida de `frases` NAO se aceita sozinha: confira contra um espectrograma
(ffmpeg -lavfi showspectrumpic). Um medidor que olha so uma faixa de frequencia
ja errou 31% contra 60% num cover em que a voz estava dobrada em estereo.
"""
import json
import subprocess as sp
import sys
import wave

import numpy as np

# ---------------------------------------------------------------- planos

L, A, FPS = 96, 54, 15


def quadros(arq, de=0.0, dura=None):
    """Os quadros do video, pequenos e em cinza-colorido, para medir diferenca."""
    c = ["ffmpeg", "-nostdin", "-v", "error", "-ss", str(de)]
    if dura:
        c += ["-t", str(dura)]
    c += ["-i", arq, "-an", "-vf", f"fps={FPS},scale={L}:{A}",
          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    b = np.frombuffer(sp.run(c, stdout=sp.PIPE, check=True).stdout, np.uint8)
    return b[: len(b) // (L * A * 3) * L * A * 3].reshape(-1, A, L, 3).astype(np.float32)


def partes(q):
    """Trechos entre cortes: (quadro inicial, tamanho, luz, movimento).

    Mesmo criterio de scripts/filme/cenas.py, no repositorio de edicao: corta
    onde a diferenca passa de 6 E de 2,8x a mediana da vizinhanca mais 2,5. O
    segundo termo e o que impede uma cena agitada de virar dezenas de cortes.
    """
    if len(q) < 4:
        return []
    d = np.abs(np.diff(q, axis=0)).mean((1, 2, 3))
    viz = np.array([np.median(d[max(0, i - 5): i + 6]) for i in range(len(d))])
    cortes = [0] + [i + 1 for i in range(len(d)) if d[i] > 6 and d[i] > 2.8 * viz[i] + 2.5] + [len(q)]
    return [(a, b - a, float(q[a:b].mean()), float(d[a: b - 1].mean()) if b - a > 1 else 0.0)
            for a, b in zip(cortes, cortes[1:])]


def cmd_planos(video, saida):
    q = quadros(video)
    out = [[round(a / FPS, 2), round(n / FPS, 2), round(luz), round(mov, 1)]
           for a, n, luz, mov in partes(q)]
    json.dump(out, open(saida, "w"))
    d = np.array([p[1] for p in out])
    print(f"{len(out)} planos em {len(q)/FPS:.1f}s  "
          f"mediana {np.median(d):.2f}s  min {d.min():.2f}s  max {d.max():.2f}s")
    for i, (ini, dur, luz, mov) in enumerate(out):
        print(f"  {i:2d} {ini:7.2f} {dur:6.2f}  luz {luz:3.0f}  mov {mov:4.1f}")


# --------------------------------------------------------------- separar

N, H, DF, DT = 7680, 1024, 3072, 256
TAXA_MODELO = 44100
# Hann PERIODICA. np.hanning e simetrica e nao fecha a soma das janelas (COLA),
# o que deixa ondulacao na reconstrucao.
JANELA = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(N) / N)
CH = H * (DT - 1)
T = N // 2
G = CH - 2 * T


def _stft(x):
    x = np.pad(x, ((0, 0), (T, T)), mode="reflect")
    q = np.stack([x[:, i * H:i * H + N] * JANELA for i in range(DT)], 2)
    return np.fft.rfft(q, axis=1)


def _istft(Z):
    q = np.fft.irfft(Z, n=N, axis=1) * JANELA[None, :, None]
    y = np.zeros((2, CH + N))
    w = np.zeros(CH + N)
    for i in range(DT):
        y[:, i * H:i * H + N] += q[:, :, i]
        w[i * H:i * H + N] += JANELA ** 2
    return (y / np.maximum(w, 1e-8))[:, T:-T]


def ler_wav(p):
    """Devolve (amostras 2xN, taxa). A taxa anda junto: fixa-la no codigo faz um
    arquivo a 48 kHz produzir um mapa de frases 8,8% errado, sem erro nenhum."""
    w = wave.open(p)
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    x = x.reshape(-1, w.getnchannels()).T.astype(np.float64) / 32768
    return (x if x.shape[0] == 2 else np.repeat(x, 2, 0)), w.getframerate()


def grava_wav(p, y, taxa):
    w = wave.open(p, "w")
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(taxa)
    w.writeframes((np.clip(y.T, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


def cmd_separar(modelo, entrada, saida_voz, saida_base, threads=4):
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = int(threads)
    S = ort.InferenceSession(modelo, o, providers=["CPUExecutionProvider"])
    nome_in = S.get_inputs()[0].name
    x, taxa = ler_wav(entrada)
    # A STFT acima (N=7680, H=1024) e o modelo sao de 44,1 kHz. Com outra taxa a
    # separacao sai errada em silencio, que e pior do que falhar.
    if taxa != TAXA_MODELO:
        raise SystemExit(f"entrada a {taxa} Hz; o modelo e de {TAXA_MODELO} Hz. "
                         f"Reamostre antes: ffmpeg -i ... -ar {TAXA_MODELO} saida.wav")
    n = x.shape[1]
    pad = G - n % G
    m = np.pad(x, ((0, 0), (T, pad + T)))
    out = []
    for k, i in enumerate(range(0, n + pad, G)):
        z = _stft(m[:, i:i + CH])[:, :DF]
        a = np.zeros((1, 4, DF, DT), np.float32)
        a[0, 0::2] = z.real
        a[0, 1::2] = z.imag
        a[:, :, :3] = 0          # os 3 primeiros bins sao lixo de DC
        r = S.run(None, {nome_in: a})[0][0]
        Z = np.zeros((2, N // 2 + 1, DT), complex)
        Z[:, :DF] = r[0::2] + 1j * r[1::2]
        out.append(_istft(Z)[:, T:-T])
        if k % 8 == 0:
            print(f"  bloco {k}  {i/44100:.0f}s", flush=True)
    v = np.concatenate(out, 1)[:, :n] * 1.009
    grava_wav(saida_voz, v, taxa)
    grava_wav(saida_base, x - v, taxa)
    print(f"voz {20*np.log10(v.std()+1e-9):.1f} dB   base {20*np.log10((x-v).std()):.1f} dB")


# ---------------------------------------------------------------- frases

P = 1024


def cmd_frases(voz, base, saida):
    (xv, sv), (xb, sb) = ler_wav(voz), ler_wav(base)
    if sv != sb:
        raise SystemExit(f"voz a {sv} Hz e base a {sb} Hz: as duas tem de bater")
    SR = sv
    v, b = xv.mean(0), xb.mean(0)
    n = min(len(v), len(b))
    v, b = v[:n], b[:n]
    dur = n / SR
    nq = n // P
    rms = lambda y: np.sqrt((y[:nq * P].reshape(nq, P) ** 2).mean(1))
    ev, eb = rms(v), rms(b)
    # A voz manda quando se destaca da base, nao so quando tem energia: assim um
    # vazamento baixo de bateria na faixa de voz nao vira "canto".
    suav = lambda a: np.convolve(a, np.ones(9) / 9, "same")
    absoluto = suav(20 * np.log10(ev + 1e-7))
    relativo = suav(20 * np.log10(ev + 1e-7) - 20 * np.log10(eb + 1e-7))
    piso = np.quantile(absoluto, 0.30)
    # O degrau acima do piso nao pode ser fixo. Numa mistura comprimida a voz
    # inteira cabe em pouco mais de 12 dB: um degrau de 9 dB fica acima de
    # quase tudo e o mapa sai com "silencios" de meio minuto no meio de uma
    # musica que canta o tempo todo, sem erro nenhum. Entao ele acompanha a
    # faixa dinamica do material, com teto no valor antigo — onde a faixa e
    # larga nada muda, onde e estreita o limiar desce junto.
    faixa = np.quantile(absoluto, 0.98) - piso
    entra = min(9.0, 0.45 * faixa)
    segue = entra * 5.0 / 9.0
    dentro = False
    marca = np.zeros(len(absoluto), bool)
    for i in range(len(absoluto)):
        dentro = ((absoluto[i] > piso + entra) and (relativo[i] > -14)) if not dentro \
            else ((absoluto[i] > piso + segue) and (relativo[i] > -18))
        marca[i] = dentro
    t = np.arange(len(marca)) * P / SR
    bruto, i = [], 0
    while i < len(marca):
        if marca[i]:
            j = i
            while j < len(marca) and marca[j]:
                j += 1
            bruto.append([float(t[i]), float(t[min(j, len(t) - 1)])])
            i = j
        else:
            i += 1
    juntas = []
    for a, z in bruto:
        if juntas and a - juntas[-1][1] < 0.40:   # respiracao no meio da frase
            juntas[-1][1] = z
        else:
            juntas.append([a, z])
    fr = [[round(a, 2), round(z, 2)] for a, z in juntas if z - a >= 0.5]
    vz = [[round(a, 2), round(z, 2)]
          for a, z in zip([0] + [x[1] for x in fr], [x[0] for x in fr] + [dur]) if z - a >= 1.0]
    json.dump({"dur": round(dur, 2), "frases": fr, "vazios": vz}, open(saida, "w"))
    canta = sum(z - a for a, z in fr)
    print(f"{dur:.1f}s  cantado {canta:.1f}s ({canta/dur*100:.0f}%)  {len(fr)} frases")
    for a, z in fr:
        print(f"  {a:7.2f} - {z:7.2f}  ({z-a:5.2f}s)")


# ---------------------------------------------------------------- ritmo

# Janela e passo da analise de ataque. A 44,1 kHz dao 86,13 quadros por
# segundo, resolucao de sobra para uma grade de 0,6 s.
N_RIT, H_RIT = 2048, 512


def _ataque(x, sr):
    """Curva de ataque: quanto o espectro SOBE de um quadro para o outro.

    So a subida conta. Uma nota que acaba nao e um ataque, e somar a descida
    faria o fim de cada nota pesar tanto quanto o comeco da seguinte.
    """
    m = x.mean(0)
    w = np.hanning(N_RIT)
    nq = 1 + (len(m) - N_RIT) // H_RIT
    S = np.empty((nq, N_RIT // 2 + 1), np.float32)
    for i in range(nq):
        S[i] = np.abs(np.fft.rfft(m[i * H_RIT : i * H_RIT + N_RIT] * w))
    f = np.maximum(np.diff(np.log1p(S), axis=0), 0).sum(1)
    # Tira a tendencia: o que marca a batida e o pico contra a vizinhanca, nao
    # o volume absoluto, que sobe e desce com o arranjo.
    k = 41
    return np.maximum(f - np.convolve(f, np.ones(k) / k, "same"), 0), sr / H_RIT


def _secoes(x, sr, jan=2.0, limiar=1.2):
    """Viradas de secao: onde a cor do espectro muda de uma janela para a outra.

    Troca de secao e troca de instrumentacao, e isso aparece no espectro medio
    muito antes de aparecer na curva de ataque.

    A janela e de 2 s porque a secao mais curta deste material dura 2,5 s: uma
    janela de 4 s nao consegue ver uma virada mais curta do que ela propria.
    O limiar de 1,2 desvios e o joelho da curva de densidade — acima dele o
    numero de viradas despenca (1,5 corta quase metade), abaixo ele cresce
    devagar, que e a assinatura de estar pegando ruido.
    """
    m = x.mean(0)
    passo = int(sr * jan)
    nb = len(m) // passo
    E = np.empty((nb, 32), np.float64)
    bordas = np.geomspace(1, passo // 2 + 1, 33).astype(int)
    for i in range(nb):
        seg = m[i * passo : (i + 1) * passo]
        S = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
        E[i] = [np.log1p(S[bordas[j] : max(bordas[j] + 1, bordas[j + 1])].mean())
                for j in range(32)]
    d = np.linalg.norm(np.diff(E, axis=0), axis=1)
    lim = d.mean() + limiar * d.std()
    return [round((i + 1) * jan, 2) for i, v in enumerate(d) if v > lim]


def cmd_ritmo(musica, saida):
    x, sr = ler_wav(musica)
    f, taxa = _ataque(x, sr)
    # BPM pela autocorrelacao da curva de ataque, entre 60 e 180.
    ac = np.correlate(f, f, "full")[len(f) - 1 :]
    lo, hi = int(taxa * 60 / 180), int(taxa * 60 / 60)
    atraso = lo + int(np.argmax(ac[lo:hi]))
    bpm = 60 * taxa / atraso
    # Fase: das 100 posicoes possiveis da grade, a que cai em cima dos ataques.
    melhor, t0 = -1.0, 0.0
    for p in range(100):
        off = p * atraso / 100
        idx = np.round(np.arange(off, len(f), atraso)).astype(int)
        soma = float(f[idx[idx < len(f)]].sum())
        if soma > melhor:
            melhor, t0 = soma, off / taxa
    dur = x.shape[1] / sr
    r = {"bpm": round(bpm, 2), "t0": round(t0, 4),
         "batidas": [round(t, 3) for t in np.arange(t0, dur, 60 / bpm)],
         "secoes": _secoes(x, sr), "dur": round(dur, 2)}
    json.dump(r, open(saida, "w"))
    print(f"{bpm:.2f} BPM  t0 {t0:.3f}s  {len(r['batidas'])} batidas  "
          f"{len(r['secoes'])} viradas  {dur:.2f}s")


# ---------------------------------------------------------------- cor

def cmd_cor(video, planos_json, saida):
    """A cor dominante de cada plano: matiz circular pesada pelo CROMA.

    O peso e o croma (max - min), nao a saturacao. Em HSV um pixel quase preto
    mas azulado tem saturacao 1,0, entao pesar por saturacao faz o fundo
    escuro do palco — que e a maior parte de cada quadro num show — abafar a
    luz colorida que de fato define a cena. Medido com peso de saturacao, TODO
    plano deste material saiu entre 150 e 250 graus, inclusive os que a olho
    sao laranja e magenta.
    """
    # cmd_planos grava [inicio, duracao, luma, forca]; aqui so os dois
    # primeiros interessam.
    P = json.load(open(planos_json))
    out = []
    for ini, dur, *_ in P:
        q = quadros(video, ini + min(0.2, dur / 4), max(dur - 0.4, dur / 2))
        if not len(q):
            q = quadros(video, ini, dur)
        r, g, b = q[..., 0] / 255, q[..., 1] / 255, q[..., 2] / 255
        mx, mn = np.maximum.reduce([r, g, b]), np.minimum.reduce([r, g, b])
        dlt = np.maximum(mx - mn, 1e-9)
        h = np.where(mx == r, (g - b) / dlt % 6,
            np.where(mx == g, (b - r) / dlt + 2, (r - g) / dlt + 4)) * 60
        peso = np.where(mx - mn > 0.02, mx - mn, 0)
        a = np.deg2rad(h)
        matiz = np.rad2deg(np.arctan2((np.sin(a) * peso).sum(),
                                      (np.cos(a) * peso).sum())) % 360
        out.append({"matiz": round(float(matiz), 1),
                    "croma": round(float(peso.mean()), 3),
                    "luma": round(float(mx.mean() * 255), 1)})
    json.dump(out, open(saida, "w"))
    print(f"{len(out)} planos medidos")


if __name__ == "__main__":
    qual, args = sys.argv[1], sys.argv[2:]
    {"planos": cmd_planos, "separar": cmd_separar, "frases": cmd_frases,
     "ritmo": cmd_ritmo, "cor": cmd_cor}[qual](*args)
