// The broken stone, lightning and torn banners of the title painting, drawn
// in code for the fight HUD and character select. Everything here is made of
// whole blocks (PIXEL canvas pixels each) in the shared palette. Stone is
// carved once per shape and kept; only cloth and lightning move.
import {UI} from './hud-style.mjs';

export const PIXEL=2;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const TONES=[UI.ink,UI.rockDark,UI.rock,UI.rockLit,UI.bolt].map(rgb);
const hash=(x,y,seed=0)=>{let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(seed|0,1274126177);n=Math.imul(n^(n>>>13),1103515245);return ((n^(n>>>16))>>>0)/4294967296;};
// Smooth noise between lattice points, for worn faces and ragged edges.
function noise(x,y,seed){
    const x0=Math.floor(x),y0=Math.floor(y),u=x-x0,v=y-y0,s=t=>t*t*(3-2*t);
    const top=hash(x0,y0,seed)*(1-s(u))+hash(x0+1,y0,seed)*s(u),low=hash(x0,y0+1,seed)*(1-s(u))+hash(x0+1,y0+1,seed)*s(u);
    return top*(1-s(v))+low*s(v);
}
function blank(w,h){
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(w));canvas.height=Math.max(1,Math.ceil(h));return canvas;
}
// How cracked a life bar's stone is, from whole (0) to breaking apart (3).
export const crackLevel=ratio=>ratio>.75?0:ratio>.5?1:ratio>=.3?2:3;

