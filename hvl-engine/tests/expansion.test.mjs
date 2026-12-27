import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {challenge,circuit,stories} from '../core/circuits.mjs';
import {previewFight} from '../core/prediction.mjs';
import {impact,rebound,movementOptions} from '../core/impact.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const roster=Object.keys(stories);
import {FINISHERS} from '../core/fighter-traits.mjs';
import {smartSparInput} from '../core/smart-spar.mjs';
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
test('both heavy button layouts spend a full bar and trigger one named super per fighter',()=>{
    for(const c of project.characters)for(const button of ['arcade-heavy','hp']){
        const {state:s,step}=createMatch(arcade,{ids:[c.id,'guy']});
        const [a,b]=s.fighters;
        a.meter=100;b.x=s.stage.width-b.spec.push-38;a.x=b.x-74;
        step({press:[button,'hk']});
        assert.equal(a.meter,0,c.id);
        assert.equal(a.state,FINISHERS[c.id].move,c.id);
        assert.equal(s.events.find(e=>e.kind==='super')?.name,FINISHERS[c.id].name);
        const events=[];
        for(let i=0;i<130;i++){step();events.push(...s.events);}
        const hits=events.filter(e=>e.kind==='hit');
        assert.equal(hits.length,a.spec.moves[FINISHERS[c.id].move].windows?.length??1,c.id);
        assert.equal(hits.at(-1).force,2);
        assert.equal(events.filter(e=>e.kind==='wall').length,hits.at(-1).lift?0:1,c.id);
    }
});

test('a CPU confirms a close super, respects cooldown and will not spend on block',()=>{
    for(const c of project.characters){
        const {state:s}=createMatch(arcade,{ids:[c.id,'guy']});
        const [a,b]=s.fighters;
        Object.assign(a,{state:'lp',meter:100,attackOutcome:'hit',combo:2});
        Object.assign(b,{state:'hit',stun:16,x:a.x+70});
        const choose=()=>smartSparInput(a,b,s,0,true,true,true,'hard',true).press;
        assert.deepEqual(choose(),['hp','hk'],c.id);
        a.moveReady={[FINISHERS[c.id].move]:90};
        assert.notDeepEqual(choose(),['hp','hk']);
        a.moveReady={};a.attackOutcome='block';b.state='block';
        assert.notDeepEqual(choose(),['hp','hk']);
    }
});

for(const c of project.characters)test(c.id+' confirms medium into launcher, jump, air light, medium and heavy',()=>{
    const {state:s,step}=createMatch(arcade,{ids:[c.id,'pulseforge-reactor']});
    const [a,b]=s.fighters;b.x=a.x+70;
    for(const [button,held] of [['mk'],['hp',{down:true}],['jump',{up:true}],['lp'],['mp'],['hk']]){
        while(s.freeze)step();
        step({press:[button],...held});
        if(button==='jump'){assert.ok(a.y<0);continue;}
        for(let i=0;i<20&&!s.events.some(e=>e.kind==='hit');i++)step();
        assert.ok(s.events.some(e=>e.kind==='hit'),button+' during '+a.state);
    }
    assert.equal(a.combo,5);
    assert.ok(b.hardLanding);
});
import {signatureClip} from '../core/showtime.mjs';
import {drawAccent} from '../core/costume.mjs';
test('All layered signature cels draw distinct art without displacing body contacts',()=>{
    for(const f of project.characters){
        const clip=f.animations[f.signature],layered=signatureClip(f,f.signature,clip);
        const track=c=>c.frames.flatMap(frame=>Array(frame.ticks).fill([frame.image,frame.crop,frame.anchor,frame.offset]));
        assert.deepEqual(track(layered),track(clip));
        for(const alternate of [false,true]){
            const art=new Set();
            for(const frame of layered.frames){
                const marks=[];
                drawAccent({fillRect(...args){marks.push([this.fillStyle,...args]);}},f,f.signature,0,frame,alternate);
                assert.ok(marks.length&&marks.every(row=>row.slice(1).every(Number.isFinite)),f.id);
                art.add(JSON.stringify(marks));
            }
            assert.equal(art.size,layered.frames.length,f.id);
        }
    }
});
test('All eight signature sequences preserve the original fight duration',()=>{
    for(const f of Object.values(project.characters)){
        const old=f.animations[f.signature],clip=signatureClip(f,f.signature,old);
        const ticks=c=>c.frames.reduce((s,v)=>s+v.ticks,0);
        assert.equal(ticks(clip),ticks(old));
        assert.ok(clip.frames.length>=8&&clip.frames.length<=12&&clip.frames.every(v=>v.ticks>0),f.id);
    }
});
test('Tournament eliminates half the field, survival carries damage and boss avoids mirrors',()=>{
    const t=circuit('tournament','guy',roster);
    for(const n of [8,4,2]){
        assert.equal(t.draw.length,n);
        assert.equal(t.result(0,1,()=>0),n===2?'won':'next');
    }
    const s=circuit('survival','guy',roster);
    s.result(0,.5);assert.equal(s.remaining,.62);
    assert.equal(s.result(1,.1),'out');
    assert.equal(circuit('boss','lion-blade',roster).rival,'overload');
});
test('Trial requires ordered hits by the player within a combo',()=>{
    const c=challenge([{name:'Pair',steps:[{move:'lp'},{move:'mp'}]}]);
    const hit=(move,combo)=>c.observe({side:0,outcome:'hit',move,combo});
    hit('lp',1);hit('mp',1);assert.ok(c.recipe);
    hit('lp',1);assert.ok(hit('mp',2));assert.ok(!c.recipe);
});
test('Predicted inputs never change confirmed positions and can be resimulated',()=>{
    const settings={ids:['guy','lion-blade']},game=createMatch(project,settings);
    const predict=previewFight(project,settings),s=game.state,x=s.fighters[0].x;
    const sample=()=>predict(s,Array.from({length:4},()=>[{right:true},{}])).fighters[0].x;
    assert.ok(sample()>x);game.step({left:true});const next=s.fighters[0].x;
    assert.equal(sample(),sample());assert.equal(s.fighters[0].x,next);
    assert.equal(predict(s,[]),s);
});
test('Perfect guard, single air dash, late tech and one wall rebound',()=>{
    const {fighters:[a,b],stage}=createMatch(project,{ids:['guy','lion-blade']}).state;
    const events=[],emit=k=>events.push(k);
    b.guardTick=2;b.stun=10;impact(a,b,{},true,4,emit,1,true);
    assert.equal(b.stun,2);
    a.y=-60;
    for(let i=0;i<2;i++)movementOptions(a,{press:['dash']},5+i,emit,0);
    b.y=-20;b.state='hit';movementOptions(b,{press:['jump']},7,emit,1);
    b.stun=10;b.bounce='wall';b.x=b.spec.push;b.vx=-7;
    rebound(b,stage,emit,1);rebound(b,stage,emit,1);
    assert.deepEqual(events,['perfect','burst','tech','wall']);
});
