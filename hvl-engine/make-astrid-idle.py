"""Build Astrid's breathing idle frames from ready-alt.png (feet and anchor fixed; chest/head rise 1-2px)."""
import numpy as np,os,sys
from PIL import Image
d=sys.argv[1] if len(sys.argv)>1 else 'assets/astrid'
src=np.array(Image.open(os.path.join(d,'ready-alt.png')).convert('RGBA'));H,W=src.shape[:2]
ys=np.where(src[...,3]>0)[0];top,bottom=ys.min(),ys.max()+1;hip=top+0.5*(bottom-top)
def frame(amp):
    out=np.zeros_like(src)
    for y in range(H):
        t=min(1.0,max(0.0,(hip-y)/(hip-top)));t=t*t*(3-2*t);sy=y+int(round(amp*t))
        if 0<=sy<H:out[y]=src[sy]
    return out
for name,amp in (('idle-b',1),('idle-c',2),('idle-d',1)):
    Image.fromarray(frame(amp),'RGBA').save(os.path.join(d,name+'.png'));print(name,'amp',amp)
