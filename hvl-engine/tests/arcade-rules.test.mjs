import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {previewFight} from '../core/prediction.mjs';
import {GUARD_LIMIT} from '../core/arcade-rules.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const roster=project.characters.map(c=>c.id);
function fight(id='guy',rival='pulseforge-reactor',gap=70){
    const match=createMatch(arcade,{ids:[id,rival]}),{state:s,step}=match,[a,b]=s.fighters,seen=[];
    b.x=a.x+gap;
    const run=(first={},second={})=>{step(first,second);seen.push(...s.events.map(e=>e.kind));};
    const land=(input,second)=>{run(input,second);for(let i=0;i<24&&!seen.includes('hit')&&!seen.includes('block');i++)run({},second&&{...second,press:[]});};
    return {match,s,a,b,run,land,seen};
}

test('letting go of jump at once gives a short hop; holding it gives the full jump',()=>{
    for(const id of roster){
        const height=release=>{
            const {a,run}=fight(id,'guy',400);let top=0;
            run({press:['jump'],up:true,...(release===-1?{release:['jump']}:{})});
            for(let i=0;i<70&&(i<3||a.y<0);i++){run(i===release?{release:['jump']}:{});top=Math.min(top,a.y);}
            assert.equal(a.y,0);return -top;
        };
        const full=height(99),hop=height(1);
        assert(hop>20&&hop<full*.75,id+' '+hop+' of '+full);
        assert.equal(height(9),full,'later is a full jump');
        assert(height(-1)<full*.75,'a tap within one frame');
    }
});

test('jumping out of a dash carries its speed, light fighters furthest',()=>{
    const reach=(id,dash)=>{
        const {a,run}=fight(id,'guy',600),toward={right:true};
        if(dash){run(toward);run({});run(toward);for(let i=0;i<3;i++)run(toward);assert.equal(a.state,'dash',id);}
        const from=a.x;run({...toward,press:['jump'],up:true});
        for(let i=0;i<14;i++)run(toward);
        assert(a.y<0,id);return a.x-from;
    };
    for(const id of roster)assert(reach(id,true)>reach(id,false)*1.1,id);
});

test('a rush cancel cuts a connected attack into a dash that can attack, and costs more each time',()=>{
    for(const id of roster){
        const {a,b,s,run,land,seen}=fight(id);a.meter=100;
        land({press:['mp']});assert(seen.includes('hit'),id);
        const before=a.meter;
        run({press:['dash']});for(let i=0;i<14&&!seen.includes('rush');i++)run();
        assert(seen.includes('rush'),id+' pressed during hitstop');
        assert.equal(before-a.meter,25);assert.equal(a.state,'dash');
        for(let i=0;i<3;i++)run();
        run({press:['lp']});for(let i=0;i<14&&a.combo<2;i++)run();
        assert.equal(a.combo,2,id+' links after the dash');
        run({press:['dash']});const left=a.meter;for(let i=0;i<12&&a.state!=='dash';i++)run();
        assert.equal(left-a.meter,50,id);
    }
    const {a,run,land,seen}=fight('guy','lion-blade',500);a.meter=100;
    run({press:['mp']});for(let i=0;i<5;i++)run();run({press:['dash']});for(let i=0;i<8;i++)run();
    assert(!seen.includes('rush'),'a whiff cannot be cancelled');assert.equal(a.meter,100);
});

test('no string of light attacks and rush cancels goes on forever, even with endless meter',()=>{
    for(const id of roster){
        const match=createMatch(arcade,{ids:[id,'lion-blade'],training:{enabled:true,infiniteHealth:true,infiniteMeter:true}});
        const {state:s,step}=match,[a,b]=s.fighters;b.x=a.x+66;let best=0;
        for(let i=0;i<1500;i++){
            const press=a.attackOutcome==='hit'?[['lk','mp','dash','hp'][i%4]]:i%3===0?['lp']:[];
            step({press,right:b.x>a.x&&Math.abs(b.x-a.x)>60});
            if(b.stun>0||s.freeze)best=Math.max(best,a.combo);
        }
        assert(best<34,id+' reached '+best);
    }
});

