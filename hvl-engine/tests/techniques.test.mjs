import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {withMediumNormals} from '../core/medium-normals.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {chooseCpuRoute,smartSparInput} from '../core/smart-spar.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=withMediumNormals(withPulseTuning(JSON.parse(readFileSync(new URL('../project.json',import.meta.url)))));
const opponent=id=>id==='guy'?'pulseforge-reactor':'guy';

for(const spec of project.characters)test(spec.name+' has ten usable abilities and two-sided technique inputs',()=>{
    const abilities=Object.entries(spec.moves).filter(([id,m])=>!m.alterOnly&&m.level!=='throw'&&!/^(air-|crouch-)?[lmh][pk]$/.test(id));
    assert.ok(new Set(abilities.map(([,move])=>move.name)).size>=10);
    assert.ok(comboRecipes.filter(r=>r.fighter===spec.id&&r.technique).length>=4);
    for(const [id,m] of abilities){
        if(!m.technique)continue;
        const cmd=spec.commands.find(command=>command.action===id&&!command.motion);
        assert.ok(cmd,id+' has a shortcut');
        const frames=spec.animations[id].frames;
        assert.equal(frames.reduce((n,f)=>n+f.ticks,0),m.startup+m.active+m.recovery,id);
        for(const facing of [1,-1]){
            const game=createMatch(project,{ids:[spec.id,opponent(spec.id)]});
            const [actor,target]=game.state.fighters;
            actor.x=700;target.x=actor.x+facing*78;
            game.step();
            actor.meter=100;
            const air=cmd.posture==='air';
            if(air){game.step({press:['jump']});for(let t=0;t<5;t++)game.step();}
            const toward=facing>0?'right':'left',away=facing>0?'left':'right';
            const input={press:cmd.buttons,down:['2','3'].includes(cmd.direction),
                [toward]:['6','3'].includes(cmd.direction),[away]:cmd.direction==='4'};
            game.step(input);
            assert.equal(actor.state,id,id+' facing '+facing);
            assert.equal(actor.meter,100-(m.cost??0));
            if(m.counter)game.step({},{press:['lp']});
            for(let t=0;t<48;t++)game.step();
            assert.ok(target.life<target.spec.life,id+' connects at close range, facing '+facing);
        }
    }
});

test('Crimson Alter keeps the full kit and upgrades its new techniques',()=>{
    const normal=project.characters.find(c=>c.alterForm),alter=buildAlterSpec(normal);
    assert.equal(alter.moves['moon-rise'].launch,15);
    assert.ok(alter.moves['palm-break'].passThrough);
    assert.equal(alter.moves['lotus-trip'].name,'Reaper Spiral');
    assert.ok(alter.moves['seal-fall'].projectile.linger>0);
    assert.equal(alter.signature,'crimson-cataclysm');
});
test('hard CPU skips cooling finishers and unavailable supers and abandons a stale route',()=>{
    const game=createMatch(project,{ids:['overload','guy']});
    const [a,b]=game.state.fighters;
    b.x=a.x+68;a.state='hp';a.attackOutcome='hit';a.meter=0;a.combo=1;
    a.moveReady={'split-flare':200,scorch:200};
    const route=chooseCpuRoute(a,b,game.state,'hard');
    assert.equal(route.name,'Hot Steel');
    a.cpuRoute=route;a.moveReady.brand=200;
    const input=smartSparInput(a,b,game.state,0,true,true,false,'hard');
    assert.ok(!a.cpuRoute);
    assert.ok(!input.press?.includes('mp'));
});
