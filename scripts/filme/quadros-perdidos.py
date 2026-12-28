"""Quadros em que o render perdeu o clipe: compara o miolo do filme com a montagem. quadros-perdidos.py filme montagem inicio"""
import subprocess as sp,sys,numpy as np
def ler(a,x=''):
    b=sp.run(['ffmpeg','-nostdin','-v','error','-i',a,'-an','-vf',x+'scale=64:36','-f','rawvideo','-pix_fmt','gray','-'],stdout=sp.PIPE).stdout; return np.frombuffer(b,np.uint8).reshape(-1,36,64).astype(np.float32)[:,10:24,8:56]
i=int(sys.argv[3]); m=ler(sys.argv[2]); f=ler(sys.argv[1],f"select='between(n,{i-2},{i+len(m)+2})',setpts=N/30/TB,")
def r(a,b): a=a-a.mean(); b=b-b.mean(); return float((a*b).sum()/(np.sqrt((a*a).sum()*(b*b).sum())+1e-3))
for d in (0,):
    c=np.array([r(f[k+2+d],m[k]) for k in range(2,min(len(m),len(f)-4))]); print('desvio',d,'mediana',round(float(np.median(c)),3),'ruins',[(int(k+2+i),round(float(c[k]),2)) for k in np.where(c<.6)[0] if m[k+2].std()>4], len(np.where(c<.6)[0]))
