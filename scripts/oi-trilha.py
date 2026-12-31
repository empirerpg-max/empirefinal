#!/usr/bin/env python3
"""Os efeitos da troca de pessoa, feitos em código (sem amostra de ninguém).

Uso: python3 scripts/oi-trilha.py saida.wav DURACAO vira:volta [vira:volta ...] [puxa=Q cresce=Q]
Os tempos são em quadros a 30 por segundo, os mesmos de video/src/oi/Teste.tsx.
"""
import sys, wave
import numpy as np

SR, FPS = 48000, 30
rng = np.random.default_rng(2026)
saida, dura = sys.argv[1], int(sys.argv[2])
x = np.zeros(int(dura / FPS * SR) + SR)

def por(q, s, g):
    i = int(q / FPS * SR); x[i:i + len(s)] += s[: len(x) - i] * g

def estalo(seg, passo):
    """Som de arquivo corrompido: degraus de tom que mudam a cada pedaço."""
    n = int(seg * SR); k = max(1, int(passo * SR)); out = []
    while sum(map(len, out)) < n:
        t = np.arange(k) / SR; f = rng.choice([110, 220, 440, 880, 1760, 3100])
        s = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.repeat(rng.uniform(-1, 1, k // 12 + 1), 12)[:k] * 0.8
        out.append(s * rng.uniform(0.25, 1))
    s = np.concatenate(out)[:n]; b = int(0.002 * SR); s[:b] *= np.linspace(0, 1, b); s[-b:] *= np.linspace(1, 0, b)
    return np.round(s * 6) / 6

def baixa(s, a):
    o = np.empty_like(s); y = 0.0
    for i, v in enumerate(s): y += a * (v - y); o[i] = y
    return o

extra = {}
for a in sys.argv[3:]:
    if "=" in a: k, v = a.split("="); extra[k] = int(v); continue
    vira, volta = map(int, a.split(":"))
    # Entra: 5 quadros sujos, 3 mudos, 5 sujos. O silêncio no meio é parte do efeito.
    por(vira, estalo(5 / FPS, 0.021), 0.2); por(vira + 8, estalo(5 / FPS, 0.016), 0.16)
    t = np.arange(int(0.35 * SR)) / SR
    por(vira, np.sin(2 * np.pi * (46 * t + 30 * np.exp(-t * 26) / 26)) * np.exp(-t * 11), 0.42)
    # Sai: chuvisco de fita e a TV apagando, com o tom caindo.
    n = int(14 / FPS * SR); t = np.arange(n) / SR
    por(volta - 14, baixa(rng.uniform(-1, 1, n), 0.4) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 15 * t))) * np.linspace(0.4, 1, n), 0.17)
    por(volta - 14, np.sin(2 * np.pi * np.cumsum(np.geomspace(2600, 90, n)) / SR) * np.linspace(1, 0, n), 0.07)
if "puxa" in extra:
    n = int(0.75 * SR); e = np.sin(np.linspace(0, np.pi, n)) ** 2
    por(extra["puxa"] - 4, baixa(rng.uniform(-1, 1, n), 0.09) * e, 0.95)
if "cresce" in extra:
    n = int(0.9 * SR); t = np.arange(n) / SR
    por(extra["cresce"] - 2, np.sin(2 * np.pi * (40 * t + 40 * (1 - np.exp(-t * 14)) / 14)) * np.exp(-t * 5), 0.5)
x = np.tanh(x[: int(dura / FPS * SR)])
with wave.open(saida, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
