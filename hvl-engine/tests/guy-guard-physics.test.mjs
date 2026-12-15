import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=['guy','guy'];

function contact(move,stance,side){
    const match=createMatch(project,{ids,stageId:'tokyo-station'});
    const [a,b]=match.state.fighters;
    a.x=620;b.x=700;
    const toward=side?'left':'right',away=toward;
    const inputs=[{},{}];
    inputs[side]=move==='low'?{down:true,press:['lp']}:{[toward]:true,press:[move==='overhead'?'hk':'lp']};
    inputs[1-side]={[away]:true,down:stance==='crouch',trainingHold:true};
    match.step(...inputs);inputs[side]={};
    for(let i=0;i<22;i++){
        match.step(...inputs);
        const impact=match.state.events.find(event=>event.attackLevel);
        if(impact)return impact;
    }
    assert.fail(move+' did not make contact against '+stance);
}

test('lows, overheads and mids register with the correct ground guards on both sides',()=>{
    for(const side of [0,1]){
        assert.equal(contact('low','stand',side).kind,'hit');
        assert.equal(contact('low','crouch',side).kind,'block');
        assert.equal(contact('overhead','stand',side).kind,'block');
        assert.equal(contact('overhead','crouch',side).kind,'hit');
        assert.equal(contact('mid','stand',side).kind,'block');
        assert.equal(contact('mid','crouch',side).kind,'block');
    }
});

test('Guy’s air guard ignores crouch input for an aerial overhead',()=>{
    const events=[];
    const match=createMatch(project,{ids,stageId:'tokyo-station',observe:e=>events.push(e)});
    const [a,b]=match.state.fighters;
    a.x=610;b.x=716;a.y=-65;b.y=-65;
    match.step({press:['lp']},{right:true,down:true});
    for(let i=0;i<10;i++)match.step({}, {right:true,down:true});
    assert(events.some(e=>e.move==='air-lp'&&e.outcome==='blocked'&&e.guardMode==='air'));
});

