import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=['vera-strike','pulseforge-reactor'],stageId='tokyo-station';
const hasHit=(e,move)=>e.outcome==='hit'&&e.move===move;
function wait(match,predicate){
    for(let tick=0;tick<55&&!predicate();tick++)match.step();
    assert(predicate());
}

test('Vera accelerates faster than Pulseforge and has twelve standard attack slots',()=>{
    const match=createMatch(project,{ids,stageId});
    const [vera,pulse]=match.state.fighters;
    const initial=match.state.fighters.map(a=>a.x);
    for(let tick=0;tick<9;tick++)match.step({left:true},{right:true});
    assert(initial[0]-vera.x>pulse.x-initial[1]);
    for(const prefix of ['','crouch-','air-'])for(const button of ['lp','lk','hp','hk'])
        assert(vera.spec.moves[prefix+button]);
});
test('Violet Rush uses an arcade motion, closes distance and can extend a grounded chain',()=>{
    const contacts=[];
    const match=createMatch(project,{ids,stageId,observe:e=>{if(e.side===0&&e.outcome)contacts.push(e);}});
    const [vera,pulse]=match.state.fighters;
    vera.meter=50;pulse.x=vera.x+65;
    match.step({press:['lp']});
    wait(match,()=>contacts.some(e=>hasHit(e,'lp')));
    match.step({press:['hp']});
    wait(match,()=>contacts.some(e=>hasHit(e,'hp')));
    match.step({down:true});match.step({down:true,right:true});match.step({right:true,press:['hk']});
    wait(match,()=>contacts.some(e=>hasHit(e,'violet-rush')));
    assert.equal(vera.meter,74);
    match.step({press:['lk']});
    wait(match,()=>contacts.some(e=>hasHit(e,'lk')));
    assert.deepEqual(contacts.filter(e=>e.outcome==='hit').map(e=>e.combo),[1,2,3,4]);
});
test('Vera can assist and tag in using the shared team system',()=>{
    const match=createMatch(project,{ids:['guy','pulseforge-reactor'],stageId,teamPlay:true,
        teams:[['guy','vera-strike'],['pulseforge-reactor','guy']]});
    match.step({press:['assist']});
    assert.equal(match.state.assists[0]?.id,'vera-strike');
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,'vera-strike');
});

test('Violet Dive is directional, preserves normal HK and punishes a low whiff with landing recovery',()=>{
    for(const side of [0,1]){
        const chosen=side===0?ids:[ids[1],ids[0]];
        const events=[];
        const match=createMatch(project,{ids:chosen,stageId,observe:e=>events.push(e)});
        const [left,right]=match.state.fighters;
        right.x=left.x+90;
        const vera=match.state.fighters[side];
        vera.y=-86;
        const inputs=[{},{}];inputs[side]={down:true,press:['hk']};match.step(...inputs);
        assert.equal(vera.state,'violet-dive');
        wait(match,()=>events.some(e=>hasHit(e,'violet-dive')));
        assert.equal(match.state.fighters[1-side].state,'knockdown');
    }
    for(const [height,down,move] of [[0,true,'crouch-hk'],[-75,false,'air-hk']]){
        const match=createMatch(project,{ids,stageId}),vera=match.state.fighters[0];
        vera.y=height;match.step({down,press:['hk']});assert.equal(vera.state,move);
    }
    const match=createMatch(project,{ids,stageId}),[vera,pulse]=match.state.fighters;
    pulse.x=vera.x+360;vera.y=-68;
    match.step({down:true,press:['hk']});
    wait(match,()=>vera.state==='land');
    assert.equal(vera.stun,11);
    assert.equal(pulse.life,pulse.spec.life);
});

test('Vera CPU lands Rush, Spark and Dive as combo follow-ups',()=>{
    for(const side of [0,1]){
        const hits=new Set();
        const roster=side===0?ids:[ids[1],ids[0]];
        const bots=side===0?[true,false]:[false,true];
        const match=createMatch(project,{ids:roster,stageId,bots,observe:e=>{
            if(e.side===side&&e.outcome==='hit'&&e.combo>=2)hits.add(e.move);
        },training:side===0?{enabled:true,infiniteHealth:true,infiniteBoth:true,spacing:74}:undefined,
        seconds:60});
        match.state.fighters[side].meter=65;
        for(let tick=0;tick<1800;tick++){
            if(side===1)match.state.fighters[0].life=match.state.fighters[0].spec.life;
            match.step();
        }
        for(const move of ['violet-rush','special','violet-dive'])assert(hits.has(move),move+' on P'+(side+1));
    }
});

