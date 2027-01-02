// Measures every drawing of every fighter as it appears in a match, so art
// that is off-scale, floating or off-centre can be found without playing.
// Open design/art-audit.html through the local server.
import {createMatch} from '../core/engine.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {artFor} from '../core/live-render.mjs';

const load=src=>new Promise(done=>{const i=new Image();i.onload=()=>done(i);i.onerror=()=>done(null);i.src='../'+src;});
const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true});

// Body bounds in stage pixels from the anchor (y 0 is the ground), plus how
// crisp it is once drawn at its fight size.
function measure(image,frame,scale){
    const crop=frame.crop??[0,0,image.naturalWidth,image.naturalHeight],[ax,ay]=frame.anchor,[ox,oy]=frame.offset??[0,0];
    const sx=scale*(frame.scaleX??1),sy=scale*(frame.scaleY??1),w=Math.max(1,Math.round(crop[2]*sx)),h=Math.max(1,Math.round(crop[3]*sy));
    canvas.width=w;canvas.height=h;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.drawImage(image,...crop,0,0,w,h);
    const d=c.getImageData(0,0,w,h).data;let top=h,bottom=-1,left=w,right=-1,area=0,edge=0,n=0;
    const lum=i=>(d[i]*54+d[i+1]*183+d[i+2]*19)/256;
    for(let y=0;y<h;y++){
        let row=0;
        for(let x=0;x<w;x++){
            const i=(y*w+x)*4;if(d[i+3]<128)continue;
            row++;area++;if(x<left)left=x;if(x>right)right=x;
            if(x+1<w&&d[i+7]>=128){edge+=Math.abs(lum(i)-lum(i+4));n++;}
        }
        if(row>1){if(y<top)top=y;bottom=y;}
    }
    if(bottom<0)return null;
    return {top:top+(oy-ay)*sy,foot:bottom+1+(oy-ay)*sy,left:left+(ox-ax)*sx,right:right+1+(ox-ax)*sx,area,crisp:edge/Math.max(1,n),density:1/sx};
}
export async function audit(only=null){
    const project=withPulseTuning(await(await fetch('../project.json')).json()),out=[];
    for(const {id} of project.characters){
        if(only&&!only.includes(id))continue;
        const base=createMatch(project,{ids:[id,id==='guy'?'astrid':'guy']}).state.fighters[0].spec;
        for(const spec of [base,...(base.alterForm?[buildAlterSpec(base)]:[])]){
            const jobs=[];
            const clips=artFor(spec)?.clips??spec.animations;
            for(const [clip,{frames}] of Object.entries(clips))frames.forEach((frame,index)=>jobs.push({clip,index,frame}));
            const images=new Map();
            await Promise.all([...new Set(jobs.map(j=>j.frame.image))].map(async src=>images.set(src,await load(src))));
            const rows=[];
            for(const {clip,index,frame} of jobs){
                const image=images.get(frame.image);
                const move=spec.moves[clip.split(':')[0]];
                rows.push({clip,index,image:frame.image,missing:!image,air:!!move?.air||/^(air|jump|reverse-air|block-air|reaction-(fall|launch))/.test(clip),...(image?measure(image,frame,spec.scale):{})});
            }
            out.push({id:spec===base?id:id+'/alter',smooth:spec.smoothSprites,rows});
        }
    }
    return out;
}
