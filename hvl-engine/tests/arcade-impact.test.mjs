import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch,targetRecovery} from '../core/engine.mjs';
import {assetCache,preloadFighter,readyVisual,visualPose} from '../core/render.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const settings={ids:['guy','guy'],stageId:'guy-dojo'};

test('the walking pose retains ready artwork while its texture is decoding',()=>{
    const requested=[];
    const cache=assetCache(()=>({complete:false,naturalWidth:0,set src(url){requested.push([url,this]);}}));
    const guy=project.characters.find(character=>character.id==='guy');
    preloadFighter(guy,cache);
    const idle=visualPose(guy,'idle',0,1),walk=visualPose(guy,'walk',0,1);
    const imageFor=view=>requested.find(([url])=>url===view.sample.frame.image)?.[1];
    const idleTexture=imageFor(idle),walkTexture=imageFor(walk);
    assert(idleTexture&&walkTexture,'Both textures load before gameplay');
    Object.assign(idleTexture,{complete:true,naturalWidth:320});
    assert.equal(readyVisual(idle,null,cache),idle);
    assert.equal(readyVisual(walk,idle,cache).sample, idle.sample);
    Object.assign(walkTexture,{complete:true,naturalWidth:320});
    assert.equal(readyVisual(walk,idle,cache),walk);
});

test('air knockdown survives hitstun expiry until the victim reaches the floor',()=>{
    const match=createMatch(project,settings),[a,b]=match.state.fighters;
    a.x=605;b.x=709;a.y=-240;b.y=-235;a.state='dive-kick';a.age=4;
    match.step();
    assert.equal(b.state,'knockdown');
    assert.equal(b.hardLanding,true);
    b.stun=1;
    const frozen={x:b.x,y:b.y,age:b.age};
    match.step();
    assert.deepEqual({x:b.x,y:b.y,age:b.age},frozen);
    for(let tick=0;tick<18;tick++)match.step();
    assert(b.y<0&&b.stun===0);
    assert.equal(b.state,'knockdown');
    let landed=false;
    for(let tick=0;tick<60&&!landed;tick++){
        match.step();
        landed=match.state.events.some(event=>event.kind==='ground-impact');
    }
    assert(landed&&b.y===0&&b.stun>0);
});

test('ordinary attacks cannot reset grounded knockdown but explicit OTG moves can',()=>{
    for(const otg of [false,true]){
        const config=structuredClone(project),guy=config.characters.find(character=>character.id==='guy');
        guy.moves['crouch-lp'].otg=otg;
        const trace=[],match=createMatch(config,{...settings,observe:event=>trace.push(event)});
        const [a,b]=match.state.fighters;
        a.x=600;b.x=675;
        b.state='knockdown';b.stun=30;
        match.step({down:true,press:['lp']});
        for(let tick=0;tick<12;tick++)match.step();
        assert(trace.some(event=>event.kind==='contact'&&event.intersects&&event.eligible===otg));
        assert.equal(trace.some(event=>event.outcome==='hit'),otg);
    }
});

test('hitting on the last hitstun tick continues a combo',()=>{
    const match=createMatch(project,settings),[a,b]=match.state.fighters;
    a.x=610;b.x=718;a.state='lp';a.age=a.spec.moves.lp.startup;
    a.combo=1;a.comboDamage=53;a.comboUntil=30;
    b.state='hit';b.stun=1;
    match.step();
    assert.equal(a.combo,2);
    assert(a.comboDamage>53);
});

test('a thrown dummy becomes hittable after wake-up and quick wake shortens only training recovery',()=>{
    const downTimes=[];
    for(const quickWake of [false,true]){
        const events=[];
        const match=createMatch(project,{...settings,training:{enabled:true,quickWake},observe:event=>events.push(event)});
        const [guy,dummy]=match.state.fighters;
        guy.x=620;dummy.x=675;
        match.step({press:['throw']});
        for(let tick=0;tick<24&&!dummy.throwMotion;tick++)match.step();
        assert.equal(targetRecovery(dummy),'thrown');
        for(let tick=0;tick<28&&dummy.throwMotion;tick++)match.step();
        assert.equal(targetRecovery(dummy),'knockdown');
        let elapsed=0;
        while(targetRecovery(dummy)&&elapsed<45){match.step();elapsed++;}
        assert.equal(targetRecovery(dummy),null);
        downTimes.push(elapsed);
        for(let tick=0;tick<25&&dummy.x-guy.x>63;tick++)match.step({right:true});
        match.step({press:['lk']});
        for(let tick=0;tick<12;tick++)match.step();
        assert(events.some(event=>event.move==='lk'&&event.outcome==='hit'));
    }
    assert(downTimes[1]<downTimes[0]);
});
