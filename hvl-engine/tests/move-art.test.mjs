import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch,animationFrame} from '../core/engine.mjs';
import {withMediumNormals} from '../core/medium-normals.mjs';
import {MOVE_ART,clipOf,effectCue,superClip,withMoveArt} from '../core/move-art.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const ids=Object.keys(MOVE_ART);
// The same roster with the painted art switched off, to compare against.
const plain=config=>{const next=structuredClone(config);for(const spec of next.characters)spec.moveArt={};return next;};
const collision=clip=>{const out=[];for(let t=0,total=clip.frames.reduce((n,f)=>n+f.ticks,0);t<total;t++){
    const {hitbox,hitboxes,hurtbox,hurtboxes}=animationFrame(clip,t).frame;out.push({hitbox,hitboxes,hurtbox,hurtboxes});}return out;};

test('new drawings change no timing, reach, damage or collision',()=>{
    for(const id of ids){
        const make=config=>createMatch(config,{ids:[id,'astrid']}).state.fighters[0].spec;
        const before=make(plain(arcade)),after=make(arcade);
        assert(Object.keys(after.moves).length>30);
        for(const [state,move] of Object.entries(before.moves)){
            const drawn=structuredClone(after.moves[state]),old=structuredClone(move);
            for(const move of [drawn,old]){delete move.projectile?.visual;delete move.projectile?.painted;}
            assert.deepEqual(drawn,old,id+' '+state);
            assert.deepEqual(collision(after.animations[state]),collision(before.animations[state]),id+' '+state+' boxes');
        }
        for(const state of Object.keys(MOVE_ART[id].supers))
            assert.deepEqual(collision(after.animations[superClip(state)]),collision(before.animations[state]),id+' super');
    }
});

test('each attack shows its wind-up, its strike as it hits and its follow-through',()=>{
    for(const spec of withMediumNormals(project).characters.filter(spec=>MOVE_ART[spec.id]))for(const state of MOVE_ART[spec.id].moves){
        const move=spec.moves[state],at=tick=>animationFrame(spec.animations[state],tick).frame.image,folder='assets/'+spec.id+'/moves/'+state;
        assert(at(0).startsWith(folder+'-startup'),spec.id+' '+state);
        assert(at(move.startup).startsWith(folder+'-contact'),spec.id+' '+state);
        assert(at(move.startup+move.active).startsWith(folder+'-recovery'),spec.id+' '+state);
        if(MOVE_ART[spec.id].more[state]?.contact===move.windows?.length)move.windows?.forEach(([from],i)=>
            assert.equal(at(from),folder+'-contact'+(i?'-'+(i+1):'')+'.png',state+' hit '+(i+1)));
    }
});

test('a super wears its own drawings and effect, the plain move keeps its own',()=>{
    for(const id of ids){
        const {state:s,step}=createMatch(arcade,{ids:[id,'astrid']}),[a,b]=s.fighters;a.meter=100;b.x=a.x+300;
        step({press:['hp','hk']});
        const clip=clipOf(a.spec,a.state,a.finisher===a.state);
        assert.equal(clip,superClip(a.state));
        assert.match(a.spec.animations[clip].frames[0].image,/ghost-cross|fusion-drive/);
        assert.equal(clipOf(a.spec,a.state,false),a.state);
        let seen=0;
        for(let i=0;i<120;i++){step();const cue=effectCue(a);if(cue){seen++;assert(cue.alpha>0&&cue.alpha<=1&&cue.open>0&&cue.open<=1);}}
        assert(seen>8,id);
    }
});

test('applying the art twice, or to a clip redrawn in the Studio, changes nothing',()=>{
    const once=withMoveArt(project);
    assert.equal(withMoveArt(once),once);
    const mine=structuredClone(project),guy=mine.characters.find(c=>c.id==='guy');
    guy.animations.hp.frames[0].image='data:image/png;base64,AAAA';
    const kept=withMoveArt(mine).characters.find(c=>c.id==='guy');
    assert.deepEqual(kept.animations.hp,guy.animations.hp);
    assert.notDeepEqual(kept.animations.lp,guy.animations.lp);
});
