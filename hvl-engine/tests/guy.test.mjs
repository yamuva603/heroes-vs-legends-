import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {allBoxes,createMatch} from '../core/engine.mjs';
import {guyMoves} from '../guy-poses.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const guy=project.characters.find(character=>character.id==='guy');
test('transparent atlas frames keep their borders clear and ground the standing cels',()=>{
    const png=readFileSync(new URL('../assets/guy/atlas.png',import.meta.url));
    const width=png.readUInt32BE(16),parts=[];
    for(let at=8;at<png.length;){
        const length=png.readUInt32BE(at),type=png.toString('ascii',at+4,at+8);
        if(type==='IDAT')parts.push(png.subarray(at+8,at+8+length));
        at+=length+12;
    }
    const pixels=inflateSync(Buffer.concat(parts)),stride=width*4+1;
    for(const [id,clip] of Object.entries(guy.animations))for(const frame of clip.frames){
        const [x,y,w,h]=frame.crop;
        let top=h,bottom=-1;
        for(let row=0;row<h;row++)for(let col=0;col<w;col++){
            if(!pixels[(row+y)*stride+(col+x)*4+4])continue;
            assert(row>0&&row<h-1&&col>0&&col<w-1,'Clipped '+id);
            top=Math.min(top,row);bottom=Math.max(bottom,row);
        }
        assert(bottom>top,'Empty '+id);
        if(['idle','walk','back-walk','dash','backdash','land','crouch'].includes(id))
            assert.equal(bottom,235,'Grounded feet for '+id);
        if(id==='idle')assert(bottom-top>=160&&bottom-top<=170);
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

test('Guy has distinct startup, contact and recovery cels at one fixed anchor',()=>{
    for(const id of Object.keys(guyMoves)){
        const frames=guy.animations[id].frames;
        const move=guy.moves[id];
        assert.deepEqual(frames.map(frame=>frame.ticks),[move.startup,move.active,move.recovery]);
        assert.equal(new Set(frames.map(frame=>frame.crop.join(','))).size,3);
        assert(frames.every(frame=>frame.anchor.join(',')==='144,236'));
        if(!move.projectile)assert(frames[1].hitboxes.length>0);
    }
});

test('Guy can buffer a ground chain from the training spawn',()=>{
    const context=spar(),{match,log}=context;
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
    assert.equal(projectile.y,actor.y-90);
    assert.equal(projectile.spec.visual.frames[0].image,'assets/guy/bolt.png');
});
