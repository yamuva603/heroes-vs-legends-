"""Measure every fighter's frames: baseline, body anchor, size drift, edge clipping, and visible reach vs hit box.
Usage: python3 audit-characters.py [out_dir]   -> out_dir/audit.json (default docs/character-sheets)"""
import json,os,sys,numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT=sys.argv[1] if len(sys.argv)>1 else 'docs/character-sheets';os.makedirs(OUT,exist_ok=True)
P=json.load(open('project.json'));cache={}
def load(f):
    path=f['image'].replace('./','');key=(path,tuple(f.get('crop',())))
    if key not in cache:
        im=Image.open(path).convert('RGBA')
        if 'crop' in f:x,y,w,h=f['crop'];im=im.crop((x,y,x+w,y+h))
        a=np.array(im)[...,3]>128;ys,xs=np.where(a)
        if not len(xs):cache[key]=None
        else:
            k=11 if min(a.shape)>120 else 3;body=ndi.binary_opening(a,structure=np.ones((k,k)))
            if not body.any():body=a
            by,bx=np.where(body)
            cache[key]=dict(size=im.size,bbox=(int(xs.min()),int(ys.min()),int(xs.max())+1,int(ys.max())+1),bodyTop=int(by.min()),bodyBottom=int(by.max())+1,bodyCx=float(bx.mean()),
                            edge=[e for e,t in (('left',xs.min()==0),('right',xs.max()==im.size[0]-1),('top',ys.min()==0)) if t])
    return cache[key]
GROUND_SKIP=('jump','air','fall','launch','knock','down','rise','land','dive','falling','flight','ascension','wingspear','stomp','recovery-roll','boost')
def frame_at(clip,age):
    t=0
    for f in clip['frames']:
        t+=f['ticks']
        if age<t:return f
    return clip['frames'][-1]
report={}
for c in P['characters']:
    sc=c['scale'];rows=[];std=[]
    for name,clip in c['animations'].items():
        grounded=not any(s in name for s in GROUND_SKIP)
        for i,f in enumerate(clip['frames']):
            m=load(f)
            if not m:continue
            ax,ay=f['anchor'];d=dict(anim=name,i=i,image=os.path.basename(f['image']),ticks=f['ticks'],edge=m['edge'],
                dy=m['bbox'][3]-ay,dx=round(m['bodyCx']-ax,1),bodyH=m['bodyBottom']-m['bodyTop'],reachR=round((m['bbox'][2]-ax)*sc),grounded=grounded)
            rows.append(d)
            if name in('idle','walk','back-walk','block','ready') :std.append(d['bodyH'])
    med=float(np.median(std)) if std else None
    issues=[]
    for d in rows:
        if d['grounded'] and abs(d['dy'])>2 and c['id'] not in('pulseforge','velastrike'):issues.append(('baseline',d['anim'],d['i'],f"lowest pixel {d['dy']:+d}px from the ground line"))
        if d['grounded'] and abs(d['dx'])>16 and c['id'] not in('pulseforge','velastrike'):issues.append(('anchor',d['anim'],d['i'],f"body center {d['dx']:+.0f}px from anchor"))
        if d['edge']:issues.append(('cropped',d['anim'],d['i'],'art touches '+'/'.join(d['edge'])+' of its canvas'))
        if med and d['grounded'] and d['anim'] in('idle','walk','back-walk','block','guard') and abs(d['bodyH']/med-1)>.10:issues.append(('scale',d['anim'],d['i'],f"standing body height {d['bodyH']} vs median {med:.0f} ({(d['bodyH']/med-1)*100:+.0f}%)"))
    # adjacent-frame pops inside one animation
    for name,clip in c['animations'].items():
        fr=[r for r in rows if r['anim']==name]
        for a,b in zip(fr,fr[1:]):
            if a['grounded'] and abs(b['bodyH']/max(a['bodyH'],1)-1)>.22 and not name.startswith('crouch'):issues.append(('pop',name,b['i'],f"body height jumps {a['bodyH']}->{b['bodyH']} between frames"))
    # visible reach vs hit box at the active frame
    for mname,mv in c['moves'].items():
        clip=c['animations'].get(mname)
        if not clip or 'box' not in mv or mv.get('noContact') or mv.get('projectile'):continue
        f=frame_at(clip,mv['startup']);m=load(f)
        if not m or 'hitboxes' in f:continue
        right=mv['box']['x']+mv['box']['w'];vis=(m['bbox'][2]-f['anchor'][0])*sc
        if mv['box']['w']>3 and abs(vis-right)>28:issues.append(('reach',mname,0,f"drawn reach {vis:.0f}px vs hit box edge {right:.0f}px ({vis-right:+.0f})"))
    poses=[]
    for mname,mv in c['moves'].items():
        clip=c['animations'].get(mname)
        if not clip:continue
        imgs=[os.path.basename(f['image']) for f in clip['frames']];idle={os.path.basename(f['image']) for f in c['animations']['idle']['frames']}
        stuck=imgs[0] in idle and imgs[-1] in idle
        poses.append(dict(move=mname,name=mv.get('name',mname),frames=len(imgs),distinct=len(set(imgs)),startsAndEndsOnIdle=stuck,total=sum(f['ticks'] for f in clip['frames']),moveTicks=mv['startup']+mv['active']+mv['recovery']))
    report[c['id']]=dict(scale=sc,medianStandingBodyH=med,frames=len(rows),issues=issues,poses=poses,rows=rows)
json.dump(report,open(os.path.join(OUT,'audit.json'),'w'))
for cid,r in report.items():
    kinds={};[kinds.__setitem__(i[0],kinds.get(i[0],0)+1) for i in r['issues']]
    weak=[p['move'] for p in r['poses'] if p['frames']<=3 and p['startsAndEndsOnIdle']]
    print(f"{cid:20} frames {r['frames']:3}  issues {kinds}  moves with <=3 poses that start+end on idle: {len(weak)}/{len(r['poses'])}")
