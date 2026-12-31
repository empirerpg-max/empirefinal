import numpy as np,soundfile as sf,pyloudnorm as pl
from scipy.signal import butter,sosfilt,sosfiltfilt
SR=44100;BAR=240/130;b=lambda x:int(round(x*BAR*SR)); M=pl.Meter(SR); rng=np.random.default_rng(7)
L=b(27.5); out=np.zeros((L,2)); vox=np.zeros((L,2))
def pega(n,k,ini,q,alvo,pre=0.):
    x,_=sf.read(f'p/{n}-{k}.wav'); s=b(.5+ini-pre); y=x[s:s+b(q+pre)].copy(); return y*10**((alvo-M.integrated_loudness(y))/20)
def fade(y,a,z): 
    a=int(a*SR);z=int(z*SR); y=y.copy(); y[:a]*=np.linspace(0,1,a)[:,None]**.5; y[-z:]*=np.linspace(1,0,z)[:,None]**.5; return y
def poe(t,y,dst): i=b(t); n=min(len(y),L-i); dst[i:i+n]+=y[:n]
def lp(y,f): return sosfilt(butter(2,f,fs=SR,output='sos'),y,axis=0)
def varre(y,f0,f1):
    """Filtro que abre ou fecha: mistura de versões, sem estalo."""
    fs=np.geomspace(f0,f1,7); vs=[lp(y,min(f,20000)) for f in fs]; p=np.linspace(0,6,len(y)); o=np.zeros_like(y)
    for i,v in enumerate(vs): o+=v*np.clip(1-abs(p-i),0,1)[:,None]
    return o
# Entrada: a base da Amanda abafada, abrindo em dois compassos.
poe(0,fade(varre(pega('amanda','i',6,2,-17),250,9000),.02,.004),out)
S=[('amanda',0,'follia',0),('follia',0,'baddest',8),('boys',0,'amanda',8)]
for k,(ba,bi,vo,vi) in enumerate(S):
    t=2+8*k; y=pega(ba,'i',bi,8,-15); fim=b(7.5); y[fim:]=varre(y[fim:],20000,300); poe(t,fade(y,.003,.012),out)
    v=pega(vo,'v',vi,8,-14.5); v=sosfiltfilt(butter(2,110,'high',fs=SR,output='sos'),v,axis=0); poe(t,fade(v,.03,.12),vox)
# Eco no fim de cada voz, na batida, para a troca não cortar a palavra.
for k in range(3):
    e=b(10+8*k); cauda=vox[e-b(.25):e].copy()
    for j in range(1,4): poe(10+8*k+(j-1)*.25,fade(lp(cauda,4500/j),.004,.02)*.42**j,vox)
# A voz abre espaço: a base baixa um pouco nos médios quando ela canta.
env=np.abs(vox).max(1); env=sosfilt(butter(1,4,fs=SR,output='sos'),env); g=np.clip(env/.12,0,1)[:,None]
med=sosfiltfilt(butter(1,[350,3800],'band',fs=SR,output='sos'),out,axis=0); out-=med*g*.34
# Troca: subida de ruído, um tempo de vazio e a pancada no primeiro tempo.
for t in (2,10,18,26):
    n=b(1); r=rng.normal(0,1,(n,2)); r=sosfilt(butter(2,1800,'high',fs=SR,output='sos'),r,axis=0)*(np.linspace(0,1,n)[:,None]**3)*.05; poe(t-1,r,out)
    n=int(.9*SR); x=np.arange(n)/SR; p=np.sin(2*np.pi*(44*x+46*(1-np.exp(-x*20))/20))*np.exp(-x*4.6)*.42; c=sosfilt(butter(2,5000,'high',fs=SR,output='sos'),rng.normal(0,1,(n,2)),axis=0)*np.exp(-x*5)[:,None]*.06; poe(t,p[:,None]+c,out)
z=pega('boys','i',8,1,-17); poe(26,fade(lp(z,1800),.003,1.6),out)
m=out+vox; m*=10**((-13.5-M.integrated_loudness(m))/20)
# Limite macio com antecipação.
pk=np.abs(m).max(1); w=int(.004*SR); from_=np.lib.stride_tricks.sliding_window_view(np.r_[pk,np.zeros(2*w)],2*w+1).max(1); gn=np.minimum(1,.86/np.maximum(from_,1e-9)); gn=sosfiltfilt(butter(1,30,fs=SR,output='sos'),gn); m=np.clip(m*gn[:,None],-.89,.89)
m=fade(m,.01,.8); sf.write('mashup.wav',m,SR); print('LUFS',round(M.integrated_loudness(m),1),'pico',round(20*np.log10(np.abs(m).max()),2),'s',round(L/SR,1),'reducao max dB',round(20*np.log10(gn.min()),1))
for k in range(3): a,z_=b(2+8*k),b(10+8*k); print(S[k],'voz',round(M.integrated_loudness(vox[a:z_]),1),'base',round(M.integrated_loudness(out[a:z_]),1))
