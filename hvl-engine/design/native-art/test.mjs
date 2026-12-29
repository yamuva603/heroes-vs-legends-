import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile} from '../roster-showcase/compile.mjs';
import {useNativeArt} from './apply.mjs';
import {read} from './read.mjs';
import {wingLayers} from '../../core/feather-wings.mjs';

test('every roster body maps to a populated crop with unchanged timing and anchor',()=>{
    const build=compile({bodies:true});
    const original=structuredClone(build.data);
    useNativeArt(build);
    assert.equal(Object.keys(build.data).length,9);
    for(const [key,pack] of Object.entries(build.data)){
        const dir='design/native-art/'+key;
        const {crops}=JSON.parse(readFileSync(dir+'/frames.json'));
        const {b,w,h}=read(dir+'/body.png');
        const palette=new Set();
        for(const [x,y,W,H] of crops){
            assert(x>0&&y>0&&x+W<w&&y+H<h,key);
            let count=0;
            for(let j=y;j<y+H;j++)for(let i=x;i<x+W;i++){
                const p=4*(j*w+i);
                if(b[p+3]===0)continue;
                assert.equal(b[p+3],255);
                palette.add(b.readUInt32BE(p));count++;
            }
            assert(count>100,key+' sparse drawing '+[x,y,count]);
        }
        assert(palette.size<=128);
        const floor=f=>f.offset[1]-f.anchor[1]+f.crop[3];
        assert.equal(new Set(pack.clips.idle.frames.map(floor)).size,1,key);
        for(const [name,clip] of Object.entries(pack.clips)){
            const before=original[key].clips[name];
            const timing=f=>[f.ticks,f.anchor,f.pose,f.layers,f.hurtboxes];
            assert.deepEqual(clip.frames.map(timing),before.frames.map(timing));
            for(const f of clip.frames)assert(build.art[f.image]&&f.crop);
            if(pack.wings){
                const wings=p=>({...p.wings,mounts:{...p.wings.mounts,...p.mounts}});
                for(const [i,f] of clip.frames.entries()){
                    const old=wingLayers(wings(original[key]),before.frames[i],0);
                    const now=wingLayers(wings(pack),f,0);
                    assert.equal(old.length,now.length);
                    for(const [n,p] of old.entries())
                        assert(Math.hypot(now[n].x-p.x,now[n].y-p.y)<.01,name+' '+f.pose);
                }
            }
        }
    }
});
