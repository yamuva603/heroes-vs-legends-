import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {contactFrame,attackPlan,statePlan,extremeFrame,phaseNames,placement,spread,PHASES,MAX_PER_PHASE,STATE_DRAWINGS} from '../design/poses/poses.mjs';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const project=read('../project.json');
const library=read('../design/poses/joints.json');
const clips=read('../design/poses/clips.json');

test('the pose library covers every clip a fighter state follows',()=>{
    assert(Object.keys(library.clips).length>=134);
    assert.equal(library.points.length,new Set(library.points).size);
    for(const [id,states] of Object.entries(clips.fighters)){
        for(const [state,clip] of Object.entries(states)){
            const frames=library.clips[clip]?.frames;
            assert(frames?.length>=2,`${id} ${state} follows missing clip ${clip}`);
            for(const frame of frames)assert.equal(frame.length,library.points.length);
        }
    }
    const pulseforge=project.characters.find(c=>c.id==='pulseforge-reactor');
    for(const state of Object.keys(clips.fighters['pulseforge-reactor']))
        assert(pulseforge.animations[state],`Pulseforge has no ${state}`);
});

test('contact is the frame where the strike is fully out',()=>{
    // The Studio's strikes peak on their fourth frame: the jab and cross at
    // full extension, the knee at its highest, the arc kick straight out.
    for(const clip of ['jab','piston','knee','arc','upper','sweep','jet'])
        assert.equal(contactFrame(library,clip).frame,3,clip);
    assert.match(contactFrame(library,'jab').striker,/Hand/);
    assert.match(contactFrame(library,'knee').striker,/Leg$/);
    assert.match(contactFrame(library,'arc').striker,/Toe/);
});

test('each phase gets the clip frames playing during its ticks, in order',()=>{
    const move={startup:8,active:4,recovery:10};
    const plan=attackPlan(move,8,3);
    assert.deepEqual(plan.contact.map(p=>p.frame),[3]);
    assert(plan.startup.every(p=>p.frame<3)&&plan.recovery.every(p=>p.frame>3));
    for(const phase of PHASES){
        assert(plan[phase].length>=1&&plan[phase].length<=MAX_PER_PHASE);
        const frames=plan[phase].map(p=>p.frame);
        assert.deepEqual(frames,[...frames].sort((a,b)=>a-b));
    }
    assert.deepEqual(plan.contact[0].ticks,[8,9,10,11]);
    assert.equal(plan.recovery.at(-1).frame,7);
    // A one-tick startup still gets a drawing.
    assert.equal(attackPlan({startup:1,active:2,recovery:3},8,3).startup.length,1);
    assert.deepEqual(spread([1,2,3,4,5,6,7,8],4),[2,4,6,8]);
});

test('guides are named and placed as the sprite standard asks',()=>{
    assert.deepEqual(phaseNames('lp','startup',3),['lp-startup.png','lp-startup-2.png','lp-startup-3.png']);
    const fighter={width:320,height:256,ground:[144,236],standHeight:156};
    const place=placement(library,fighter);
    const [gx,gy]=place.map([...library.ground,0]);
    assert.deepEqual([gx,gy],[144,236]);
    const idle=library.clips.idle.frames[0],top=place.map(idle[library.points.indexOf('HeadTop_End')]);
    assert(Math.abs(236-top[1]-156)<.01);
    for(const file of ['poses.html','export-joints.py'])
        assert(existsSync(new URL('../design/poses/'+file,import.meta.url)),file);
    assert.match(readFileSync(new URL('../docs/SPRITE_STANDARD.md',import.meta.url),'utf8'),/design\/poses\/poses\.html/);
});

test('states that are not attacks get the drawings the standard asks for',()=>{
    const names=(clip,state)=>statePlan(library,clip,state).map(p=>p.name);
    assert.deepEqual(names('idle','idle'),Array.from({length:8},(_,i)=>`idle-${i+1}.png`));
    assert.equal(STATE_DRAWINGS.walk,8);
    // Jump: rising, peak (hips highest), falling, in order.
    const jump=statePlan(library,'jump','jump').map(p=>p.frame);
    const hips=library.points.indexOf('Hips'),y=i=>library.clips.jump.frames[i][hips][1];
    assert.equal(jump.length,3);
    assert(jump[0]<jump[1]&&jump[1]<jump[2]);
    assert.equal(y(jump[1]),Math.min(...library.clips.jump.frames.map(f=>f[hips][1])));
    assert.equal(statePlan(library,'rise','rise').length,2);
    // One-drawing states use their most telling pose: a knockdown lying flat.
    const down=library.clips.knockdown.frames[extremeFrame(library,'knockdown')];
    const head=down[library.points.indexOf('Head')][1],feet=down[library.points.indexOf('RightFoot')][1];
    assert(Math.abs(head-feet)<40,'knockdown pose is lying down');
    assert.deepEqual(names('hit','hit'),['hit-1.png']);
});

test('the intake page overlays each delivered frame with its pose guide',()=>{
    const intake=readFileSync(new URL('../design/intake.html',import.meta.url),'utf8');
    assert.match(intake,/poses\/\$\{fighter\.id\}\/\$\{name\}/);
    assert.match(intake,/id="guides"/);
    for(const name of ['lp-contact.png','idle-1.png','pulse-beam-contact.png','knockdown-1.png'])
        assert(existsSync(new URL('../design/poses/pulseforge-reactor/'+name,import.meta.url)),name);
});
