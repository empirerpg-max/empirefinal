"""Separa o refrão de cada música em voz (v), bateria (d) e harmonia (h). 3-separar.py nome... -> mm/st/<nome>-{v,d,h}.wav, 4 compassos antes do gancho e 17 depois."""
import json, os, sys, time, numpy as np, soundfile as sf, onnxruntime as ort
from scipy.signal import get_window
SR = 44100
class Mdx:
    def __init__(s, arq, N, DF, DT, comp):
        o = ort.SessionOptions(); o.enable_cpu_mem_arena = False; o.intra_op_num_threads = 1; o.inter_op_num_threads = 1; s.S = ort.InferenceSession(arq, o, providers=["CPUExecutionProvider"]); s.IN = s.S.get_inputs()[0].name; s.N, s.H, s.DF, s.DT, s.c = N, 1024, DF, DT, comp; s.W = get_window("hann", N); s.CH = s.H * (DT - 1); s.T = N // 2; s.G = s.CH - 2 * s.T
    def __call__(s, x):
        n = x.shape[1]; pad = s.G - n % s.G; m = np.pad(x, ((0, 0), (s.T, pad + s.T))); out = []
        for i in range(0, n + pad, s.G):
            c = np.pad(m[:, i:i + s.CH], ((0, 0), (s.T, s.T)), mode="reflect"); q = np.stack([c[:, k * s.H:k * s.H + s.N] * s.W for k in range(s.DT)], 2); z = np.fft.rfft(q, axis=1); a = np.zeros((1, 4, s.DF, s.DT), np.float32); a[0, 0::2] = z[:, :s.DF].real; a[0, 1::2] = z[:, :s.DF].imag; a[:, :, :3] = 0
            r = s.S.run(None, {s.IN: a})[0][0]; Z = np.zeros((2, s.N // 2 + 1, s.DT), complex); Z[:, :s.DF] = r[0::2] + 1j * r[1::2]; q = np.fft.irfft(Z, n=s.N, axis=1) * s.W[None, :, None]; y = np.zeros((2, s.CH + s.N)); w = np.zeros(s.CH + s.N)
            for k in range(s.DT): y[:, k * s.H:k * s.H + s.N] += q[:, :, k]; w[k * s.H:k * s.H + s.N] += s.W ** 2
            y = (y / np.maximum(w, 1e-8))[:, s.T:-s.T]; out.append(y[:, s.T:-s.T])
        return np.concatenate(out, 1)[:, :n] * s.c
V = Mdx("dl/kim.onnx", 7680, 3072, 256, 1.009); D = Mdx("dl/drums.onnx", 4096, 2048, 128, 1.035)
for n in sys.argv[1:]:
    if os.path.exists(f"mm/st/{n}-h.wav"): continue
    t = time.time(); d = json.load(open(f"mm/{n}.json")); p = 240 / d["bpm"]; g = d["gancho"]; pos = 16 if d["bpm"] > 95 else 12; i = max(0, min(g - 4, len(d["barras"]) - pos - 4)); t0 = max(0, d["barras"][i] - .6); dur = (pos + 5) * p + 1.2
    x, _ = sf.read(f"full/{n}.wav", start=int(t0 * SR), frames=int(dur * SR)); x = x.T; v = V(x); i_ = x - v; b = D(i_); h = i_ - b
    for k, y in (("v", v), ("d", b), ("h", h)): sf.write(f"mm/st/{n}-{k}.wav", y.T, SR, subtype="PCM_16")
    d |= dict(sep_ini=t0, sep_barra=i, sep_antes=d["barras"][i] - t0, sep_barras=int((x.shape[1] / SR - (d["barras"][i] - t0)) / p)); json.dump(d, open(f"mm/{n}.json", "w"))
    print(n, round(time.time() - t), "s", *(f"{k} {20 * np.log10(y.std() + 1e-6):.0f}" for k, y in (("v", v), ("d", b), ("h", h))), flush=True)
