import subprocess, colorsys, glob, os
def paleta(arq, n=10, crop=None):
    vf = f"crop={crop}," if crop else ""
    vf += f"palettegen=max_colors={n}:stats_mode=full:reserve_transparent=0"
    subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-y","-i",arq,"-vf",vf,"-frames:v","1","/tmp/p.png"],check=True)
    raw = subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-i","/tmp/p.png","-vf","scale=16:16:flags=neighbor",
                          "-f","rawvideo","-pix_fmt","rgb24","-"],capture_output=True,check=True).stdout
    vistas=[]
    for i in range(0,len(raw),3):
        c=tuple(raw[i:i+3])
        if c not in vistas: vistas.append(c)
    return vistas
def hsv(c): return colorsys.rgb_to_hsv(*[x/255 for x in c])
print(f"{'cena':24} {'acento':8} {'matiz':>6} {'sat':>5} {'brilho':>7}  família")
print('-'*72)
FAM = [(345,25,'coral/vermelho'),(25,70,'âmbar/oliva'),(70,160,'verde'),(160,200,'ciano'),(200,265,'azul/violeta'),(265,345,'magenta')]
def familia(h):
    for ini,fim,nome in FAM:
        if ini>fim: 
            if h>=ini or h<fim: return nome
        elif ini<=h<fim: return nome
    return '?'
contagem={}
for f in sorted(glob.glob('cenas/*.png')):
    # faixa central: onde mora o texto, sem a aurora das bordas
    cores = paleta(f, 10, crop="900:900:90:500")
    # acento = a cor mais saturada com brilho suficiente para ser texto
    cand = [c for c in cores if hsv(c)[1] > 0.25 and hsv(c)[2] > 0.45]
    if not cand: cand = sorted(cores, key=lambda c: -hsv(c)[1])[:1]
    a = max(cand, key=lambda c: hsv(c)[1]*hsv(c)[2])
    h,s,v = hsv(a)
    fam = familia(h*360)
    contagem[fam] = contagem.get(fam,0)+1
    print(f"{os.path.basename(f)[:-4]:24} #{a[0]:02x}{a[1]:02x}{a[2]:02x} {h*360:5.0f}° {s*100:4.0f}% {v*100:6.0f}%  {fam}")
print('-'*72)
print("famílias de acento nas 33 cenas:")
for k,v in sorted(contagem.items(), key=lambda x:-x[1]): print(f"  {v:2}x  {k}")
