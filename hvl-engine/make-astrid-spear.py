"""Draw Astrid's thrown spear (original art): blue shaft, gold bands, steel leaf blade, glow and trail.
The engine draws projectiles additively, so colors are bright. 3 shimmer frames -> assets/astrid/spear-projectile{,-b,-c}.png"""
import os,sys
from PIL import Image,ImageDraw,ImageFilter
d=sys.argv[1] if len(sys.argv)>1 else 'assets/astrid';W,H=224,48;CY=24
def frame(k):
    glow=Image.new('RGBA',(W,H),(0,0,0,0));g=ImageDraw.Draw(glow)
    g.ellipse([140,CY-17,222,CY+17],fill=(110,205,255,[70,105,85][k]))
    g.rectangle([30,CY-5,150,CY+5],fill=(90,150,255,[40,60,50][k]))
    glow=glow.filter(ImageFilter.GaussianBlur(4))
    im=Image.new('RGBA',(W,H),(0,0,0,0));p=ImageDraw.Draw(im)
    for i,(ln,al) in enumerate([(34+k*6,70),(24+k*4,110),(16+k*3,150)]):          # motion streaks behind the butt
        y=CY-7+i*7;p.rectangle([16-ln,y,14,y],fill=(150,215,255,al))
    p.rectangle([24,CY-3,152,CY+2],fill=(77,125,255,255));p.rectangle([24,CY-3,152,CY-3],fill=(150,185,255,255));p.rectangle([24,CY+2,152,CY+2],fill=(44,79,208,255))
    for bx in (44,94):                                                                  # gold bands
        p.rectangle([bx,CY-6,bx+5,CY+5],fill=(255,215,94,255));p.rectangle([bx,CY-6,bx+5,CY-5],fill=(255,242,166,255));p.rectangle([bx,CY+4,bx+5,CY+5],fill=(201,154,42,255))
    p.polygon([(14,CY),(25,CY-6),(25,CY+5)],fill=(255,215,94,255))                      # butt cap
    p.rectangle([150,CY-9,160,CY+8],fill=(255,215,94,255));p.rectangle([150,CY-9,160,CY-8],fill=(255,242,166,255));p.rectangle([150,CY+7,160,CY+8],fill=(201,154,42,255))  # collar
    blade=[(160,CY-4),(171,CY-12),(188,CY-10),(210,CY),(188,CY+10),(171,CY+12),(160,CY+4)]
    p.polygon(blade,fill=(223,240,255,255),outline=(112,190,245,255))
    p.polygon([(160,CY+1),(171,CY+12),(188,CY+10),(210,CY),(162,CY+1)],fill=(158,199,255,255))  # shaded lower half
    p.line([(162,CY),(206,CY)],fill=(255,255,255,255),width=1)                         # center ridge
    out=Image.new('RGBA',(W,H),(0,0,0,0));out.alpha_composite(glow);out.alpha_composite(im);return out
for k,name in enumerate(['spear-projectile','spear-projectile-b','spear-projectile-c']):
    frame(k).save(os.path.join(d,name+'.png'))
print('spear frames written (anchor [112,24], tip at x=210)')
