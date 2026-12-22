import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {createLockstep,EMPTY_INPUT} from '../core/lockstep.mjs';
import {previewFight} from '../core/prediction.mjs';
import {drawAbility,abilityCue} from '../core/ability-effects.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
test('A late block rolls back speculative damage and both clients converge',()=>{
    const settings={ids:['guy','pulseforge-reactor']};
    const live=createMatch(project,settings),predict=previewFight(project,settings);
    const [a,b]=live.state.fighters;
    a.x=500;b.x=558;
    const peers=[0,1].map(side=>createLockstep({side,rollback:10}));
    const inputs=peers.map((peer,side)=>Array.from({length:10},(_,i)=>peer.local(side?{...EMPTY_INPUT,right:true}:i?EMPTY_INPUT:{...EMPTY_INPUT,press:['lp']})));
    assert.equal(peers[0].needsLocal(),false);
    const speculative=predict(live.state,peers[0].preview());
    assert.ok(speculative.fighters[1].life<b.life);
    assert.equal(live.state.tick,0);
    for(const side of [0,1])for(const {frame,input} of inputs[1-side].reverse())peers[side].receive(frame,input);
    const corrected=predict(live.state,peers[0].preview());
    assert.ok(corrected.fighters[1].life>speculative.fighters[1].life);
    while(peers[0].ready()){
        const pair=peers[0].take();assert.deepEqual(pair,peers[1].take());live.step(...pair);
    }
    assert.equal(peers[1].pending,0);
    assert.deepEqual(corrected.fighters,live.state.fighters);
    assert.equal(corrected.roundTime,live.state.roundTime);
});
test('All fighters have distinct contact effects for their techniques, mirrored and bounded',()=>{
    const themes=new Set();
    for(const spec of project.characters){
        const shapes=new Set();
        for(const [state,m] of Object.entries(spec.moves)){
            if(state===spec.signature)continue;
            const a={state,spec,age:m.startup+1,facing:1};
            const cue=abilityCue(a);
            if(!cue){assert.ok(!m.technique,spec.id+' '+state);continue;}
            themes.add(cue.detail);shapes.add(cue.shape);
            for(const facing of [1,-1]){
                let marks=0,balance=0;
                const ctx={save(){balance++},restore(){balance--},translate(){},scale(x){assert.equal(x,facing)},
                    globalAlpha:1,fillRect(...r){marks++;assert.ok(r.every(Number.isFinite));}};
                drawAbility(ctx,{...a,facing},0,0,1);
                assert.equal(balance,0);assert.ok(marks>0);
            }
            assert.equal(abilityCue({...a,age:10000}),undefined);
        }
        assert.ok(shapes.size>=7,spec.id);
    }
    assert.equal(themes.size,8);
});
