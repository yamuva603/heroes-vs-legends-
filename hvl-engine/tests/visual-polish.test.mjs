import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {inbetween,addCycleInbetweens} from '../design/cutout-inbetween.mjs';
import {createFx} from '../core/fx.mjs';
import {createMatch} from '../core/engine.mjs';
import {presentArena} from '../core/arena-display.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const fighter=id=>project.characters.find(character=>character.id===id);

test('in-betweens resolve inherited joints before blending',()=>{
    const rig={rest:{u:10,f:20,leg:90},parents:{f:'u'}};
    // f is left out of both poses, so it follows u: 20+(30-10)=40 and 20+(50-10)=60.
    const mid=inbetween({u:30},{u:50,leg:100,rot:4},rig);
    assert.equal(mid.u,40);
    assert.equal(mid.f,50);
    assert.equal(mid.leg,95);
    assert.equal(mid.rot,2,'whole-body values blend from neutral');
    assert.equal(mid.sx??1,1);
    const poses={'walk-a':{u:0},'walk-b':{u:20}};
    assert.deepEqual(addCycleInbetweens(poses,['walk-a','walk-b'],rig),['walk-ab','walk-ba']);
    assert.equal(poses['walk-ab'].u,10);
});

test('Ronin-7 idle and walk loops have in-betweens; B\'s drawn loops keep the same timing',()=>{
    const ronin=fighter('synth-dual-saber'),b=fighter('arcane-katana-mage');
    for(const [state,ticks] of [['idle',48],['walk',22],['back-walk',22]]){
        const frames=ronin.animations[state].frames;
        assert.equal(frames.length,8,'Ronin-7 '+state);
        assert.equal(frames.reduce((sum,frame)=>sum+frame.ticks,0),ticks,'Ronin-7 '+state+' loop length');
        for(const frame of frames)assert.ok(existsSync(new URL('../'+frame.image,import.meta.url)),frame.image);
        // B's loops are four hand-drawn frames each, over the same length.
        assert.equal(b.animations[state].frames.length,4,'B '+state);
        assert.equal(b.animations[state].frames.reduce((sum,frame)=>sum+frame.ticks,0),ticks,'B '+state+' loop length');
    }
    assert.ok(ronin.animations.idle.frames.some(frame=>frame.image==='assets/synth-dual-saber/ready-ab.png'));
});

