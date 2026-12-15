import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const id='pulseforge-reactor';
const settings={ids:[id,'guy'],stageId:'tokyo-station'};
function until(match,condition){
    for(let tick=0;tick<50&&!condition();tick++)match.step();
    assert(condition());
}

test('Pulseforge selects distinct attacks across stances and fires a separate reactor projectile',()=>{
    for(const [button,input,y,state] of [
        ['lp',{},0,'lp'],['hp',{right:true},0,'piston-rush'],['hp',{down:true},0,'crouch-hp'],
        ['hk',{down:true},0,'crouch-hk'],['hp',{},-110,'air-hp'],['hk',{down:true},-110,'reactor-stomp'],
    ]){
        const match=createMatch(project,settings);
        const [pulse]=match.state.fighters;
        pulse.y=y;
        match.step({...input,press:[button]});
        assert.equal(pulse.state,state);
    }
    const match=createMatch(project,settings);
    match.state.fighters[1].x+=100;
    match.step({press:['special']});
    until(match,()=>match.state.projectiles.length===1);
    assert.equal(match.state.projectiles[0].owner,0);
    assert.equal(match.state.projectiles[0].move.name,'Reactor Burst');
});

test('Pulseforge can jump-cancel his uppercut into an aerial chain',()=>{
    const hits=[];
    const match=createMatch(project,{...settings,observe:e=>{if(e.outcome==='hit')hits.push(e.move);}});
    const [pulse,guy]=match.state.fighters;
    guy.x=pulse.x+75;
    match.step({down:true,press:['hp']});
    until(match,()=>hits.includes('crouch-hp'));
    match.step({up:true,press:['jump']});
    until(match,()=>pulse.y<0);
    match.step({press:['lp']});match.step({press:['lk']});
    until(match,()=>hits.includes('air-lk'));
    match.step({press:['hk']});
    until(match,()=>hits.includes('air-hk'));
    assert.deepEqual(hits,['crouch-hp','air-lp','air-lk','air-hk']);
});

test('Guy and Pulseforge assist, tag, and replace a knocked-out teammate in stock team mode',()=>{
    const match=createMatch(project,{stageId:'tokyo-station',teamPlay:true,teams:project.teamMode.rosters});
    const guy=match.state.fighters[0];
    guy.life-=120;
    match.step({press:['assist']});
    assert.equal(match.state.assists[0]?.id,id);
    match.step({press:['tag']});
    assert.equal(match.state.fighters[0].spec.id,id);
    assert.equal(match.state.assists.length,0);
    assert.equal(match.state.teams[0].reserves[0].life,guy.life+project.teamMode.reserveRecovery);
    match.state.fighters[0].life=0;
    match.step();
    assert.equal(match.state.fighters[0].spec.id,'guy');
    assert.equal(match.state.phase,'fight');
});

test('Piston Cross can cancel into Arc Kick on hit only',()=>{
    for(const result of ['hit','block','whiff']){
        const trace=[];
        const match=createMatch(project,{...settings,observe:e=>trace.push(e)});
        const [pulse,guy]=match.state.fighters;
        guy.x=pulse.x+(result==='whiff'?215:75);
        const guard=result==='block'?{right:true}:{};
        match.step({press:['hp']},guard);
        for(let tick=0;tick<10;tick++)match.step({},guard);
        match.step({press:['hk']},guard);
        for(let tick=0;tick<10;tick++)match.step({},guard);
        assert.equal(trace.some(e=>e.kind==='cancel'&&e.from==='hp'&&e.action==='hk'&&e.accepted),result==='hit');
    }
});

test('adaptive spar is deterministic and uses a real multi-hit chain',()=>{
    const run=()=>{
        const hits=[];
        const match=createMatch(project,{ids:['guy',id],stageId:'tokyo-station',training:{enabled:true,dummy:'smart-spar'},observe:e=>{
            if(e.side===1&&e.outcome==='hit')hits.push([e.move,e.combo]);
        }});
        for(let tick=0;tick<420;tick++)match.step();
        return hits;
    };
    const hits=run();
    assert(hits.some(([,combo])=>combo>=3));
    assert.deepEqual(run(),hits);
});

test('Pulseforge directional throws release forward or behind from either facing',()=>{
    for(const side of [0,1])for(const air of [false,true])for(const reverse of [false,true]){
        const match=createMatch(project,{ids:[id,id],stageId:'tokyo-station'});
        const [left,right]=match.state.fighters;
        right.x=left.x+55;
        if(air)left.y=right.y=-115;
        const attacker=match.state.fighters[side],victim=match.state.fighters[1-side];
        const facing=attacker.facing;
        const direction=(reverse?-facing:facing)===1?'right':'left';
        const inputs=[{},{}];inputs[side]={[direction]:true,press:['throw']};
        match.step(...inputs);
        const expected=air?(reverse?'reverse-air-throw':'air-throw'):(reverse?'reverse-throw':'throw');
        assert.equal(attacker.state,expected);
        until(match,()=>!!victim.throwMotion);
        assert.equal(victim.y<0,air);
        assert.equal(victim.throwMotion.releaseSide,facing*(reverse?-1:1));
        until(match,()=>victim.state==='knockdown'&&!victim.throwMotion);
        assert.equal(Math.sign(victim.x-attacker.x),facing*(reverse?-1:1));
    }
});

