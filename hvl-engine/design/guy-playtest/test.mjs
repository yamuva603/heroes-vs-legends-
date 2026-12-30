import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare} from './art.mjs';
import {shapeKey,unpackShape} from '../../core/body-motion.mjs';

test('Guy alone has new movement, grounded stances and unchanged strike exposures',()=>{
    const build=compile({bodies:true});
    const original=structuredClone(build.data.guy);
    const outlines=prepare(build);
    assert.deepEqual(Object.keys(build.data),['guy']);
    const {clips,info}=build.data.guy;
    const duration=clip=>clip.frames.reduce((n,f)=>n+f.ticks,0);
    for(const [name,clip] of Object.entries(clips)){
        assert.equal(duration(clip),duration(original.clips[name]),name);
        for(const f of clip.frames){
            const shape=unpackShape(outlines[shapeKey(f,{scale:[1,1],offset:[0,0]})]);
            assert(shape.rows.length>0);
            if(['idle','crouch','block-low','land'].includes(name))assert(shape.feet.length>=2,name);
        }
        if(info[name]){
            const {s,a}=info[name];
            for(let tick=s;tick<s+a;tick++){
                const f=clip.frames[tick];
                assert.equal(f.image,'design/native-art/guy/body.png',name);
                assert.deepEqual(f.layers,original.clips[name].frames[tick].layers);
            }
        }
    }
});
