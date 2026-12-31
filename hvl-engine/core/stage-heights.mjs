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