test('Pulseforge retains a neutral ground throw and cannot neutral throw in the air',()=>{
    for(const air of [false,true]){
        const match=createMatch(project,settings);
        const [pulse,guy]=match.state.fighters;
        guy.x=pulse.x+55;
        if(air)pulse.y=guy.y=-100;
        match.step({press:['throw']});
        assert.equal(pulse.state==='throw',!air);
        if(!air)until(match,()=>!!guy.throwMotion);
    }
});

const pulseforge=project.characters.find(character=>character.id===id);
test('Reactor Charge: charge back then Toward+HP, or Toward+Special; rushes in and knocks down',()=>{
    {
        const match=createMatch(project,settings),[pulse]=match.state.fighters;
        for(let tick=0;tick<40;tick++)match.step({left:true});
        match.step({right:true,press:['hp']});
        assert.equal(pulse.state,'reactor-charge','charged Toward+HP');
    }
    {
        const match=createMatch(project,settings),[pulse]=match.state.fighters;
        match.step({right:true,press:['hp']});
        assert.equal(pulse.state,'piston-rush','uncharged Toward+HP stays Piston Rush');
    }
    const events=[];
    const match=createMatch(project,{...settings,training:{enabled:true,infiniteHealth:true},observe:event=>events.push(event)});
    const [pulse,target]=match.state.fighters;
    target.x=pulse.x+190;
    const start=pulse.x;
    match.step({right:true,press:['special']});
    assert.equal(pulse.state,'reactor-charge');
    until(match,()=>events.some(event=>event.move==='reactor-charge'&&event.outcome==='hit'));
    assert.equal(target.state,'knockdown');
    until(match,()=>pulse.state!=='reactor-charge');
    assert.ok(pulse.x-start>120,'the charge drives through '+(pulse.x-start));
});

test('Pulse Blast: 623+LP or Down-Toward+Special; upper body invincible, sweeps still beat it',()=>{
    for(const inputs of [[{right:true},{down:true},{down:true,right:true,press:['lp']}],[{down:true,right:true,press:['special']}]]){
        const match=createMatch(project,settings),[pulse]=match.state.fighters;
        for(const input of inputs)match.step(input);
        assert.equal(pulse.state,'pulse-blast');
    }
    const move=pulseforge.moves['pulse-blast'];
    const frames=pulseforge.animations['pulse-blast'].frames;
    let age=0;
    for(const frame of frames){
        if(age<move.startup+2){
            assert.ok(frame.hurtboxes.some(box=>box.invulnerable),'upper body protected at '+age);
            assert.ok(frame.hurtboxes.some(box=>!box.invulnerable&&box.y+box.h===0),'feet stay hittable at '+age);
        }else assert.ok(!frame.hurtboxes?.some(box=>box.invulnerable),'no invincibility after '+age);
        age+=frame.ticks;
    }
    const events=[];
    const match=createMatch(project,{...settings,training:{enabled:true,infiniteHealth:true},observe:event=>events.push(event)});
    const [pulse,target]=match.state.fighters;
    target.x=pulse.x+70;target.y=-95;target.vy=2;target.state='jump';
    match.step({down:true,right:true,press:['special']});
    until(match,()=>events.some(event=>event.move==='pulse-blast'&&event.outcome==='hit'));
    assert.equal(target.state,'knockdown');
});

test('every Pulseforge move clip lasts exactly its frame data and the CPU uses both new specials',()=>{
    for(const [move,data] of Object.entries(pulseforge.moves))
        assert.equal(pulseforge.animations[move].frames.reduce((sum,frame)=>sum+frame.ticks,0),data.startup+data.active+data.recovery,move);
    const seen={};
    for(const ids of [[id,'vera-strike'],['guy',id],[id,'synth-dual-saber']]){
        const side=ids.indexOf(id);
        const match=createMatch(project,{ids,stageId:'tokyo-station',bots:[true,true],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true},
            observe:event=>{if(event.kind==='action'&&event.side===side)seen[event.move]=(seen[event.move]??0)+1;}});
        for(let tick=0;tick<3600;tick++)match.step();
    }
    assert.ok(seen['reactor-charge']>0&&seen['pulse-blast']>0,JSON.stringify(seen));
});
