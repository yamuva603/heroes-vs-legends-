import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {visualPose} from '../core/render.mjs';
import {createMatch, animationFrame, validate, BUTTONS} from '../core/engine.mjs';
import {addMediumNormals, withMediumNormals} from '../core/medium-normals.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
const roster=project.characters.map(c=>c.id);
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

test('every posture has six different strikes on every active tick, including Crimson Alter',()=>{
    const six=withMediumNormals(project);
    const red=buildAlterSpec(six.characters.find(c=>c.alterForm));
    for(const spec of [...six.characters,red])for(const prefix of ['','crouch-','air-']){
        const seen=new Set();
        for(const button of BUTTONS.slice(0,6)){
            const id=prefix+button,label=spec.id+' '+id;
            const {startup,active,recovery}=spec.moves[id],clip=spec.animations[id];
            assert.equal(clip.frames.reduce((n,f)=>n+f.ticks,0),startup+active+recovery,label);
            const contact=animationFrame(clip,startup).frame;
            const key=JSON.stringify([contact.image,contact.crop]);
            assert.ok(!seen.has(key),label+' duplicate '+key);
            seen.add(key);
            assert.ok(existsSync(new URL('../'+contact.image,import.meta.url)),contact.image);
            if(spec===red)assert.ok(contact.image.startsWith('assets/b/alter/'),label);
            for(let age=startup;age<startup+active;age++)for(const facing of [-1,1]){
                const pose=visualPose(spec,id,age,facing);
                const frame=pose.sample.frame;
                assert.equal(pose.facing,facing,label);
                assert.equal(JSON.stringify([frame.image,frame.crop]),key,label+' tick '+age);
                if(MEDIUMS.includes(id)){
                    // Hand-drawn attacks are their own picture; the rest are cels of a sheet.
                    if(spec.moveArt)assert.equal(frame.image,'assets/'+spec.id+'/moves/'+id+'-contact.png',label);
                    else assert.equal(frame.pose,'normal-'+id,label);
                    assert.equal(frame.phase,'contact',label);
                    assert.equal(frame.scaleX,frame.scaleY,label);
                    assert.deepEqual(frame.anchor,spec.animations.idle.frames[0].anchor,label);
                }
            }
        }
    }
});

test('all six buttons start the correct move from standing, crouch and jump in both directions',()=>{
    const six=withMediumNormals(project);
    for(const id of roster)for(const facing of [-1,1])for(const prefix of ['','crouch-','air-']){
        for(const button of BUTTONS.slice(0,6)){
            const game=createMatch(six,{ids:[id,'guy']});
            const [a,b]=game.state.fighters;
            a.x=720;b.x=720+facing*135;
            game.step();
            if(prefix==='air-')a.y=-80;
            game.step({press:[button],down:prefix==='crouch-'});
            assert.equal(a.facing,facing,id);
            assert.equal(a.state,prefix+button,id+' '+prefix+button);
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
