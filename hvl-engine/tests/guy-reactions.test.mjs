import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['guy','guy'],stageId:'tokyo-station'};

test('launcher shows a launch pose, airborne fall, and then clears the reaction',()=>{
    const match=createMatch(project,setup),victim=match.state.fighters[1];
    const seen=new Set();
    match.step({down:true,press:['hp']});
    for(let i=0;i<75;i++){
        if(victim.reaction)seen.add(victim.reaction.clip);
        match.step();
    }
    assert(seen.has('reaction-launch'));
    assert(seen.has('reaction-fall'));
    assert.equal(victim.y,0);
    assert.equal(victim.reaction,undefined);
});

test('throws carry the victim through an airborne arc and replay the landing',()=>{
    const match=createMatch(project,setup);
    match.state.fighters[0].x=620;match.state.fighters[1].x=676;
    const victim=match.state.fighters[1],positions=new Set(),session=startSession(project,setup,match.state);
    let peak=0,landed=false;
    for(let i=0;i<40;i++){
        const inputs=i===0?[{left:true,press:['throw']},{}]:[{},{}];
        match.step(...inputs);recordTick(session,match,inputs,[]);
        if(victim.throwMotion){positions.add(Math.round(victim.x));peak=Math.min(peak,victim.y);}
        landed||=match.state.events.some(event=>event.kind==='ground-impact');
    }
    assert(positions.size>=5&&peak<-25);
    assert(landed);
    assert(victim.x<match.state.fighters[0].x);
    const replay=replaySession(JSON.parse(JSON.stringify(session)));
    while(!replay.done)replay.step();
    assert.equal(replay.match.state.tick,match.state.tick);
});
