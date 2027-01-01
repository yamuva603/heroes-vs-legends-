import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {SOAR_LANDING} from '../core/arcade-rules.mjs';
import {SOAR_REST} from '../core/cpu-mind.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const roster=project.characters.map(c=>c.id),stageId='night-rooftop';
const between=(value,min,max,label)=>assert(value>=min&&value<=max,`${label}: ${value} is outside ${min}-${max}`);

function setup(id,options={}){
    const match=createMatch(arcade,{ids:[id,'guy'],stageId,seconds:900,...options}),[a,b]=match.state.fighters,events=[];
    a.x=300;b.x=1500;
    const run=(first={},second={})=>{match.step(first,second);events.push(...match.state.events.map(e=>({...e,tick:match.state.tick})));};
    return {match,s:match.state,a,b,run,events};
}
// Plays one jump and measures it. `hold` is kept down from the run-up on.
function leap(id,kind,hold={}){
    const g=setup(id),{a,run}=g,steps=[];
    for(let i=0;i<20;i++)run(kind==='super'?{}:hold);
    if(kind==='super')run({down:true});
    const from=a.x;
    run({...hold,up:true,press:['jump']});
    if(kind==='hop')run({...hold,release:['jump']});
    let top=0,air=kind==='hop'?2:1,soaring=a.soaring;
    while(a.y<0&&air<200){steps.push(a.vy);top=Math.max(top,-a.y);run(hold);air++;}
    return {...g,top,air,steps,soaring,travel:a.x-from};
}

for(const id of roster)test(id+' hops, jumps and super jumps to the agreed heights and times',()=>{
    const hop=leap(id,'hop'),jump=leap(id,'jump'),high=leap(id,'super');
    between(hop.top,45,65,'hop height');between(hop.air,22,30,'hop time');
    between(jump.top,130,160,'jump height');between(jump.air,40,48,'jump time');
    between(high.top,390,430,'super jump height');between(high.air,66,80,'super jump time');
    for(const {steps} of [jump,high]){
        const up=steps.filter(vy=>vy<0).length;
        assert(steps.length-up<up,'falls faster than it rose');
        between(steps.filter(vy=>Math.abs(vy)<3).length,8,16,'hangs briefly');
    }
});

test('letting go of jump anywhere in the first moments gives the same hop',()=>{
    for(const id of roster)for(let wait=0;wait<=3;wait++){
        const {a,run}=setup(id);let top=0;
        run({up:true,press:['jump']});
        for(let i=0;i<60&&a.y<0;i++){run(i===wait?{release:['jump']}:{});top=Math.max(top,-a.y);}
        between(top,45,65,id+' let go after '+wait);
    }
});

test('the heavy fighter jumps lower and shorter than the light ones',()=>{
    const lion=leap('lion-blade','jump',{right:true});
    for(const id of ['vera-strike','synth-dual-saber']){
        const light=leap(id,'jump',{right:true});
        assert(light.top>lion.top+12&&light.travel>lion.travel*1.3,id);
    }
});

test('soaring marks a super jump from take-off to landing and nothing else',()=>{
    for(const id of roster){
        const jump=leap(id,'jump');assert.equal(jump.soaring,undefined);
        const high=leap(id,'super');assert.equal(high.soaring,true);
        assert(!('soaring' in high.a),'gone on landing');
        // Hit out of the air: still up there until the ground.
        const {a,run}=setup(id);
        run({down:true});run({up:true,press:['jump']});for(let i=0;i<25;i++)run();
        a.state='hit';a.stun=12;
        for(let i=0;i<200&&a.y<0;i++){assert.equal(a.soaring,true);run();}
        assert.equal(a.y,0);assert(!('soaring' in a));
    }
});

