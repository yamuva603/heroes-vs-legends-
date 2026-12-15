import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const settings={ids:['guy','guy'],stageId:'tokyo-station'};

test('down then up produces a taller jump for Guy while ordinary jumps keep their speed',()=>{
    const normal=createMatch(project,settings),superJump=createMatch(project,settings);
    normal.step({press:['jump'],up:true});
    superJump.step({down:true});
    superJump.step({press:['jump'],up:true});
    assert(normal.state.fighters[0].vy<0);
    assert(superJump.state.fighters[0].vy<normal.state.fighters[0].vy-2);
});

test('pushblock queues through freeze, creates space over several ticks and only fires once per block',()=>{
    for(const side of [0,1]){
        const events=[];
        const match=createMatch(project,{...settings,observe:event=>events.push(event)});
        const [a,b]=match.state.fighters;
        a.x=630;b.x=684;
        const defender=match.state.fighters[side],attacker=match.state.fighters[1-side];
        const away=side===0?'left':'right';
        const input=[{},{}];
        input[side]={[away]:true};input[1-side]={press:['lp']};
        match.step(...input);input[1-side]={};
        while(match.state.tick<15&&!match.state.freeze)match.step(...input);
        assert.equal(defender.state,'block');
        const spacing=Math.abs(attacker.x-defender.x);
        input[side]={[away]:true,press:['pushblock']};
        match.step(...input);
        assert(!events.some(event=>event.kind==='pushblock'),'Queued until hitstop ends');
        for(let i=0;i<15;i++)match.step(...input);
        assert.equal(events.filter(event=>event.kind==='pushblock').length,1);
        assert(Math.abs(attacker.x-defender.x)>spacing+30);
    }
});

test('pushblock input cannot activate from idle or hitstun',()=>{
    const events=[];
    const match=createMatch(project,{...settings,observe:event=>events.push(event)});
    match.step({press:['pushblock']});
    match.state.fighters[0].state='hit';
    match.state.fighters[0].stun=8;
    match.step({press:['pushblock']});
    assert(!events.some(event=>event.kind==='pushblock'));
    assert.equal(match.state.fighters[0].state,'hit');
});
