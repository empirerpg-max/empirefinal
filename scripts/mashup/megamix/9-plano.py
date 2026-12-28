"""Os cortes, a partir de quem canta. 9-plano.py mix.json batidas.json lado(a|b) saida   -> saida-<secao>.json e saida-creditos.json
Quem canta aparece no instante em que canta (o mesmo segundo do clipe). O corte vai e volta entre a voz, quem responde e a música da base,
e abre uma ou duas batidas para um clipe que não está no som. Todo corte cai na batida."""
import json, sys
from pathlib import Path
G = Path(__file__).parent; PUB = G.parents[2] / "video/public"; X = json.load(open(sys.argv[1])); BAT = json.load(open(sys.argv[2])); LADO = sys.argv[3]; NOME = json.load(open(G / "nomes.json")); EXTRA = json.load(open(G / "extras.json"))[LADO]; ESC = json.load(open(G / "escolhas.json")); CENAS = json.load(open(G / "cenas-boas.json"))
COR = dict(A1="ouro", A2="palco", B0="desbotado", B1="por-do-sol", B2="neon", B3="brasa"); arq = lambda m: f"filme/mm/{m['voz']}-{round(m['fonte'] - .3, 2):.2f}.mp4"
# V voz, R resposta ou base, B base, X clipe que não está no som.
OITO = [[("V", 3), ("B", 1), ("V", 2), ("X", 1), ("V", 1)], [("V", 2), ("X", 1), ("V", 2), ("B", 1), ("V", 2)], [("V", 4), ("X", 1), ("B", 1), ("V", 2)], [("V", 2), ("B", 2), ("V", 3), ("X", 1)]]
DEZESSEIS = [[("V", 4), ("R", 2), ("V", 3), ("B", 1), ("R", 2), ("X", 1), ("V", 3)], [("V", 3), ("B", 1), ("V", 2), ("R", 2), ("X", 2), ("V", 3), ("R", 1), ("V", 2)]]
SOBE8 = [[("V", 2), ("B", 1), ("V", 1), ("X", .5), ("B", .5), ("X", .5), ("X", .5), ("V", 2)]]
q_ex = list(EXTRA); FOI = set(); usou = []; t0 = 0.; cred = []
def extra(n, evita):
    """O próximo da fila que não é de quem está em cena e tem cena com tempo de sobra."""
    for i, (clipe, cena) in enumerate(q_ex):
        if clipe not in evita and (clipe, cena) not in FOI: FOI.add((clipe, cena)); q_ex.append(q_ex.pop(i)); usou.append(clipe); return dict(clipe=clipe, cena=cena, pulsa=True)
    raise SystemExit("faltam extras")
i8 = i16 = 0
for S in X["secoes"]:
    B = 60 / S["alvo"]; dura = S["compassos"] * 4; ms = [m for m in X["marcas"] if m["secao"] == S["nome"]]; bt = lambda m: round((m["t"] - t0) / B)
    voz = sorted([m for m in ms if not m.get("resposta") and not m.get("soBase")], key=lambda m: m["t"]); resp = [m for m in ms if m.get("resposta")]; base = [m for m in ms if m.get("soBase")]; Q = []
    def janela(m, de, ate):
        """O instante cantado, se a imagem dele serve naquele pedaço (escolhas.json); senão, uma cena aprovada do mesmo clipe, que dança no tempo."""
        d = de - bt(m); i = .3 + d * B * m["vel"]; f = i + (ate - de) * B * m["vel"]; e = ESC.get(arq(m).split("/")[-1][:-4], "sim") if (PUB / arq(m)).exists() else "nao"; ok = e == "sim" or (e != "nao" and any(a - .05 <= i and f <= z + .05 for a, z in e)); L = CENAS.get(NOME[m["voz"]]["clipe"], [])
        if not ok and L: c = next((c for c in L if tuple(c) not in FOI), L[0]); L.remove(c); L.append(c); FOI.add(tuple(c)); return dict(de=de, ate=ate, clipe=c[0], cena=c[1], quem=m["voz"], pulsa=ate - de >= 2)
        if not ok: print("sem cena boa:", m["voz"])
        return dict(de=de, ate=ate, clipe=m["voz"], arq=arq(m), ini=round(.3 + d * B * m["vel"], 3), vel=m["vel"], sinc=True)
    def dentro(L, de, ate): return next((m for m in L if bt(m) <= de and bt(m) + m["bat"] >= ate), None)
    for k, m in enumerate(voz):
        a, n = bt(m), m["bat"]
        if n == 16: P = DEZESSEIS[i16 % 2]; i16 += 1
        elif any(a + n == c * 4 for c in S["sobe"]): P = SOBE8[0]
        else: P = OITO[i8 % 4]; i8 += 1
        t = a; ult = None
        for w, d in P:
            r = dentro(resp, t, t + d); b = dentro(base, t, t + d); alvo = m if w == "V" else (r or b) if w == "R" else b if w == "B" else None
            if w != "V" and alvo and (alvo["voz"] == m["voz"] or alvo["voz"] == ult): alvo = r if r and r["voz"] not in (m["voz"], ult) else None
            j = janela(alvo, t, t + d) if alvo else dict(de=t, ate=t + d, **extra(d, {NOME[m["voz"]]["clipe"], NOME[b["voz"]]["clipe"] if b else ""}))
            ult = alvo["voz"] if alvo else j["clipe"]; Q.append(j); t += d
        x = NOME[m["voz"]]; vistas = []
        for j in Q:  # o nome só fica na tela enquanto a imagem é de quem canta
            if j["de"] < a or j["ate"] > a + n or not (j.get("quem") == m["voz"] or j["clipe"] in (m["voz"], x["clipe"])): continue
            if vistas and abs(vistas[-1][1] - j["de"]) < 1e-6: vistas[-1][1] = j["ate"]
            else: vistas.append([j["de"], j["ate"]])
        cred.append(dict(artista=x["artista"], titulo=x["titulo"], vistas=[[round(t0 + v * B, 4) for v in p] for p in vistas]))
    Q.sort(key=lambda j: j["de"]); assert all(abs(p["ate"] - q["de"]) < 1e-6 for p, q in zip(Q, Q[1:])) and Q[0]["de"] == 0 and Q[-1]["ate"] == dura, S["nome"]
    json.dump(dict(alvo=S["alvo"], t0=round(t0, 6), batidas=dura, cor=COR[S["nome"]], quadros=Q), open(f"{sys.argv[4]}-{S['nome']}.json", "w"), indent=0); print(S["nome"], len(Q), "janelas, média", round(dura * B / len(Q), 2), "s"); t0 += dura * B
json.dump(cred, open(sys.argv[4] + "-creditos.json", "w"), ensure_ascii=False, indent=0); print("extras", len(usou), "de", len(set(usou)), "clipes")