test('a tag and a new round start without it',()=>{
    const match=createMatch(arcade,{teams:[['guy','astrid'],['vera-strike','lion-blade']],teamPlay:true,stageId}),s=match.state;
    match.step({down:true});match.step({up:true,press:['jump']});for(let i=0;i<20;i++)match.step();
    assert(s.fighters[0].soaring);
    s.fighters[0].life=0;match.step();match.step();
    assert.equal(s.fighters[0].spec.id,'astrid');assert(!('soaring' in s.fighters[0]));
    assert(!('soaring' in createMatch(arcade,{ids:['guy','astrid'],stageId}).state.fighters[0]));
});

test('super jumps lean both ways, steer in the air and keep the air options',()=>{
    for(const id of roster){
        const {speed}=project.characters.find(c=>c.id===id);
        assert(leap(id,'super',{right:true}).travel>speed*66,id+' forward');
        const back=leap(id,'super',{left:true});
        assert(back.travel<=-250,id+' back '+back.travel);
        // Turn round at the top.
        const {a,run}=setup(id);run({down:true});run({right:true,up:true,press:['jump']});
        for(let i=0;i<30;i++)run({right:true});
        assert(a.vx>0);for(let i=0;i<14;i++)run({left:true});assert(a.vx<-speed*.6,id+' steers');
        run({right:true,press:['dash']});assert(a.vx>speed*1.5,id+' air dash '+a.vx);
        for(let i=0;i<12;i++)run();
        run({press:['lk']});assert.equal(a.state,'air-lk',id);
    }
});

test('a super jump lands with weight and a normal jump as quickly as before',()=>{
    for(const id of roster){
        const landing=kind=>{const {a,run,events}=leap(id,kind);let ticks=0;while(a.state==='land'){run();ticks++;}return {ticks,events};};
        const high=landing('super'),jump=landing('jump'),usual=project.characters.find(c=>c.id===id).mobility.landingDuration;
        assert.equal(high.ticks,SOAR_LANDING,id);
        assert.equal(high.events.filter(e=>e.kind==='touchdown').length,1);
        assert(jump.ticks<=Math.max(1,usual),id+' '+jump.ticks);
        assert(!jump.events.some(e=>e.kind==='touchdown'));
        assert(!high.events.some(e=>e.kind==='ground-impact'),'not the thud of a knockdown');
    }
});

test('a dash bursts and eases out; a jump carries its speed and loses it slowly',()=>{
    for(const id of roster){
        const {a,run}=setup(id),speeds=[],{speed,mobility}=project.characters.find(c=>c.id===id);
        run({right:true});run();const from=a.x;run({right:true});
        while(a.state==='dash'){speeds.push(a.vx);run();}
        for(let i=0;i<12;i++)run();
        for(let i=1;i<speeds.length;i++)assert(speeds[i]<speeds[i-1],id+' eases');
        assert(speeds[0]>speeds.at(-1)*2);
        const {vx,duration}=mobility.abilities.dash;
        between(a.x-from,vx*duration*.9,vx*duration*1.4,id+' dash distance');
        const g=setup(id);g.run({right:true});g.run();g.run({right:true});g.run();g.run();
        g.run({right:true,up:true,press:['jump']});g.run();
        const start=g.a.vx;assert(start>speed*1.1,id);
        g.run();assert(g.a.vx>start*.9,'does not stop dead when let go');
        for(let i=0;i<20;i++)g.run();
        assert(g.a.vx>0&&g.a.vx<start*.8,id+' fades');
    }
});

test('turning round on the ground is immediate',()=>{
    for(const id of roster){
        const {a,run}=setup(id),{speed}=project.characters.find(c=>c.id===id);
        for(let i=0;i<12;i++)run({right:true});
        run({left:true});assert(a.vx<=-Math.min(speed*.9,6),id+' '+a.vx);
    }
});

