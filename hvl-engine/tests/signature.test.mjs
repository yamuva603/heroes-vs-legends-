import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch,validate} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const pulse='pulseforge-reactor',guy='guy',stageId='tokyo-station';
const fire={press:['signature']};
function until(match,predicate,limit=95){
    for(let tick=0;!predicate()&&tick<limit;tick++)match.step();
    assert(predicate());
}
function setup(ids,observe,options={}){
    return createMatch(project,{ids,stageId,observe,...options});
}

test('Pulse Beam is free and registers exactly three contacts in distinct windows',()=>{
    for(const block of [false,true]){
        const contacts=[];
        const match=setup([pulse,guy],e=>{if(e.side===0&&e.move==='pulse-beam'&&e.outcome)contacts.push(e);});
        const [actor,target]=match.state.fighters;
        actor.meter=60;target.x=actor.x+210;
        const guard=block?{right:true,trainingHold:true}:{};
        match.step(fire,guard);
        assert.equal(actor.state,'pulse-beam');
        assert.equal(actor.meter,60);
        assert.equal(actor.moveReady['pulse-beam'],191);
        for(let tick=0;tick<58;tick++)match.step({},guard);
        assert.deepEqual(contacts.map(e=>[e.age,e.outcome]),[[15,block?'blocked':'hit'],[20,block?'blocked':'hit'],[25,block?'blocked':'hit']]);
        assert.equal(actor.meter,60);
        assert.equal(target.life<target.spec.life,!block);
        assert.equal(match.state.projectiles.length,0);
    }
});

test('Pulse Beam is a hit-only Cross finisher and can be interrupted during charge',()=>{
    for(const guard of [{},{right:true,trainingHold:true}]){
        const trace=[];
        const match=setup([pulse,guy],e=>trace.push(e));
        const [actor,target]=match.state.fighters;
        target.x=actor.x+65;actor.meter=45;
        match.step({press:['hp']},guard);
        for(let tick=0;tick<11;tick++)match.step({},guard);
        match.step(fire,guard);
        for(let tick=0;tick<54;tick++)match.step({},guard);
        assert.equal(trace.some(e=>e.kind==='cancel'&&e.action==='pulse-beam'&&e.accepted),!guard.right);
        if(!guard.right)assert.equal(trace.filter(e=>e.outcome==='hit'&&e.move==='pulse-beam').at(-1)?.combo,4);
    }
    const match=setup([pulse,guy]);
    const [actor,target]=match.state.fighters;
    actor.meter=50;target.x=actor.x+65;
    match.step(fire,{press:['lp']});
    until(match,()=>actor.state==='hit');
    assert.equal(actor.meter,56,'spent nothing, then gained the normal 6 for being hit');
});

test('Smoke Veil moves once in the latched direction, has no hitbox, and stays punishable',()=>{
    for(const direction of [-1,1]){
        const match=setup([guy,pulse]);
        const [actor,target]=match.state.fighters;
        actor.meter=75;target.x=1000;
        const origin=actor.x;
        match.step({...fire,[direction<0?'left':'right']:true});
        assert.equal(actor.meter,75);
        for(let tick=0;tick<24;tick++)match.step({[direction<0?'right':'left']:tick<2});
        assert(Math.abs(actor.x-origin-direction*56)<.01);
        assert.equal(target.life,target.spec.life);
        assert.equal(actor.moveDirection,undefined);
        match.step(fire);
        assert.notEqual(actor.state,'smoke-veil');
        assert.equal(actor.meter,75);
    }
    const match=setup([guy,pulse]),[actor,target]=match.state.fighters;
    target.x=actor.x+61;actor.meter=60;
    match.step({...fire,right:true},{press:['lp']});
    until(match,()=>actor.state==='hit');
    assert(actor.life<actor.spec.life);
});

test('signatures are free on the ground, gated in the air, and saved cooldown survives a team tag',()=>{
    for(const id of [guy,pulse]){
        const match=setup([id,guy]),[actor]=match.state.fighters;
        match.step(fire);
        assert.equal(actor.state,actor.spec.signature,'free with an empty meter');until(match,()=>actor.state==='idle');actor.moveReady={};
        actor.y=-60;actor.meter=100;match.step(fire);
        assert.notEqual(actor.state,actor.spec.signature);
    }
    const match=setup([guy,pulse],undefined,{teamPlay:true,teams:[[guy,pulse],[pulse,guy]]});
    const actor=match.state.fighters[0];
    actor.meter=75;match.step({...fire,left:true});
    until(match,()=>actor.state==='idle');
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,pulse);
    until(match,()=>match.state.teams[0].tagCooldown===0,130);
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,guy);
    assert.equal(match.state.fighters[0].moveReady['smoke-veil'],146);
    match.step(fire);assert.notEqual(match.state.fighters[0].state,'smoke-veil');
});

test('signature configuration is validated and the beam session replays deterministically',()=>{
    const broken=structuredClone(project);
    broken.characters.find(c=>c.id===pulse).moves['pulse-beam'].effect.until=99;
    assert.throws(()=>validate(broken),/timed effect/);
    const options={ids:[pulse,guy],stageId};
    const match=createMatch(project,options);
    match.state.fighters[0].meter=80;
    const session=startSession(project,options,match.state);
    for(let i=0;i<55;i++){
        const inputs=[i===0?fire:{},{}];match.step(...inputs);recordTick(session,match,inputs,[]);
    }
    const replay=replaySession(session);
    while(!replay.done)replay.step();
    assert.equal(replay.match.state.tick,55);
});
