import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch, animationFrame, validate, BUTTONS} from '../core/engine.mjs';
import {addMediumNormals, withMediumNormals} from '../core/medium-normals.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
const roster=['guy','pulseforge-reactor','vera-strike','astrid','synth-dual-saber','arcane-katana-mage'];
const MEDIUMS=['mp','mk','crouch-mp','crouch-mk','air-mp','air-mk'];
const states=(id,steps,ticks=40)=>{
    const match=createMatch(project,{ids:[id,'guy'],stageId:'tokyo-station'}),seen=[];
    for(let tick=0;tick<ticks;tick++){match.step(steps(tick),{});seen.push(match.state.fighters[0].state);}
    return [...new Set(seen)];
};

test('six attack buttons: light, medium and heavy punch and kick',()=>{
    assert.deepEqual(BUTTONS.slice(0,6),['lp','mp','hp','lk','mk','hk']);
    // P1 punches on U I O, kicks on H J K; Special moves to Y, L stays the assist partner button.
    assert.match(app,/KeyU:'lp',KeyI:'mp',KeyO:'arcade-heavy',\s*KeyH:'lk',KeyJ:'mk',KeyK:'hk',KeyY:'special'/);
    assert.match(app,/Numpad4:'lp',Numpad5:'mp',Numpad6:'hp',Numpad1:'lk',Numpad2:'mk',Numpad3:'hk'/);
});

test('every fighter gets standing, crouching and air medium attacks that validate',()=>{
    const six=withMediumNormals(project);
    validate(six);
    for(const id of roster){
        const spec=six.characters.find(character=>character.id===id);
        for(const move of MEDIUMS){
            assert.ok(spec.moves[move],id+' '+move);
            assert.ok(spec.animations[move]?.frames.length,id+' '+move+' animation');
        }
    }
    // The project itself is untouched; build scripts and saved projects stay four-button data.
    assert.ok(!project.characters.find(character=>character.id==='guy').moves.mp);
});

test('a medium sits between its light and heavy and never launches or knocks down',()=>{
    const six=withMediumNormals(project);
    for(const id of roster){
        const spec=six.characters.find(character=>character.id===id);
        for(const [medium,light,heavy] of [['mp','lp','hp'],['mk','lk','hk'],['crouch-mp','crouch-lp','crouch-hp'],
            ['crouch-mk','crouch-lk','crouch-hk'],['air-mp','air-lp','air-hp'],['air-mk','air-lk','air-hk']]){
            const [m,l,h]=[medium,light,heavy].map(move=>spec.moves[move]);
            for(const key of ['damage','startup'])
                assert.ok(Math.min(l[key],h[key])<=m[key]&&m[key]<=Math.max(l[key],h[key]),`${id} ${medium} ${key}`);
            assert.ok(!m.launch&&!m.knockdown&&!m.followJump,id+' '+medium+' launches or knocks down');
            assert.equal(m.level,h.level,id+' '+medium+' level');
        }
    }
});

test('the medium hits on its contact drawing',()=>{
    const six=withMediumNormals(project);
    for(const id of ['synth-dual-saber','arcane-katana-mage']){
        const spec=six.characters.find(character=>character.id===id);
        for(const move of MEDIUMS){
            const {startup,active}=spec.moves[move];
            for(let age=startup;age<startup+active;age++)
                assert.match(animationFrame(spec.animations[move],age).frame.image,/-contact(-\d)?\.png$/,`${id} ${move} at ${age}`);
        }
    }
});

test('MP and MK come out standing and crouching, and light chains into medium into heavy',()=>{
    for(const id of roster){
        assert.ok(states(id,tick=>tick===5?{press:['mp']}:{}).includes('mp'),id+' mp');
        assert.ok(states(id,tick=>tick===5?{press:['mk']}:{}).includes('mk'),id+' mk');
        assert.ok(states(id,tick=>tick===5?{press:['mp'],down:true}:{down:true}).includes('crouch-mp'),id+' crouch-mp');
        assert.ok(states(id,tick=>tick===5?{press:['mk'],down:true}:{down:true}).includes('crouch-mk'),id+' crouch-mk');
        const match=createMatch(project,{ids:[id,'guy'],stageId:'tokyo-station',training:{enabled:true,spacing:70,infiniteHealth:true}});
        const fighter=match.state.fighters[0],order=[];let next=0;
        for(let tick=0;tick<120;tick++){
            const ready=next===0?fighter.state==='idle':fighter.hit&&fighter.state===['lp','mp'][next-1];
            match.step(next<3&&ready?{press:[['lp','mp','hp'][next++]]}:{},{});
            if(order.at(-1)!==fighter.state)order.push(fighter.state);
        }
        assert.deepEqual(order.slice(0,3),['lp','mp','hp'],id+' chain');
        assert.equal(fighter.combo,3,id+' three hits');
    }
});

test('a fighter with drawn mediums keeps them',()=>{
    const fighter=structuredClone(project.characters.find(character=>character.id==='vera-strike'));
    fighter.moves.mp={...fighter.moves.lp,name:'Drawn Medium',damage:44};
    const added=addMediumNormals(fighter);
    assert.ok(!added.includes('mp'));
    assert.equal(fighter.moves.mp.name,'Drawn Medium');
    assert.ok(added.includes('mk'));
});
