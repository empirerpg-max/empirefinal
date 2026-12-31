"""Uma música: batida, trecho mais cheio, voz e base separadas, tudo na batida do lado. preparar.py ALVO nome..."""
import sys, json, subprocess as sp, numpy as np, librosa, soundfile as sf
from scipy.signal import butter, sosfilt
import an, base
alvo = float(sys.argv[1]); nomes = sys.argv[2:]; sys.argv = ["sep.py", "2"]; import importlib.util as iu
sp_ = iu.spec_from_file_location("sep", "sep.py"); sep = iu.module_from_spec(sp_); sp_.loader.exec_module(sep)
gd = librosa.get_duration
for n in nomes:
    try:
        d = sf.info(f"wB/{n}.wav").duration
        if d < 60: an.librosa.get_duration = lambda path: 0
        else: an.librosa.get_duration = lambda path: gd(path=path)
        _, b, conf, tom, cam, ct, *_ = an.f(f"wB/{n}.wav"); an.librosa.get_duration = gd; base.BPM[n] = b
        bpm, B, k, r, mud = base.grade.__wrapped__(n) if hasattr(base.grade, "__wrapped__") else base.grade(n)
        e = np.array([r[i:i + 4].mean() for i in range(k, len(r) - 3, 4)]); fat = min((.5, 1, 2), key=lambda f: abs(np.log(alvo / bpm / f))); q = int(18 if fat == 1 else 18 * fat); L = min(q, len(e))
        s = [e[i:i + L].mean() for i in range(0 if d < 60 else 4, max(1, len(e) - L - 1))] or [0]; i = (int(np.argmax(s)) + (4 if d >= 60 else 0)) if len(e) > L + 2 else 0
        t0 = max(0., B[k + 4 * i] - 2 * 60 / bpm); dur = min(L * 240 / bpm + 240 / bpm, d - t0)
        x, _ = sf.read(f"wB/{n}.wav", start=int(t0 * 44100), frames=int(dur * 44100)); v = sep.voz(x.T); ins = x.T - v; antes = B[k + 4 * i] - t0
        # O bumbo diz onde está a batida; a média geral de ataques erra por causa do chimbal.
        P = 60 / bpm; m = sosfilt(butter(4, [40, 130], "band", fs=44100, output="sos"), ins.mean(0)); en = np.sqrt(sosfilt(butter(2, 60, fs=44100, output="sos"), m ** 2).clip(0))[::44]; at = np.maximum(0, np.diff(en)); fs = 44100 / 44
        g = np.arange(-.12, .12, .002); nb = int((dur - 1) / P) - 1; pt = [np.interp(antes + o + np.arange(nb) * P, np.arange(len(at)) / fs, np.convolve(at, np.ones(9) / 9, "same")).mean() for o in g]; forca = max(pt) / (np.mean(pt) + 1e-9); des = float(g[int(np.argmax(pt))]) if forca > 1.6 else 0.
        rz = alvo / (bpm * fat)
        for nome, y in (("v", v), ("i", ins)):
            sf.write(f"sB/{n}-{nome}0.wav", y.T, 44100, subtype="FLOAT"); f = "preserved" if nome == "v" else "shifted"
            sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", f"sB/{n}-{nome}0.wav", "-af", f"rubberband=tempo={rz}:pitchq=quality:formant={f}", "-ar", "44100", "-c:a", "pcm_f32le", f"sB/{n}-{nome}.wav"], check=True)
        json.dump(dict(bpm=bpm, fat=fat, razao=rz, antes=(antes + des) / rz, tom=tom, cam=cam, ct=ct, des=des, forca=float(forca), seg=float(t0), alvo=alvo, compassos=int((dur - antes - des) / rz / (240 / alvo))), open(f"sB/{n}.json", "w"))
        print(n, round(bpm, 2), "x", fat, "razao", round(rz, 3), tom, cam, "comp", int((dur - antes) / rz / (240 / alvo)), "voz", round(20 * np.log10(v.std() + 1e-9)), "base", round(20 * np.log10(ins.std())), "bumbo", round(des * 1000), "ms", round(forca, 1), flush=True)
    except Exception as ex: print("FALHOU", n, repr(ex)[:200], flush=True)
