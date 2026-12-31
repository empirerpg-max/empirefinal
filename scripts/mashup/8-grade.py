"""Quanto cada música está fora da grade: a batida medida no som contra a que o casamento supôs. Rodar na pasta do mashup; os números vão para ajuste.json.
Nitidez perto de 1 = a música não tem pulso firme (balada): não serve nem de base nem de voz no mashup."""
import json,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt
from concurrent.futures import ThreadPoolExecutor
def um(a):
    pasta,n,bpm,nb=a; d=json.load(open(f'{pasta}/{n}.json')); y,sr=sf.read(f'{pasta}/{n}-i.wav'); y=y.mean(1); bt=60/bpm; r=[]; h=64
    e=0
    for fr in ([40,150],[1500,9000]):
        x=sosfilt(butter(2,fr,'band',fs=sr,output='sos'),y); q=np.sqrt((x[:len(x)//h*h].reshape(-1,h)**2).mean(1)); o=np.maximum(0,q[4:]-q[:-4]); e=e+o/(o.std()+1e-9)
    t=(np.arange(len(e))+2)*h/sr; e=np.convolve(e,np.ones(7)/7,'same')
    for c in range(0,nb,4):
        s=d['antes']+c*4*bt
        if s+16*bt>t[-1]: break
        ds=np.arange(-.12,.121,.004); v=[]
        for D in ds: b=s+D+np.arange(0,16)*bt; v.append(np.interp(b,t,e).sum()+.6*np.interp(b+bt/2,t,e).sum())
        i=int(np.argmax(v)); r.append(f'{ds[i]*1000:+.0f}({max(v)/np.mean(v):.1f})')
    return f'{pasta} {n:26s} comp {d.get("razao"):.3f} '+' '.join(r)
L=[('sB',n,112,16) for n in 'capital kids lions endera hotlens haunting simulacra phantom boys'.split()]+[('sB',n,130,16) for n in 'hayley larme emma-babylon hyun stamp dealwith eva-bahia amanda dagny-bad-advice hyun-ducati ted-oliver'.split()]+[('s120',n,120,16) for n in 'hyun follia hayley club'.split()]
with ThreadPoolExecutor(3) as p:
    for r in p.map(um,L): print(r,flush=True)
