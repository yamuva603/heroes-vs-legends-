import {read} from '../native-art/read.mjs';
import {png} from '../overload/pixels.mjs';
import assert from 'node:assert/strict';

// One held guard, one raised chest cel. Never interpolate between body shapes.
// Height of the belt seam in native pixels above each fighter's soles.
const belts={guy:79,'pulseforge-reactor':73,'vera-strike':75,astrid:98,
    'synth-dual-saber':78,'arcane-katana-mage':75,overload:78,'lion-blade':81};
export function steady(id,pack,art){
    const clip=pack.clips.idle,base=clip.frames[0];
    const [x,y,w,h]=base.crop,im=read(Buffer.from(art[base.image].split(',')[1],'base64'));
    const seam=base.anchor[1]-base.offset[1]-belts[id.split('/')[0]];
    assert(seam>0&&seam<h,id);
    const b=Buffer.alloc(w*h*8),image='design/ensemble/'+id+'/breath.png';
    for(let phase=0;phase<2;phase++)for(let row=0;row<h;row++){
        const source=row+Number(phase&&row<seam);
        const p=4*((y+source)*im.w+x);
        im.b.copy(b,4*(row*2+phase)*w,p,p+4*w);
    }
    art[image]='data:image/png;base64,'+png(b,w*2,h).toString('base64');
    const ticks=clip.frames.reduce((sum,f)=>sum+f.ticks,0);
    const poses=[0,1].map(i=>{
        const pose='breath-'+i;
        if(pack.wings){
            const [sx,sy,kind]=pack.mounts[base.pose];
            pack.mounts[pose]=[sx-x+i*w,sy-y-i,kind];
        }
        return {...base,pose,crop:[i*w,0,w,h],image};
    });
    // B's cloth atlas contains eight phases for each stance. Sample only
    // the held guard's row, even while the cloth completes its own cycle.
    const tail=base.layers?.find(l=>l.image.endsWith('-tails.png'));
    const frames=[];
    for(let t=0;t<ticks;t++){
        const raised=t>=Math.floor(ticks*.32)&&t<Math.floor(ticks*.68);
        const phase=tail?Math.floor(t*8/ticks):0;
        const f={...poses[Number(raised)],ticks:1};
        if(tail){
            const [u,v]=tail.crop;
            f.layers=[{...tail,crop:[u+phase%2*w*4,v+(phase>>1)*h,w,h]}];
        }
        const last=frames.at(-1);
        if(last?.pose===f.pose&&last.layers?.[0].crop.join()===f.layers?.[0].crop.join())last.ticks++;
        else frames.push(f);
    }
    pack.clips.idle={frames,loop:true};
}
