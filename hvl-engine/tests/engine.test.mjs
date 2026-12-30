import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createMatch, validate, fixedClock, animationFrame, boxAt} from '../core/engine.mjs';
import {stockRoster,upgradeStockArt} from '../core/stock-roster.mjs';
import {resolveAsset as offlineAsset} from '../core/assets.mjs';
import {recoilOf as hitPose} from '../core/hit-feel.mjs';
import {createFx as liveFx} from '../core/live-fx.mjs';
const config=JSON.parse(await readFile(new URL('../project.json',import.meta.url)));
const make=(options)=>createMatch(structuredClone(config),options);
const steps=(g,count,a={},b={})=>{for(let n=0;n<count;n++)g.step(a,b);};
const close=g=>{g.state.fighters[0].x=600;g.state.fighters[1].x=656;};

test('old built-in art is refreshed without replacing imported frames or gameplay',()=>{
    const saved=structuredClone(config),[guy,pulse]=saved.characters;
    guy.animations.hit.frames[0].image=pulse.animations.hit.frames[0].image;
    guy.visualModels={stale:{}};guy.visualModel='stale';guy.life+=12;
    pulse.animations.idle.frames[0].image='asset:my-drawing';
    saved.characters.push({id:'volt'});
    saved.teamMode.rosters[0].push('volt');
    const clean=upgradeStockArt(saved,config);
    assert.equal(clean.characters[0].visualModels,undefined);
    assert.deepEqual(clean.characters[0].animations.hit,config.characters[0].animations.hit);
    assert.equal(clean.characters[0].life,guy.life);
    assert.deepEqual(clean.characters[1],pulse);
    assert.equal(clean.characters.length,8);
    assert.ok(!clean.teamMode.rosters.flat().includes('volt'));
    assert.equal(saved.characters.length,9);
    assert.deepEqual(stockRoster(clean),clean);
    assert.deepEqual(upgradeStockArt(clean,config),clean);
});

test('offline duplicate image names resolve directly and missing references fail closed',()=>{
    const files={walk:'data:image/png;base64,AA==',back:'embedded:walk',missing:'embedded:none'};
    assert.equal(offlineAsset({},'back',files),files.walk);
    assert.equal(offlineAsset({},'missing',files),null);
});

test('every live fighter holds its guard and keeps its proportions on impact',()=>{
    const fx=liveFx();
    for(const spec of config.characters){
        const actor={spec,state:'idle',age:1,y:0,stun:12};
        const view={scale:[spec.scale,spec.scale],sample:{frame:spec.animations.idle.frames.at(-1)}};
        assert.equal(fx.squash(actor,view).sample.frame,spec.animations.idle.frames[0]);
        actor.state='hit';
        for(const zone of ['head','body','low','slam','launch']){
            const pose=hitPose({zone,strength:'heavy',dir:1},actor);
            assert.deepEqual([pose.lean,pose.sx,pose.sy],[0,1,1]);
            assert.equal(fx.squash(actor,view),view);
        }
    }
});

