import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['guy','guy'],stageId:'tokyo-station'};
function until(match,condition){
    for(let i=0;i<48&&!condition();i++)match.step();
    assert(condition());
}

test('falling slash completes a four-hit combo and records scaled damage against infinite health',()=>{
    const events=[];
    const match=createMatch(project,{...setup,training:{enabled:true,infiniteHealth:true},observe:event=>events.push(event)});
    const [attacker,defender]=match.state.fighters;
    const hits=()=>events.filter(event=>event.outcome==='hit');
    match.step({down:true,press:['hp']});match.step({press:['jump']});
    until(match,()=>events.some(e=>e.kind==='action'&&e.action==='jump'));
    match.step({press:['lp']});match.step({press:['lk']});
    until(match,()=>hits().some(e=>e.move==='air-lk'));
    match.step({down:true,press:['hp']});
    until(match,()=>hits().some(e=>e.move==='falling-slash'));
    assert.deepEqual(hits().map(e=>e.move),['crouch-hp','air-lp','air-lk','falling-slash']);
    assert.equal(defender.life,defender.spec.life);
    assert.equal(attacker.combo,4);
    assert.equal(attacker.comboDamage,hits().reduce((sum,hit)=>sum+hit.damage,0));
    assert.equal(attacker.lastDamage,hits().at(-1).damage);
    assert(defender.vy>=21);
    until(match,()=>defender.y===0);
    assert.equal(defender.state,'knockdown');
    assert(match.state.events.some(e=>e.kind==='ground-impact'));
});

test('forward and reverse throws release in the intended direction from either facing',()=>{
    for(const side of [0,1])for(const reverse of [false,true]){
        const hits=[];
        const match=createMatch(project,{...setup,observe:e=>{if(e.outcome==='hit')hits.push(e);}});
        match.state.fighters[0].x=640;match.state.fighters[1].x=695;
        const [attacker,victim]=[match.state.fighters[side],match.state.fighters[1-side]];
        const facing=attacker.facing;
        const input=[{},{}];
        input[side]={press:['throw'],[reverse===(side===0)?'left':'right']:true};
        match.step(...input);
        until(match,()=>hits.length>0);
        assert.equal(hits[0].move,reverse?'reverse-throw':'throw');
        assert(victim.throwMotion);
        assert.equal(Math.sign(victim.x-attacker.x),facing,'The victim starts on the original side');
        until(match,()=>!victim.throwMotion);
        assert.equal(Math.sign(victim.x-attacker.x),reverse?-facing:facing);
        assert.equal(victim.state,'knockdown');
        assert.equal(attacker.lastDamage,hits[0].damage);
    }
});

test('blocked attacks report zero damage and do not raise combo damage',()=>{
    const results=[];
    const match=createMatch(project,{...setup,observe:e=>{if(e.outcome==='blocked')results.push(e);}});
    match.state.fighters[1].x=match.state.fighters[0].x+55;
    match.step({press:['lp']},{right:true});
    for(let i=0;i<10&&!results.length;i++)match.step({}, {right:true});
    assert.equal(results[0]?.damage,0);
    assert.equal(match.state.fighters[0].comboDamage,undefined);
});
