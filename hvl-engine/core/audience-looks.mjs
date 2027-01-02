// Outfits for stage audiences. The audience sheet (assets/stages/tokyo-audience.png)
// has three people: a salaryman (row 0), a woman in a long coat (row 1) and
// a walker in a jacket (row 2). Each spectator gets a look that recolours
// their clothes (suit, coat, jacket, tie) and sometimes their skin and hair,
// so a crowd of the same three people reads as many different people.
// Pixels keep their lightness, so the shading of the original art stays.

// [hue, saturation, lightness factor], or null to keep the original colour.
export const AUDIENCE_LOOKS=[
    {},
    {suit:[0,.04,1.05],coat:[352,.55,1],jacket:[212,.45,1],tie:[210,.6,1]},
    {suit:[24,.32,1.05],coat:[176,.42,.95],jacket:[2,.5,1],tie:[140,.5,1],skin:.72},
    {suit:[150,.22,.95],coat:[270,.35,1],jacket:[42,.6,1.1],tie:[45,.75,1.1],hair:[30,.45,2.2]},
    {suit:[350,.35,.95],coat:[222,.45,.85],jacket:[0,.04,1.25],tie:[0,.04,1.6],skin:.55},
    {suit:[0,.02,.6],coat:[40,.22,1.3],jacket:[280,.35,1],tie:[350,.7,1]},
    {suit:[0,.03,1.7],coat:[120,.3,.9],jacket:[190,.5,.95],tie:[30,.7,1],skin:.82,hair:[0,0,3.4]},
    {suit:[205,.5,1.15],coat:[8,.65,.9],jacket:[95,.4,1],tie:[0,.04,.5],skin:.62},
];

import {crocodileSheet} from './crocodile-crowd.mjs';

export function toHsl(r,g,b){
    r/=255;g/=255;b/=255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;
    if(max===min)return [0,0,l];
    const d=max-min,s=l>.5?d/(2-max-min):d/(max+min);
    let h=max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4;
    return [h*60,s,l];
}
export function toRgb(h,s,l){
    const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);
    const f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));
    return [f(0),f(8),f(4)].map(v=>Math.round(v*255));
}

// Which part of a person a pixel belongs to, from its colour and the sheet row.
export function pixelPart(h,s,l,row,head=false){
    if(h>=200&&h<=265&&s>.12&&l<.5)return 'suit';
    if(row===1&&h>=10&&h<=50&&s>.45&&l>.18&&l<.56)return 'coat';
    if(h>=45&&h<=110&&s>.12&&l<.6)return 'jacket';
    if(row===0&&(h>=330||h<=8)&&s>.4&&l>.2&&l<.6)return 'tie';
    if(h>=5&&h<=40&&s>.25&&l>=.45&&l<.9)return 'skin';
    if(head&&l>.05&&l<.2&&s<.6&&(h<=40||s<.15))return 'hair';
    return null;
}

export function recolorPixel(r,g,b,row,look,head=false){
    const [h,s,l]=toHsl(r,g,b),part=pixelPart(h,s,l,row,head);
    if(!part)return null;
    if(part==='skin'){
        if(!look.skin)return null;
        return toRgb(h,Math.min(1,s*1.05),l*look.skin);
    }
    const target=look[part];if(!target)return null;
    const [th,ts,tl]=target;
    return toRgb(th,ts,Math.min(.92,l*tl));
}

// A recoloured copy of the sheet for one look (one canvas per look, made once).
// The menu and the fight each load their own copy of a picture. Work done on
// one counts for the other.
const copies=new Map();
export function samePicture(image){
    if(!image?.src||!image.naturalWidth)return image;
    if(!copies.has(image.src))copies.set(image.src,image);
    return copies.get(image.src);
}
const sheets=new WeakMap();
export function audienceSheet(image,lookIndex,rowHeight=160){
    const look=AUDIENCE_LOOKS[lookIndex%AUDIENCE_LOOKS.length];
    if(!image||!Object.keys(look).length||typeof document==='undefined')return image;
    let byLook=sheets.get(image);if(!byLook){byLook=new Map();sheets.set(image,byLook);}
    if(!byLook.has(lookIndex)){
        const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);
        const data=c.getImageData(0,0,w,h),d=data.data;
        for(let y=0;y<h;y++){
            const row=Math.floor(y/rowHeight);
            for(let x=0;x<w;x++){
                const i=(y*w+x)*4;if(d[i+3]<16)continue;
                const rgb=recolorPixel(d[i],d[i+1],d[i+2],row,look,y%rowHeight<52);
                if(rgb)[d[i],d[i+1],d[i+2]]=rgb;
            }
        }
        c.putImageData(data,0,0);byLook.set(lookIndex,canvas);
    }
    return byLook.get(lookIndex);
}

// The same crowd as another species, in the same outfits.
const crocodiles=new WeakMap();
// Dresses one more of a stage's people; false once everyone is ready.
export function crowdAhead(stage,image){
    const audience=stage?.audience,picture=samePicture(image);
    if(!audience||!picture||typeof document==='undefined')return false;
    for(const look of new Set(audience.people.map(personLook))){
        const known=(audience.species==='crocodile'?crocodiles:sheets).get(picture);
        if(known?.has(look)||audience.species!=='crocodile'&&!Object.keys(AUDIENCE_LOOKS[look%AUDIENCE_LOOKS.length]).length)continue;
        speciesSheet(picture,look,audience.species);return true;
    }
    return false;
}
export function speciesSheet(original,lookIndex,species){
    const image=samePicture(original);
    const sheet=audienceSheet(image,lookIndex);
    if(species!=='crocodile'||!image||typeof document==='undefined')return sheet;
    let byLook=crocodiles.get(image);if(!byLook){byLook=new Map();crocodiles.set(image,byLook);}
    if(!byLook.has(lookIndex))byLook.set(lookIndex,crocodileSheet(sheet,image,lookIndex,
        (r,g,b,row)=>{const [h,s,l]=toHsl(r,g,b);return pixelPart(h,s,l,row)==='skin';}));
    return byLook.get(lookIndex);
}

// The look a spectator wears: their own "look", or one picked from where
// they stand so neighbours differ and the picture is the same on every load.
export function personLook(person,index){
    if(Number.isInteger(person.look))return person.look;
    return (index*5+Math.round(Math.abs(person.x??0)/37)+(person.phase??0))%AUDIENCE_LOOKS.length;
}
