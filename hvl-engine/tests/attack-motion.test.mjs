import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {roster} from '../core/roster-data.mjs';
import {preview} from '../core/roster-view.mjs';
import {artFor} from '../core/live-render.mjs';
import {visualPose,poseAge} from '../core/render.mjs';
import {createBodyMotion,shiftAt} from '../core/body-motion.mjs';
import {attackTransfer} from '../core/attack-motion.mjs';

const project=withPulseTuning(JSON.parse(readFileSync(new URL('../project.json',import.meta.url))));
test('roster attacks keep both soles planted and the original drawing on every active tick',()=>{
    let forms=0;
    for(const {id} of project.characters){
        const {state}=createMatch(project,{ids:[id,'guy']});
        const base=state.fighters[0].spec;
        const display=preview(s=>s,()=>{},roster,artFor);
        for(const spec of [base,buildAlterSpec(base)].filter(Boolean)){
            forms++;
            state.fighters[0].spec=spec;
            const [a,b]=display(state).fighters;
            const solver=createBodyMotion();
            for(const [name,move] of Object.entries(a.spec.moves)){
                const {startup,active,recovery}=move;
                a.state=name;
                a.y=name.startsWith('air-')?-70:0;
                let pulled=false,followed=false;
                for(const facing of [-1,1]){
                    a.facing=facing;
                    for(let i=0;i<startup+active+recovery;i++){
                        state.tick++;a.age=i+1;
                        a.x+=facing*2;
                        b.x=a.x+facing*80;
                        const age=solver.follow(0,a,state,poseAge(a.spec,name,a.age));
                        assert.equal(age,i);
                        const view=visualPose(a.spec,name,age,facing);
                        const pose=solver.solve(0,a,b,state,view);
                        if(name==='hp'&&i===2){
                            const far={...b,x:b.x+facing*380};
                            assert.deepEqual(solver.solve(0,a,far,state,view),pose);
                        }
                        if(i>=startup&&i<startup+active){
                            assert.equal(pose,null,id+' '+name+' contact '+i);
                            continue;
                        }
                        if(!pose)continue;
                        assert.equal(shiftAt(pose,.05),0);
                        assert.equal(pose.tall,1);
                        assert.equal(pose.arm,0);
                        assert.equal(pose.trail,0);
                        assert.equal(pose.head,pose.shoulder);
                        assert.ok(Math.abs(pose.shoulder)<=7);
                        if(i<startup&&pose.shoulder<0)pulled=true;
                        if(i>=startup+active&&pose.shoulder>0)followed=true;
                        if(i===startup+active+recovery-1)assert.ok(pose.shoulder===0);
                    }
                }
                if(name==='hp')assert.ok(pulled&&followed,id);
            }
        }
    }
    assert.equal(forms,9);
});

test('a claymore carries longer than paired sabers and a shot recoils on release',()=>{
    const move={startup:10,active:3,recovery:14};
    const pose=(id,t,extra={})=>attackTransfer({state:'hp',spec:{id},y:0},{...move,...extra},t);
    assert.ok(pose('lion-blade',7).shoulder<pose('synth-dual-saber',7).shoulder);
    assert.ok(pose('lion-blade',20).shoulder>0);
    assert.ok(pose('synth-dual-saber',20).shoulder===0);
    assert.ok(pose('astrid',14,{projectile:{}}).shoulder<0);
    assert.equal(pose('astrid',4,{noContact:true}),null);
});
