import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFx} from '../core/live-fx.mjs';
import {impactView} from '../core/impact-poses.mjs';
import {recoilOf} from '../core/hit-feel.mjs';
import {roster} from '../core/roster-data.mjs';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
function player(key){
    const spec=project.characters.find(c=>c.id===key.split('/')[0]);
    return {spec:{...spec,animations:roster[key].clips,steadyGuard:true},
        state:'hit',age:1,y:0,vy:0,facing:1,stun:18};
}
const pose=a=>({sample:{frame:a.spec.animations.hit.frames[0]},scale:[a.spec.scale,a.spec.scale],offset:[0,0]});

test('all nine forms have separate tap, push and heavy reactions without stretch or rotation',()=>{
    for(const key of Object.keys(roster)){
        const a=player(key),view=pose(a),clips=a.spec.animations;
        for(const dir of [-1,1]){
            a.facing=-dir;
            const strengths=['light','medium','heavy','super'];
            const poses=strengths.map(strength=>recoilOf({strength,dir,zone:'body'},a));
            assert.deepEqual(poses.map(p=>p.dx),[1,3,5,6]);
            for(const p of poses)assert.deepEqual([p.dir,p.sx,p.sy,p.lean],[dir,1,1,0]);
        }
        a.age=5;a.stun=2;
        for(const [strength,clip] of [['light','idle'],['medium','hit'],['heavy','reaction-low-hit']]){
            const shown=impactView(a,view,{strength,zone:'body'});
            assert(clips[clip].frames.includes(shown.sample.frame),key+' '+strength);
            assert.deepEqual(shown.scale,view.scale);
            assert.equal(shown.offset[0],0);
        }
        assert.equal(a.state,'hit');
        assert.equal(a.y,0);
        assert.deepEqual(view.offset,[0,0]);
    }
});

test('a rebound changes the air drawing by velocity and eases back to registered height',()=>{
    const a=player('synth-dual-saber'),view=pose(a),clips=a.spec.animations;
    Object.assign(a,{bounced:true,y:-1,vy:-7,reaction:{clip:'reaction-fall',age:0}});
    const up=impactView(a,view);
    assert.equal(up.sample.frame,clips['reaction-launch'].frames[0]);
    assert.equal(up.offset[1],-23);
    a.y=-64;
    assert.equal(impactView(a,view).offset[1],0);
    a.y=-1;a.vy=7;
    const down=impactView(a,view);
    assert.equal(down.sample.frame,clips['reaction-fall'].frames[0]);
    assert.equal(down.offset[1],-26);
    assert.equal(a.y,-1);
    a.throwMotion={};
    assert.equal(impactView(a,view),view);
});

test('a sweep folds before falling, but a victim landing goes straight to the floor',()=>{
    const {state}=createMatch(project),fx=createFx();
    const a=state.fighters[1];
    Object.assign(a,player('astrid'),{state:'knockdown'});
    const view=pose(a),clips=a.spec.animations;
    fx.update(state,[{kind:'hit',strength:'heavy',target:1,x:a.x,y:-15,damage:95}]);
    assert.equal(fx.squash(a,view).sample.frame,clips['reaction-low-hit'].frames[0]);
    assert.equal(fx.shake(1,{...state,freeze:8},true,1),0);
    a.age=5;
    assert.equal(fx.squash(a,view).sample.frame,clips.knockdown.frames[0]);
    a.age=0;state.tick++;
    fx.update(state,[{kind:'ground-impact',target:1,x:a.x,y:0}]);
    const down=fx.squash(a,view);
    assert.equal(down.sample.frame,clips.knockdown.frames[0]);
    assert.equal(down.offset[1],-2);
    for(const state of ['land','jump']){
        a.state=state;
        assert.equal(fx.squash(a,view),view);
    }
});
