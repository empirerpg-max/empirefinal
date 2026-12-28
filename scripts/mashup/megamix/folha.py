import json,subprocess as sp,sys,numpy as np,cv2
from concurrent.futures import ThreadPoolExecutor
D='/home/user/empirefinal/video/public/filme/mm/'; M=[m for f in 'AB' for m in json.load(open(f'mm/m{f}.json'))['marcas']]
K={}
for m in M:
    k=f"{m['voz']}-{round(m['fonte']-.3,2):.2f}"; v='V' if not m.get('soBase') and not m.get('resposta') else 'r' if m.get('resposta') else 'b'; K.setdefault(k,[0,''])
    K[k][0]=max(K[k][0],m['dura']*m['vel']); K[k][1]+=v
def f(k):
    d=K[k][0]; b=sp.run(['ffmpeg','-nostdin','-v','error','-threads','1','-i',D+k+'.mp4','-an','-vf','fps=6,scale=176:99','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=sp.PIPE).stdout; v=np.frombuffer(b,np.uint8).reshape(-1,99,176,3); r=[v[min(len(v)-1,int((.3+d*t)*6))] for t in np.linspace(.03,.97,9)]; q=np.vstack([np.hstack(r),np.zeros((14,1584,3),np.uint8)]); cv2.putText(q,f'{k} {K[k][1]} {d:.1f}s',(2,110),cv2.FONT_HERSHEY_SIMPLEX,.4,(255,255,255),1,cv2.LINE_AA); return q
import os
N=sorted(k for k in K if os.path.exists(D+k+'.mp4')); print('falta',[k for k in K if k not in N])
with ThreadPoolExecutor(3) as e: R=list(e.map(f,N))
for i in range(0,len(R),16): cv2.imwrite(f'mm/folha{i//16}.jpg',np.vstack(R[i:i+16]),[cv2.IMWRITE_JPEG_QUALITY,82])
print(len(R),len(K))