test('fixed simulation clock is invariant across render cadence',()=>{
    for(const fps of [30,60,144]){let ticks=0;const tick=fixedClock(()=>ticks++);for(let i=0;i<fps;i++)tick(1/fps);assert.equal(ticks,60);}
});
test('different fighters retain their own moves, physics and assets',async()=>{
    validate(config);assert.notEqual(config.characters[0].speed,config.characters[1].speed);
    for(const c of config.characters){
        const moveCounts={guy:30,'pulseforge-reactor':27,overload:26,'lion-blade':26,'vera-strike':26,astrid:26,'synth-dual-saber':26,'arcane-katana-mage':27};
        assert.equal(Object.keys(c.moves).length,moveCounts[c.id],c.id);
        for(const a of Object.values(c.animations))for(const f of a.frames){
            const png=await readFile(new URL('../'+f.image,import.meta.url));
            if(f.image.endsWith('.svg')){assert.match(png.toString('utf8'),/<svg[^>]+width="288"[^>]+height="256"/);}
            else {assert.equal(png.toString('ascii',12,16),'IHDR');
                if(f.crop)assert.ok(f.crop[0]+f.crop[2]<=png.readUInt32BE(16)&&f.crop[1]+f.crop[3]<=png.readUInt32BE(20));}
        }
    }
});
test('bad identifiers, frame durations, anchors and spawn positions are rejected',()=>{
    for(const mutate of [
        c=>c.characters[1].id=c.characters[0].id,
        c=>c.characters[0].animations.idle.frames[0].ticks=0,
        c=>c.characters[0].animations.idle.frames[0].anchor=[2],
        c=>c.stage.spawn=[400,401],
    ]){const c=structuredClone(config);mutate(c);assert.throws(()=>validate(c));}
});
test('walking, gravity, crossup facing, stage boundary and pushboxes',()=>{
    const g=make();const [a,b]=g.state.fighters;
    steps(g,9,{right:true});assert.ok(a.x>config.stage.spawn[0]);assert.equal(a.state,'walk');
    g.step({press:['jump']});assert.ok(a.y<0);
    steps(g,65);assert.equal(a.y,0);
    a.x=b.x+80;g.step();assert.equal(a.facing,-1);
    steps(g,240,{right:true});assert.ok(a.x<=config.stage.width-a.spec.push);
    a.x=b.x;g.step();assert.ok(Math.abs(a.x-b.x)>=a.spec.push+b.spec.push);
});
test('pose-specific input routes standing, crouching and airborne attacks',()=>{
    const g=make();const [a]=g.state.fighters;g.step({press:['lp']});assert.equal(a.state,'lp');
    steps(g,40);g.step({press:['hk'],down:true});assert.equal(a.state,'crouch-hk');
    steps(g,48);g.step({press:['jump']});g.step({press:['lk']});assert.equal(a.state,'air-lk');
});
test('active collision, damage, mirrored box, one hit and hitstop',()=>{
    const g=make();close(g);const [a,b]=g.state.fighters;
    const mirrored=boxAt({...a,facing:-1},{x:12,y:-20,w:40,h:20});
    assert.equal(mirrored.x,a.x-52);
    const initial=b.life;g.step({press:['lp']});steps(g,a.spec.moves.lp.startup-1);
    assert.equal(b.life,initial);g.step();assert.ok(b.life<initial);assert.equal(b.state,'hit');
    const hp=b.life,age=a.age;g.step();assert.equal(a.age,age);steps(g,20);assert.equal(b.life,hp);
});
test('standing guard, low guard and throw bypass',()=>{
    const g=make();close(g);const b=g.state.fighters[1],hp=b.life;
    g.step({press:['lp']},{right:true});steps(g,22,{}, {right:true});
    assert.equal(b.life,hp);
    const low=make();close(low);const other=low.state.fighters[1];
    low.step({down:true,press:['lk']},{right:true});steps(low,20,{}, {right:true});
    assert.ok(other.life<other.spec.life);
    const grab=make();close(grab);grab.step({press:['throw']},{right:true});steps(grab,12,{}, {right:true});
    assert.equal(grab.state.fighters[1].state,'knockdown');
});
test('QCF, projectile travel and disappearance on impact',()=>{
    const g=make();const [a,b]=g.state.fighters;
    g.step({down:true});g.step({down:true,right:true});g.step({right:true,press:['lp']});
    assert.equal(a.state,'special');steps(g,70);
    assert.ok(b.life<b.spec.life);assert.equal(g.state.projectiles.length,0);
});
test('cancel buffer, combo scaling, health reset, KO and timer',()=>{
    const g=make();close(g);const [a,b]=g.state.fighters;
    g.step({press:['lp']});steps(g,a.spec.moves.lp.startup);
    b.x=a.x+55;g.step({press:['lk']});steps(g,15);
    assert.ok(a.combo>=2);assert.ok(b.life>b.spec.life-a.spec.moves.lp.damage-a.spec.moves.lk.damage);
    const ko=make();close(ko);ko.state.fighters[1].life=1;
    ko.step({press:['lp']});steps(ko,12);
    assert.equal(ko.state.phase,'finish');assert.equal(ko.state.winner,0);
    const timed=make({seconds:1});steps(timed,60);assert.equal(timed.state.phase,'finish');
    const training=make({training:{enabled:true,infiniteHealth:true}});close(training);
    training.step({press:['lp']});steps(training,25);
    assert.equal(training.state.fighters[1].life,training.state.fighters[1].spec.life);
});
test('animation handles holds, loop points and missing clips explicitly',()=>{
    const clip={frames:[{ticks:2},{ticks:4},{ticks:3}],loop:true,loopFrom:1};
    assert.equal(animationFrame(clip,2).index,1);assert.equal(animationFrame(clip,9).index,1);
    assert.equal(animationFrame({...clip,loop:false},100).index,2);assert.equal(animationFrame(null,0),null);
});
test('scripted match replay is deterministic',()=>{
    function replay(){const g=make();for(let i=0;i<120;i++)g.step(i<30?{right:true}:i===40?{press:['special']}:{});return g.state;}
    assert.deepEqual(replay(),replay());
});

test('Volt is retired from the playable roster and team defaults',()=>{
    assert.ok(!config.characters.some(c=>c.id==='volt'));
    assert.ok(!config.defaultFighters.includes('volt'));
    assert.ok(!config.teamMode.rosters.flat().includes('volt'));
});

import {tunePulseforge} from '../pulse-tuning.mjs';
test('Pulseforge tuning preserves contact, damage and the original project',()=>{
    const base=config.characters.find(c=>c.id==='pulseforge-reactor');
    const fast=tunePulseforge(base);
    assert.equal(base.speed,5);
    assert.equal(fast.speed,6);
    assert.equal(fast.moves.lp.startup,3);
    assert.equal(fast.moves.lp.recovery,8);
    for(const [id,m] of Object.entries(fast.moves)){
        assert.equal(m.active,base.moves[id].active);
        assert.equal(m.damage,base.moves[id].damage);
        if(/(lp|hp|lk|hk)$/.test(id))assert.equal(fast.animations[id].frames.reduce((a,f)=>a+f.ticks,0),m.startup+m.active+m.recovery);
    }
    assert.equal(tunePulseforge(base,[100,100,100]).speed,base.speed);
    assert.equal(tunePulseforge(base,[100,100,110]).scale,1.1);
});
