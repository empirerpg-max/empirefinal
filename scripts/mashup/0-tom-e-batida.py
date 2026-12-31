import sys,librosa,numpy as np,json
from concurrent.futures import ProcessPoolExecutor
import glob,os
MA=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]);MI=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
N='C C# D Eb E F F# G Ab A Bb B'.split()
CAM={('C',1):'8B',('G',1):'9B',('D',1):'10B',('A',1):'11B',('E',1):'12B',('B',1):'1B',('F#',1):'2B',('C#',1):'3B',('Ab',1):'4B',('Eb',1):'5B',('Bb',1):'6B',('F',1):'7B',('A',0):'8A',('E',0):'9A',('B',0):'10A',('F#',0):'11A',('C#',0):'12A',('Ab',0):'1A',('Eb',0):'2A',('Bb',0):'3A',('F',0):'4A',('C',0):'5A',('G',0):'6A',('D',0):'7A'}
def f(p):
    d=librosa.get_duration(path=p); y,sr=librosa.load(p,sr=22050,offset=d*.33,duration=70); h,pe=librosa.effects.hpss(y)
    H=256; on=librosa.onset.onset_strength(y=pe,sr=sr,hop_length=H); on=on-on.mean(); t=np.arange(len(on))*H/sr
    g=np.arange(75,160,.05); F=lambda b,m: abs(np.exp(-2j*np.pi*np.outer(np.atleast_1d(b)*m/60,t))@on)
    n1=sum(w*F(g,m) for m,w in ((1,1),(2,.8),(4,.5))); fino=g[n1.argmax()]; g2=np.arange(fino-.1,fino+.1,.005); fino=float(g2[(F(g2,1)+F(g2,2)*.8+F(g2,4)*.5).argmax()])
    erro=float(n1.max()/np.median(n1))
    c=librosa.feature.chroma_stft(y=h,sr=sr,n_fft=8192).mean(1); r=[]
    for k in range(12):
        r+= [(np.corrcoef(np.roll(MA,k),c)[0,1],N[k],1),(np.corrcoef(np.roll(MI,k),c)[0,1],N[k],0)]
    r.sort(reverse=True); t=r[0]
    return os.path.basename(p)[:-4],round(fino,2),round(erro,3),t[1]+('' if t[2] else 'm'),CAM[(t[1],t[2])],round(t[0],2),r[1][1]+('' if r[1][2] else 'm'),round(len(y)/sr)
if __name__=='__main__':
    with ProcessPoolExecutor(3) as e: R=sorted(e.map(f,glob.glob('wav/*.wav')),key=lambda r:r[1])
    json.dump(R,open('an.json','w'));[print(*r) for r in R]
