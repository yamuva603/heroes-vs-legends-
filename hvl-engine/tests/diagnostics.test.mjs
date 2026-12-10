import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {startSession, recordTick, replaySession} from '../core/diagnostics.mjs';

const project = JSON.parse(readFileSync(new URL('../project.json', import.meta.url)));
const baseline = process.env.HVL_BASELINE_ENGINE ?
    (await import(process.env.HVL_BASELINE_ENGINE)).createMatch : createMatch;

test('recording preserves simulation and supports JSON replay from hitstop', () => {
    const settings = {training: {enabled:true, infiniteMeter:true}};
    const trace = [];
    const match = createMatch(project, {...settings, observe:event=>trace.push(event)});
    const control = baseline(project, settings);
    for (const game of [match, control]) {
        game.state.fighters[0].x=600;
        game.state.fighters[1].x=657;
        game.step({press:['lk']});
        while (!game.state.freeze) game.step();
    }
    const session = startSession(project,settings,match.state);
    for (let i=0;i<160;i++) {
        trace.length=0;
        const inputs = [i===0?{press:['hp']}:i===35?{press:['special']}:i===80?{press:['jump']}:
            i>95&&i<110?{left:true}:i===130?{press:['lp']}: {},{}];
        match.step(...inputs);control.step(...inputs);
        assert.deepEqual(match.state,control.state);
        recordTick(session,match,inputs,trace);
    }
    const events=session.ticks.flatMap(tick=>tick.events);
    assert(events.some(event=>event.kind==='action'&&event.delayTicks>0));
    assert(events.some(event=>event.kind==='cancel'));
    assert(events.some(event=>event.kind==='contact'&&event.outcome==='hit'&&event.combo>=2));
    assert(events.some(event=>event.kind==='miss'||event.outcome==='miss'));
    assert(session.ticks.some(tick=>tick.poses.some(pose=>pose.phase==='active')));
    const imported=JSON.parse(JSON.stringify(session)),replay=replaySession(imported);
    while(!replay.done)replay.step();
    assert.deepEqual(replay.match.state,match.state);
    imported.ticks[0].state.freeze+=1;
    assert.throws(()=>replaySession(imported).step(),/diverged at simulation tick/);
});

test('training guards report blocked collision and effective dummy input', () => {
    const settings={training:{enabled:true,dummy:'block'}};
    const trace=[];
    const match=createMatch(project,{...settings,observe:event=>trace.push(event)});
    match.state.fighters[0].x=600;match.state.fighters[1].x=657;
    const session=startSession(project,settings,match.state);
    for(let i=0;i<30;i++){
        trace.length=0;
        const inputs=[i===0?{down:true,press:['lk']}:{},{}];
        match.step(...inputs);recordTick(session,match,inputs,trace);
    }
    const events=session.ticks.flatMap(tick=>tick.events);
    assert(events.some(event=>event.kind==='effective-input'&&event.inputs[1].down));
    assert(events.some(event=>event.outcome==='blocked'&&event.intersects&&event.hitbox&&event.hurtbox));
});
