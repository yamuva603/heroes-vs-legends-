"""Build per-character move sheets (PNG) and ability sheets (Markdown) from project.json + audit.json.
Usage: python3 make-character-sheets.py   (run audit-characters.py first)   -> docs/character-sheets/"""
import json,os,collections,numpy as np
from PIL import Image,ImageDraw
OUT='docs/character-sheets';P=json.load(open('project.json'));A=json.load(open(OUT+'/audit.json'))
ORDER=['idle','walk','back-walk','dash','backdash','crouch','jump','land','block','block-low','block-air','hit','knockdown','rise']
NEED={'lp':(4,'anticipation, extended contact, ease-back'),'lk':(4,'anticipation, extended contact, ease-back'),
 'hp':(5,'wind-up, contact, follow-through, recovery'),'hk':(5,'wind-up, contact, follow-through, recovery'),
 'crouch-hp':(4,'crouch, coil, rising contact, recover'),'crouch-hk':(5,'crouch, wind-up, floor contact, follow-through, rise'),
 'special':(4,'draw-back, release, follow-through, settle'),'throw':(3,'reach, grab, release')}
def need(move):
    if move in NEED:return NEED[move]
    if move.startswith('crouch'):return (4,'crouch, extended contact, follow-through, recover')
    if move.startswith('air'):return (3,'air stance, extended contact, return')
    return (3,'wind-up, contact, recovery')
def img(f,scale_zoom):
    im=Image.open(f['image'].replace('./','')).convert('RGBA')
    if 'crop' in f:x,y,w,h=f['crop'];im=im.crop((x,y,x+w,y+h))
    return im
def sheet(c):
    sc=c['scale'];atlas=any('crop' in f for an in c['animations'].values() for f in an['frames'])
    zoom=2.0 if atlas else 0.5
    ims={};dims=[0,0]
    for an in c['animations'].values():
        for f in an['frames']:
            im=img(f,zoom);dims=[max(dims[0],im.width),max(dims[1],im.height)]
    pad=8;cw=int((dims[0]+pad)*zoom)+(10 if atlas else 0);ch=int(dims[1]*zoom)+pad
    names=[n for n in ORDER if n in c['animations']]+[n for n in c['animations'] if n not in ORDER]
    cols=2;per=max(len(an['frames']) for an in c['animations'].values());bw=per*cw;bh=ch+18
    rows=(len(names)+cols-1)//cols;S=Image.new('RGBA',(cols*bw,rows*bh),(54,62,80,255));d=ImageDraw.Draw(S)
    for k,n in enumerate(names):
        an=c['animations'][n];mv=c['moves'].get(n);bx=(k%cols)*bw;by=(k//cols)*bh
        tot=sum(f['ticks'] for f in an['frames'])
        d.text((bx+4,by+2),f"{n}  {tot}t"+(f"  [{mv['startup']}/{mv['active']}/{mv['recovery']}] {mv.get('name','')}" if mv and 'startup' in mv else ''),fill=(255,230,120,255))
        age=0
        for i,f in enumerate(an['frames']):
            im=img(f,zoom);im=im.resize((int(im.width*zoom),int(im.height*zoom)),Image.NEAREST);ox=bx+i*cw;oy=by+18
            ax,ay=f['anchor'];axz,ayz=ax*zoom,ay*zoom
            S.alpha_composite(im,(ox,oy+int(ch-pad-dims[1]*zoom+0) if False else oy))
            d.line([(ox+axz,oy),(ox+axz,oy+ch)],fill=(80,255,120,170));d.line([(ox,oy+ayz),(ox+cw-2,oy+ayz)],fill=(255,90,90,170))
            for b in (f.get('hitboxes') or ([mv['box']] if mv and 'box' in mv and age<=mv.get('startup',0)<age+f['ticks'] and mv['box'].get('w',0)>3 else [])):
                x0=ox+axz+b['x']/sc*zoom;y0=oy+ayz+b['y']/sc*zoom;d.rectangle([x0,y0,x0+b['w']/sc*zoom,y0+b['h']/sc*zoom],outline=(255,60,60,255),width=2)
            for b in f.get('hurtboxes') or []:
                x0=ox+axz+b['x']/sc*zoom;y0=oy+ayz+b['y']/sc*zoom;d.rectangle([x0,y0,x0+b['w']/sc*zoom,y0+b['h']/sc*zoom],outline=(90,170,255,200))
            d.text((ox+3,oy+ch-12),f"{os.path.basename(f['image'])[:-4][:16]} x{f['ticks']}",fill=(200,255,200,255));age+=f['ticks']
    S.convert('RGB').save(f"{OUT}/{c['id']}-moves.png");return S.size
def palette(c):
    f=c['animations']['idle']['frames'][0];im=img(f,1).convert('RGBA');a=np.array(im);px=a[a[...,3]>128][:,:3]
    q=(px//32)*32+16;cnt=collections.Counter(map(tuple,q));return ['#%02x%02x%02x'%t for t,_ in cnt.most_common(6)]
os.makedirs(OUT,exist_ok=True);idx=[]
for c in P['characters']:
    size=sheet(c);r=A[c['id']];sc=c['scale'];cid=c['id']
    poses={p['move']:p for p in r['poses']};lines=[f"# {c['name']} ({cid}) - ability sheet\n",f"Move sheet: `{cid}-moves.png` (green = anchor, red line = ground, red box = hit box on the contact frame, blue = hurt box).\n"]
    med=r['medianStandingBodyH'];lines.append(f"- Render scale **{sc}**, standing body height **{med:.0f}px** in the sprite (about {med*sc:.0f} world px), art pipeline: {'atlas crops' if any('crop' in f for an in c['animations'].values() for f in an['frames']) else 'one PNG per pose'}." if med else f"- Render scale {sc}.")
    lines.append(f"- Palette (idle): {' '.join(palette(c))}")
    lines.append(f"- Frames measured: {r['frames']}; flagged items: {len(r['issues'])}.\n")
    lines+=["| Move | Name | S/A/R | Poses (distinct) | Needs | Status |","|---|---|---|---|---|---|"]
    for mname,mv in c['moves'].items():
        p=poses.get(mname)
        if not p:continue
        n,what=need(mname);gap=[]
        if p['frames']<n:gap.append(f"{n-p['frames']} more pose(s)")
        if p['startsAndEndsOnIdle']:gap.append('starts and ends on idle pose')
        reach=[i for i in r['issues'] if i[0]=='reach' and i[1]==mname]
        if reach:gap.append(reach[0][3])
        lines.append(f"| {mname} | {mv.get('name','')} | {mv.get('startup','-')}/{mv.get('active','-')}/{mv.get('recovery','-')} | {p['frames']} ({p['distinct']}) | {what} | {'OK' if not gap else '; '.join(gap)} |")
    other=[i for i in r['issues'] if i[0]!='reach' and not(i[0]=='cropped' and cid in('pulseforge','velastrike'))]
    if other:
        lines.append("\n**Other flags (review, many are intentional dynamic poses):**\n")
        for i in other[:20]:lines.append(f"- {i[0]}: `{i[1]}` frame {i[2]}: {i[3]}")
    open(f"{OUT}/{cid}.md",'w').write('\n'.join(lines)+'\n');idx.append((cid,c['name'],size,sum(1 for l in lines if l.startswith('|') and l.endswith('OK |')),sum(1 for l in lines if l.startswith('| ') and not l.startswith('| Move') and not l.endswith('OK |'))))
    print(cid.ljust(20),size,'moves OK:',idx[-1][3],'moves needing work:',idx[-1][4])
