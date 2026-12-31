"""Troca frases num mashup já aprovado, sem refazer o resto. trocar.py casado.json trocas.json saida.json   (na pasta do mashup)
trocas: {"voz": [[secao, bloco, posicao, musica, compasso, tom]], "bloco": [[secao, bloco, {campos novos}]]}. 4-casar.py dá a nota de cada opção."""
import json, sys, os
fonte = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "4-casar.py")).read().split("nomes = sorted(")[0]; ent, tro, sai = sys.argv[1:4]
sys.argv = ["", os.path.join(os.path.dirname(os.path.abspath(__file__)), "secoes-b0.json")]; exec(fonte)
P, T = json.load(open(ent)), json.load(open(tro)); S = {s["nome"]: s for s in P["secoes"]}
def traz(s, n):
    if n not in P["prep"]: prepara(n); P["prep"][n] = dict(antes=M[n]["a"], des=M[n]["d"]["des"], bpm=M[n]["d"]["bpm"], m=M[n]["m"])
    if n not in S[s]["raz"]:
        if n not in M: prepara(n)
        S[s]["raz"][n] = razao(n, S[s]["alvo"])
for s, i, x in T["bloco"]: S[s]["blocos"][i] |= x; [traz(s, n) for n in {x.get("base")} | {v["voz"] for v in x.get("vozes", []) + x.get("resp", [])} | {(x.get("meio") or {}).get("base")} if n]
for s, i, j, n, oa, tom in T["voz"]: traz(s, n); v = S[s]["blocos"][i]["vozes"][j]; print(s, i, j, v["voz"], "->", n); v |= dict(voz=n, oa=oa, s=tom)
json.dump(P, open(sai, "w"), indent=1)
