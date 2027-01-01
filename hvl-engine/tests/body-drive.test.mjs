import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REST,driveOf,followAt,loadAt,sagAt} from '../core/body-drive.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const hero=(spec,extra={})=>({spec,x:400,y:0,vx:0,vy:0,facing:1,state:'idle',age:0,stun:0,...extra});
const fight={tick:50,freeze:0,phase:'fight'};
const near=(a,b,by)=>Math.abs(a.lean-b.lean)<=by&&Math.abs(a.sy-b.sy)<=by&&Math.abs(a.sx-b.sx)<=by;

test('a blow loads back, goes out on its first active tick and ends at rest',()=>{
    for(const spec of project.characters){
        const move=spec.moves.hp,total=move.startup+move.active+move.recovery;
        const at=age=>driveOf(hero(spec,{state:'hp',age}),fight);
        const before=Array.from({length:move.startup},(_,i)=>at(i+1)),blow=at(move.startup+1);
        assert(Math.min(...before.map(p=>p.lean))<-.04,spec.id+' loads');
        assert(blow.lean>.08&&blow.sx>1.05,spec.id+' throws');
        assert(before.every(p=>p.lean<=blow.lean));
        assert(near(at(total),REST,.02),spec.id+' settles');
        // The return is loose: no jolt from tick to tick.
        for(let t=move.startup+move.active+1;t<total;t++)assert(near(at(t),at(t+1),.09),spec.id+' '+t);
    }
    assert.deepEqual([loadAt(0),loadAt(1),followAt(1),sagAt(1)],[0,0,0,0]);
});

test('a kick leans away from its own leg and heavier blows carry further',()=>{
    for(const spec of project.characters){
        const blow=name=>driveOf(hero(spec,{state:name,age:spec.moves[name].startup+1}),fight);
        if(!spec.moves.hk.projectile)assert(blow('hk').lean<0,spec.id);
        if(!spec.moves.lp.projectile&&!spec.moves.hp.projectile)assert(blow('hp').lean>blow('lp').lean,spec.id);
    }
});

test('a struck body snaps back at once, further for harder blows, then rights itself',()=>{
    const spec=project.characters[0];
    for(const facing of [1,-1])for(const dir of [1,-1]){
        const at=(strength,age,zone='head',freeze=0)=>driveOf(hero(spec,{facing,state:'hit',stun:20,age}),{...fight,freeze},{strength,zone,dir});
        const lean=s=>Math.abs(at(s,1).lean);
        assert(lean('light')<lean('medium')&&lean('medium')<lean('heavy'));
        // The head goes the way the blow was going, whichever way they face.
        assert.equal(Math.sign(at('heavy',1).lean*facing),dir);
        assert.equal(Math.sign(at('heavy',1,'body').lean*facing),-dir);
        assert(near(at('heavy',40),REST,.001));
        assert.deepEqual(at('heavy',1,'head',6),at('heavy',1,'head',6));
        assert(Math.abs(driveOf(hero(spec,{facing,state:'block',stun:9,age:1}),fight,{strength:'heavy',zone:'head',dir}).lean)<lean('heavy')/2);
    }
});

test('falls, throws, rolls and the K.O. are left alone, and nothing is written back',()=>{
    const spec=project.characters[0];
    for(const extra of [{turn:.3},{reaction:{clip:'x'}},{throwMotion:{}},{state:'jump',y:-80},{state:'hit',stun:9,y:-40},{state:'knockdown',stun:9}])
        assert.equal(driveOf(hero(spec,extra),fight,{strength:'heavy',zone:'head',dir:1}),REST);
    assert.equal(driveOf(hero(spec,{state:'hp',age:5}),{...fight,phase:'finish'}),REST);
    const a=Object.freeze(hero(spec,{state:'hp',age:5}));driveOf(a,Object.freeze({...fight}));
    // Waiting, they breathe; the breath starts from rest.
    assert(near(driveOf(hero(spec),fight),REST,0));
    assert(new Set(Array.from({length:60},(_,age)=>driveOf(hero(spec,{age}),fight).sy)).size>=3);
});
