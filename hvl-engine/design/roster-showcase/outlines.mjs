import {read} from '../native-art/read.mjs';
import {readShape,shapeKey,packShape} from '../../core/body-motion.mjs';
import assert from 'node:assert/strict';

export function outlines({data,art}){
    const used=new Set(),textures=new Map(),shapes={};
    for(const {clips,shots,end,wings,scale=1} of Object.values(data)){
        if(wings)used.add(wings.image);
        for(const clip of [...Object.values(clips),...Object.values(shots),{frames:end}]){
            for(const f of clip.frames){
                used.add(f.image);
                for(const layer of f.layers??[])used.add(layer.image);
            }
        }
        for(const clip of Object.values(clips))for(const f of clip.frames){
            const hash=shapeKey(f,{scale:[scale,scale],offset:[0,0]});
            if(shapes[hash])continue;
            if(!textures.has(f.image))textures.set(f.image,readTexture(art[f.image]));
            const im=textures.get(f.image),[u,v,w,h]=f.crop;
            const left=f.offset[0]-f.anchor[0],top=f.offset[1]-f.anchor[1];
            const shape=readShape((x,y)=>{
                const i=Math.floor(x/scale)-left,j=Math.floor(-y/scale)-top-1;
                return i>=0&&i<w&&j>=0&&j<h&&im.b[4*((v+j)*im.w+u+i)+3]>110;
            });
            assert(shape,f.image);shapes[hash]=packShape(shape);
        }
    }
    for(const name in art)if(!used.has(name))delete art[name];
    return shapes;
}
function readTexture(url){return read(Buffer.from(url.split(',')[1],'base64'))}
