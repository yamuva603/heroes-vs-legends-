import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {beginRoute,observeRoute,routeBonus} from '../core/route-memory.mjs';
import {smartSparInput} from '../core/smart-spar.mjs';

test('combo results teach the CPU only for that matchup and only after hit stop',()=>{
    const {state}=createMatch(arcade,{ids:['guy','astrid']});
    const [a,b]=state.fighters,m=mind({});
    const recipe={name:'Test chain',steps:[{move:'lp'},{move:'mp'}]};
    const score=(level='nightmare')=>routeBonus(m,a,b,recipe,0,level);
    a.combo=1;a.comboUntil=65;beginRoute(m,a,b,recipe,0,0);
    a.state='mp';a.combo=2;state.tick=2;state.freeze=1;
    observeRoute(m,a,b,state,0);assert.equal(score(),0);
    state.freeze=0;observeRoute(m,a,b,state,0);
    assert(score()>0);assert.equal(score('easy'),0);
    assert.equal(routeBonus(m,b,a,recipe,0,'nightmare'),0);
    beginRoute(m,a,b,recipe,0,2);state.tick++;a.stun=10;
    observeRoute(m,a,b,state,0);assert(score()<0);
});

test('Wing Volley follows the jump with LK and waits to fire after Ascension',()=>{
    const {state}=createMatch(arcade,{ids:['astrid','guy']});
    const [a,b]=state.fighters;
    Object.assign(a,{state:'jump',y:-20,vy:-8,age:1,combo:1,comboUntil:60,meter:100,cpuRoute:{name:'Wing Volley',at:0}});
    Object.assign(b,{state:'hit',stun:20,y:-30});
    const input=()=>smartSparInput(a,b,state,0,true,true,true,'nightmare',true);
    assert.deepEqual(input().press,['lk']);
    a.state='ascension';a.age=4;a.cpuRoute.at=2;
    assert.deepEqual(input(),{});
    a.age=9;assert.deepEqual(input().press,['special']);
});
import {createMatchFlow,createMatchReplay} from '../core/match-flow.mjs';
import {PERSONAS,THINK,attackWeights,carryMinds,cpuNote,habit,heightChance,personaOf,planWeight,watch} from '../core/cpu-mind.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const LEVELS=['easy','normal','hard','expert','nightmare'];
const mind=lists=>({acts:[],guard:[],wake:[],after:[],...lists});
const many=(item,n)=>Array(n).fill(item);

test('every fighter has its own named personality',()=>{
    const titles=project.characters.map(c=>{assert(PERSONAS[c.id],c.id);return personaOf(c.id).title;});
    assert.equal(new Set(titles).size,titles.length);
});

test('each level decides better than the one below it',()=>{
    for(let i=1;i<LEVELS.length;i++){
        const [low,high]=[THINK[LEVELS[i-1]],THINK[LEVELS[i]]];
        for(const key of ['guard','height','adapt','punish','tech','antiAir'])assert(high[key]>low[key],LEVELS[i]+' '+key);
        assert(high.react[1]<=low.react[1]&&high.drop<low.drop);
    }
    assert(THINK.nightmare.react[0]>=3,'the top level still has to see a move before it answers');
});

test('a CPU learns only after a few looks, and forgets old habits',()=>{
    assert.equal(habit(mind({acts:many('jump',4)}),'jump'),0);
    assert.equal(habit(mind({acts:many('jump',8)}),'jump'),1);
    assert.equal(habit(mind({acts:[...many('jump',2),...many('mid',14)]}),'jump'),0);
    // The real thing: a player who only ever jumps is spotted from what is on screen.
    const match=createMatch(arcade,{ids:['guy','astrid'],bots:[false,true],cpuLevel:'hard',training:{enabled:true,infiniteHealth:true,infiniteBoth:true}});
    for(let t=0;t<1500;t++)match.step({right:true,...(t%50===0?{up:true,press:['jump']}:{})},{});
    assert(habit(match.state.minds[1],'jump')>.4,JSON.stringify(match.state.minds[1].acts));
    assert.equal(match.state.minds[0],null);
});

