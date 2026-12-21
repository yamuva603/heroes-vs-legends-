import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';
import {visualPose} from '../core/render.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const guy=project.characters.find(character=>character.id==='guy');

test('every shipped Guy pose uses the same detailed art family on both sides',()=>{
    for(const [state,clip] of Object.entries(guy.animations)){
        const ticks=clip.frames.reduce((total,frame)=>total+frame.ticks,0);
        for(let tick=0;tick<ticks;tick++)for(const facing of [-1,1]){
            const frame=visualPose(guy,state,tick,facing).sample.frame;
            if(guy.moves[state]?.technique)assert.equal(frame.image,'assets/guy/abilities.png');
            else assert.match(frame.image,/^assets\/guy\/detail-/,'Old art used by '+state);
            assert.deepEqual(frame.anchor,[144,236]);
        }
    }
    for(const key of Object.keys(guy.moves))assert(guy.animations[key],key+' must have a visual clip');
});

test('grab beats ground guard inside reach and puts the defender into knockdown',()=>{
    for(const side of [0,1]){
        const events=[];
        const match=createMatch(project,{ids:['guy','guy'],stageId:'tokyo-station',observe:event=>events.push(event)});
        match.state.fighters[0].x=620;match.state.fighters[1].x=670;
        const input=[{},{}],away=side===0?'right':'left';
        input[side]={press:['throw']};input[1-side]={[away]:true};
        match.step(...input);
        input[side]={};
        for(let tick=0;tick<6;tick++)match.step(...input);
        assert(events.some(event=>event.move==='throw'&&event.outcome==='hit'));
        assert.equal(match.state.fighters[1-side].state,'knockdown');
    }
});

test('standing light kick hits at the recorded 50-pixel spacing on both sides',()=>{
    for(const side of [0,1]){
        const events=[];
        const match=createMatch(project,{ids:['guy','guy'],stageId:'tokyo-station',observe:event=>events.push(event)});
        match.state.fighters[0].x=620;match.state.fighters[1].x=670;
        const input=[{},{}];input[side]={press:['lk']};match.step(...input);
        for(let tick=0;tick<12;tick++)match.step();
        const hit=events.find(event=>event.move==='lk'&&event.outcome==='hit');
        assert.equal(hit?.target,1-side);
        assert(hit.hitbox.x<hit.hurtbox.x+hit.hurtbox.w);
    }
});
