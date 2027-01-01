// What stands above the painted part of a stage. A super jump carries the
// camera up until the floor is gone, so every stage goes on for ROOF more
// stage pixels over the top of its picture.
//
// See docs/ARCADE_MOTION.md for the contract. Each entry is {paint,animate}:
//   paint(c,w,h,picture)  once, on a canvas as wide as the stage picture and
//                         `h` picture pixels tall. Its bottom row meets the
//                         picture's top row, so the seam must not show.
//   animate(c,view)       every frame, for things that move by themselves.
//                         view.at(x,y) turns picture pixels into screen pixels;
//                         y is negative up here.
//   front(c,view)         optional, right after the picture: for tall things
//                         whose feet stand down over its empty sky.
import {CITY_HEIGHTS} from './heights-city.mjs';
import {WILD_HEIGHTS} from './heights-wild.mjs';

export const ROOF=320;
export const HEIGHTS={...CITY_HEIGHTS,...WILD_HEIGHTS};
export const heightsOf=stage=>Object.hasOwn(HEIGHTS,stage?.id??'')?HEIGHTS[stage.id]:null;

const painted=new WeakMap();
function roofOf(stage,picture,w,h){
    let known=painted.get(picture);
    if(!known){
        const tall=Math.round(ROOF*h/540),canvas=Object.assign(document.createElement('canvas'),{width:w,height:tall});
        heightsOf(stage).paint(canvas.getContext('2d'),w,tall,picture);
        painted.set(picture,known=canvas);
    }
    return known;
}
// Gets the heights ready while the round is being called, a step a frame, so
// the first super jump never waits for them. They are drawn on the real screen,
// which also loads them onto the graphics card: call this just before the
// picture is laid over the top.
const warming=new WeakMap();
export function warmHeights(c,stage,picture){
    const entry=heightsOf(stage),step=warming.get(picture)??0;
    if(!entry||step>5||typeof document==='undefined')return;
    warming.set(picture,step+1);
    const w=picture.naturalWidth??picture.width,h=picture.naturalHeight??picture.height;
    const roof=roofOf(stage,picture,w,h);
    if(!step)return;
    c.save();c.drawImage(roof,0,0,960,540);
    const W=960,H=540,k=(stage.width+2*(stage.backdrop?.bleed??0))*1.3/w,left=-(step-1)*(w*k-W)/4;
    const view={stage,state:{tick:0,fighters:[],events:[]},W,H,k,w,h,at:(x,y)=>[left+x*k,416+y*H*1.3/h]};
    entry.animate?.(c,view);entry.front?.(c,view);c.restore();
}
// Draws the heights over a stage picture laid at `left`,`top`, `span` wide on
// screen, at `ky` screen pixels a picture row. False when the stage has none.
export function drawHeights(c,view,picture,{left,top,span,ky}){
    const entry=heightsOf(view.stage);
    if(!entry||top<=0||typeof document==='undefined')return false;
    const w=picture.naturalWidth??picture.width,h=picture.naturalHeight??picture.height;
    const roof=roofOf(view.stage,picture,w,h);
    c.drawImage(roof,left,top-roof.height*ky,span,roof.height*ky+1);
    entry.animate?.(c,{...view,k:span/w,w,h,at:(x,y)=>[left+x*span/w,top+y*ky]});
    return true;
}
// Heights that stand down over the picture itself. Called at every lift, so
// nothing pops in on the way up.
export function drawHeightsFront(c,view,picture,{left,top,span,ky}){
    const entry=heightsOf(view.stage);
    if(!entry?.front||typeof document==='undefined')return;
    const w=picture.naturalWidth??picture.width,h=picture.naturalHeight??picture.height;
    entry.front(c,{...view,k:span/w,w,h,at:(x,y)=>[left+x*span/w,top+y*ky]});
}
