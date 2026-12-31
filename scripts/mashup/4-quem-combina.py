import numpy as np, librosa
NS='amanda boys baddest follia plastic1'.split(); BAR=240/130; sr=22050; C={};V={}
for n in NS:
    for k in 'vi':
        y,_=librosa.load(f'g/{n}-{k}.wav',sr=sr); o=int(.5*BAR*sr)
        if k=='i':
            on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=128); on-=on.mean(); t=np.arange(len(on))*128/sr; z=np.exp(-2j*np.pi*t*130/60)@on; print(n,'fase da batida (ms)',round(float((-np.angle(z)/(2*np.pi))*60/130*1000)),'dur',round(len(y)/sr,2))
        S=abs(librosa.stft(y,n_fft=8192,hop_length=1024))**2; c=librosa.feature.chroma_stft(S=S,sr=sr,n_fft=8192,norm=None,tuning=0)
        M=np.stack([c[:,int((o+i*BAR*sr)/1024):int((o+(i+1)*BAR*sr)/1024)].mean(1) for i in range(16)],1); C[n,k]=np.sqrt(M/(M.sum(0)+1e-9))
        if k=='v': r=np.array([np.sqrt((y[int(o+i*BAR*sr/2):int(o+(i+1)*BAR*sr/2)]**2).mean()) for i in range(32)]); print('  voz por meio compasso',' '.join(f'{x*100:.0f}' for x in r))

def z(M): M=M-M.mean(0); return M/(np.linalg.norm(M,axis=0)+1e-9)
Z={k:z(v) for k,v in C.items()}; R=[]
for n in NS: print('propria',n,round(float((Z[n,'v']*Z[n,'i']).sum(0).mean()),2))
for a in NS:
    for b in NS:
        if a==b: continue
        l=[]
        for s in range(-3,4):
            for oa in (0,4,8):
                for ob in (0,4,8):
                    q=(np.roll(Z[a,'v'][:,oa:oa+8],s,0)*Z[b,'i'][:,ob:ob+8]).sum(0); l.append((round(float(q.mean()),2),'voz',a,oa,'base',b,ob,'tom',s,'pior',round(float(q.min()),2)))
        l.sort(reverse=True); [print(*x) for x in l[:3]]
