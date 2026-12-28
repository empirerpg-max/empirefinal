"""Quadros lisos (até 3 seguidos) cercados de imagem: flash do clipe ou falha de montagem."""
import subprocess as sp,sys,numpy as np
b=sp.run(['ffmpeg','-nostdin','-v','error','-i',sys.argv[1],'-an','-vf','scale=64:36','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE).stdout; v=np.frombuffer(b,np.uint8).reshape(-1,36,64,3).astype(np.float32); s=v.reshape(len(v),-1,3).std(1).max(1)
i=0
while i<len(s):
    if s[i]<7:
        j=i
        while j<len(s) and s[j]<7: j+=1
        print(i,j-i,'cor',v[i].mean((0,1)).round().astype(int).tolist(),'vizinhos',[int(s[max(i-1,0)]),int(s[min(j,len(s)-1)])]); i=j
    else: i+=1