// Cracks wander down from the top edge and fork; later levels keep the
// earlier cracks and add to them, so damage only ever grows.
function crackCells(w,h,level,seed){
    const cells=new Map(),count=level*3;
    for(let i=0;i<count;i++){
        let x=Math.round(w*((i*.381966+.17+hash(i,1,seed)*.1)%1)),y=0,drift=hash(i,2,seed)<.5?-1:1;
        for(let step=0;step<h*1.6&&y<h;step++){
            cells.set(x+','+y,i<(level-1)*3&&level>1?2:1);
            const r=hash(step,i,seed+7);
            if(r<.55)y++;else x+=drift;
            if(r>.93)drift=-drift;
        }
    }
    return cells;
}
// One stone piece as a small canvas. `solid(x,y)` says where the stone is, in
// blocks; its edges are worn, lit from the top left and outlined in ink.
export function carve(w,h,solid,{seed=1,crack=0,seam=0,dark=0,wear=1.6}={}){
    const canvas=blank(w,h);if(!canvas)return null;
    const c=canvas.getContext('2d'),data=c.createImageData(canvas.width,canvas.height);
    w=canvas.width;h=canvas.height;
    const chips=Array.from({length:crack*3},(_,i)=>({x:hash(i,5,seed)*w,y:hash(i,6,seed)<.5?0:h,r:2+hash(i,8,seed)*(2+crack)}));
    const mask=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        // The outer edge is nibbled by noise; openings stay clean.
        const dx=Math.round((noise(x/5,y/5,seed)-.5)*wear*2),dy=Math.round((noise(x/5,y/5,seed+3)-.5)*wear*2);
        const kind=solid(x,y);
        mask[y*w+x]=kind&&(kind===2||(solid(x+dx,y+dy)&&!chips.some(p=>Math.hypot(p.x-x,p.y-y)<p.r)))?1:0;
    }
    const at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&mask[y*w+x];
    const cracks=crackCells(w,h,crack,seed+20);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(!at(x,y))continue;
        let tone;
        if(!at(x-1,y)||!at(x+1,y)||!at(x,y-1)||!at(x,y+1))tone=0;
        else if(cracks.has(x+','+y))tone=cracks.get(x+','+y)===2?4:0;
        else if(!at(x,y-2)||!at(x-2,y))tone=3;
        else if(!at(x,y+2)||!at(x+2,y))tone=1;
        else if(seam&&(x+(Math.floor(y/14)%2)*Math.floor(seam/2))%seam===0)tone=0;
        else if(cracks.has((x-1)+','+y))tone=3;
        else{
            const face=noise(x/7,y/4,seed+11)*.7+hash(x,y,seed)*.3-dark*.22;
            tone=face>.66?3:face>.36?2:1;
        }
        const i=(y*w+x)*4,[r,g,b]=TONES[tone];
        data.data[i]=r;data.data[i+1]=g;data.data[i+2]=b;data.data[i+3]=255;
    }
    c.putImageData(data,0,0);
    return canvas;
}
const kept=new Map();
export function keptStone(key,make){
    if(!kept.has(key)){if(kept.size>80)kept.clear();kept.set(key,make());}
    return kept.get(key);
}
// Draws a carved piece at canvas position x,y with its blocks whole.
export function placeStone(c,stone,x,y){
    if(!stone)return;
    const smooth=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;
    c.drawImage(stone,x,y,stone.width*PIXEL,stone.height*PIXEL);
    c.imageSmoothingEnabled=smooth;
}
// Chips that fall off when a frame cracks further; `age` in seconds.
export function drawShards(c,x,y,w,age,seed){
    if(age<0||age>.8)return;
    for(let i=0;i<14;i++){
        const size=(1+Math.floor(hash(i,1,seed)*3))*PIXEL;
        const px=x+hash(i,2,seed)*w+(hash(i,3,seed)-.5)*90*age,py=y-40*age*hash(i,4,seed)+420*age*age;
        c.fillStyle=UI.ink;c.fillRect(Math.round(px)-1,Math.round(py)-1,size+2,size+2);
        c.fillStyle=i%3?UI.rock:UI.rockLit;c.fillRect(Math.round(px),Math.round(py),size,size);
    }
}
// A jagged bolt along a bar, a new shape every few ticks.
export function drawLightning(c,x,y,w,h,tick,seed,color){
    if(w<4)return;
    c.fillStyle=color;
    const frame=Math.floor(tick/4),step=8;let last=h/2;
    for(let dx=0;dx<w;dx+=step){
        const next=Math.round(hash(dx,frame,seed)*(h-PIXEL)/PIXEL)*PIXEL,run=Math.min(step,w-dx);
        c.fillRect(x+dx,y+Math.min(last,next),PIXEL,Math.abs(next-last)+PIXEL);
        c.fillRect(x+dx,y+next,run,PIXEL);last=next;
    }
}
const mix=(a,b,t)=>{const p=rgb(a),q=rgb(b);return 'rgb('+p.map((v,i)=>Math.round(v+(q[i]-v)*t)).join(',')+')';};
// A torn banner in a fighter's colour, hanging from the top of the canvas and
// swaying more toward its ragged end.
function cloth(w,h,color){
    const canvas=blank(w,h);if(!canvas)return null;
    const c=canvas.getContext('2d'),tones=[mix(color,UI.ink,.72),mix(color,UI.ink,.62),mix(color,UI.ink,.5)];
    for(let x=0;x<w;x++){
        const tear=Math.round(h-noise(x/7,1,4)*h*.2-noise(x/2,1,9)*h*.05-(Math.abs(x/w-.5)<.06?h*.12:0));
        const fold=Math.sin(x/w*Math.PI*5.2)+noise(x/9,2,3)*.6;
        const edge=x<2||x>=w-2;
        c.fillStyle=edge?UI.ink:x<4||x>=w-4?mix(color,UI.ink,.25):tones[fold>.75?2:fold>-.2?1:0];
        c.fillRect(x,0,1,tear);
        c.fillStyle=UI.ink;c.fillRect(x,tear-1,1,1);
    }
    return canvas;
}
export function drawBanner(c,w,h,tick,color,seed=0){
    const art=keptStone('cloth '+[w,h,color],()=>cloth(w,h,color));if(!art)return;
    for(let y=0;y<h;y++){
        const sway=Math.round((Math.sin(y*.045-tick*.045+seed)+Math.sin(y*.021-tick*.028+seed)*.8)*3.2*y/h);
        c.drawImage(art,0,y,w,1,Math.round((c.canvas.width-w)/2)+sway,y,w,1);
    }
}
export const inked=(color,share)=>mix(color,UI.ink,share);
// A pennant blowing from the left edge of the screen: pinned at the left,
// torn at the right, waving more the further out it is. Menu bars are these.
const PENNANT=190;
function pennant(h,color,lit){
    const canvas=blank(PENNANT,h);if(!canvas)return null;
    const c=canvas.getContext('2d');
    for(let y=0;y<h;y++){
        const tear=PENNANT-Math.round(noise(y/3,1,8)*16+noise(y/1.3,4,2)*4+(y/h)*9);
        const edge=y<1||y>=h-1,hem=y<3||y>=h-3;
        c.fillStyle=edge?UI.ink:hem?(lit?UI.bone:mix(color,UI.bone,.28)):color;c.fillRect(0,y,tear,1);
        c.fillStyle=UI.ink;c.fillRect(tear-1,y,1,1);
    }
    return canvas;
}
export function drawPennant(c,w,h,tick,color,lit=false,seed=0){
    const tall=h-4,art=keptStone('pennant '+[tall,color,lit],()=>pennant(tall,color,lit));if(!art)return;
    for(let x=0;x<w;x++){
        const loose=x/w,wave=Math.sin(x*.085-tick*.075+seed)*2.2*loose;
        c.drawImage(art,x+PENNANT-w,0,1,tall,x,2+Math.round(wave),1,tall);
        // Folds: the cloth darkens where it turns away.
        if(Math.cos(x*.085-tick*.075+seed)*loose>.42){c.globalAlpha=.16;c.fillStyle=UI.ink;c.fillRect(x,3+Math.round(wave),1,x+PENNANT-w<PENNANT-24?tall-2:0);c.globalAlpha=1;}
    }
}
// Lightning along a line, stamped in whole blocks: violet with a pale core.
export function drawBolt(c,x0,y0,x1,y1,{tick=0,seed=1,width=3,spread=.08,block=PIXEL}={}){
    const length=Math.hypot(x1-x0,y1-y0);if(length<block)return;
    const parts=Math.max(2,Math.round(length/34)),frame=Math.floor(tick/4),nx=-(y1-y0)/length,ny=(x1-x0)/length;
    const points=Array.from({length:parts+1},(_,i)=>{
        const off=i===0||i===parts?0:(hash(i,3,seed)-.5)*length*spread+(hash(i,frame,seed+5)-.5)*14;
        return [x0+(x1-x0)*i/parts+nx*off,y0+(y1-y0)*i/parts+ny*off];
    });
    for(const [color,size] of [[UI.bolt,width*block*2],[UI.bone,width*block*.67]]){
        c.fillStyle=color;const wide=Math.max(block,Math.round(size/block)*block);
        for(let i=0;i<parts;i++){
            const [ax,ay]=points[i],[bx,by]=points[i+1],steps=Math.ceil(Math.hypot(bx-ax,by-ay)/block);
            for(let s=0;s<steps;s++)c.fillRect(Math.round((ax+(bx-ax)*s/steps-wide/2)/block)*block,Math.round((ay+(by-ay)*s/steps-wide/2)/block)*block,wide,wide);
        }
    }
}