test('a close special can be jumped out of once a combo',()=>{
    let checked=0;
    for(const spec of project.characters)for(const [move,m] of Object.entries(spec.moves)){
        if(/^(crouch-|air-)?[lmh][pk]$/.test(move)||m.projectile||m.level==='throw'||m.cost||m.noContact||m.windows||
            move.startsWith('air-')||!m.cancelRules||m.damage<40||m.cancelRules.some(rule=>rule.to==='jump'))continue;
        const {a,run}=fight(spec.id);
        const tryJump=()=>{
            a.state=move;a.age=m.startup+1;a.y=0;a.vy=0;a.stun=0;a.hit=true;a.attackOutcome='hit';a.pending.length=0;
            run({press:['jump'],up:true});return a.state==='jump';
        };
        if(!tryJump())assert.fail(spec.id+' '+move);
        assert(!tryJump(),spec.id+' '+move+' only once');checked++;
    }
    assert(checked>10);
});

test('a combo breaker spends half a bar, throws the attacker off and loses to supers',()=>{
    for(const id of roster){
        const {a,b,run,land,seen}=fight('guy',id);b.meter=60;
        land({press:['mp']});const life=b.life,meter=b.meter;
        run({press:['lk']},{press:['pushblock']});for(let i=0;i<14&&!seen.includes('breaker');i++)run();
        assert(seen.includes('breaker'),id);assert.equal(meter-b.meter,50);assert.equal(b.stun,0);assert(a.stun>0);
        const gap=Math.abs(b.x-a.x);for(let i=0;i<12;i++)run();
        assert(Math.abs(b.x-a.x)>gap+40,id);assert.equal(b.life,life);
    }
    const poor=fight();poor.b.meter=20;poor.land({press:['mp']});
    poor.run({},{press:['pushblock']});for(let i=0;i<10;i++)poor.run();
    assert(!poor.seen.includes('breaker'),'needs the meter');
    const {a,b,run,seen}=fight();a.meter=100;b.meter=100;
    run({press:['hp','hk']});
    for(let i=0;i<40;i++)run({},b.stun?{press:['pushblock']}:{});
    assert(seen.includes('super')&&b.life<b.spec.life);
    assert(a.finisher===undefined||!seen.includes('breaker'));
});

test('blocking too much breaks the guard, and it recovers when left alone',()=>{
    const {a,b,run,seen}=fight('pulseforge-reactor','guy',74);
    let blocks=0;
    for(let i=0;i<600&&!seen.includes('guard-break');i++){
        if(b.x-a.x>74)b.x=a.x+74;
        run(i%26===0?{press:['hp']}:{},{right:true});
        blocks=seen.filter(kind=>kind==='block').length;
    }
    assert(seen.includes('guard-break'));assert(blocks>=4&&blocks<=9,String(blocks));
    assert.equal(b.state,'hit');assert(b.stun>35);
    b.guardWear=GUARD_LIMIT-10;b.guardWearTick=0;
    for(let i=0;i<260;i++)run();
    assert.equal(b.guardWear,0);
});

test('a perfect guard is a timed press, not a held or mashed one, and stops the attacker cancelling',()=>{
    const outcome=pressAt=>{
        const {a,b,run,seen}=fight('guy','vera-strike',74);a.meter=100;
        for(let i=0;i<30;i++)run(i===12?{press:['hp']}:i>12?{press:['dash']}:{},{right:pressAt(i)});
        return seen;
    };
    const timed=outcome(i=>i>=16);
    assert(timed.includes('perfect'));assert(!timed.includes('rush'));
    assert(!outcome(()=>true).includes('perfect'),'held');
    assert(!outcome(i=>i%2===0||i>=16).includes('perfect'),'mashed');
});

test('prediction agrees with the real fight through hops, cancels and breakers',()=>{
    const settings={ids:['guy','vera-strike']},match=createMatch(arcade,settings),predict=previewFight(arcade,settings);
    const {state:s,step}=match;s.fighters[1].x=s.fighters[0].x+70;s.fighters.forEach(a=>{a.meter=100;});
    const buttons=['lp','mp','dash','jump','hp','pushblock','lk','special'],seen=new Set();
    const pair=i=>[{press:i%5===0?[buttons[(i/5*3)%8]]:[],release:i%5===2?['jump']:[],right:i%40<25},
        {press:i%7===0?[buttons[(i/7*5+5)%8]]:[],left:i%50<20,right:i%50>40}];
    for(let i=0;i<900&&s.phase==='fight';i+=6){
        s.fighters.forEach(a=>{a.meter=100;});
        const pairs=Array.from({length:6},(_,n)=>pair(i+n)),ahead=structuredClone(predict(s,pairs).fighters.map(({spec,...a})=>a));
        for(const next of pairs){step(...structuredClone(next));s.events.forEach(e=>seen.add(e.kind));}
        if(s.phase==='fight')assert.deepEqual(ahead,s.fighters.map(({spec,...a})=>a));
    }
    assert(seen.has('rush')&&seen.has('breaker'),[...seen].join());
});
