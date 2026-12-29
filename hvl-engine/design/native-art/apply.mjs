import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Review only. Retain the gameplay clip, pose, layer offsets and duration.
export function useNativeArt({data,art}){
    const replaced=new Set();
    for(const [key,pack] of Object.entries(data)){
        const dir='design/native-art/'+key,image=dir+'/body.png';
        const {states,crops}=JSON.parse(readFileSync(dir+'/frames.json'));
        const mounts={...pack.wings?.mounts,...pack.mounts};
        art[image]='data:image/png;base64,'+readFileSync(image).toString('base64');
        assert.deepEqual(Object.keys(states).sort(),Object.keys(pack.clips).sort(),key);
        for(const [name,clip] of Object.entries(pack.clips)){
            const sequence=states[name];
            assert.equal(sequence.length,clip.frames.length,key+' '+name);
            pack.clips[name]={...clip,frames:clip.frames.map((frame,i)=>{
                replaced.add(frame.image);
                const [id,x,y]=sequence[i], [ax,ay]=frame.anchor;
                if(mounts[frame.pose]){
                    const [sx,sy,kind]=mounts[frame.pose];
                    const [u,v]=frame.crop,[dx,dy]=frame.offset;
                    const mx=(sx-u+dx-ax)*frame.scaleX;
                    const my=(sy-v+dy-ay)*frame.scaleY;
                    pack.mounts[frame.pose]=[crops[id][0]+mx-x,crops[id][1]+my-y,kind];
                }
                return {...frame,image,crop:crops[id],offset:[ax+x,ay+y],scaleX:1,scaleY:1};
            })};
        }
    }
    for(const image of replaced)delete art[image];
}
