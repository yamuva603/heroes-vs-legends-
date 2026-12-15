import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const settings={ids:['guy','pulseforge-reactor'],stageId:'tokyo-station',bots:[true,true]};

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
        const match=createMatch(project,{ids:pair,stageId:'tokyo-station',bots:[true,true],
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
    const match=createMatch(project,{ids:['synth-dual-saber','guy'],stageId:'tokyo-station',bots:[true,true],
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

test('CPU difficulty: Normal is the default and Hard beats Easy while guarding more',()=>{
    const run=(cpuLevel,ticks)=>{
        const match=createMatch(project,{ids:['vera-strike','synth-dual-saber'],stageId:'tokyo-station',bots:[true,true],
            ...(cpuLevel?{cpuLevel}:{})});
        for(let tick=0;tick<ticks;tick++)match.step();
        return match.state.fighters.map(fighter=>[fighter.x,fighter.y,fighter.life,fighter.state].join('/')).join(' ');
    };
    assert.equal(run('normal',900),run(undefined,900),'normal matches the default CPU tick for tick');
    assert.notEqual(run('hard',900),run('easy',900));

    const wins={easy:0,hard:0};
    for(const id of ['guy','synth-dual-saber'])for(const levels of [['hard','easy'],['easy','hard']]){
        const match=createMatch(project,{ids:[id,id],stageId:'tokyo-station',bots:[true,true],cpuLevel:levels});
        for(let tick=0;match.state.phase==='fight'&&tick<99*60;tick++)match.step();
        const [a,b]=match.state.fighters;
        if(a.life!==b.life)wins[a.life>b.life?levels[0]:levels[1]]++;
    }
    assert.ok(wins.hard>=3&&wins.hard>wins.easy,'mirror wins '+JSON.stringify(wins));

    const guards=level=>{
        const match=createMatch(project,{ids:['pulseforge-reactor','guy'],stageId:'tokyo-station',bots:[true,true],cpuLevel:[level,'normal'],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true}});
        let count=0,previous='';
        for(let tick=0;tick<1800;tick++){
            match.step();
            const state=match.state.fighters[0].state;
            if(state!==previous&&/^block/.test(state))count++;
            previous=state;
        }
        return count;
    };
    const easy=guards('easy'),hard=guards('hard');
    assert.ok(hard>easy,'hard guards '+hard+' vs easy '+easy);
});

test('CPU difficulty replays deterministically at every level',()=>{
    for(const cpuLevel of ['easy','normal','hard']){
        const settings={ids:['astrid','vera-strike'],stageId:'tokyo-station',bots:[true,true],cpuLevel};
        const match=createMatch(project,settings);
        const session=startSession(project,settings,match.state);
        for(let tick=0;tick<600;tick++){match.step({}, {});recordTick(session,match,[{},{}],[]);}
        const replay=replaySession(session);
        while(!replay.done)replay.step();
        assert.deepEqual(replay.match.state.fighters.map(f=>[f.x,f.y,f.life,f.state]),
            match.state.fighters.map(f=>[f.x,f.y,f.life,f.state]),cpuLevel);
    }
});
