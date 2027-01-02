// Mirror matches: when both sides field the same fighter, Player 2 is drawn in
// an alternate colour scheme. Clothes, glows and gear turn to another hue;
// skin tones, blacks, whites and greys keep theirs. The art files are never
// touched: each frame is recoloured once into a cached canvas.
import {toHsl,toRgb} from './audience-looks.mjs';

export const MIRROR_HUE_SHIFT=150;

// Skin sits in the warm orange band; keep it (and anything close to grey).
export const isSkin=(h,s,l)=>h>=8&&h<=48&&s<.72&&l>.12&&l<.9;

export function mirrorPixel(r,g,b,shift=MIRROR_HUE_SHIFT){
    const [h,s,l]=toHsl(r,g,b);
    if(s<.16||isSkin(h,s,l))return [r,g,b];
    return toRgb((h+shift)%360,s,l);
}

const recoloured=new WeakMap();
export function mirrorTexture(image){
    if(!image)return image;
    let canvas=recoloured.get(image);
    if(canvas)return canvas;
    const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
    canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);
    try{
        const data=c.getImageData(0,0,w,h),px=data.data;
        for(let i=0;i<px.length;i+=4){
            if(!px[i+3])continue;
            const [r,g,b]=mirrorPixel(px[i],px[i+1],px[i+2]);
            px[i]=r;px[i+1]=g;px[i+2]=b;
        }
        c.putImageData(data,0,0);
    }catch{return image;}
    // A canvas that is read back is slow to draw from every frame.
    const kept=document.createElement('canvas');kept.width=w;kept.height=h;kept.getContext('2d').drawImage(canvas,0,0);canvas=kept;
    // sprite() reads naturalWidth when a frame has no crop.
    canvas.naturalWidth=w;canvas.naturalHeight=h;
    recoloured.set(image,canvas);
    return canvas;
}

// A cache lookup that hands back recoloured frames.
const wrapped=new WeakMap();
export function mirrorCache(cache){
    let lookup=wrapped.get(cache);
    if(!lookup){lookup=url=>mirrorTexture(cache(url));lookup.mirror=true;wrapped.set(cache,lookup);}
    return lookup;
}

const baseId=spec=>spec?.alterOf??spec?.id;
// Is this Player 2 actor the same character Player 1 is fielding?
export function isMirror(state,side,actor){
    if(side!==1)return false;
    const ids=state.teams?.[0]?.rosterIds??[baseId(state.fighters[0]?.spec)];
    return ids.includes(baseId(actor.spec));
}
