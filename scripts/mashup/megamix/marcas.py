"""Quem canta quando, e em que segundo do clipe. marcas.py casado.json saida.json"""
import json, sys
P = json.load(open(sys.argv[1])); M = []; t0 = 0.
def m(n, oa, k, c, S, **x): d = json.load(open(f"mm/{n}.json")); B = 240 / S["alvo"]; M.append(dict(t=round(t0 + c * B, 3), fonte=round(d["sep_ini"] + P["prep"][n]["antes"] + oa * 240 / d["bpm"], 3), vel=S["raz"][n][0], bat=k * 4, dura=round(k * B, 3), voz=n, secao=S["nome"], **x))
for S in P["secoes"]:
    for b in S["blocos"]:
        c, k, z = b["c"], b["k"], b.get("meio"); e = z["em"] if z else k; m(b["base"], b["ob"], e, c, S, soBase=True)
        if z: m(z["base"], z["ob"], k - e, c + e, S, soBase=True)
        p = 0
        for v in b["vozes"]: m(v["voz"], v["oa"], v["k"], c + p, S); p += v["k"]
        for r in b["resp"]: m(r["voz"], r["oa"], r["k"], c + r["em"], S, resposta=True)
    t0 += S["compassos"] * 240 / S["alvo"]
json.dump(dict(marcas=M, dura=t0, secoes=[dict(nome=S["nome"], alvo=S["alvo"], compassos=S["compassos"], sobe=[b["c"] + b["k"] for b in S["blocos"] if b.get("sobe")]) for S in P["secoes"]]), open(sys.argv[2], "w"), indent=0); print(len(M), "marcas", round(t0, 2), "s")
