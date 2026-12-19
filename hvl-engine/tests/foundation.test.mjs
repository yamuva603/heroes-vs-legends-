import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allBoxes,createMatch,validate} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';
import {makeDemo} from '../demo.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const [p1,p2]=project.characters.map(actor=>actor.id);
const options={training:{enabled:true}};
const frames=(match,count,input={})=>{for(let i=0;i<count;i++)match.step(input);};

test('charge command holds across history pruning and reports short-charge rejection',()=>{
    const config=makeDemo(project), log=[];
    const match=createMatch(config,{...options,ids:['sky-courier',p2],observe:event=>log.push(event)});
    frames(match,100,{left:true});
    match.step({right:true,press:['hp']});
    assert.equal(match.state.fighters[0].state,'charge-strike');
    const short=createMatch(config,{...options,ids:['sky-courier',p2],observe:event=>log.push(event)});
    frames(short,7,{left:true});
    short.step({right:true,press:['hp']});
    assert.equal(short.state.fighters[0].state,'hp');
    assert(log.some(event=>event.kind==='command'&&event.action==='charge-strike'&&event.reason==='charge'));
});

test('advanced motion, ordered buttons, staggered chord and opposite inputs',()=>{
    const config=structuredClone(project), fighter=config.characters[0];
    fighter.states={ready:{duration:8},combo:{duration:8},chord:{duration:8}};
    fighter.commands=[
        {buttons:[],trigger:'direction',motion:['4','5','4'],direction:'4',window:8,action:'ready'},
        {buttons:['macro-b'],sequence:['macro-a','macro-b'],window:6,action:'combo'},
        {buttons:['macro-x','macro-y'],chordTolerance:3,action:'chord',consume:true},
    ];
    config.input={opposites:'neutral'};
    const match=createMatch(config,options), a=match.state.fighters[0];
    match.step({left:true});match.step({left:true,right:true});match.step({left:true});
    assert.equal(a.state,'ready');
    frames(match,10);
    match.step({press:['macro-a']});match.step({press:['macro-b']});
    assert.equal(a.state,'combo');
    frames(match,10);
    match.step({press:['macro-x']});match.step();match.step({press:['macro-y']});
    assert.equal(a.state,'chord');
    assert.equal(a.commandInput.consumed,match.state.tick);
});

test('release command enters a custom state and emits a single timed event',()=>{
    const match=createMatch(makeDemo(project),{...options,ids:['sky-courier',p2]});
    match.step({held:['hk']});frames(match,11,{held:['hk']});match.step({release:['hk']});
    assert.equal(match.state.fighters[0].state,'focus');
    assert(match.state.events.some(event=>event.kind==='focus'));
    frames(match,6);
    assert.equal(match.state.events.filter(event=>event.kind==='focus-pulse').length,1);
    frames(match,10);
    assert.equal(match.state.fighters[0].state,'idle');
});

test('air movement limits reset on landing and hover suppresses gravity',()=>{
    const match=createMatch(makeDemo(project),{...options,ids:['sky-courier',p2]});
    const a=match.state.fighters[0];
    match.step({press:['jump']});frames(match,3);match.step({press:['jump']});
    assert.equal(a.mobilityUse['second-jump'],1);
    frames(match,2);match.step({press:['dash']});
    const altitude=a.y, x=a.x;
    frames(match,3);
    assert.equal(a.y,altitude);
    assert(a.x>x);
    frames(match,100);
    assert.equal(a.y,0);
    assert.equal(a.mobilityUse,undefined);
});

test('multi-box collision honors masks and skips invulnerable regions',()=>{
    const config=structuredClone(project), [a,b]=config.characters;
    // Exercise move-level regions even if P1 has more specific jab art.
    for(const f of a.animations.lp.frames){delete f.hitboxes;delete f.hitbox;}
    a.moves.lp.hitboxes=[
        {x:0,y:-72,w:150,h:40,mask:['shield']},
        {x:0,y:-72,w:151,h:40,mask:['body']},
    ];
    b.hurtboxes=[
        {x:-25,y:-72,w:50,h:40,group:'shield',invulnerable:true},
        {x:-25,y:-72,w:50,h:40,group:'body'},
    ];
    const log=[],match=createMatch(config,{...options,observe:event=>log.push(event)});
    const [attacker,target]=match.state.fighters;
    attacker.x=600;target.x=657;
    assert.equal(allBoxes(target).hurt.length,2);
    match.step({press:['lp']});frames(match,15);
    const hit=log.find(event=>event.outcome==='hit');
    assert.equal(hit.hurtbox.group,'body');
    assert.equal(hit.hitboxes.length,2);
    assert.equal(log.filter(event=>event.outcome==='hit').length,1);
});

test('configured 3v3 tags and replaces defeated fighters, including replay from after a tag',()=>{
    const config=makeDemo(project),settings={teamPlay:true,teams:config.teamMode.rosters};
    const match=createMatch(config,settings);
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,'pulseforge-heavy');
    assert.equal(match.state.teams[0].activeIndex,1);
    const session=startSession(config,settings,match.state);
    for(let i=0;i<20;i++){
        const inputs=[{},{}];match.step(...inputs);recordTick(session,match,inputs,[]);
    }
    const replay=replaySession(JSON.parse(JSON.stringify(session)));
    while(!replay.done)replay.step();
    assert.deepEqual(replay.match.state,match.state);
    match.state.fighters[0].life=0;match.step();
    assert.equal(match.state.fighters[0].spec.id,'sky-courier');
    match.state.fighters[0].life=0;match.step();
    assert.equal(match.state.fighters[0].spec.id,p1);
    match.state.fighters[0].life=0;match.step();
    assert.equal(match.state.winner,1);
});