test('nothing touches or pushes someone 400 up, and nobody flickers as they pass over',()=>{
    for(const id of roster){
        const {s,a,b,run,events}=setup(id);b.x=a.x+70;
        run({down:true});run({right:true,up:true,press:['jump']});
        let turns=0,facing=b.facing,x=b.x;const life=a.life;
        for(let i=0;a.y<0&&i<120;i++){
            const high=a.y<-200;
            // Hover over the head: the worst case for a flickering turn.
            run({right:a.x<b.x-1,left:a.x>b.x+1},high?{press:i%9===0?['hp']:i%9===4?['throw']:[]}:{});
            if(high){assert.equal(a.life,life);if(!b.spec.moves[b.state]&&!b.vx)x=b.x;}
            if(b.facing!==facing){turns++;facing=b.facing;}
        }
        assert(turns<=3,id+' turned '+turns);
        for(let i=0;i<20;i++)run();
        assert(Math.abs(a.x-b.x)>=a.spec.push+b.spec.push-1,id+' ends beside, not inside');
        assert(a.x>=a.spec.push&&b.x<=s.stage.width-b.spec.push);
        assert(!events.some(e=>e.kind==='hit'&&e.y<-250));
    }
});

test('coming down into a corner leaves both inside the walls',()=>{
    for(const id of roster)for(const wall of [0,1]){
        const {s,a,b,run}=setup(id),width=s.stage.width;
        b.x=wall?width-b.spec.push:b.spec.push;a.x=wall?width-90:90;
        const toward=wall?{right:true}:{left:true};
        run({down:true});run({...toward,up:true,press:['jump']});
        for(let i=0;i<100;i++)run(toward);
        assert.equal(a.y,0);
        for(const f of [a,b])between(f.x,f.spec.push,width-f.spec.push,id);
        assert(Math.abs(a.x-b.x)>=a.spec.push+b.spec.push-.5,id);
    }
});

test('Ascension climbs higher and never snaps a fighter down',()=>{
    const {a,run,s}=setup('astrid');
    a.y=-20;a.state='jump';a.flightUntil=s.tick+200;
    for(let i=0;i<120;i++)run({up:true});
    assert.equal(a.y,-260);
    a.y=-390;a.vy=0;a.soaring=true;run();
    assert(a.y<-380,'arriving from above keeps its height');
});

test('the CPU super jumps now and then, stays busy under a high foe, and replays the same',()=>{
    for(const cpuLevel of ['easy','normal','nightmare']){
        let jumps=0,ticks=0,still=0,longest=0,whiffs=0;
        for(const ids of [['vera-strike','astrid'],['guy','lion-blade']]){
            const play=()=>createMatch(arcade,{ids,stageId,bots:[true,true],cpuLevel,seconds:60});
            const match=play(),again=play(),s=match.state,last=[-SOAR_REST,-SOAR_REST],was=[false,false];
            while(s.phase==='fight'){
                match.step();again.step();ticks++;
                s.fighters.forEach((f,i)=>{
                    if(f.soaring&&!was[i]){assert(s.tick-last[i]>=SOAR_REST,'spam');last[i]=s.tick;jumps++;}
                    was[i]=!!f.soaring;
                });
            }
            assert.deepEqual(s.fighters.map(({spec,baseSpec,...f})=>f),again.state.fighters.map(({spec,baseSpec,...f})=>f),'same fight twice');
        }
        assert(jumps>0,cpuLevel+' never super jumped in '+ticks);
        // A player who super jumps over and over, straight above the CPU.
        const {s,a,b,run}=setup('guy',{bots:[false,true],cpuLevel});b.x=a.x+60;
        for(let i=0;i<900;i++){
            run(a.y===0&&!a.stun?i%2?{up:true,press:['jump']}:{down:true}:{});
            if(a.y<-250&&!a.stun&&!b.stun&&b.y===0){
                if(b.spec.moves[b.state]&&b.age===1)whiffs++;
                still=b.state==='idle'&&!b.vx?still+1:0;longest=Math.max(longest,still);
            }else still=0;
        }
        assert(whiffs<=2,cpuLevel+' swung '+whiffs+' times at nothing');
        assert(longest<20,cpuLevel+' stood frozen for '+longest);
    }
});
