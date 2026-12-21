import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatchFlow,createMatchReplay,createArcadeRun,arcadeLadder,usesRounds,LADDER_LEVELS,ROUND_INTRO_TICKS,ROUND_OUTRO_TICKS,OUTRO_SKIP_AFTER} from '../core/match-flow.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const roster=['guy','pulseforge-reactor','vera-strike','astrid','synth-dual-saber'];

// A scripted stand-in for createMatch: each round ends after `length` ticks
// with the next scripted winner (0, 1 or null for a draw).
function scripted(winners,length=3){
    const made=[];
    const make=()=>{
        const winner=winners[made.length];
        const state={tick:0,phase:'fight',winner:null,fighters:[{life:100},{life:100}]};
        const match={state,step(){
            if(state.phase!=='fight')return;
            if(++state.tick>=length){state.phase='finish';state.winner=winner??null;if(winner!==null)state.fighters[1-winner].life=0;}
        }};
        made.push(match);return match;
    };
    return {make,made};
}
function run(flow,limit=10000){
    for(let i=0;i<limit&&flow.phase!=='over';i++)flow.step({},{});
    return flow;
}

test('rounds count to two wins and every round is a fresh match',()=>{
    const {make,made}=scripted([0,1,0]);
    const flow=run(createMatchFlow(project,{ids:['guy','astrid']},{createMatch:make,introTicks:4,outroTicks:2}));
    assert.equal(flow.phase,'over');
    assert.equal(flow.winner,0);
    assert.deepEqual(flow.wins,[2,1]);
    assert.equal(flow.round,3);
    assert.equal(made.length,3);
    assert.equal(new Set(made).size,3,'a new createMatch each round');
    assert.deepEqual(flow.results.map(result=>result.winner),[0,1,0]);
    assert.ok(flow.results.every(result=>result.finish==='ko'));
});

test('a two-round sweep ends the match without a third round',()=>{
    const {make,made}=scripted([1,1,0]);
    const flow=run(createMatchFlow(project,{ids:['guy','astrid']},{createMatch:make,introTicks:0,outroTicks:0}));
    assert.equal(flow.winner,1);
    assert.deepEqual(flow.wins,[0,2]);
    assert.equal(made.length,2);
});

test('roundsToWin comes from options or project rules',()=>{
    const {make}=scripted([0,0,0,0]);
    const three=run(createMatchFlow(project,{},{createMatch:make,roundsToWin:3,introTicks:0,outroTicks:0}));
    assert.deepEqual(three.wins,[3,0]);
    const ruled={...project,rules:{...project.rules,roundsToWin:1}};
    const single=run(createMatchFlow(ruled,{},{createMatch:scripted([1]).make,introTicks:0,outroTicks:0}));
    assert.equal(single.winner,1);
    assert.equal(single.round,1);
});

test('draws award no round, the final round is called and the cap ends a deadlock',()=>{
    const {make}=scripted([null,0,1,0]);
    const flow=createMatchFlow(project,{},{createMatch:make,introTicks:0,outroTicks:0});
    assert.equal(flow.label(),'ROUND 1');
    run(flow);
    assert.deepEqual(flow.wins,[2,1]);
    assert.equal(flow.winner,0);
    assert.equal(flow.results[0].finish,'draw');
    // At one win each the next round is the final one.
    const tied=createMatchFlow(project,{},{createMatch:scripted([0,1,0]).make,introTicks:0,outroTicks:0});
    for(let i=0;i<6;i++)tied.step({},{});
    assert.deepEqual(tied.wins,[1,1]);
    assert.equal(tied.label(),'FINAL ROUND');
    // Five straight draws: the match is a draw rather than an endless loop.
    const dead=run(createMatchFlow(project,{},{createMatch:scripted([null,null,null,null,null,null]).make,introTicks:0,outroTicks:0}));
    assert.equal(dead.round,5);
    assert.equal(dead.winner,null);
});

test('the intro ignores inputs and freezes the round; training stays one endless round',()=>{
    const {make,made}=scripted([0,0],5);
    const flow=createMatchFlow(project,{ids:['guy','astrid']},{createMatch:make,outroTicks:3});
    assert.equal(flow.phase,'intro');
    assert.equal(flow.view().intro.total,ROUND_INTRO_TICKS);
    for(let i=0;i<ROUND_INTRO_TICKS;i++)assert.equal(flow.step({press:['lp']},{}),false);
    assert.equal(made[0].state.tick,0,'no engine ticks during the intro');
    assert.equal(flow.phase,'fight');
    assert.equal(flow.step({},{}),true);
    assert.equal(made[0].state.tick,1);
    assert.equal(usesRounds({training:{enabled:true}}),false);
    assert.equal(usesRounds({training:{enabled:false}}),true);
    const training=createMatchFlow(project,{training:{enabled:true}},{createMatch:scripted([0],2).make});
    assert.equal(training.phase,'fight');
    assert.equal(training.view(),null);
    for(let i=0;i<20;i++)training.step({},{});
    assert.notEqual(training.phase,'over');
});

