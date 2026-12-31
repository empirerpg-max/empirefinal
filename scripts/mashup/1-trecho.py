"""Grade de tempo e escolha do trecho. O refrão é o trecho de 16 compassos mais cheio."""
import numpy as np, librosa, soundfile as sf
BPM=dict(amanda=128,boys=132,abaddon=126,follia=130,plastic1=130,baddest=130,relic=135,**{'ted-oliver':135},stamp=120.62,only=134,eva=126,bimbo=127.06)
def grade(n):
    y,sr=librosa.load(f'wav/{n}.wav',sr=22050); H=256
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=H); on-=on.mean(); t=np.arange(len(on))*H/sr
    g=np.arange(BPM[n]-.4,BPM[n]+.4,.002); F=lambda b,m: np.exp(-2j*np.pi*np.outer(np.atleast_1d(b)*m/60,t))@on
    b=float(g[(abs(F(g,1))+.8*abs(F(g,2))).argmax()]); p=60/b
    f0=min(np.arange(0,p,p/64),key=lambda x:-sum(np.interp(np.arange(x,t[-1],p),t,on)))
    B=np.arange(f0,t[-1]-p,p)
    # primeiro tempo: onde a harmonia muda e o grave entra
    S=abs(librosa.stft(y,n_fft=4096,hop_length=H)); fr=librosa.fft_frequencies(sr=sr,n_fft=4096)
    C=librosa.feature.chroma_stft(S=S**2,sr=sr,n_fft=4096); cb=np.stack([C[:,int(x*sr/H):max(int(x*sr/H)+1,int((x+p)*sr/H))].mean(1) for x in B],1); cb/=np.linalg.norm(cb,axis=0)+1e-9
    mud=np.r_[0,1-(cb[:,1:]*cb[:,:-1]).sum(0)]; fase=max(range(4),key=lambda k:mud[k::4].mean())
    rms=np.array([np.sqrt((y[int(x*sr):int((x+p)*sr)]**2).mean()) for x in B])
    return b,B,fase,rms,[round(float(mud[k::4].mean()),3) for k in range(4)]
if __name__=='__main__':
    import sys,json
    n=sys.argv[1]; b,B,k,r,m=grade(n); bars=B[k::4]; e=np.array([r[k+4*i:k+4*i+4].mean() for i in range(len(bars)-1)])
    L=16; s=[e[i:i+L].mean()+(.0) for i in range(4,len(e)-L-2)]; i=4+int(np.argmax(s))
    d=dict(bpm=b,barra0=float(bars[0]),i=i,fase=k,mud=m,seg=float(bars[i])); json.dump(d,open(f'st/{n}.json','w')); print(n,d,'|',' '.join(f'{x*100:.0f}' for x in e))
