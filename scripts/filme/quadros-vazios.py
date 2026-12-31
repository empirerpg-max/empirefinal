"""Quadros vazios, lisos ou congelados, e piscadas de um quadro. quadros-vazios.py video"""
import subprocess as sp,sys,numpy as np
b=sp.run(['ffmpeg','-nostdin','-v','error','-i',sys.argv[1],'-an','-vf','scale=96:54','-f','rawvideo','-pix_fmt','gray','-'],stdout=sp.PIPE).stdout; v=np.frombuffer(b,np.uint8).reshape(-1,54,96).astype(np.float32); print('quadros',len(v))
def faixas(m):
    r=[];i=0
    while i<len(m):
        if m[i]:
            j=i
            while j<len(m) and m[j]: j+=1
            r.append((i,j-i));i=j
        else:i+=1
    return r
print('lisos',[x for x in faixas(v.std((1,2))<5) if x[1]>3]); print('escuros',[x for x in faixas(np.percentile(v.reshape(len(v),-1),95,axis=1)<45) if x[1]>12])
d=np.abs(np.diff(v,axis=0)).mean((1,2)); print('parados',[x for x in faixas(d<.12) if x[1]>12]); d2=np.abs(v[2:]-v[:-2]).mean((1,2)); print('piscadas',[i+1 for i in range(len(d2)) if min(d[i],d[i+1])>25 and d2[i]<8])
c=[i+1 for i in range(len(d)) if d[i]>18]; print('cortes',len(c),'colados (<4 quadros)',[c[i] for i in range(1,len(c)) if c[i]-c[i-1]<4][:40])
