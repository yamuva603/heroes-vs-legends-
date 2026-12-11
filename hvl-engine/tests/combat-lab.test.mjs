import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';
import {makeCombatLab} from '../combat-lab.mjs';

const stock=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const settings={ids:['lab-bolt','lab-cinder'],training:{enabled:true,infiniteHealth:true}};
function lab(){
    const project=makeCombatLab(stock),log=[];
    return {project,log,game:createMatch(project,{...settings,observe:event=>log.push(event)})};
}
function until(game,condition){
    for(let tick=0;tick<45&&!condition();tick++)game.step();
    assert(condition(),'Timed out waiting for combo event at tick '+game.state.tick);
}
const hits=log=>log.filter(event=>event.source==='fighter'&&event.outcome==='hit');

test('ground chain accepts early presses and rewards three confirmed contacts',()=>{
    const {game,log}=lab();
    game.step({press:['lp']});game.step({press:['lk']});
    until(game,()=>hits(log).some(event=>event.move==='lk'));
    game.step({press:['hp']});
    until(game,()=>hits(log).some(event=>event.move==='hp'));
    assert.deepEqual(hits(log).map(event=>event.move),['lp','lk','hp']);
    assert.equal(game.state.fighters[0].combo,3);
    assert(log.some(event=>event.kind==='action'&&event.move==='lk'&&event.delayTicks>=4));
});

test('launcher buffers a jump follow-up and airborne lights hit a stunned target',()=>{
    const {game,log}=lab();
    game.step({down:true,press:['hp']});
    game.step({press:['jump']});
    until(game,()=>game.state.fighters[0].y<0&&game.state.fighters[1].y<0);
    game.step({press:['lp']});
    game.step({press:['lk']});
    until(game,()=>hits(log).some(event=>event.move==='air-lk'));
    assert.deepEqual(hits(log).map(event=>event.move),['crouch-hp','air-lp','air-lk']);
    assert.equal(game.state.fighters[0].combo,3);
});

test('dash follows player direction, opens for normals and airborne movement reverses',()=>{
    const {game,log}=lab(),actor=game.state.fighters[0];
    game.step({left:true,press:['dash']});
    assert(actor.vx<0);
    game.step();game.step({press:['lp']});
    assert(log.some(event=>event.kind==='action'&&event.move==='lp'));
    until(game,()=>actor.state==='idle');
    game.step({right:true,press:['jump']});
    assert(actor.vx>0);
    for(let tick=0;tick<5;tick++)game.step({left:true});
    assert(actor.y<0&&actor.vx<0);
});

test('impact spark is inside the actual overlap and lab replay verifies the recorded state',()=>{
    const {game,project}=lab();
    const session=startSession(project,settings,game.state);
    let impact;
    for(let i=0;i<22;i++){
        const inputs=i===0?[{press:['lp']},{}]:[{},{}];
        game.step(...inputs);recordTick(session,game,inputs,[]);
        impact??=game.state.events.find(event=>event.kind==='hit');
    }
    assert(impact?.contact);
    for(const box of Object.values(impact.contact)){
        assert(impact.x>=box.x&&impact.x<=box.x+box.w&&impact.y>=box.y&&impact.y<=box.y+box.h);
    }
    const replay=replaySession(JSON.parse(JSON.stringify(session)));
    while(!replay.done)replay.step();
    assert.equal(replay.match.state.tick,game.state.tick);
});
