import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare} from './art.mjs';
import {shapeKey,unpackShape} from '../../core/body-motion.mjs';
import {read} from '../native-art/read.mjs';

test('B only, both forms, all registered motion frames and layers',()=>{
    const build=compile({bodies:true});
    const before=structuredClone(build.data);
    const shapes=prepare(build);
    assert.deepEqual(Object.keys(build.data),['arcane-katana-mage','arcane-katana-mage/alter']);
    for(const [key,{clips,info}] of Object.entries(build.data)){
        const duration=c=>c.frames.reduce((n,f)=>n+f.ticks,0);
        const images=new Map();
        for(const [name,clip] of Object.entries(clips)){
            const old=before[key].clips[name];
            assert.equal(duration(clip),duration(old),name);
            if(info[name]){
                const {s,a,r}=info[name];
                assert.equal(clip.frames.length,s+a+r);
                for(let i=s;i<s+a;i++){
                    const f=clip.frames[i];
                    assert.deepEqual(f.anchor,old.frames[i].anchor);
                    if(name==='lp')assert.deepEqual(f.crop,[224,600,224,200]);
                }
            }
            for(const frame of clip.frames){
                const outline=unpackShape(shapes[shapeKey(frame,{offset:[0,0],scale:[1,1]})]);
                if(name==='idle')assert.equal(outline.feet.length,2);
                for(const part of [frame,...frame.layers??[]]){
                    if(!images.has(part.image)){
                        const bytes=Buffer.from(build.art[part.image].split(',')[1],'base64');
                        images.set(part.image,read(bytes));
                    }
                    const im=images.get(part.image);
                    const [x,y,w,h]=part.crop;
                    assert(x>=0&&y>=0&&x+w<=im.w&&y+h<=im.h,name+' '+part.image);
                }
            }
        }
    }
});
