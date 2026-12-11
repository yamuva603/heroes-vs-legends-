import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['guy','guy'],stageId:'guy-dojo'};

test('O selects Guy’s standing, directional and aerial moves from either facing',()=>{
    for(const side of [0,1]){
        const toward=side===0?'right':'left',away=side===0?'left':'right';
        for(const [direction,air,expected] of [
            [{},false,'overhead'],[{[toward]:true},false,'advancing-cut'],[{[away]:true},false,'retreating-cut'],
            [{down:true},false,'crouch-hp'],[{},true,'air-hp'],[{down:true},true,'falling-slash'],
        ]){
            const match=createMatch(project,setup);
            if(air)match.state.fighters[side].y=-80;
            const inputs=[{},{}];inputs[side]={...direction,press:['arcade-heavy']};
            match.step(...inputs);
            assert.equal(match.state.fighters[side].state,expected);
        }
    }
});

test('Down+O stays a launcher when buffered during hitstop and down is released',()=>{
    const match=createMatch(project,setup);
    match.state.freeze=2;
    match.step({down:true,press:['arcade-heavy']});
    match.step();match.step();
    assert.equal(match.state.fighters[0].state,'crouch-hp');
});

test('Retreating Cut moves away without flipping its facing',()=>{
    const match=createMatch(project,setup),guy=match.state.fighters[0],start=guy.x;
    match.step({left:true,press:['arcade-heavy']});
    for(let tick=0;tick<9;tick++)match.step();
    assert(guy.x<start);
    assert.equal(guy.facing,1);
});

test('the new O mapping finishes Guy’s launcher route',()=>{
    const hits=[];
    const match=createMatch(project,{...setup,observe:e=>{if(e.outcome==='hit')hits.push(e.move);}});
    const waitFor=predicate=>{
        for(let tick=0;tick<50&&!predicate();tick++)match.step();
        assert(predicate());
    };
    match.step({down:true,press:['arcade-heavy']});
    match.step({up:true,press:['jump']});
    waitFor(()=>match.state.fighters[0].y<0);
    match.step({press:['lp']});match.step({press:['lk']});
    waitFor(()=>hits.includes('air-lk'));
    match.step({down:true,press:['arcade-heavy']});
    waitFor(()=>hits.includes('falling-slash'));
    assert.deepEqual(hits,['crouch-hp','air-lp','air-lk','falling-slash']);
});

test('neutral LP is a short jab that lands up close and misses beyond the fist',()=>{
    for(const [distance,expected] of [[70,true],[125,false]]){
        const match=createMatch(project,setup);
        const [guy,dummy]=match.state.fighters;
        dummy.x=guy.x+distance;
        const health=dummy.life;
        match.step({press:['lp']});
        assert.equal(guy.state,'lp');
        for(let tick=0;tick<20;tick++)match.step();
        assert.equal(dummy.life<health,expected);
    }
});

