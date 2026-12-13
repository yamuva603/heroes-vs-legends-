"""Re-cut Astrid from the two source sheets with ONE uniform scale.

The old cutter (cut-astrid-sheets.cjs) fit every frame to a 272x226 box on its own, so her body
ranged from 0.68x to 1.35x between poses. This keeps a single scale, anchors each frame on the body
mass (not the spear), and puts her feet on the ground line.
Usage: python3 cut-astrid-uniform.py SHEET1.png SHEET2.png [out_dir]   (needs Pillow, numpy, scipy)
"""
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as ndi
SCALE=0.68; W,H=304,256; AX,GROUND=int(os.environ.get("AX",120)),236
S1=['air-heavy','air-jab','air-knee','air-kick','ready','recoil','down','rise','guard','grab','thrust','wide']
S2=['ready-alt','walk','crouch','jump','guard-low','thrust-low','uppercut','sweep','low-jab','uppercut-air','knee','down-low']
def cut(sheet,names,out):
    a=np.array(Image.open(sheet).convert('RGBA')).astype(np.float32);h,w=a.shape[:2];cw,ch=w//4,h//3
    r,g,b=a[...,0],a[...,1],a[...,2]
    a[...,3]=np.where((r>145)&(b>145)&(g<125)&(r+b>370),0,a[...,3])          # magenta key halo
    solid_all=a[...,3]>128
    glab,gk=ndi.label(solid_all,structure=np.ones((3,3)))              # whole-sheet pieces: spears may cross cell edges
    idx=np.arange(1,gk+1);areas=ndi.sum(solid_all,glab,idx);cms=ndi.center_of_mass(solid_all,glab,idx)
    owner={}
    for k,(cy,cx) in zip(idx,cms):
        if areas[k-1]>=400:owner.setdefault((min(2,int(cy//ch)),min(3,int(cx//cw))),[]).append((areas[k-1],k))
    for i,n in enumerate(names):
        comps=sorted(owner.get((i//4,i%4),[]),reverse=True);main=comps[0][0]
        use=[k for ar,k in comps if ar>=0.01*main]
        keepfull=np.isin(glab,use);ys,xs=np.where(keepfull);y0,x0=max(0,ys.min()),max(0,xs.min())
        cell=a[y0:ys.max()+1,x0:xs.max()+1].copy();keep=keepfull[y0:ys.max()+1,x0:xs.max()+1]
        cell[...,3]=np.where(keep,255,0)
        body=ndi.binary_opening(keep,structure=np.ones((11,11)))              # drops thin spear shaft / braid tips
        if not body.any():body=keep
        ys,xs=np.where(body);cx,by=xs.mean(),ys.max()+1
        ys,xs=np.where(keep);x1,x2,y1,y2=xs.min(),xs.max()+1,ys.min(),ys.max()+1
        crop=cell[y1:y2,x1:x2].copy();pm=crop.copy();pm[...,:3]*=pm[...,3:4]/255
        nw,nh=max(1,round((x2-x1)*SCALE)),max(1,round((y2-y1)*SCALE))
        im=Image.fromarray(pm.astype(np.uint8),'RGBA').resize((nw,nh),Image.LANCZOS);s=np.array(im).astype(np.float32)
        al=s[...,3:4];rgb=np.where(al>0,s[...,:3]*255/np.maximum(al,1),0).clip(0,255);al=np.where(al>=128,255,0)
        tile=np.concatenate([rgb,al],axis=2).astype(np.uint8)
        ox,oy=round(AX+(x1-cx)*SCALE),round(GROUND+(y1-by)*SCALE)
        canvas=np.zeros((H,W,4),np.uint8);clip=[]
        for yy in range(nh):
            for_y=oy+yy
            if 0<=for_y<H:
                xa,xb=max(0,ox),min(W,ox+nw)
                if xb>xa:canvas[for_y,xa:xb]=tile[yy,xa-ox:xb-ox]
        if ox<0 or oy<0 or ox+nw>W or oy+nh>H:clip.append('CLIPPED')
        Image.fromarray(canvas,'RGBA').save(os.path.join(out,n+'.png'));print(n.ljust(13),(nw,nh),'at',(ox,oy),*clip)
if __name__=='__main__':
    out=sys.argv[3] if len(sys.argv)>3 else 'assets/astrid';os.makedirs(out,exist_ok=True)
    cut(sys.argv[1],S1,out);cut(sys.argv[2],S2,out)
