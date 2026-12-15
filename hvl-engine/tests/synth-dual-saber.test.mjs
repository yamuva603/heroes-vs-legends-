import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createMatch, validate} from '../core/engine.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ronin=project.characters.find(character=>character.id==='synth-dual-saber');
const start=()=>{
    const match=createMatch(project,{ids:['synth-dual-saber','guy'],stageId:'tokyo-station'});
    return {match,actor:match.state.fighters[0],target:match.state.fighters[1]};
};
const until=(match,done,limit=120)=>{for(let i=0;i<limit&&!done();i++)match.step();};

test('Ronin-7 is a complete fighter built from his own frames',()=>{
    validate(project);
    assert.ok(ronin,'synth-dual-saber is in the roster');
    for(const move of ['twin-fang-rush','fang-drop','special','saber-throw','twin-thrust','crouch-hp'])
        assert.ok(ronin.moves[move],move);
    assert.equal(ronin.signature,'twin-fang-rush');
    assert.equal(ronin.moves['crouch-hp'].launch>0,true,'Rising Fang launches');
    for(const [name,animation] of Object.entries(ronin.animations)){
        assert.ok(ronin.moves[name]||!['lp','hp','lk','hk'].includes(name));
        for(const frame of animation.frames){
            assert.match(frame.image,/^assets\/synth-dual-saber\//,name);
            assert.deepEqual(frame.anchor,[220,280],name+' shares one ground anchor');
        }
    }
    for(const [name,move] of Object.entries(ronin.moves)){
        const ticks=ronin.animations[name].frames.reduce((sum,frame)=>sum+frame.ticks,0);
        assert.equal(ticks,move.startup+move.active+move.recovery,name+' animation matches its frame data');
    }
    assert.deepEqual(ronin.paletteVariants.map(variant=>variant.id),['default','ash','violet','gold']);
    for(const frame of ronin.animations.idle.frames)
        assert.ok(existsSync(new URL('../'+frame.image,import.meta.url)),frame.image);
});

test('P fires Crimson Wave, back+P throws a saber and forward+P lunges',()=>{
    for(const [held,expected] of [[{},'special'],[{left:true},'saber-throw'],[{right:true},'twin-thrust']]){
        const {match,actor}=start();
        match.step({...held,press:['special']});
        until(match,()=>actor.state===expected,4);
        assert.equal(actor.state,expected,JSON.stringify(held));
    }
});

test('the thrown saber flies out, turns around and comes back',()=>{
    const {match,actor,target}=start();
    target.x=actor.x+900;
    match.step({left:true,press:['special']});
    until(match,()=>match.state.projectiles.length>0);
    const saber=match.state.projectiles[0],origin=saber.x;
    assert.equal(saber.moveId,'saber-throw');
    let furthest=origin;
    until(match,()=>{furthest=Math.max(furthest,saber.x);return saber.x<furthest-60;},60);
    assert.ok(furthest-origin>120,'travels out');
    assert.ok(saber.x<furthest-60,'returns toward Ronin-7');
});

test('Twin Saber Thrust dashes into the opponent and knocks them down',()=>{
    const {match,actor,target}=start();
    target.x=actor.x+180;
    const from=actor.x;let hit=false;
    match.step({right:true,press:['special']});
    until(match,()=>(hit=target.state==='hit'||target.state==='knockdown'||target.state==='reaction-fall'||target.stun>0),40);
    assert.ok(hit,'thrust connects from dash range');
    assert.ok(actor.x-from>80,'Ronin-7 lunges forward');
});

test('Ronin-7 has verified combo routes using every special',()=>{
    const routes=comboRecipes.filter(recipe=>recipe.fighter==='synth-dual-saber');
    assert.ok(routes.length>=15);
    const used=new Set(routes.flatMap(recipe=>recipe.steps.map(step=>step.move)));
    for(const move of ['twin-fang-rush','fang-drop','special','twin-thrust','saber-throw','crouch-hp','storm-fang'])assert.ok(used.has(move),move);
});

test('Ronin-7 frames come from his delivered sheets, never from the old rig or generator',async()=>{
    const ronin=project.characters.find(c=>c.id==='synth-dual-saber');
    assert.equal(ronin.animationRequirements.idle.placeholder,false);
    // The eight sheets stay as source art; every frame was cut from them.
    for(const sheet of ['01-idle-walk-dash-crouch','02-standing-lp-hp-lk-hk','03-crouching-lp-hp-lk-hk','04-airborne-lp-hp-lk-hk','05-wave-thrust-rush-drop','06-saber-throw-force-dash-storm-fang-backdash','07-jump-guard-throw-air-throw','08-hit-fall-rise-roll'])
        assert.ok(existsSync(new URL(`../design/incoming/synth-dual-saber/sheet-${sheet}.png`,import.meta.url)),sheet);
    const {CUTOUT_POSES}=await import('../design/synth-dual-saber/cutout-poses.mjs');
    const {POSES}=await import('../design/synth-dual-saber/poses.mjs');
    for(const anim of Object.values(ronin.animations))for(const frame of anim.frames){
        const name=frame.image.split('/').pop().replace('.png','');
        assert.ok(existsSync(new URL(`../design/incoming/synth-dual-saber/${name}.png`,import.meta.url)),name+' is a delivered drawing');
        // The rig and the procedural generator write other names, so re-running them never replaces a drawn frame.
        assert.ok(!CUTOUT_POSES[name]&&!POSES[name],name+' is not a rig or generated pose');
    }
});

test('Force Saber Dash slashes through the opponent and ends on the far side',()=>{
    const {match,actor,target}=start();
    target.x=actor.x+150;
    const life=target.life;
    match.step({down:true,press:['special']});
    assert.equal(actor.state,'force-dash','down+P starts the dash');
    until(match,()=>actor.state!=='force-dash',80);
    assert.ok(target.life<life,'the dash hits on the way through');
    assert.ok(actor.x>target.x,'Ronin-7 finishes behind the opponent');
});

test('Ronin-7 kicks use his blade-off kick drawings and leave no saber trail',()=>{
    // The kick rows of the delivered sheets are drawn with both blades switched off.
    for(const move of ['lk','hk','crouch-lk','crouch-hk','air-lk','air-hk']){
        for(const frame of ronin.animations[move].frames)
            assert.match(frame.image,new RegExp(`/${move}-(startup|contact|recovery)\\.png$`),move+' '+frame.image);
        assert.ok(!ronin.moves[move].swingTrail,'no saber trail on '+move);
    }
});

test('Storm Fang: 214+HP crosses both sabers in three hits and chains from Snap Kick',()=>{
    const move=ronin.moves['storm-fang'];
    assert.equal(move.name,'Storm Fang');
    assert.equal(move.windows.length,3);
    for(const from of ['lk','crouch-lk'])assert.ok(ronin.moves[from].cancelRules.some(rule=>rule.to==='storm-fang'),from);
    const frames=ronin.animations['storm-fang'].frames.map(frame=>frame.image.split('/').pop());
    assert.deepEqual(frames.filter(pose=>pose.includes('contact')),['storm-fang-contact.png','storm-fang-contact-2.png','storm-fang-contact-3.png']);
    const log=[],match=createMatch(project,{ids:['synth-dual-saber','guy'],stageId:'tokyo-station',observe:event=>log.push(event)});
    const [actor,target]=match.state.fighters;
    target.x=actor.x+80;
    match.step({press:['lk']});
    until(match,()=>log.some(event=>event.side===0&&event.move==='lk'&&event.outcome==='hit'),20);
    for(const input of [{down:true},{down:true,left:true},{left:true,press:['hp']}])match.step(input);
    until(match,()=>actor.state==='storm-fang',16);
    assert.equal(actor.state,'storm-fang','the buffered 214+HP cancels Snap Kick');
    until(match,()=>actor.state!=='storm-fang',60);
    const hits=log.filter(event=>event.side===0&&event.move==='storm-fang'&&event.outcome==='hit');
    assert.deepEqual(hits.map(event=>event.combo),[2,3,4]);
});

test('Ronin-7 CPU finishes combos with Storm Fang',()=>{
    let used=false;
    const match=createMatch(project,{ids:['synth-dual-saber','guy'],stageId:'tokyo-station',bots:[true,false],
        training:{enabled:true,dummy:'idle',infiniteHealth:true,infiniteBoth:true},
        observe:event=>{if(event.side===0&&event.move==='storm-fang'&&event.outcome==='hit')used=true;}});
    for(let tick=0;tick<4800&&!used;tick++)match.step({},{});
    assert.ok(used);
});
