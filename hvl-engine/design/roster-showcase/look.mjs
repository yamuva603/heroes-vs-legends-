// The comparison runs between the stage pass and the HUD. Store an ungraded
// copy while paused so the light, camera, sprites and particles all match.
let style=0,held=false,frozenTick=-1,source,small,full,output,rendered=-1;
export function selectLook(value){style=value}
export function holdScene(value){held=value;frozenTick=-1;rendered=-1}
function surface(w,h,read=false){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas.getContext('2d',{willReadFrequently:read});
}
const clamp=x=>Math.min(255,Math.max(0,x));
export function grade(pixels,retro){
    // Shared night blues in deep shade and amber highlights. The arcade
    // pass keeps smaller steps so cloth folds and facial details survive.
    const steps=retro?14:31,step=255/steps;
    for(let i=0;i<pixels.length;i+=4){
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2],v=(r*54+g*183+b*19)/256;
        const dark=Math.max(0,1-v/116),warm=Math.max(0,(v-120)/135);
        const base=(v-104)*(retro?1.10:1.07)+104;
        const saturation=retro?1.10:1.15;
        pixels[i]=Math.round(clamp(base+(r-v)*saturation+dark*13+warm*9)/step)*step;
        pixels[i+1]=Math.round(clamp(base+(g-v)*saturation+dark*12+warm*3)/step)*step;
        pixels[i+2]=Math.round(clamp(base+(b-v)*saturation+dark*30-warm*8)/step)*step;
    }
}
export function finishScene(c,{W,H,state}){
    if(style===0&&!held)return;
    if(!source||source.canvas.width!==W||source.canvas.height!==H){
        source=surface(W,H);small=surface(W/2,H/2,true);full=surface(W,H,true);
        frozenTick=-1;
    }
    if(!held||frozenTick!==state.tick){
        source.drawImage(c.canvas,0,0);rendered=-1;frozenTick=state.tick;
    }
    if(rendered!==style){
        output=style===0?source:style===1?small:full;
        if(style!==0){
            const {width,height}=output.canvas;
            // Average each 2x2 block once before reducing the palette.
            output.imageSmoothingEnabled=true;
            output.drawImage(source.canvas,0,0,width,height);
            const bitmap=output.getImageData(0,0,width,height);
            grade(bitmap.data,style===1);
            output.putImageData(bitmap,0,0);
        }
        rendered=style;
    }
    c.save();c.imageSmoothingEnabled=false;c.drawImage(output.canvas,0,0,W,H);c.restore();
}
