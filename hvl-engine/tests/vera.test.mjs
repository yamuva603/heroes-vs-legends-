import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=['vera-strike','pulseforge-reactor'],stageId='guy-dojo';
const hasHit=(e,move)=>e.outcome==='hit'&&e.move===move;
function wait(match,predicate){
    for(let tick=0;tick<55&&!predicate();tick++)match.step();
    assert(predicate());
}

test('Vera accelerates faster than Pulseforge and has twelve standard attack slots',()=>{
    const match=createMatch(project,{ids,stageId});
    const [vera,pulse]=match.state.fighters;
    const initial=match.state.fighters.map(a=>a.x);
    for(let tick=0;tick<9;tick++)match.step({left:true},{right:true});
    assert(initial[0]-vera.x>pulse.x-initial[1]);
    for(const prefix of ['','crouch-','air-'])for(const button of ['lp','lk','hp','hk'])
        assert(vera.spec.moves[prefix+button]);
});
test('Violet Rush uses an arcade motion, closes distance and can extend a grounded chain',()=>{
    const contacts=[];
    const match=createMatch(project,{ids,stageId,observe:e=>{if(e.side===0&&e.outcome)contacts.push(e);}});
    const [vera,pulse]=match.state.fighters;
    vera.meter=50;pulse.x=vera.x+65;
    match.step({press:['lp']});
    wait(match,()=>contacts.some(e=>hasHit(e,'lp')));
    match.step({press:['hp']});
    wait(match,()=>contacts.some(e=>hasHit(e,'hp')));
    match.step({down:true});match.step({down:true,right:true});match.step({right:true,press:['hk']});
    wait(match,()=>contacts.some(e=>hasHit(e,'violet-rush')));
    assert.equal(vera.meter,44);
    match.step({press:['lk']});
    wait(match,()=>contacts.some(e=>hasHit(e,'lk')));
    assert.deepEqual(contacts.filter(e=>e.outcome==='hit').map(e=>e.combo),[1,2,3,4]);
});
test('Vera can assist and tag in using the shared team system',()=>{
    const match=createMatch(project,{ids:['guy','pulseforge-reactor'],stageId,teamPlay:true,
        teams:[['guy','vera-strike'],['pulseforge-reactor','guy']]});
    match.step({press:['assist']});
    assert.equal(match.state.assists[0]?.id,'vera-strike');
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,'vera-strike');
});

test('Violet Dive is directional, preserves normal HK and punishes a low whiff with landing recovery',()=>{
    for(const side of [0,1]){
        const chosen=side===0?ids:[ids[1],ids[0]];
        const events=[];
        const match=createMatch(project,{ids:chosen,stageId,observe:e=>events.push(e)});
        const [left,right]=match.state.fighters;
        right.x=left.x+90;
        const vera=match.state.fighters[side];
        vera.y=-86;
        const inputs=[{},{}];inputs[side]={down:true,press:['hk']};match.step(...inputs);
        assert.equal(vera.state,'violet-dive');
        wait(match,()=>events.some(e=>hasHit(e,'violet-dive')));
        assert.equal(match.state.fighters[1-side].state,'knockdown');
    }
    for(const [height,down,move] of [[0,true,'crouch-hk'],[-75,false,'air-hk']]){
        const match=createMatch(project,{ids,stageId}),vera=match.state.fighters[0];
        vera.y=height;match.step({down,press:['hk']});assert.equal(vera.state,move);
    }
    const match=createMatch(project,{ids,stageId}),[vera,pulse]=match.state.fighters;
    pulse.x=vera.x+360;vera.y=-68;
    match.step({down:true,press:['hk']});
    wait(match,()=>vera.state==='land');
    assert.equal(vera.stun,11);
    assert.equal(pulse.life,pulse.spec.life);
});

test('Vera CPU lands Rush, Spark and Dive as combo follow-ups',()=>{
    for(const side of [0,1]){
        const hits=new Set();
        const roster=side===0?ids:[ids[1],ids[0]];
        const bots=side===0?[true,false]:[false,true];
        const match=createMatch(project,{ids:roster,stageId,bots,observe:e=>{
            if(e.side===side&&e.outcome==='hit'&&e.combo>=2)hits.add(e.move);
        },training:side===0?{enabled:true,infiniteHealth:true,infiniteBoth:true,spacing:74}:undefined,
        seconds:60});
        match.state.fighters[side].meter=65;
        for(let tick=0;tick<1200;tick++){
            if(side===1)match.state.fighters[0].life=match.state.fighters[0].spec.life;
            match.step();
        }
        for(const move of ['violet-rush','special','violet-dive'])assert(hits.has(move),move+' on P'+(side+1));
    }
});
