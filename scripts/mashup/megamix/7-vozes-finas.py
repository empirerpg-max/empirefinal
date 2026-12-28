"""Separa de novo, com capricho, só os trechos que o mashup usa. 7-vozes-finas.py parte/partes casado.json...
Três passadas (normal, invertida e deslocada) e a média: o que é ruído da separação se cancela, a voz fica."""
import json, os, sys, time, importlib.util, numpy as np, soundfile as sf
P, Q = map(int, sys.argv[1].split("/")); casos = sys.argv[2:]; sys.argv = sys.argv[:1]
sp_ = importlib.util.spec_from_file_location("sep", os.path.join(os.path.dirname(__file__), "3-separar.py")); sep = importlib.util.module_from_spec(sp_); sp_.loader.exec_module(sep)
SR = 44100; uso = {}
for c in casos:
    C = json.load(open(c))
    for S in C["secoes"]:
        for b in S["blocos"]:
            L = [(v["voz"], v["oa"], v["k"]) for v in b["vozes"] + b["resp"]] + [(b["base"], b["ob"], b["k"])] + ([(b["meio"]["base"], b["meio"]["ob"], b["k"] - b["meio"]["em"])] if b.get("meio") else [])
            for n, o, k in L: p = 240 / C["prep"][n]["bpm"]; a = C["prep"][n]["antes"]; uso.setdefault(n, []).append((max(0, a + o * p - p / 2), a + (o + k) * p + p / 2))
os.makedirs("mm/fino", exist_ok=True); FEITO = lambda n: f"mm/fino/{n}.json"
for n in sorted(uso)[P::Q]:
    r = []
    for a, z in sorted(uso[n]):
        if r and a < r[-1][1] + .5: r[-1][1] = max(z, r[-1][1])
        else: r.append([a, z])
    r = [[round(a, 2), round(z, 2)] for a, z in r]; ja = json.load(open(FEITO(n))) if os.path.exists(FEITO(n)) else []
    fal = [x for x in r if not any(a <= x[0] + .05 and z >= x[1] - .05 for a, z in ja)]
    if not fal: continue
    t = time.time(); arq = f"mm/fino/{n}-v.wav"; v, _ = sf.read(arq if os.path.exists(arq) else f"mm/st/{n}-v.wav"); d = json.load(open(f"mm/{n}.json")); ini = int(d["sep_ini"] * SR)
    for a, z in fal:
        i0, i1 = int(a * SR), min(len(v), int(z * SR)); m = int(.8 * SR); e0 = max(0, i0 - m); x, _ = sf.read(f"full/{n}.wav", start=ini + e0, frames=i1 + m - e0); x = x.T; de = sep.V.G // 2; y = (sep.V(x) - sep.V(-x) + sep.V(np.pad(x, ((0, 0), (de, 0))))[:, de:]) / 3; y = y.T[i0 - e0: i1 - e0]; f = min(2205, len(y) // 4); w = np.ones(len(y)); w[:f] = np.linspace(0, 1, f); w[-f:] = np.linspace(1, 0, f); v[i0: i0 + len(y)] = v[i0: i0 + len(y)] * (1 - w[:, None]) + y * w[:, None]
    sf.write(arq + ".p", v, SR, format="WAV", subtype="FLOAT"); os.rename(arq + ".p", arq); json.dump(ja + fal, open(FEITO(n), "w")); print(n, fal, round(time.time() - t), "s", flush=True)
