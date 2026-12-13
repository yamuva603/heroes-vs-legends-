"""Lossless baseline fix: move each grounded frame image down so its lowest opaque pixel sits on the ground line (row 236).
Only integer translations; no resampling. Skips images also used by airborne/reaction clips. Usage: python3 align-baselines.py CHARACTER_ID..."""
import json,os,sys,numpy as np
from PIL import Image
GROUND=236;SKIP=('jump','air','fall','launch','knock','down','dive','falling','flight','ascension','wingspear','stomp','boost','reaction','hit')
P=json.load(open('project.json'))
for cid in sys.argv[1:]:
    c=[x for x in P['characters'] if x['id']==cid][0];use={}
    for n,an in c['animations'].items():
        for f in an['frames']:use.setdefault(f['image'],[]).append(not any(s in n for s in SKIP))
    moved=skipped=0
    for path,flags in use.items():
        if not all(flags):skipped+=1;continue
        im=Image.open(path).convert('RGBA');a=np.array(im);ys=np.where((a[...,3]>128).any(axis=1))[0];bottom=int(ys.max())+1;d=GROUND-bottom
        if d<=0 or d>8 or bottom+d>im.height:continue
        out=np.zeros_like(a);out[d:]=a[:im.height-d];Image.fromarray(out,'RGBA').save(path);moved+=1;print(f"  {cid}: {os.path.basename(path)} +{d}px")
    print(cid,'moved',moved,'skipped (shared with airborne clips)',skipped)
