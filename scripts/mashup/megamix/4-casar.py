"""Escolhe quem canta em cima de quem. 4-casar.py secoes.json saida.json   (na pasta do mashup)

Regras tiradas do megamix de referência (docs/wrapped/estudo-megamix.md):
- uma seção inteira num tom só: cada música sobe ou desce no máximo 3 semitons até ele;
- as vozes se trançam em frases de 2 compassos e a mesma música volta para completar o que começou;
- na hora grande entra o refrão de verdade, com a própria base, e as outras respondem por cima.
"""
import json, os, sys, subprocess as sp, numpy as np, soundfile as sf, librosa
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
SR = 22050; ESC = np.array([0, 2, 4, 5, 7, 9, 11]); FT = np.linspace(-1, 1, 7)
esq = json.load(open(sys.argv[1])); J = lambda n: json.load(open(f"mm/{n}.json"))
def le(n, k): x, _ = librosa.load(f"mm/st/{n}-{k}.wav", sr=SR); return x
def croma(y):
    S = np.abs(librosa.stft(y, n_fft=8192, hop_length=1024)) ** 2; S[: int(90 * 8192 / SR)] = 0; S[int(3500 * 8192 / SR):] = 0; return librosa.feature.chroma_stft(S=S, sr=SR, n_fft=8192, norm=None, tuning=0)
