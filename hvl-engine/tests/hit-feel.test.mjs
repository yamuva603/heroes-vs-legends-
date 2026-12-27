import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allBoxes,createMatch} from '../core/engine.mjs';
import {createFx} from '../core/fx.mjs';
import {comboRecipes} from '../combo-recipes.mjs';
import {alignStrikes} from '../core/strike-boxes.mjs';
import {withMediumNormals} from '../core/medium-normals.mjs';
import {HIT_STOP,WEIGHT,finishOf,finishPath,recoilOf,strengthOf,swingOf,zoneOf} from '../core/hit-feel.mjs';

const base=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...base,rules:{...base.rules,arcadeImpact:true}};
const LEVELS=['light','medium','heavy','super'];

// One attack from close range: the hit event, and the match on that tick.
function strike(project,id,move,options={}){
    const match=createMatch(project,{ids:[id,options.against??'guy']}),[a,b]=match.state.fighters;
    b.x=a.x+(options.gap??70);if(options.life)b.life=options.life;
    const down=move.startsWith('crouch-');
    match.step({press:[move.replace('crouch-','')],down});
    for(let i=0;i<40;i++){
        const hit=match.state.events.find(e=>e.kind==='hit');
        if(hit)return {hit,match};
        match.step({down});
    }
    assert.fail(id+' '+move+' never landed');
}

test('light, medium and heavy hits carry their own weight',()=>{
    const stops=['lp','mp','hp'].map(move=>{
        const {hit,match}=strike(arcade,'overload',move);
        return [hit.strength,match.state.freeze];
    });
    assert.deepEqual(stops.map(([strength])=>strength),['light','medium','heavy']);
    assert.ok(stops[0][1]<stops[1][1]&&stops[1][1]<stops[2][1],'each holds the contact longer: '+stops);
    assert.ok(stops[2][1]>=HIT_STOP.heavy);
    for(const key of ['shake','shock','flash','sparks','size','lean'])
        for(let i=1;i<LEVELS.length;i++)assert.ok(WEIGHT[LEVELS[i]][key]>WEIGHT[LEVELS[i-1]][key],key);
    assert.equal(strengthOf('special',{damage:30}),'light');
    assert.equal(strengthOf('special',{damage:30,launch:9}),'heavy');
    assert.equal(strengthOf('hp',{damage:90},true),'super');
});

test('without arcade rules a hit keeps its authored boxes and timing',()=>{
    const {hit,match}=strike(base,'overload','lp');
    assert.equal(hit.strength,undefined);
    assert.equal(match.state.freeze,match.state.fighters[0].spec.moves.lp.stop);
    assert.deepEqual(match.state.fighters[0].spec.moves.lp.box,base.characters.find(c=>c.id==='overload').moves.lp.box);
});

test('the struck body moves the way the blow was going',()=>{
    const target={y:0,spec:{hurt:{y:-150}}};
    assert.equal(zoneOf({y:-130},target),'head');
    assert.equal(zoneOf({y:-80},target),'body');
    assert.equal(zoneOf({y:-15},target),'low');
    assert.equal(zoneOf({y:-130,attackLevel:'overhead',plunging:true},target),'slam');
    assert.equal(zoneOf({y:-130,lift:true},target),'launch');
    const actor={state:'hit',stun:20,age:0},pose=(zone,strength='heavy')=>recoilOf({zone,strength,dir:1},actor);
    assert.ok(pose('head').lean>0,'a head shot snaps back');
    assert.ok(pose('body').lean<0&&pose('body').dx>0,'a body shot folds the target over it');
    assert.ok(pose('slam').sy<1&&pose('launch').sy>1);
    assert.ok(pose('head').lean>pose('head','light').lean);
    assert.equal(recoilOf({zone:'head',strength:'heavy',dir:1},{...actor,age:40}),null,'it settles');
    assert.equal(recoilOf({zone:'head',strength:'heavy',dir:1},{...actor,state:'idle',stun:0}),null);
});

test('every normal strikes where it is drawn, and a redrawn one keeps its own box',()=>{
    const built=withMediumNormals(arcade),aligned=alignStrikes(built);
    let moved=0;
    aligned.characters.forEach((spec,i)=>{
        for(const [id,move] of Object.entries(spec.moves)){
            const before=built.characters[i].moves[id].box;
            if(move.box===before)continue;
            moved++;
            assert.ok(Math.abs(move.box.y+move.box.h/2)<220&&move.box.y+move.box.h<0,spec.id+' '+id);
            const live=allBoxes({spec,state:id,age:move.startup,x:0,y:0,facing:1}).attack;
            assert.deepEqual(live,[move.box],spec.id+' '+id+' uses the measured box');
        }
    });
    assert.ok(moved>=100,'measured rows still match the drawings: '+moved);
    assert.deepEqual(alignStrikes(aligned),aligned,'aligning twice changes nothing');
    const redrawn=structuredClone(built),guy=redrawn.characters.find(c=>c.id==='guy');
    guy.animations.hk.frames.forEach(frame=>{frame.image='assets/guy/new-kick.png';});
    const kept=alignStrikes(redrawn).characters.find(c=>c.id==='guy');
    assert.equal(kept.moves.hk,guy.moves.hk);
});

