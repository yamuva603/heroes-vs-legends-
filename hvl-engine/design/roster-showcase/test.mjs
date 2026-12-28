import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile} from './compile.mjs';
import {preview} from './preview.mjs';
import {withPulseTuning} from '../../pulse-tuning.mjs';
import {createMatch} from '../../core/engine.mjs';
import {buildAlterSpec} from '../../core/alter-form.mjs';
import {FINISHERS} from '../../core/fighter-traits.mjs';
const project=withPulseTuning(JSON.parse(readFileSync('project.json')));
const {data,art}=compile();
for(const [key,pack] of Object.entries(data)){
    const [id,alter]=key.split('/');
    const make=()=>createMatch(project,{ids:[id,id==='guy'?'astrid':'guy']});
    test(key+' covers every live attack, super and frame',()=>{
        const base=make().state.fighters[0].spec;
        const spec=alter?buildAlterSpec(base):base;
        for(const slot of [...Object.keys(spec.moves),FINISHERS[id].move+':super']){
            const m=spec.moves[slot.split(':')[0]],{frames}=pack.clips[slot];
            assert.equal(frames.length,m.startup+m.active+m.recovery);
            assert(pack.info[slot].custom,slot);
            for(const [i,f] of frames.entries()){
                const phase=i<m.startup?'startup':i<m.startup+m.active?'contact':'recovery';
                assert(f.image.includes('-'+phase),slot+' '+i);
                assert.deepEqual(f.anchor,spec.animations.idle.frames[0].anchor);
                for(const layer of [f,...f.layers??[]])assert(art[layer.image]);
                if(pack.wings)assert(pack.mounts[f.pose]);
            }
            if(m.projectile)assert.equal(pack.shots[slot].frames.length,8);
        }
    });
    for(const facing of [1,-1])test(key+' keeps simulation unchanged facing '+facing,()=>{
        const {state,step}=make(),[a,b]=state.fighters;
        if(alter)a.spec=buildAlterSpec(a.spec);
        const draw=preview(s=>s,()=>{},data);
        a.x=facing===1?635:935;b.x=a.x+300*facing;
        step();step();step({press:['special']});
        let seen=false;
        for(let i=0;i<60;i++){
            const before=JSON.stringify([state.projectiles,a.state,a.age,a.x,b.life]);
            const view=draw(state);
            assert.equal(JSON.stringify([state.projectiles,a.state,a.age,a.x,b.life]),before);
            for(const p of view.projectiles)if(p.moveId==='special'&&!p.burning){
                assert.equal(p.spec.visual.frames.length,8);
                assert.equal(p.facing,facing);
                seen=true;
            }
            for(const p of state.projectiles)if(p.burning)assert(view.projectiles.includes(p));
            step();
        }
        assert(seen);
    });
}
