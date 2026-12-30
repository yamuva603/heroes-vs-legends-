import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare} from './art.mjs';
import {settings,sheet} from './sheet.mjs';
import {read} from '../native-art/read.mjs';

test('all nine forms retain their durations, effects and dependencies',()=>{
    const build=compile({bodies:true}),original=structuredClone(build.data);
    prepare(build);
    assert.equal(Object.keys(build.data).length,9);
    const ticks=c=>c.frames.reduce((n,f)=>n+f.ticks,0);
    for(const [id,{clips,info,scale}] of Object.entries(build.data)){
        assert.equal(original[id].scale,scale);
        assert.deepEqual(original[id].info,info);
        for(const [name,clip] of Object.entries(clips)){
            const before=original[id].clips[name];
            assert.equal(ticks(clip),ticks(before),id+' '+name);
            // B adds independently animated cloth ahead of the original effects.
            const effects=f=>(f.layers??[]).filter(l=>!l.image.endsWith('-tails.png'));
            if(info[name])assert.deepEqual(clip.frames.map(effects),before.frames.map(effects));
            for(const f of clip.frames)for(const layer of [f,...f.layers??[]])assert(build.art[layer.image],layer.image);
        }
    }
});
test('80 isolated cells with grounded soles and registered wings',()=>{
    for(const id in settings){
        const {bytes,frames,mounts}=sheet(id,[144,236]),{b,w}=read(bytes);
        assert.equal(frames.length,16);
        for(const [i,f] of frames.entries()){
            const [x,y,width,height]=f.crop;
            let bottom=-1;
            for(let j=0;j<height;j++)for(let k=0;k<width;k++){
                if(!b[4*((y+j)*w+x+k)+3])continue;
                assert(k>0&&j>0&&k<width-1&&j<height-1);
                bottom=j;
            }
            assert(bottom>0);
            if(i!==9)assert(Math.abs(bottom+1+f.offset[1]-f.anchor[1])<=1,id+' '+i+' '+bottom);
            if(id==='astrid')assert(mounts[f.pose]);
        }
    }
});