test('a real CPU match replays deterministically round by round',()=>{
    const settings={ids:['guy','vera-strike'],stageId:'tokyo-station',bots:[true,true],seconds:4,training:{enabled:false}};
    const play=()=>{
        const flow=createMatchFlow(project,settings,{introTicks:10,outroTicks:5});
        const firstRound=flow.match;
        run(flow,5000);
        return {flow,firstRound};
    };
    const a=play(),b=play();
    assert.equal(a.flow.phase,'over');
    assert.deepEqual(a.flow.results,b.flow.results);
    assert.deepEqual(a.flow.wins,b.flow.wins);
    assert.equal(a.flow.winner,b.flow.winner);
    assert.ok(a.flow.round>=2,'at least two rounds');
    assert.notEqual(a.flow.match,a.firstRound,'later rounds use a fresh match');
    const fresh=a.flow.match.state;
    assert.equal(fresh.roundTime<=4*60,true);
    assert.equal(fresh.phase,'finish');
    assert.equal(a.firstRound.state.phase,'finish');
});

test('the arcade ladder faces the other four fighters with rising CPU levels',()=>{
    const ladder=arcadeLadder('astrid',roster,42);
    assert.equal(ladder.length,4);
    assert.deepEqual([...ladder.map(entry=>entry.id)].sort(),roster.filter(id=>id!=='astrid').sort());
    assert.deepEqual(ladder.map(entry=>entry.cpuLevel),LADDER_LEVELS);
    assert.deepEqual(LADDER_LEVELS,['easy','normal','normal','hard']);
    assert.deepEqual(ladder.map(entry=>entry.stage),[1,2,3,4]);
    assert.deepEqual(arcadeLadder('astrid',roster,42),ladder,'same seed, same order');
    const orders=new Set(Array.from({length:12},(_,seed)=>arcadeLadder('guy',roster,seed+1).map(entry=>entry.id).join()));
    assert.ok(orders.size>1,'different runs shuffle differently');
});

test('an arcade run advances on wins, continues on losses and crowns a champion',()=>{
    const runState=createArcadeRun('guy',roster,7);
    const first=runState.current();
    assert.equal(runState.result(1),'continue');
    assert.equal(runState.retry(),first,'continue retries the same opponent');
    assert.equal(runState.continues,1);
    assert.equal(runState.result(null),'continue','a drawn match is not a clear');
    assert.equal(runState.result(0),'next');
    assert.equal(runState.result(0),'next');
    assert.equal(runState.result(0),'next');
    assert.equal(runState.current().cpuLevel,'hard');
    assert.equal(runState.result(0),'champion');
    assert.equal(runState.cleared,true);
    assert.equal(runState.current(),null);
});

test('the app runs matches through the flow and the arcade menu picks only player one',()=>{
    const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
    const menu=readFileSync(new URL('../menu.mjs',import.meta.url),'utf8');
    const render=readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8');
    assert.match(app,/flow=createMatchFlow\(matchProject,matchSettings\);\n\s+match=flow\.match;/);
    assert.match(app,/const stepped=flow\.step\(\.\.\.inputs\);[^]*?if\(!stepped\)\{/);
    assert.match(menu,/if\(choice\.id==='arcade'\)\{start\(\);return;\}/);
    assert.match(render,/drawRoundPips\(c,rounds,i,W(,state\.tick)?\)/);
});

test('a press cuts the K.O. banner short, but only once it has been up a moment',()=>{
    const {make}=scripted([0,0],2);
    const flow=createMatchFlow(project,{ids:['guy','astrid']},{createMatch:make,introTicks:0});
    assert.equal(flow.skip(),false,'nothing to skip mid-fight');
    while(flow.phase==='fight')flow.step({},{});
    assert.equal(flow.phase,'outro');
    assert.equal(flow.timer,ROUND_OUTRO_TICKS);
    assert.equal(flow.skip(),false,'too soon: the K.O. has only just landed');
    for(let i=0;i<OUTRO_SKIP_AFTER;i++)flow.step({},{});
    assert.equal(flow.skip(),true);
    let left=0;while(flow.phase==='outro'){flow.step({},{});left++;}
    assert.ok(left<ROUND_OUTRO_TICKS-OUTRO_SKIP_AFTER-10,'the banner ends well before its full time');
    assert.equal(flow.round,2);
});

test('a recorded CPU match plays back the same, round by round',()=>{
    const settings={ids:['guy','vera-strike'],stageId:'tokyo-station',bots:[true,true],seconds:4,training:{enabled:false}};
    const flow=createMatchFlow(project,settings,{introTicks:0,outroTicks:0});
    const tapes=[],ends=[];
    for(let i=0;i<20000&&flow.phase!=='over';i++){
        const inputs=[{press:[],held:[],release:[]},{press:[],held:[],release:[]}],round=flow.round,live=flow.match,copy=structuredClone(inputs);
        if(flow.step(...inputs)){
            (tapes[round-1]??=[]).push(copy);
            if(live.state.phase!=='fight')ends.push({tick:live.state.tick,life:live.state.fighters.map(f=>f.life)});
        }
    }
    assert.equal(flow.phase,'over');
    const replay=createMatchReplay(tapes,project,settings,{hold:2});
    const seen=[];let last=null;
    for(let i=0;i<20000&&!replay.done;i++){
        const before=replay.match;replay.step();
        if(replay.match===before&&before.state.phase!=='fight'&&last!==before){last=before;seen.push({tick:before.state.tick,life:before.state.fighters.map(f=>f.life)});}
    }
    assert.ok(replay.done);
    assert.deepEqual(seen,ends);
});