M = {}
def prepara(n):
    """Perfil de notas, começo exato da batida pela bateria, frases da voz."""
    d = J(n); v, b, h = le(n, "v"), le(n, "d"), le(n, "h"); p = 60 / d["bpm"]
    on = librosa.onset.onset_strength(y=b, sr=SR, hop_length=128); t = np.arange(len(on)) * 128 / SR; g = np.arange(-.09, .09, .003); nb = int((len(b) / SR - d["sep_antes"] - .3) / p); q = d["sep_antes"] + np.arange(nb) * p
    pt = np.array([np.interp(q + o, t, np.minimum(on, np.percentile(on, 99))).mean() for o in g]); des = float(g[pt.argmax()]) if pt.max() > 1.5 * pt.mean() and b.std() > .004 else 0.
    a = d["sep_antes"] + des; H2 = p * 2; m = int((len(v) / SR - a) / H2); cv, ch = croma(v), croma(h); sl = lambda c, i: c[:, int((a + i * H2) * SR / 1024): int((a + (i + 1) * H2) * SR / 1024) + 1].mean(1)
    f = lambda c: np.stack([(lambda x: (x - x.mean()) / (np.linalg.norm(x - x.mean()) + 1e-9))(np.sqrt(sl(c, i) + 1e-9)) for i in range(m)], 1)
    e = np.sqrt(np.convolve(v ** 2, np.ones(int(.05 * SR)) / int(.05 * SR), "same")); rv = np.array([np.sqrt((v[int((a + i * H2) * SR): int((a + (i + 1) * H2) * SR)] ** 2).mean()) for i in range(m)]); rh = np.array([np.sqrt(((h + b)[int((a + i * H2) * SR): int((a + (i + 1) * H2) * SR)] ** 2).mean()) for i in range(m)])
    tot = np.sqrt((ch + .6 * cv).mean(1)); d.update(antes=a, des=des); M[n] = dict(d=d, V=f(cv), Hh=f(ch), rv=rv, rh=rh, e=e, a=a, p=p, m=m // 2, tot=tot, vabs=float(np.sqrt((v ** 2).mean())), habs=float(np.sqrt((h ** 2).mean())), r85=float(np.percentile(e, 85)) + 1e-9, r80=float(np.percentile(rv, 80)) + 1e-9); return n
@lru_cache(None)
def razao(n, alvo):
    b = M[n]["d"]["bpm"]; f = min((.5, 1, 2), key=lambda f: abs(np.log(alvo / b / f))); return alvo / (b * f), f
def cai(n, T):
    """Melhor transposição para a escala maior de tônica T (a relativa menor é a mesma)."""
    esc = np.zeros(12); esc[(ESC + T) % 12] = 1; esc[(T + np.array([0, 9])) % 12] += .25; r = []
    for s in range(-3, 4): r.append((np.corrcoef(np.roll(M[n]["tot"], s), esc)[0, 1] - .06 * abs(s), s))
    return max(r)
def cheia(n, ob, k):
    """A base precisa segurar o trecho inteiro: um compasso vazio no meio derruba a música."""
    r = M[n]["rh"][2 * ob: 2 * (ob + k)] / (np.percentile(M[n]["rh"], 90) + 1e-9); return float(.4 * r.mean() + .6 * r.reshape(-1, 2).mean(1).min()) if len(r) >= 2 * k else 0.
def torce(n, alvo, s):
    """Quanto o som sofre: tom e velocidade que andam juntos (como um disco girando mais rápido) quase não deixam marca."""
    return abs(s - 12 * np.log2(razao(n, alvo)[0]))
@lru_cache(None)
def frase(n, oa, k):
    """Começo e fim em respiro, presença e força da frase que começa no compasso oa e dura k."""
    x = M[n]; p = x["p"]; e = x["e"]; ref = x["r85"]; q = lambda t, a, z: float(min(e[max(0, int((t - a) * SR)): max(1, int((t + z) * SR))].min() / ref, 1)) if t > .05 else 0.
    i = x["rv"][2 * oa: 2 * (oa + k)]; 
    if len(i) < 2 * k: return None
    r = x["r80"]; pres = float((i > .35 * r).mean()); return q(x["a"] + 4 * p * oa, p, .04), q(x["a"] + 4 * p * (oa + k), p * .9, p * .2), pres, float(np.minimum(i / r, 1.1).mean())
@lru_cache(None)
def repete(n, oa, k):
    V = M[n]["V"]; A = V[:, 2 * oa: 2 * (oa + k)]; o = [float((A * V[:, 2 * j: 2 * (j + k)]).sum(0).mean()) for j in range(0, M[n]["m"] - k + 1) if abs(j - oa) >= k and V[:, 2 * j: 2 * (j + k)].shape[1] == 2 * k]; return max(o) if o else 0.
@lru_cache(None)
def nota(n, oa, k, s, b, ob, sb, alvo):
    f = frase(n, oa, k)
    if not f or f[2] < .5: return None
    # Voz fraca demais no original vira resto de separação aumentado: é isso que soa de robô.
    clara = float(np.median(M[n]["rv"][2 * oa: 2 * (oa + k)]) / (np.median(M[n]["rh"][2 * oa: 2 * (oa + k)]) + 1e-9))
    if clara < .3 and not (n == b and ob == oa): return None
    A = np.roll(M[n]["V"][:, 2 * oa: 2 * (oa + k)], s, 0); I = np.roll(M[b]["Hh"][:, 2 * ob: 2 * (ob + k)], sb, 0)
    if I.shape[1] < 2 * k or A.shape[1] < 2 * k: return None
    w = np.minimum(M[n]["rv"][2 * oa: 2 * (oa + k)], 1); q = (A * I).sum(0); harm = float((q * w).sum() / (w.sum() + 1e-9)); r = abs(np.log(razao(n, alvo)[0])); return 1.5 * harm - 2.2 * max(0, .38 - harm) + .30 * f[2] + .25 * f[3] + .30 * repete(n, oa, k) - .22 * f[0] - .16 * f[1] - 3 * max(0, r - .05) - .05 * abs(s) - .02 * torce(n, alvo, s) - .8 * max(0, .6 - clara), harm
nomes = sorted({n for s in esq["secoes"] for n in s["musicas"]})
with ThreadPoolExecutor(3) as ex: list(ex.map(prepara, nomes))
saida = dict(prep={n: dict(antes=M[n]["a"], des=M[n]["d"]["des"], bpm=M[n]["d"]["bpm"], m=M[n]["m"]) for n in nomes}, secoes=[])
for sec in esq["secoes"]:
    alvo = sec["alvo"]; mus = sec["musicas"]; T = sec.get("tom"); lista = []
    if T is None: T = max(range(12), key=lambda T: sum(np.clip(cai(n, T)[0], 0, .75) for n in mus) - .9 * sum(max(0, abs(cai(b["base"], T)[1]) - 1) for b in sec["blocos"] if b.get("propria")))
    sh = {n: cai(n, T) for n in mus}; ordem = sorted(mus, key=lambda n: -sh[n][0]); print(f"\n== {sec['nome']} {alvo} BPM tom {'C Db D Eb E F Gb G Ab A Bb B'.split()[T]}  " + " ".join(f"{n}{sh[n][1]:+d}({sh[n][0]:.2f},x{razao(n, alvo)[0]:.2f})" for n in ordem))
    usados, bases, c = {n: .6 for n in sec.get('ja', [])}, [], 0; feitas = set(); R = np.random.default_rng(7)
    fora = {n for n in mus if sh[n][0] < .18 or abs(np.log(razao(n, alvo)[0])) > .155}
    for bl in sec["blocos"]:
        k = sum(bl["frases"]); melhor = None; cand = [bl["base"]] if bl.get("base") else [b for b in mus if b not in bases and b not in fora and razao(b, alvo)[1] == 1 and abs(np.log(razao(b, alvo)[0])) < .1 and abs(sh[b][1]) < 3 and M[b]["habs"] > .02]
        for b in cand:
            for ob in range(0, max(1, M[b]["m"] - k + 1), 1 if bl.get("propria") else 4):
                if ob + k > M[b]["m"]: continue
                # No auge, a música entra no começo do próprio refrão.
                if bl.get("propria") and ob != M[b]["d"]["gancho"] - M[b]["d"]["sep_barra"]: continue
                forca = cheia(b, ob, 4 if k == 8 and not bl.get("inteira") else k); us = dict(usados); vs = []; tot = .9 * forca + .5 * sh[b][0] - .10 * torce(b, alvo, sh[b][1]); pos = 0; ult = None
                for j, kf in enumerate(bl["frases"]):
                    if bl.get("propria") and j == 0: op = [(nota(b, ob, kf, sh[b][1], b, ob, sh[b][1], alvo) or (-9, 0), b, ob, sh[b][1])]
                    else:
                        op = []
                        for n in mus:
                            if n in fora or us.get(n, 0) >= 2 or (ult and ult == n) or (n == b and not bl.get("propria")): continue
                            for oa in range(0, M[n]["m"] - kf + 1, 2 if kf > 1 else 1):
                                r = nota(n, oa, kf, sh[n][1], b, ob + pos, sh[b][1], alvo)
                                if not r: continue
                                g = r[0] - .55 * us.get(n, 0)
                                # Quem abriu a trança volta para completar a frase que começou.
                                if j == 2 and vs and vs[0][0] == n and vs[0][1] + vs[0][3] == oa and kf < 4: g += .62
                                op.append(((g, r[1]), n, oa, sh[n][1]))
                    if not op: tot -= 5; vs.append(None); pos += kf; continue
                    r, n, oa, s = max(op, key=lambda x: x[0][0]); us[n] = us.get(n, 0) + 1; ult = n; tot += r[0] * kf / k * 4 / 2; vs.append((n, oa, s, kf, round(r[1], 2), round(r[0], 2))); pos += kf
                if melhor is None or tot > melhor[0]: melhor = (tot, b, ob, vs, us)
        tot, b, ob, vs, usados = melhor; bases.append(b); usados[b] = usados.get(b, 0) + (0 if bl.get("propria") else .5)
        # A harmonia troca no meio do bloco e a bateria segue: a base muda sem a voz parar.
        meio = None
        if k == 8 and not bl.get("inteira"):
            op = []; vv = []; pos = 0
            for v in vs:
                if v and pos >= 4: vv.append((v, pos - 4))
                pos += v[3] if v else 0
            for n in mus:
                if n in fora or n in bases[-3:] or n in [v[0][0] for v in vv] or M[n]["habs"] < .02 or abs(np.log(razao(n, alvo)[0])) > .1 or abs(sh[n][1]) > 2: continue
                for on_ in range(0, M[n]["m"] - 3, 4):
                    q = [nota(v[0], v[1], v[3], v[2], n, on_ + pp, sh[n][1], alvo) for v, pp in vv]
                    if all(q) and q: op.append((float(np.mean([x[1] for x in q])) + .6 * cheia(n, on_, 4) - .06 * torce(n, alvo, sh[n][1]) - .3 * (n in feitas) - .1 * usados.get(n, 0), n, on_, sh[n][1]))
            if op and max(op)[0] > (.45 if bl.get("propria") else .62): w = max(op); feitas.add(w[1]); meio = dict(base=w[1], ob=w[2], sb=w[3], em=4, nota=round(w[0], 2)); usados[w[1]] = usados.get(w[1], 0) + .5
        # Resposta por baixo: outra voz nos buracos da principal, nas frases longas.
        resp = []; pos = 0
        for v in vs:
            if v and v[3] >= 4 and not bl.get("semresposta"):
                op = []; x = M[v[0]]; ev = lambda n, oa, kf: np.array([M[n]["e"][int((M[n]["a"] + (4 * oa + i / 4) * M[n]["p"]) * SR)] for i in range(kf * 16) if int((M[n]["a"] + (4 * oa + i / 4) * M[n]["p"]) * SR) < len(M[n]["e"])]); a = ev(v[0], v[1], v[3])
                for n in mus:
                    if n in fora or n in (v[0], b) or usados.get(n, 0) >= 2: continue
                    for oa in range(0, M[n]["m"] - v[3] + 1, 2):
                        r = nota(n, oa, v[3], sh[n][1], b, ob + pos, sh[b][1], alvo); z = ev(n, oa, v[3])
                        if r and len(z) == len(a): A = np.roll(M[v[0]]["V"][:, 2 * v[1]: 2 * (v[1] + v[3])], v[2], 0); Z = np.roll(M[n]["V"][:, 2 * oa: 2 * (oa + v[3])], sh[n][1], 0); op.append((r[1] + .5 * float((A * Z).sum(0).mean()) - .5 * float(np.corrcoef(a, z)[0, 1]) - .3 * usados.get(n, 0), n, oa, sh[n][1]))
                if op: w = max(op); usados[w[1]] = usados.get(w[1], 0) + .7; resp.append(dict(em=pos, voz=w[1], oa=w[2], s=w[3], k=v[3], nota=round(w[0], 2)))
            pos += v[3] if v else 0
        lista.append(dict(c=c, k=k, base=b, ob=ob, sb=sh[b][1], bateria=bl.get("bateria"), meio=meio, vozes=[dict(voz=v[0], oa=v[1], s=v[2], k=v[3], harm=v[4]) for v in vs if v], resp=resp, **{q: bl[q] for q in ("sobe", "propria", "calmo", "bate", "entra") if q in bl})); print(f"  c{c:>2} base {b}@{ob}{sh[b][1]:+d} | " + " | ".join(f"{v[0]}@{v[1]}{v[2]:+d}x{v[3]} h{v[4]}" if v else "VAZIO" for v in vs) + (f"  ~~ {meio['base']}@{meio['ob']} {meio['nota']}" if meio else "") + ("  << " + ", ".join(f"{r['voz']}@{r['oa']}" for r in resp) if resp else "")); c += k
    saida["secoes"].append(dict(nome=sec["nome"], alvo=alvo, tom=T, compassos=c, blocos=lista, raz={n: razao(n, alvo) for n in mus})); us = {v["voz"] for b in lista for v in b["vozes"] + b["resp"]} | set(bases) | {b["meio"]["base"] for b in lista if b["meio"]}; print("  usadas", len(us), "de", len(mus), "| fora:", " ".join(sorted(set(mus) - us)))
json.dump(saida, open(sys.argv[2], "w"), indent=1)