test('every normal has a sweep that ends at its contact box',()=>{
    for(const spec of alignStrikes(withMediumNormals(arcade)).characters)for(const id of ['lp','mp','hp','lk','mk','hk','crouch-lp','crouch-hk','air-hp']){
        const move=spec.moves[id],path=swingOf(id,move);
        if(move.projectile||move.noContact){assert.equal(path,null);continue;}
        const [x,y]=path[2],{box}=move;
        assert.ok(x>=box.x&&x<=box.x+box.w&&y>=box.y-7&&y<=box.y+box.h,spec.id+' '+id);
    }
    assert.equal(swingOf('special',{box:{x:0,y:0,w:1,h:1}}),null);
});

test('the finishing blow decides how the loser falls',()=>{
    const kinds=[[{strength:'super',zone:'body'},'super'],[{strength:'heavy',zone:'launch'},'launch'],
        [{strength:'heavy',zone:'slam'},'slam'],[{strength:'heavy',zone:'low'},'low'],[{strength:'light',zone:'low'},'light'],[null,'medium']];
    for(const [hit,kind] of kinds){
        const finish=finishOf(hit);
        assert.equal(finish.kind,kind);
        for(const y0 of [0,-120]){
            const {land}=finishPath(finish,y0,0);
            assert.ok(land>=0&&land<70,kind+' lands in time: '+land);
            for(let t=0;t<120;t+=2)assert.ok(finishPath(finish,y0,t).y<=.001,kind+' never sinks');
            assert.equal(finishPath(finish,y0,120).phase,'down');
        }
    }
    const far=hit=>finishPath(finishOf(hit),0,120).x;
    assert.ok(far({strength:'super',zone:'head'})>far({strength:'heavy',zone:'head'}));
    assert.ok(far({strength:'heavy',zone:'head'})>far({strength:'light',zone:'head'}));
});

test('the effects layer throws the loser away from the winner and never touches the match',()=>{
    const {match}=strike(arcade,'guy','hk',{life:1});
    assert.equal(match.state.phase,'finish');
    const fx=createFx(),state=match.state,before=state.fighters.map(f=>[f.x,f.y,f.state].join());
    assert.equal(fx.displayFighters(state.fighters,state)[1].state,state.fighters[1].state,'the contact pose holds first');
    const real=performance.now;
    try{
        const start=real.call(performance);performance.now=()=>start+1800;
        const shown=fx.displayFighters(state.fighters,state)[1];
        assert.ok(shown.x>state.fighters[1].x+40);
        assert.ok(fx.bannerReady());
    }finally{performance.now=real;}
    assert.equal(fx.struck()[1].strength,'heavy');
    assert.deepEqual(state.fighters.map(f=>[f.x,f.y,f.state].join()),before);
});

test('every listed combo connects on every opponent under the arcade rules',()=>{
    const ids=base.characters.map(c=>c.id),dropped=[];
    for(const recipe of comboRecipes)for(const foe of ids){
        if(foe===recipe.fighter)continue;
        const seen=[],match=createMatch(arcade,{ids:[recipe.fighter,foe],stageId:'tokyo-station',observe:e=>{if(e.side===0)seen.push(e);}});
        const [a,b]=match.state.fighters,advance=input=>match.step(input,{});
        b.x=a.x+recipe.gap;a.meter=recipe.meter??0;
        for(const step of recipe.steps){
            const from=seen.length;
            for(let t=0;t<(step.wait??0);t++)advance({});
            if(step.motion){
                const way=step.motion==='236'?'right':'left';
                advance({down:true});advance({down:true,[way]:true});advance({[way]:true,press:[step.button]});
            }else advance({[step.direction==='away'?'left':'right']:!!step.direction,down:!!step.down,up:!!step.jump,press:[step.button]});
            const done=()=>step.jump?a.y<0&&seen.slice(from).some(e=>e.kind==='action'&&e.move==='jump'):
                step.utility?a.state===step.move:
                seen.slice(from).filter(e=>e.outcome==='hit'&&e.move===step.move).length===(step.hits??1);
            for(let t=0;t<54+(match.state.cinema?.length??0)&&!done();t++)advance(step.down?{down:true}:{});
            if(!done()){dropped.push(recipe.fighter+' '+recipe.name+' on '+foe+' at '+step.move);break;}
        }
    }
    assert.deepEqual(dropped,[]);
});

test('a super that wins on an early hit still gets the super finish',()=>{
    const match=createMatch(arcade,{ids:['guy','vera-strike']}),[a,b]=match.state.fighters;
    b.x=a.x+70;b.life=1;a.meter=a.spec.meter;
    match.step({press:['hp','hk']});
    for(let i=0;i<110&&match.state.phase==='fight';i++)match.step({});
    assert.equal(match.state.phase,'finish');
    assert.equal(match.state.events.find(e=>e.kind==='hit').strength,'super');
});
