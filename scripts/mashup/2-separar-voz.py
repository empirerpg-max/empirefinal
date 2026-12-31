import sys,json,time,numpy as np,soundfile as sf,onnxruntime as ort
from scipy.signal import get_window
N,H,DF,DT=7680,1024,3072,256; W=get_window('hann',N); CH=H*(DT-1); T=N//2; G=CH-2*T
o=ort.SessionOptions(); o.intra_op_num_threads=int(sys.argv[1]); S=ort.InferenceSession('dl/kim.onnx',o,providers=['CPUExecutionProvider']); IN=S.get_inputs()[0].name
def stft(x):
    x=np.pad(x,((0,0),(T,T)),mode='reflect'); q=np.stack([x[:,i*H:i*H+N]*W for i in range(DT)],2); return np.fft.rfft(q,axis=1)
def istft(Z):
    q=np.fft.irfft(Z,n=N,axis=1)*W[None,:,None]; y=np.zeros((2,CH+N)); w=np.zeros(CH+N)
    for i in range(DT): y[:,i*H:i*H+N]+=q[:,:,i]; w[i*H:i*H+N]+=W**2
    return (y/np.maximum(w,1e-8))[:,T:-T]
def voz(x):
    n=x.shape[1]; pad=G-n%G; m=np.pad(x,((0,0),(T,pad+T))); out=[]
    for i in range(0,n+pad,G):
        z=stft(m[:,i:i+CH]); a=np.zeros((1,4,DF,DT),np.float32); z=z[:,:DF]; a[0,0::2]=z.real; a[0,1::2]=z.imag; a[:,:,:3]=0
        r=S.run(None,{IN:a})[0][0]; Z=np.zeros((2,N//2+1,DT),complex); Z[:,:DF]=r[0::2]+1j*r[1::2]; out.append(istft(Z)[:,T:-T])
    return np.concatenate(out,1)[:,:n]*1.009
for a in sys.argv[2:]:
    n,seg,dur=a.split(':'); t0=time.time(); i=sf.info(f'wav/{n}.wav'); s=max(0,int(float(seg)*44100)); x,_=sf.read(f'wav/{n}.wav',start=s,frames=int(float(dur)*44100)); x=x.T
    v=voz(x); sf.write(f'st/{n}-v.wav',v.T,44100,subtype='FLOAT'); sf.write(f'st/{n}-i.wav',(x-v).T,44100,subtype='FLOAT'); print(n,round(time.time()-t0,1),'s', 'voz',round(20*np.log10(v.std()+1e-9),1),'inst',round(20*np.log10((x-v).std()),1),flush=True)