const veraSpec=project.characters.find(character=>character.id==='vera-strike');
test('Violet Crescent: 623+HK or Down-Toward+Special flips up into a knockdown anti-air',()=>{
    for(const inputs of [[{right:true},{down:true},{down:true,right:true,press:['hk']}],[{down:true,right:true,press:['special']}]]){
        const match=createMatch(project,{ids,stageId}),[vera]=match.state.fighters;
        for(const input of inputs)match.step(input);
        assert.equal(vera.state,'violet-crescent');
    }
    const events=[];
    const match=createMatch(project,{ids,stageId,training:{enabled:true,infiniteHealth:true},observe:e=>events.push(e)});
    const [vera,pulse]=match.state.fighters;
    pulse.x=vera.x+70;pulse.y=-95;pulse.vy=2;pulse.state='jump';
    match.step({down:true,right:true,press:['special']});
    wait(match,()=>events.some(e=>hasHit(e,'violet-crescent')));
    assert.equal(pulse.state,'knockdown');
    const frames=veraSpec.animations['violet-crescent'].frames;
    assert.ok(frames.every(f=>!f.rotation));
    assert.equal(new Set(frames.slice(2,5).map(f=>f.crop?.join(','))).size,3);
});

test('Phantom Spin: 214+HK or Toward+Special travels forward for three hits; Away+Special stays Violet Spark',()=>{
    for(const inputs of [[{down:true},{down:true,left:true},{left:true,press:['hk']}],[{right:true,press:['special']}]]){
        const match=createMatch(project,{ids,stageId}),[vera]=match.state.fighters;
        for(const input of inputs)match.step(input);
        assert.equal(vera.state,'phantom-spin');
    }
    {
        const match=createMatch(project,{ids,stageId}),[vera]=match.state.fighters;
        match.step({left:true,press:['special']});
        assert.equal(vera.state,'special','back+Special is still Violet Spark');
    }
    const events=[];
    const match=createMatch(project,{ids,stageId,training:{enabled:true,infiniteHealth:true},observe:e=>events.push(e)});
    const [vera,pulse]=match.state.fighters;
    pulse.x=vera.x+110;
    const start=vera.x;
    match.step({right:true,press:['special']});
    wait(match,()=>vera.state!=='phantom-spin');
    assert.equal(events.filter(e=>hasHit(e,'phantom-spin')).length,3);
    assert.ok(vera.x-start>50,'the spin travels');
    const frames=veraSpec.animations['phantom-spin'].frames.slice(2,7);
    assert.ok(frames.every(f=>!f.flipX&&f.image.endsWith('/spin.png')));
    assert.equal(new Set(frames.map(f=>f.crop.join(','))).size,4);
});

test('Vera has a distinct flying backfist and a grounded idle loop',()=>{
    const hp=veraSpec.animations['air-hp'].frames;
    assert.equal(new Set(hp.map(f=>f.image+f.crop.join(','))).size,3);
    assert.notEqual(hp[1].image,veraSpec.animations['air-lp'].frames[1].image);
    for(const f of veraSpec.animations.idle.frames){
        assert.equal(f.anchor[1]-f.offset[1],475);
        assert.equal(f.scaleX,f.scaleY);
        assert.equal(Math.round((475-14)*f.scaleY),149);
    }
});

test('every Vera move clip lasts exactly its frame data and the CPU uses Crescent and Phantom Spin',()=>{
    for(const [move,data] of Object.entries(veraSpec.moves))
        assert.equal(veraSpec.animations[move].frames.reduce((sum,frame)=>sum+frame.ticks,0),data.startup+data.active+data.recovery,move);
    const seen={};
    for(const pair of [['vera-strike','guy'],['pulseforge-reactor','vera-strike'],['vera-strike','astrid']]){
        const side=pair.indexOf('vera-strike');
        const match=createMatch(project,{ids:pair,stageId,bots:[true,true],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true},
            observe:e=>{if(e.kind==='action'&&e.side===side)seen[e.move]=(seen[e.move]??0)+1;}});
        for(let tick=0;tick<3600;tick++)match.step();
    }
    assert.ok(seen['violet-crescent']>0&&seen['phantom-spin']>0,JSON.stringify(seen));
});