test('Tokyo Station describes its lamps, reflection and petals',()=>{
    const stage=project.stages.find(stage=>stage.id==='tokyo-station');
    const ambience=stage.ambience;
    assert.ok(ambience.reflection>0&&ambience.reflection<=.5);
    assert.ok(ambience.petals);
    for(const key of ['rim','tint'])assert.match(ambience[key],/^#[0-9a-f]{6}$/i);
    assert.ok(ambience.lamps.length>=4);
    for(const [u,v,w] of ambience.lamps)assert.ok(u>=0&&u<=1&&v>0&&v<1&&w>0&&w<.3);
});

test('the effects layer follows a match without a canvas',()=>{
    const fx=createFx();
    const match=createMatch(project,{ids:['arcane-katana-mage','guy'],stageId:'tokyo-station'});
    const [actor,target]=match.state.fighters;
    target.x=actor.x+80;
    match.step({right:true,press:['special']});
    for(let i=0;i<30;i++){match.step();fx.update(match.state,match.state.events);}
    // Squash is a pure transform of the pose's scale.
    const view={scale:[1,1],offset:[0,0]};
    assert.deepEqual(fx.squash(actor,view).scale.length,2);
    assert.equal(fx.shake(0,{freeze:0},true,1),0,'no shake outside hit-stop');
});

test('the renderer routes fighters and the HUD through the effects layer',()=>{
    const render=readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8');
    for(const hook of ['fx.update(','fx.stageBack(','fx.shadow(','fx.afterimages(','fx.fighter(','fx.front(','fx.post(','fx.hud('])
        assert.ok(render.includes(hook),hook);
});

test('attack clips ease in and out without moving the hit frame',()=>{
    for(const id of ['arcane-katana-mage','synth-dual-saber']){
        const spec=fighter(id);
        for(const [name,move] of Object.entries(spec.moves)){
            const frames=spec.animations[name]?.frames;
            if(!frames?.some(frame=>frame.image.includes('-to-')))continue;
            // The frame on screen when the move turns active is a real pose, not a blend.
            let tick=0;const active=frames.find(frame=>(tick+=frame.ticks)>move.startup);
            assert.ok(active&&!active.image.includes('-to-'),id+' '+name+' hit frame');
            for(const frame of frames)assert.ok(existsSync(new URL('../'+frame.image,import.meta.url)),frame.image);
        }
    }
    const b=fighter('arcane-katana-mage');
    assert.equal(b.animations.hp.frames.reduce((sum,frame)=>sum+frame.ticks,0),24);
    assert.equal(b.animations.hp.frames[0].image,'assets/b/hp-startup.png');
    // Crouched drawings keep the crouching hurtbox.
    assert.ok(b.animations['crouch-hk'].frames[0].hurtboxes);
    assert.ok(existsSync(new URL('../assets/b/alter/hp-startup.png',import.meta.url)));
});

test('a knockout plays in slow motion for the renderer only',()=>{
    const fx=createFx();
    const match=createMatch(project,{ids:['arcane-katana-mage','synth-dual-saber'],stageId:'tokyo-station'});
    const [a,b]=match.state.fighters;
    b.x=a.x+95;b.life=1;
    match.step({press:['hp']});
    for(let i=0;i<30&&match.state.phase==='fight';i++)match.step();
    assert.equal(match.state.phase,'finish');
    const before=JSON.stringify(match.state.fighters.map(f=>[f.x,f.y,f.state]));
    const shown=fx.displayFighters(match.state.fighters,match.state);
    assert.notEqual(shown[1],b,'the loser is drawn from a copy');
    assert.ok(fx.cameraZoom()>=1);
    assert.equal(JSON.stringify(match.state.fighters.map(f=>[f.x,f.y,f.state])),before,'match state untouched');
    match.state.phase='fight';
    assert.equal(fx.displayFighters(match.state.fighters,match.state),match.state.fighters);
    assert.equal(fx.cameraZoom(),1);
});

test('the crisp display falls back to plain drawing without a page',()=>{
    const draw=()=>7;
    assert.equal(presentArena(draw,null),draw);
});

test('Ronin-7 attacks use the hand-drawn key poses',()=>{
    const uses={
        'synth-dual-saber':{hp:'cross','storm-fang':'storm-b','twin-thrust':'thrust','crouch-hp':'rising-fang','twin-fang-rush':'rush'},
    };
    for(const [id,moves] of Object.entries(uses)){
        const spec=fighter(id),folder=id==='arcane-katana-mage'?'b':id;
        for(const [move,pose] of Object.entries(moves)){
            const image=`assets/${folder}/${pose}-drawn.png`;
            assert.ok(spec.animations[move].frames.some(frame=>frame.image===image),id+' '+move);
            assert.ok(existsSync(new URL('../'+image,import.meta.url)),image);
            if(folder==='b')assert.ok(existsSync(new URL(`../assets/b/alter/${pose}-drawn.png`,import.meta.url)),'alter '+pose);
        }
    }
    // The pose sheets stay as source art beside the cut frames.
    for(const sheet of ['design/b/source/b-keyposes-v1.webp','design/b/source/b-keyposes-v2.webp','design/b/source/b-model-sheet-v3.png','design/synth-dual-saber/source/ronin-7-keyposes-v1.webp'])
        assert.ok(existsSync(new URL('../'+sheet,import.meta.url)),sheet);
});

test('B crouches by bending his legs, not by shrinking his whole body',async()=>{
    const {CUTOUT_POSES}=await import('../design/b/cutout-poses.mjs');
    for(const name of ['crouch','crouch-palm','crouch-kick','guard-low','rise-load','land','rise','sweep-load']){
        const pose=CUTOUT_POSES[name];
        assert.ok(pose.squat>0,name+' squats');
        assert.ok((pose.sy??1)>=.95,name+' keeps his head and chest full size');
    }
    // The kicking leg is drawn at full length, not pressed flat with the trousers.
    assert.ok(CUTOUT_POSES['crouch-kick'].legFree);
    // Blends into and out of the crouch carry the squat partway.
    assert.ok(CUTOUT_POSES['crouch-to-sweep-load'].squat>0);
});

test('B uses the hand-drawn frames delivered through the sprite intake',()=>{
    const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));
    const b=project.characters.find(c=>c.id==='arcane-katana-mage');
    const incoming=name=>new URL('../design/incoming/arcane-katana-mage/'+name,import.meta.url);
    for(const [state,animation] of Object.entries(b.animations)){
        for(const frame of animation.frames){
            const name=frame.image.slice('assets/b/'.length);
            // Every frame is a delivered drawing named by state, kept as source art beside its asset copy.
            assert.match(name,new RegExp(`^${state}-(\\d+|startup|contact|recovery)(-\\d)?\\.png$`),state+' '+name);
            assert.ok(existsSync(incoming(name)),'source '+name);
            assert.ok(existsSync(incoming('alter/'+name)),'alter source '+name);
        }
    }
    // Attacks have a startup, a contact and a recovery drawing, and the hit lands on a contact drawing.
    for(const [id,move] of Object.entries(b.moves)){
        const frames=b.animations[id].frames.map(frame=>frame.image);
        for(const phase of ['startup','contact','recovery'])assert.ok(frames.some(image=>image.includes(`-${phase}`)),id+' '+phase);
        for(const [start] of move.windows??[[move.startup]]){
            let tick=0;const shown=b.animations[id].frames.find(frame=>(tick+=frame.ticks)>start);
            assert.match(shown.image,/-contact(-\d)?\.png$/,id+' hit at '+start);
        }
    }
    // The jump's take-off crouch only flashes before he rises.
    assert.equal(b.animations.jump.frames[0].ticks,3);
});
