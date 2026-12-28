"""Os cortes do Lado A, em batidas (112 bpm). Cada artista aparece enquanto a própria voz canta."""
import json, sys
C = [  # clipe, mês, artista, título, [(cena, batidas, {ajustes})]
 ("paul-carter-christmas-time-again", "Janeiro", "Paul Carter", "Christmas Time Again", [(2, 2), (5, 2)]),
 ("paul-carter-end-of-an-era", "Janeiro", "Paul Carter", "end of an era", [(0, 4)]),
 ("ted-bremm-only-option", "Janeiro", "TED, Bremm", "Only Option", [(0, 2), ("b0", 2)]),
 ("ted-prize-of-the-year", "Janeiro", "TED", "Prize of the Year", [(10, 2), ("b4", 2)]),
 ("eva-hot-lens-70mm", "Fevereiro", "EVA", "Hot Lens 70mm", [("b1", 4), ("b8", 2), ("b7", 2)]),
 ("kyeh-loreena-garoto-do-carnaval", "Fevereiro", "KYEH, LoReina", "Garoto do Carnaval", [(7, 1), (10, 1), (15, 1), (2, 1)]),
 ("raven-lucky-strike", "Fevereiro", "Raven", "Lucky Strike", [(0, 2), (8, 2)]),
 ("rayna-paul-carter-kids-are-alright", "Fevereiro", "Rayna, Paul Carter", "Kids Are Alright", [(1, 1), ("c0", 1), ("c4", 2)]),
 ("marco-haunting", "Fevereiro", "Marco", "Haunting", [(4, 2), (5, 2)]),
 ("skorpion-solar-rio", "Fevereiro", "SKORPION, Solar", "RIO", [(5, 2), (0, 1), (6, 1)]),
 ("loreena-ganas-de-venganza", "Fevereiro", "LoReina", "Ganas de Venganza", [(9, 1), (7, 3)]),
 ("ted-simulacra", "Março", "TED", "Simulacra", [(7, 4), (4, 2)]),
 ("skorpion-rio", "Março", "SKORPION", "RIO RMX", [(1, 2), (5, 1), ("b0", 1)]),
 ("ted-capital", "Março", "TED", "Capital", [(4, 3, dict(pula=4.2))]),
 ("raven-relic", "Março", "Raven", "Relic", [(1, 3)]),
 ("matthew-phantom", "Março", "Matthew", "Phantom", [(3, 2), (0, 2), (1, 2)]),
 ("rose-thompson-marilyn-monroe", "Março", "Rose Thompson", "Marilyn Monroe", [("b0", 2), (10, 1), (18, 1), ("b7", 2)]),
 ("paul-carter-lions-den", "Março", "Paul Carter", "Lion's Den", [(2, 2), (4, 2)]),
 ("rayna-boys", "Abril", "Rayna", "Boys", [(0, 4, dict(pula=2)), ("b0", 2)]),
 ("ted-behind-the-curtains", "Abril", "TED", "Behind the Curtains", [(0, 2), (4, 2)]),
 ("rayna-boys", "Abril", "Rayna", "Boys", [("b1", 4), ("b4", 2)]),
 ("rayna-boys", "", "", "", [("b4", 4, dict(pula=3, para=1))]),
]
def monta(C, ini, alvo, total):
    t, q, cr = ini, [], []
    for clipe, mes, art, tit, cs in C:
        a = t
        for c in cs:
            i, n, x = (*c, {})[:3]; nome = clipe + (f"-{i[0]}" if isinstance(i, str) else ""); i = int(i[1:]) if isinstance(i, str) else i
            q.append(dict(de=t, ate=t + n, clipe=nome, cena=i, **x)); t += n
        if art: cr.append(dict(de=a, ate=t, mes=mes, artista=art, titulo=tit))
    return dict(alvo=alvo, batidas=total, quadros=q, creditos=cr), t
if __name__ == "__main__":
    p, t = monta(C, 8, 112, 108); assert t == 108, t
    p["quadros"] = [dict(de=0, ate=4, clipe="eva-hot-lens-70mm", cena=0), dict(de=4, ate=8, clipe="paul-carter-christmas-time-again", cena=5)] + p["quadros"]  # dentro da capa
    json.dump(p, open(sys.argv[1], "w"), ensure_ascii=False, indent=0); print("ok", len(p["quadros"]), "cortes")
