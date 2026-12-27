import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {withMediumNormals} from '../core/medium-normals.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {poseAge,visualPose} from '../core/render.mjs';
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

// Vary the incoming attack's start tick, since the CPU deliberately mixes
// responses. Keep the match in which the technique actually starts.
function cpuOpening(id,side,move,setup){
    const ids=['lion-blade','lion-blade'];ids[side]=id;
    for(let tick=20;tick<60;tick++){
        const match=createMatch(project,{ids,bots:[side===0,side===1]});
        const {fighters}=match.state,actor=fighters[side],target=fighters[1-side];
        fighters[1].x=fighters[0].x+78;
        match.state.tick=tick;
        setup(actor,target,tick+1);
        match.step();
        if(actor.state===move)return {match,actor,target};
    }
    assert.fail(id+' never used '+move+' on side '+side);
}

test('Normal CPU counters a visible heavy from either side and the reply connects',()=>{
    for(const spec of project.characters){
        const counter=Object.keys(spec.moves).find(id=>spec.moves[id].counter);
        if(!counter)continue;
        for(const side of [0,1]){
            const {match,target}=cpuOpening(spec.id,side,counter,(_,b)=>{
                b.state='hp';b.age=5;
            });
            for(let tick=0;tick<15;tick++)match.step();
            assert.ok(target.life<target.spec.life,counter+' failed to retaliate');
        }
    }
});

test('CPU picks a retreating kick against pursuit and a dive over a low guard',()=>{
    for(const side of [0,1]){
        cpuOpening('vera-strike',side,'feint-kick',(actor,target,start)=>{
            actor.cpuPlan={kind:'space',start,until:start+10};
            actor.cpuPlanLife=actor.life;
            target.state='walk';
        });
        cpuOpening('overload',side,'ash-vault',(actor,target)=>{
            Object.assign(actor,{state:'jump',age:18,y:-110,vy:1});
            target.state='crouch';
        });
    }
});

test('CPU cannot select a cooling parry or counter a throw',()=>{
    const match=createMatch(project,{ids:['lion-blade','lion-blade']});
    const [actor,target]=match.state.fighters;
    target.x=actor.x+75;
    for(const attack of ['hp','throw']){
        target.state=attack;target.age=5;
        actor.moveReady={'lion-parry':attack==='hp'?200:0};
        for(let tick=20;tick<60;tick++){
            match.state.tick=tick;
            const input=smartSparInput(actor,target,match.state,0,true,true,true);
            assert.ok(!(input.left&&input.press?.includes('mp')));
        }
    }
});

test('CPU diagonal shots and airborne strikes use real commands and hit at intended range',()=>{
    for(const [id,move,gap] of [['guy','sky-bolt',220],['arcane-katana-mage','seal-fall',220],
        ['overload','ash-vault',72],['overload','flash-cut',140]]){
        const hits=[];
        const match=createMatch(project,{ids:[id,'lion-blade'],bots:[true,false],
            observe:e=>{if(e.side===0&&e.outcome==='hit')hits.push(e.move);}});
        const [actor,target]=match.state.fighters;
        target.x=actor.x+gap;
        Object.assign(actor,{state:'jump',age:18,y:-110,vy:1});
        if(gap>200)actor.cpuPlan={kind:'air-shot'};
        match.step();
        assert.equal(actor.state,move);
        for(let tick=0;tick<40;tick++)match.step();
        assert.ok(hits.includes(move),move+' never hit');
    }
});

test('CPU skips dives that would cross the opponent or land during startup',()=>{
    for(const id of ['lion-blade','overload'])for(const side of [0,1]){
        const game=createMatch(project,{ids:[id,id],bots:[side===0,side===1]});
        const actor=game.state.fighters[side],target=game.state.fighters[1-side];
        for(const [distance,y,vy] of [[-72,-110,1],[5,-105,1],[72,-68,12],[72,-110,1]]){
            actor.x=700;
            target.x=actor.x+actor.facing*distance;
            Object.assign(actor,{state:'jump',age:18,y,vy,cpuPlan:{kind:'air-shot'}});
            target.state='crouch';
            const input=smartSparInput(actor,target,game.state,side,true,true,true);
            const plunge=actor.spec.commands.find(cmd=>cmd.action===(id==='overload'?'ash-vault':'anvil-drop')&&!cmd.motion);
            const dives=!!input.down&&plunge.buttons.every(button=>input.press?.includes(button));
            assert.equal(dives,distance===72&&vy===1,id+' '+[side,distance,y,vy]);
        }
    }
});

test('Easy can parry a slow heavy but only after its reaction delay',()=>{
    const game=createMatch(project,{ids:['lion-blade','lion-blade']});
    const [actor,target]=game.state.fighters;
    target.x=actor.x+78;
    target.state='hp';
    const count=age=>{
        target.age=age;
        let n=0;
        for(let tick=20;tick<120;tick++){
            game.state.tick=tick;
            const input=smartSparInput(actor,target,game.state,0,true,true,true,'easy');
            if(input.left&&input.press?.includes('mp'))n++;
        }
        return n;
    };
    assert.equal(count(9),0);
    const late=count(10);
    assert.ok(late>0&&late<30);
});

test('each technique has its own four drawings and each hit window has a distinct contact',()=>{
    const used=new Set();
    const base=project.characters.find(c=>c.alterForm);
    for(const spec of [...project.characters,buildAlterSpec(base)]){
        for(const [id,move] of Object.entries(spec.moves)){
            // Fighters with hand-drawn attacks are covered by move-art.test.mjs.
            if(!move.technique||spec.moveArt)continue;
            const frames=spec.animations[id].frames;
            const keys=new Set();
            let age=0;
            for(const f of frames){
                assert.match(f.image,/\/abilities(-ii)?\.png$/);
                assert.ok(f.pose.startsWith('ability-'+id+'-'));
                assert.deepEqual(f.anchor,spec.animations.idle.frames[0].anchor);
                assert.ok(f.scaleX===f.scaleY&&f.scaleX>0);
                assert.equal(f.phase,age<move.startup?'startup':age<move.startup+move.active?'contact':'recovery');
                for(const facing of [1,-1])for(let tick=age;tick<age+f.ticks;tick++){
                    const view=visualPose(spec,id,poseAge(spec,id,tick+1),facing);
                    assert.equal(view.sample.frame.pose,f.pose,id+' tick '+tick);
                    assert.equal(view.facing,facing);
                    if(spec.wings)assert.ok(spec.wings.mounts[f.pose],f.pose+' has no wing mount');
                }
                age+=f.ticks;
                const key=f.image+':'+f.crop;
                assert.ok(!used.has(key),spec.name+' '+id+' shares '+key);
                keys.add(key);
            }
            assert.equal(keys.size,4,id);
            for(const key of keys)used.add(key);
            const contacts=new Set();
            for(const [start] of move.windows??[[move.startup]]){
                let t=0;
                const f=frames.find(f=>(t+=f.ticks)>start);
                assert.equal(f.phase,'contact');
                assert.ok(!contacts.has(f.pose),id+' repeats a strike');
                contacts.add(f.pose);
            }
        }
    }
    const sheets=[...project.characters,base].filter(spec=>!spec.moveArt);
    assert.equal(used.size,4*sheets.reduce((n,spec)=>n+Object.values(spec.moves).filter(move=>move.technique).length,0));
});
