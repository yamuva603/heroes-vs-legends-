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
        assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[320,256]);
        assert.equal(png[25],6);
    }
});
function spar(){
    const log=[];
    const match=createMatch(project,{ids:['guy','guy'],stageId:'guy-dojo',training:{enabled:true,infiniteHealth:true},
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
    assert.equal(projectile.spec.visual.frames[0].image,'assets/guy/bolt.png');
});
