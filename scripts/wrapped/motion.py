import subprocess, glob, os
cenas = sorted(glob.glob('cenas/*.png'))
# 1) Salto visual entre cenas consecutivas: tblend=difference -> quanto a tela muda.
print("SALTO ENTRE CENAS CONSECUTIVAS (tblend=difference, Y médio da diferença)")
print("quanto maior, mais a tela muda de uma para a outra\n")
saltos=[]
for a,b in zip(cenas, cenas[1:]):
    out = subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-i",a,"-i",b,"-filter_complex",
        "[0:v][1:v]blend=all_mode=difference,signalstats,metadata=print:file=-","-f","null","-"],
        capture_output=True,text=True).stdout
    y = [float(l.split('=')[1]) for l in out.splitlines() if 'YAVG' in l]
    d = y[0] if y else 0
    saltos.append((os.path.basename(a)[:-4], os.path.basename(b)[:-4], d))
saltos.sort(key=lambda x:-x[2])
print("  maiores saltos (pedem corte seco, o olho já espera mudança):")
for a,b,d in saltos[:5]: print(f"    {d:5.1f}  {a} -> {b}")
print("\n  menores saltos (podem encadear com fusão, a tela quase não muda):")
for a,b,d in saltos[-5:]: print(f"    {d:5.1f}  {a} -> {b}")
med = sum(s[2] for s in saltos)/len(saltos)
print(f"\n  salto médio: {med:.1f}")

# 2) Onde mora o conteúdo: luminância por faixa horizontal (9 faixas de 213px).
print("\n\nONDE MORA O CONTEUDO (Y médio por faixa horizontal, média das 33)")
print("a aurora vive nas pontas; o texto, no miolo\n")
faixas=[0]*9
for f in cenas:
    for i in range(9):
        out = subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-i",f,"-vf",
            f"crop=1080:213:0:{i*213},signalstats,metadata=print:file=-","-f","null","-"],
            capture_output=True,text=True).stdout
        y=[float(l.split('=')[1]) for l in out.splitlines() if 'YAVG' in l]
        faixas[i]+= (y[0] if y else 0)/len(cenas)
for i,v in enumerate(faixas):
    barra = '#'*int(v/2)
    print(f"  y {i*213:4}-{(i+1)*213:4}  {v:5.1f}  {barra}")
