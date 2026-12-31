"""Baixa um clipe em fatias de 8 MB, para os que o servidor não entrega inteiros. fatias.py nome saida"""
import json, subprocess as sp, sys, re
from pathlib import Path
U = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/media/video?id=" + json.load(open(Path(__file__).parent / "clipes.json"))[sys.argv[1]]
c = sp.run(["curl", "-sS", "-r", "0-1", "-D", "-", "-o", "/dev/null", U], stdout=sp.PIPE, text=True).stdout; T = int(re.search(r"content-range: bytes 0-1/(\d+)", c, re.I)[1]); F = 8 << 20
with open(sys.argv[2], "wb") as o:
    for a in range(0, T, F):
        z = min(T, a + F) - 1
        for k in range(6):
            r = sp.run(["curl", "-sSf", "--max-time", "45", "-r", f"{a}-{z}", U], stdout=sp.PIPE)
            if len(r.stdout) == z - a + 1: break
        else: raise SystemExit(f"parou em {a} de {T}")
        o.write(r.stdout)
print(sys.argv[1], T >> 20, "MB")
