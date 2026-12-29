// Every drawing a fighter can show, and the outline of each one, for
// core/body-shapes.mjs. Run by design/body-shapes.html.
import {createMatch} from '../core/engine.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {visualPose} from '../core/render.mjs';
import {BOX,packShape,readShape,shapeKey} from '../core/body-motion.mjs';

export function celsOf(project){
    const cels=new Map();
    for(const {id} of project.characters){
        const base=createMatch(project,{ids:[id,id]}).state.fighters[0].spec,alter=buildAlterSpec(base);
        for(const spec of alter?[base,alter]:[base]){
            if(spec.trainingRig)continue;
            const seen=new Set();
            for(const [state,clip] of Object.entries(spec.animations)){
                const length=clip.frames.reduce((n,f)=>n+f.ticks,0)/(clip.speed??1);
                for(const facing of [1,-1])for(let age=0;age<=length;age++){
                    const view=visualPose(spec,state,age,facing),frame=view.sample?.frame;
                    if(!frame||seen.has(frame))continue;
                    seen.add(frame);
                    const key=shapeKey(frame,view);
                    if(!cels.has(key))cels.set(key,{key,frame,view,name:`${id} ${state} ${frame.image}`});
                }
            }
        }
    }
    return [...cels.values()];
}

export async function readShapes(project,progress=()=>{}){
    const {left,right,top,step}=BOX,w=(right-left)/step+1,h=top/step+1;
    const c=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{willReadFrequently:true});
    const cels=celsOf(project).sort((a,b)=>a.frame.image<b.frame.image?-1:1),out={},missing=[];let image=null,bitmap=null;
    for(const [n,{key,name,frame,view}] of cels.entries()){
        if(image!==frame.image){
            image=frame.image;bitmap?.close();
            const reply=await fetch(new URL('../'+image,import.meta.url));
            bitmap=reply.ok?await createImageBitmap(await reply.blob()):null;
        }
        if(!bitmap){missing.push(name);continue;}
        const [sx,sy,sw,sh]=frame.crop??[0,0,bitmap.width,bitmap.height],[ax,ay]=frame.anchor,[ox,oy]=frame.offset??[0,0];
        const kx=view.scale[0]*(frame.scaleX??1),ky=view.scale[1]*(frame.scaleY??1);
        c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
        c.setTransform((frame.flipX?-1:1)/step,0,0,1/step,-left/step,(top+(view.offset[1]??0))/step);
        if(frame.rotation)c.rotate(frame.rotation*Math.PI/180);
        c.drawImage(bitmap,sx,sy,sw,sh,(ox-ax)*kx,(oy-ay)*ky,sw*kx,sh*ky);
        const data=c.getImageData(0,0,w,h).data;
        const shape=readShape((x,y)=>data[(((top-y)/step)*w+(x-left)/step)*4+3]>110);
        out[key]=shape?packShape(shape):'';
        if(n%20===0)progress(n+1,cels.length);
    }
    const lines=Object.keys(out).sort().map(key=>`${JSON.stringify(key)}:${JSON.stringify(out[key])}`);
    return {count:lines.length,missing,text:'// Written by design/body-shapes.html. Do not edit: open that page again after\n// changing fighter art and replace this file with the one it saves.\nexport const SHAPES={\n'+lines.join(',\n')+'\n};\n'};
}
