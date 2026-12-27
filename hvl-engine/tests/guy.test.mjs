import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allBoxes,createMatch} from '../core/engine.mjs';
import {guyMoves} from '../guy-poses.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const guy=project.characters.find(character=>character.id==='guy');
test('Guy’s individual PNG frames have alpha and one canvas size',()=>{
    const files=new Set(Object.values(guy.animations).flatMap(clip=>clip.frames.map(frame=>frame.image)));
    for(const file of files){
        const png=readFileSync(new URL('../'+file,import.meta.url));
        assert.equal(png.toString('ascii',12,16),'IHDR');
        const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
        if(file==='assets/guy/abilities.png'){
            for(const {frames} of Object.values(guy.animations))for(const frame of frames){
                if(frame.image!==file)continue;
                const [x,y,width,height]=frame.crop;
                assert.ok(x>=0&&y>=0&&x+width<=w&&y+height<=h);
            }
        }else assert.deepEqual([w,h],[320,256]);
        assert.equal(png[25],6);
    }
});
function spar(){
    const log=[];
    const match=createMatch(project,{ids:['guy','guy'],stageId:'tokyo-station',training:{enabled:true,infiniteHealth:true},
        observe:event=>log.push(event)});
    return {match,log};
}
function until({match},predicate){
    for(let i=0;i<50&&!predicate();i++)match.step();
    assert(predicate());
}

test('Guy’s attack cels cover startup, contact and recovery at one fixed anchor',()=>{
    for(const id of Object.keys(guyMoves)){
        const frames=guy.animations[id].frames;
        const move=guy.moves[id];
        const boundaries=new Set();let elapsed=0;
        for(const frame of frames){elapsed+=frame.ticks;boundaries.add(elapsed);}
        assert(boundaries.has(move.startup));
        assert(boundaries.has(move.startup+move.active));
        assert.equal(elapsed,move.startup+move.active+move.recovery);
        assert(frames.every(frame=>frame.anchor.join(',')==='144,236'));
        if(!move.projectile)assert(frames.some(frame=>frame.hitboxes?.length));
    }
});

test('Guy can buffer a ground chain from close range',()=>{
    const context=spar(),{match,log}=context;
    match.state.fighters[1].x=match.state.fighters[0].x+62;
    const hits=()=>log.filter(event=>event.outcome==='hit').map(event=>event.move);
    match.step({press:['lp']});match.step({press:['lk']});
    until(context,()=>hits().includes('lk'));
    match.step({press:['hp']});until(context,()=>hits().includes('hp'));
    assert.deepEqual(hits(),['lp','lk','hp']);
});

test('Guy launches, buffers a jump, and follows up with aerial sword and kick',()=>{
    const context=spar(),{match,log}=context;
    match.step({down:true,press:['hp']});match.step({press:['jump']});
    until(context,()=>match.state.fighters.every(actor=>actor.y<0));
    match.step({press:['lp']});match.step({press:['lk']});
    until(context,()=>log.some(event=>event.move==='air-lk'&&event.outcome==='hit'));
    assert.deepEqual(log.filter(event=>event.outcome==='hit').map(event=>event.move),['crouch-hp','air-lp','air-lk']);
});

test('collision mirrors and crossbow creates a separate bolt at an authored offset',()=>{
    const context=spar(),{match}=context,[actor,target]=match.state.fighters;
    actor.state='hp';actor.age=guy.moves.hp.startup;
    const right=allBoxes(actor).attack;
    actor.facing=-1;
    const left=allBoxes(actor).attack;
    assert.deepEqual(left.map(box=>box.x),right.map(box=>2*actor.x-box.x-box.w));
    actor.state='idle';actor.age=0;target.x=1000;
    match.step({press:['special']});
    until(context,()=>match.state.projectiles.length>0);
    const projectile=match.state.projectiles[0];
    assert(projectile.x>actor.x+70);
    assert.equal(projectile.y,actor.y+guy.moves.special.projectile.offsetY);
    assert.equal(projectile.spec.visual.frames[0].image,'assets/guy/effects/bolt.png');
});

test('Skyward Cut: 623+HP or Down-Toward+Special, invincible on the way up, knocks a jump-in down',()=>{
    for(const inputs of [[{right:true},{down:true},{down:true,right:true,press:['hp']}],[{down:true,right:true,press:['special']}]]){
        const {match}=spar(),[actor]=match.state.fighters;
        for(const input of inputs)match.step(input);
        assert.equal(actor.state,'rising-slash');
    }
    const move=guy.moves['rising-slash'];
    const context=spar(),{match,log}=context,[actor,target]=match.state.fighters;
    actor.state='rising-slash';
    for(let age=0;age<move.startup+move.active+move.recovery;age++){
        actor.age=age;
        const invincible=allBoxes(actor).hurt.every(box=>box.invulnerable);
        assert.equal(invincible,age<move.startup+3,'invincibility at age '+age);
    }
    actor.state='idle';actor.age=0;
    target.x=actor.x+70;target.y=-95;target.vy=2;target.state='jump';
    match.step({down:true,right:true,press:['special']});
    until(context,()=>log.some(event=>event.move==='rising-slash'&&event.outcome==='hit'));
    assert.equal(target.state,'knockdown');
    assert.ok(actor.y<0,'Guy rises with the cut');
});

test('Veil Ambush: HP during Smoke Veil slashes out of the smoke',()=>{
    const context=spar(),{match}=context,[actor,target]=match.state.fighters;
    target.x=actor.x+130;
    match.step({right:true,press:['signature']});
    assert.equal(actor.state,'smoke-veil');
    for(let tick=0;tick<5;tick++)match.step({});
    match.step({press:['hp']});
    until(context,()=>actor.state==='veil-cut');
    const move=guy.moves['veil-cut'];
    assert.equal(guy.animations['veil-cut'].frames.reduce((sum,frame)=>sum+frame.ticks,0),move.startup+move.active+move.recovery);
    actor.state='idle';actor.age=0;actor.moveReady={};
    match.step({press:['hp']});
    assert.equal(actor.state,'hp','plain HP is still the heavy cut');
});

test('every Guy move clip lasts exactly its frame data',()=>{
    for(const [id,move] of Object.entries(guy.moves)){
        const ticks=guy.animations[id].frames.reduce((sum,frame)=>sum+frame.ticks,0);
        assert.equal(ticks,move.startup+move.active+move.recovery,id);
    }
});

test('Guy CPU anti-airs with Skyward Cut and ambushes out of Smoke Veil',()=>{
    const seen={};
    for(const ids of [['guy','vera-strike'],['astrid','guy'],['guy','pulseforge-reactor']]){
        const side=ids.indexOf('guy');
        const match=createMatch(project,{ids,stageId:'tokyo-station',bots:[true,true],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true},
            observe:event=>{if(event.kind==='action'&&event.side===side)seen[event.move]=(seen[event.move]??0)+1;}});
        for(let tick=0;tick<3600;tick++)match.step();
    }
    assert.ok(seen['rising-slash']>0&&seen['veil-cut']>0,JSON.stringify(seen));
});