test('habits change the answer: throws for blockers, overheads for crouchers, right height for repeats',()=>{
    const skill=THINK.expert,persona=personaOf('guy'),setup={distance:60,overhead:true,hop:true};
    const plain=attackWeights(persona,mind(),skill,setup);
    const crouched=attackWeights(persona,mind({guard:many('low',10)}),skill,setup);
    const stood=attackWeights(persona,mind({guard:many('high',10)}),skill,setup);
    assert(crouched.throw>plain.throw*2);
    assert(crouched.overhead>plain.overhead*3);
    assert(stood.low>plain.low*2&&stood.low>crouched.low);
    const sweep={startup:5},lows=mind({acts:many('low',10)}),highs=mind({acts:many('overhead',10)});
    assert(heightChance(lows,skill,sweep,true)>heightChance(highs,skill,sweep,true)+.2);
    const foe={state:'idle'};
    assert(planWeight('jump-in',persona,mind({acts:many('shot',10)}),skill,foe)>planWeight('jump-in',persona,mind(),skill,foe)*1.8);
    assert.equal(planWeight('jump-in',persona,mind({acts:many('shot',10)}),THINK.easy,foe),planWeight('jump-in',persona,mind(),THINK.easy,foe),'Easy never adapts');
});

test('what was learned carries into the next round, and the replay plays the same',()=>{
    const settings={ids:['guy','vera-strike'],bots:[false,true],cpuLevel:'hard',training:{enabled:false},seconds:12};
    const flow=createMatchFlow(arcade,settings,{introTicks:0,outroTicks:0,roundsToWin:2});
    const tapes=[],ends=[];
    let first=null;
    for(let t=0;flow.phase!=='over'&&t<9000;t++){
        const round=flow.round,live=flow.match,input={right:t%90<60,...(t%45===0?{up:true,press:['jump']}:t%45===20?{press:['hk']}:{})};
        flow.step(input,{});
        (tapes[round-1]??=[]).push([input,{}]);
        ends[round-1]=JSON.stringify(live.state.fighters.map(f=>[f.x,f.y,f.life,f.state]));
        if(flow.round===2&&first===null)first=flow.match.state.minds[1].acts.length;
    }
    assert(first>0,'round two began with nothing remembered');
    const replay=createMatchReplay(tapes,arcade,settings,{hold:0}),seen=[];
    for(let t=0;!replay.done&&t<9000;t++){
        const round=replay.round,live=replay.match;
        replay.step();
        seen[round-1]=JSON.stringify(live.state.fighters.map(f=>[f.x,f.y,f.life,f.state]));
    }
    assert.deepEqual(seen,ends);
    assert.equal(carryMinds([null,{...mind(),last:{},oki:{}}])[1].last,undefined);
});

test('people have no memory kept on them in fights without a CPU',()=>{
    const match=createMatch(arcade,{ids:['guy','astrid']});
    for(let t=0;t<60;t++)match.step({right:true},{});
    assert.equal(match.state.minds,undefined);
});

test('the results tip names the strongest habit, or stays quiet',()=>{
    assert.equal(cpuNote(undefined),null);
    assert.equal(cpuNote(mind({acts:['jump','mid','low','throw','dash','shot']})),null);
    assert.match(cpuNote(mind({acts:many('jump',10)})),/jump/);
    assert.match(cpuNote(mind({wake:many('attack',5)})),/get up/);
});

test('under the arcade rules each level beats a much lower one, and one-trick players lose to Normal',()=>{
    const fight=(settings,play)=>{
        const match=createMatch(arcade,{training:{enabled:false},...settings});
        for(let t=0;match.state.phase==='fight'&&t<9000;t++)match.step(play?play(...match.state.fighters,match.state):{},{});
        return match.state.winner;
    };
    let wins=0;
    const ids=project.characters.map(c=>c.id);
    for(const [i,id] of ids.entries()){
        const flip=i%2;
        if(fight({ids:[id,id],bots:[true,true],cpuLevel:flip?['easy','hard']:['hard','easy']})===flip)wins++;
    }
    assert(wins>=6,'Hard won '+wins+' of 8 against Easy');
    const toward=(a,b)=>b.x>a.x?{right:true}:{left:true};
    const jumper=(a,b,s)=>a.y<0?a.vy>1?{...toward(a,b),press:['hk']}:toward(a,b):s.tick%6?toward(a,b):{...toward(a,b),up:true,press:['jump']};
    const sweeper=(a,b,s)=>Math.abs(a.x-b.x)>100?toward(a,b):{down:true,...(s.tick%14?{}:{press:['hk']})};
    for(const play of [jumper,sweeper])
        assert.equal(fight({ids:['vera-strike','lion-blade'],bots:[false,true],cpuLevel:'normal'},play),1);
});
