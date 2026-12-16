import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createMatch, validate} from '../core/engine.mjs';
import {alterImage,buildAlterSpec} from '../core/alter-form.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const b=project.characters.find(character=>character.id==='arcane-katana-mage');
const start=(options={})=>{
    const log=[];
    const match=createMatch(project,{ids:['arcane-katana-mage','guy'],stageId:'tokyo-station',observe:event=>log.push(event),...options});
    return {match,log,actor:match.state.fighters[0],target:match.state.fighters[1]};
};
const until=(match,done,limit=120)=>{for(let i=0;i<limit&&!done();i++)match.step();};
const hits=(log,move)=>log.filter(event=>event.side===0&&event.move===move&&event.outcome==='hit');
// Spend a full meter on Alter Awakening and wait for the form to take hold.
function awaken(match,actor){
    actor.meter=100;
    match.step({press:['signature']});
    until(match,()=>actor.state!=='alter-awakening',60);
}

test('Still Water answers a direct strike in either facing',()=>{
 for(const dir of [1,-1]){
 const {match,actor,target}=start();actor.x=440;target.x=actor.x+dir*52;match.step();
 const hp=actor.life,other=target.life;
 match.step({left:dir===1,right:dir===-1,press:['special']},{press:['lp']});
 assert.equal(actor.state,'still-water');
 until(match,()=>target.life<other,18);
 assert.equal(actor.life,hp);assert.ok(target.life<other);assert.equal(actor.state,'hp')
 }
})
test('Still Water leaves recovery exposed',()=>{
 const {match,actor,target}=start();target.x=actor.x+52;
 match.step({left:true,press:['special']});until(match,()=>actor.age===13,15)
 const hp=actor.life;match.step({},{press:['lp']});until(match,()=>actor.life<hp,12);assert.ok(actor.life<hp)
})
test('Violet blast stays level, Cinder Fall drops, burns repeatedly, then expires',()=>{
 for(const red of [false,true]){
 const {match,actor,target}=start();if(red)awaken(match,actor);actor.x=150;target.x=700
 match.step({press:['special']});let shots=()=>match.state.projectiles;until(match,()=>shots().length>0);let p=shots()[0];assert.ok(p)
 const y=p.y;for(let i=0;i<8;i++)match.step();assert.equal(p.y,y)
 if(!red){until(match,()=>!shots().length);assert.equal(p.y,y);continue}
 until(match,()=>p.burning,35);assert.ok(p.burning);assert.equal(p.vx,0);assert.equal(p.y,-24)
 let hp=target.life;target.x=p.x;until(match,()=>target.life<hp,5);assert.ok(target.life<hp)
 hp=target.life;until(match,()=>target.life<hp,40);assert.ok(target.life<hp)
 until(match,()=>!shots().length,130);assert.equal(shots().length,0)
 }
})
test('Crimson sword chain cancels into magic',()=>{
 const {match,actor,target,log}=start();awaken(match,actor);target.x=actor.x+68;
 for(const [button,key,held] of [['lp','lp',{}],['hp','hp',{}],['special','arcane-lance',{down:true}]]){
 match.step({...held,press:[button]});until(match,()=>hits(log,key).length>0,40);assert.ok(hits(log,key).length,key)
 }
 assert.ok(actor.combo>=3)
})

import {jumpSpin} from '../core/render.mjs';

test('B flips once in the launch direction in either form and lands upright',()=>{
    for(const red of [false,true])for(const direction of [-1,0,1]){
        const {match,actor}=start();
        if(red)awaken(match,actor);
        match.step({press:['jump'],left:direction<0,right:direction>0});
        assert.equal(actor.state,'jump');
        let peak=0;
        for(let tick=0;tick<50 && actor.y<0;tick++){
            const angle=jumpSpin(actor);
            if(direction)assert.ok(angle*direction>=peak);
            peak=Math.max(peak,Math.abs(angle));
            match.step();
        }
        assert.equal(actor.y,0);
        assert.ok(Math.abs(peak-Math.abs(direction)*2*Math.PI)<1e-6);
        assert.equal(jumpSpin(actor),0);
    }
});

test('an air attack interrupts the flip',()=>{
    const {match,actor}=start();
    match.step({press:['jump'],right:true});
    for(let i=0;i<8;i++)match.step();
    assert.ok(jumpSpin(actor)>0);
    match.step({press:['lp']});
    assert.equal(actor.state,'air-lp');
    assert.equal(jumpSpin(actor),0);
});