test('tag entry is readable, stage-safe and briefly protected',()=>{
    const config=makeDemo(project),trace=[];
    const settings={teamPlay:true,teams:config.teamMode.rosters};
    const match=createMatch(config,{...settings,observe:event=>trace.push(event)});
    const outgoing=match.state.fighters[0];
    outgoing.x=620;
    match.step({press:['tag']});
    const incoming=match.state.fighters[0];
    assert.equal(incoming.spec.id,'pulseforge-heavy');
    assert.equal(incoming.state,'tag-in');
    assert(incoming.tagMotion);
    assert(incoming.tagMotion.fromX!==incoming.tagMotion.toX);
    assert.equal(incoming.tagInvulnerableUntil,match.state.tick+Math.max(config.teamMode.tagEntryDuration,config.teamMode.tagInvulnerability));
    const tagEvent=match.state.events.find(event=>event.kind==='tag');
    assert.deepEqual([tagEvent.from,tagEvent.to],[outgoing.spec.id,incoming.spec.id]);
    let completed=false;
    for(let i=0;i<config.teamMode.tagEntryDuration;i++){match.step();completed ||= match.state.events.some(event=>event.kind==='tag-entry');}
    assert.equal(incoming.state,'idle');
    assert.equal(incoming.tagMotion,undefined);
    assert(completed);
});

test('two-man team practice keeps tags and assists active under training rules',()=>{
    const config=makeDemo(project),settings={
        teamPlay:true,teams:config.teamMode.rosters,
        training:{enabled:true,dummy:'idle',infiniteHealth:true,infiniteMeter:true},
    };
    const match=createMatch(config,settings);
    assert.equal(match.state.training,true);
    assert.equal(match.state.phase,'fight');
    assert.ok(match.state.assists,'team practice should expose reserve assists');
    assert.equal(match.state.roundTime,99*60,'training leaves the round timer untouched');
    match.step({press:['assist']});
    assert.equal(match.state.assists[0]?.owner,0);
    for(let i=0;i<config.teamMode.assistCooldown;i++)match.step();
    match.step({press:['tag']});
    assert.equal(match.state.teams[0].activeIndex,1);
    assert.equal(match.state.fighters[0].state,'tag-in');
    assert.equal(match.state.phase,'fight');
});

test('team CPU makes a deterministic safe tag at low health',()=>{
    const config=makeDemo(project),settings={
        teamPlay:true,teams:config.teamMode.rosters,bots:[true,true],
        training:{enabled:true,infiniteHealth:false},
    };
    const match=createMatch(config,settings);
    match.state.fighters[0].life=200;
    match.step();
    assert.equal(match.state.fighters[0].spec.id,'pulseforge-heavy');
    assert.equal(match.state.fighters[0].state,'tag-in');
    assert.equal(match.state.teams[0].activeIndex,1);
});

test('invalid imported controls and movement settings are rejected',()=>{
    assert.throws(()=>validate({...project,input:{deadZoneX:1.1}}),/deadZoneX/);
    assert.throws(()=>validate({...project,input:{controller:{7:'dash'}}}),/remapping/);
    const config=makeDemo(project);
    config.characters.at(-1).mobility.abilities['air-dash'].duration=-2;
    assert.throws(()=>validate(config),/duration/);
});

test('projectile velocity, acceleration and gravity are deterministic',()=>{
    const config=structuredClone(project),move=config.characters.find(c=>c.id==='vera-strike').moves.special;
    Object.assign(move.projectile,{vy:-3,gravity:.5,acceleration:.25});
    const match=createMatch(config,{ids:['vera-strike','guy'],training:{enabled:true,infiniteMeter:true}});
    // Leave room to observe the projectile in flight before it touches Guy.
    match.state.fighters[1].x=match.state.fighters[0].x+320;
    match.step();match.step({press:['special']});
    for(let i=0;i<40&&!match.state.projectiles.length;i++)match.step();
    const projectile=match.state.projectiles[0],{x,y,vx,vy}=projectile;
    match.step();
    assert.equal(projectile.x,x+vx);
    assert.equal(projectile.y,y+vy);
    assert.equal(projectile.vx,vx+.25);
    assert.equal(projectile.vy,vy+.5);
});

test('training tape is applied through normal dummy input',()=>{
    const config={...project,training:{inputs:[{down:true}],loop:true}};
    const match=createMatch(config,{training:{enabled:true,dummy:'playback'}});
    match.step();
    assert.equal(match.state.fighters[1].state,'crouch');
});

test('assists use a living reserve, make contact and respect the cooldown',()=>{
    const config=makeDemo(project),trace=[];
    const match=createMatch(config,{teamPlay:true,teams:config.teamMode.rosters,observe:event=>trace.push(event)});
    match.state.fighters[0].x=600;match.state.fighters[1].x=653;
    match.step({press:['assist']});
    assert.equal(match.state.assists[0].id,'pulseforge-heavy');
    match.step({press:['assist']});
    assert.equal(match.state.assists.length,1);
    frames(match,70);
    assert.equal(match.state.assists.length,0);
    assert(trace.some(event=>event.source==='assist'&&event.outcome==='hit'));
    assert(match.state.teams[0].assistCooldown>0);
});
