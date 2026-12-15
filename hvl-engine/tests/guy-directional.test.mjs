import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
function training(){
    const events=[];
    const game=createMatch(project,{ids:['guy','guy'],stageId:'tokyo-station',observe:event=>events.push(event)});
    return {game,events};
}
function until(game,condition){
    for(let i=0;i<45&&!condition();i++)game.step();
    assert(condition(),'Expected action or contact at tick '+game.state.tick);
}
const hits=events=>events.filter(event=>event.outcome==='hit');

test('advancing cut closes a gap and can buffer a Crossbow cancel on either side',()=>{
    for(const side of [0,1]){
        const {game,events}=training();
        [game.state.fighters[0].x,game.state.fighters[1].x]=[580,750];
        const inputs=[{},{}];inputs[side]={press:['hp'],[side===0?'right':'left']:true};
        game.step(...inputs);
        assert.equal(game.state.fighters[side].state,'advancing-cut');
        until(game,()=>hits(events).some(event=>event.move==='advancing-cut'));
        assert(side===0?game.state.fighters[side].x>580:game.state.fighters[side].x<750);
        inputs[side]={press:['special']};game.step(...inputs);
        until(game,()=>hits(events).some(event=>event.source==='projectile'));
        assert(events.some(event=>event.kind==='action'&&event.move==='special'&&event.delayTicks>0));
    }
});

test('the advancing cut cannot cancel into Crossbow on whiff',()=>{
    const {game,events}=training();
    game.state.fighters[1].x=970;
    game.step({right:true,press:['hp']});
    for(let i=0;i<7;i++)game.step();
    game.step({press:['special']});
    for(let i=0;i<14;i++)game.step();
    assert(!events.some(event=>event.kind==='action'&&event.move==='special'));
});

test('launcher and airborne lights cancel into the dive kick, with landing recovery',()=>{
    const {game,events}=training();
    game.step({down:true,press:['hp']});game.step({press:['jump']});
    until(game,()=>events.some(event=>event.kind==='action'&&event.action==='jump'));
    game.step({press:['lp']});game.step({press:['lk']});
    until(game,()=>hits(events).some(event=>event.move==='air-lk'));
    game.step({down:true,press:['hk']});
    until(game,()=>hits(events).some(event=>event.move==='dive-kick'));
    assert.deepEqual(hits(events).map(event=>event.move),['crouch-hp','air-lp','air-lk','dive-kick']);
    assert(game.state.fighters[0].vy>0);
    until(game,()=>game.state.fighters[0].state==='land');
    assert.equal(game.state.fighters[0].stun,9);
});

test('neutral heavy and grounded down plus heavy kick keep their existing moves',()=>{
    for(const [input,state] of [[{press:['hp']},'hp'],[{down:true,press:['hk']},'crouch-hk']]){
        const {game}=training();game.step(input);
        assert.equal(game.state.fighters[0].state,state);
    }
});
