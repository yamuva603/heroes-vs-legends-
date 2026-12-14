import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const settings={ids:['guy','pulseforge-reactor'],stageId:'guy-dojo',bots:[true,true]};

test('both CPU slots reproduce a live matchup and Guy finishes a five-hit air route',()=>{
    let trace=[];
    const match=createMatch(project,{...settings,observe:event=>trace.push(event)});
    const session=startSession(project,settings,match.state);
    const all=[];
    // Lively CPUs space out between routes, so the window covers several exchanges.
    for(let tick=0;tick<1500;tick++){
        trace=[];
        match.step({}, {});
        recordTick(session,match,[{},{}],trace);
        all.push(...trace);
    }
    for(const side of [0,1])
        assert(all.some(event=>event.side===side&&event.outcome==='hit'&&event.combo>=5&&event.move==='air-hk'));
    const replay=replaySession(session);
    while(!replay.done)replay.step();
    assert.equal(replay.match.state.tick,match.state.tick);
});

test('Guy can manually finish a low confirm into Air Side Kick knockdown',()=>{
    const hits=[];
    const match=createMatch(project,{ids:settings.ids,stageId:settings.stageId,observe:event=>{
        if(event.side===0&&event.outcome==='hit')hits.push(event.move);
    }});
    const [guy,pulse]=match.state.fighters;
    pulse.x=guy.x+67;
    const until=condition=>{
        for(let tick=0;tick<42&&!condition();tick++)match.step();
        assert(condition());
    };
    match.step({down:true,press:['lk']});
    until(()=>hits.includes('crouch-lk'));
    match.step({down:true,press:['arcade-heavy']});
    until(()=>hits.includes('crouch-hp'));
    match.step({up:true,press:['jump']});
    until(()=>guy.y<0);
    match.step({press:['lp']});
    until(()=>hits.includes('air-lp'));
    match.step({press:['lk']});
    until(()=>hits.includes('air-lk'));
    match.step({press:['hk']});
    until(()=>hits.includes('air-hk'));
    assert.deepEqual(hits,['crouch-lk','crouch-hp','air-lp','air-lk','air-hk']);
    until(()=>pulse.y===0);
    assert.equal(pulse.state,'knockdown');
});

test('CPU fighters land distinct follow-ups instead of repeating one route',()=>{
    const routes=[new Set(),new Set()],current=[[],[]];
    const match=createMatch(project,{...settings,training:{enabled:true,infiniteHealth:true,infiniteBoth:true},observe:e=>{
        if(e.outcome!=='hit')return;
        if(e.combo===1)current[e.side]=[];
        current[e.side].push(e.move);
        if(e.combo>=2)routes[e.side].add(current[e.side].slice(0,2).join('/'));
    }});
    for(let tick=0;tick<2400;tick++)match.step();
    for(const [side,seen] of routes.entries())assert(seen.size>=3,'CPU '+side+': '+[...seen].join(', '));
});

test('lively CPUs space out, guard and use abilities instead of pressing every tick',()=>{
    const ids=['guy','pulseforge-reactor','vera-strike','astrid','synth-dual-saber'];
    for(let i=0;i<ids.length;i++){
        const pair=[ids[i],ids[(i+1)%ids.length]];
        const match=createMatch(project,{ids:pair,stageId:'guy-dojo',bots:[true,true],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true}});
        const seen=[{},{}],previous=['',''];
        for(let tick=0;tick<1800;tick++){
            match.step({}, {});
            match.state.fighters.forEach((fighter,side)=>{
                const fresh=fighter.state!==previous[side];previous[side]=fighter.state;
                const bucket=fighter.spec.moves[fighter.state]?(fresh?'attacks':''):
                    /^block/.test(fighter.state)?'guard':fighter.state==='back-walk'?'retreat':'';
                if(bucket)seen[side][bucket]=(seen[side][bucket]??0)+1;
                const move=fighter.spec.moves[fighter.state];
                if(fresh&&move&&(move.cooldown||move.projectile||fighter.state==='special'||fighter.state===fighter.spec.signature))seen[side].abilities=(seen[side].abilities??0)+1;
            });
        }
        seen.forEach((counts,side)=>{
            const who=pair[side];
            assert.ok(counts.attacks<60,who+' started '+counts.attacks+' attacks in 30 seconds');
            assert.ok(counts.retreat>0,who+' never walked back');
            assert.ok(counts.guard>0,who+' never guarded');
            assert.ok(counts.abilities>0,who+' never used a special ability');
        });
    }
});

test('Ronin-7 CPU follows Force Saber Dash routes',()=>{
    const names=new Set();
    const match=createMatch(project,{ids:['synth-dual-saber','guy'],stageId:'guy-dojo',bots:[true,true],
        training:{enabled:true,infiniteHealth:true,infiniteBoth:true}});
    let dashes=0,previous='';
    for(let tick=0;tick<3600;tick++){
        match.step({}, {});
        const ronin=match.state.fighters[0];
        if(ronin.cpuRoute?.name)names.add(ronin.cpuRoute.name);
        if(ronin.state==='force-dash'&&previous!=='force-dash')dashes++;
        previous=ronin.state;
    }
    assert.ok([...names].some(name=>/Force Dash/.test(name)),'routes: '+[...names].join(', '));
    assert.ok(dashes>0,'Ronin-7 never used Force Saber Dash');
});
