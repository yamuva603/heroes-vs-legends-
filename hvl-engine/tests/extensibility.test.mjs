import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch,boxes,validate} from '../core/engine.mjs';
import {visualPose} from '../core/render.mjs';
import {makeDemo} from '../demo.mjs';

const original=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const demo=()=>makeDemo(original);
const mode={training:{enabled:true}};
const heavy='pulseforge-heavy',courier='sky-courier';

test('default fighters agree with approved Engine 001 across scripted inputs',
    {skip:!process.env.HVL_BASELINE_ENGINE},async()=>{
        const baseline=(await import(process.env.HVL_BASELINE_ENGINE)).createMatch({...original,characters:original.characters.slice(0,2)});
        const match=createMatch(original);
        const steps=[{right:true},{left:true},{down:true},{down:true,right:true},
            {right:true,press:['lp']},{press:['jump']},{press:['dash']},{press:['hp']},
            {press:['hk']},{press:['throw']},{press:['special']},{}];
        const visibleState=({fighters,...state})=>({...state,fighters:fighters.map(
            ({history,pending,...fighter})=>fighter)});
        let seed=73;
        const next=()=>steps[((seed=Math.imul(seed,1664525)+1013904223|0)>>>16)%steps.length];
        for(let tick=0;tick<900;tick++){
            const inputs=[next(),next()];
            baseline.step(...inputs);match.step(...inputs);
            assert.deepEqual(visibleState(match.state),visibleState(baseline.state),'Tick '+tick);
        }
    });

test('directional commands take priority over defaults on either side',()=>{
    for(const [physical,move] of [[{right:true},'drive'],[{left:true},'backhand'],[{right:true,down:true},'rising-drive']]){
        for(const side of [0,1]){
            const ids=side?[courier,heavy]:[heavy,courier];
            const match=createMatch(demo(),{ids});
            const input=side?{left:physical.right,right:physical.left,down:physical.down}:physical;
            const inputs=[{},{}];inputs[side]={...input,press:['hp']};
            match.step(...inputs);
            assert.equal(match.state.fighters[side].state,move);
        }
    }
});

test('visual replacement and independent scaling leave physics and collision unchanged',()=>{
    const project=structuredClone(original),fighter=project.characters[0];
    fighter.visualModel='replacement';
    fighter.visualModels={replacement:{scaleX:1.6,scaleY:.65,offset:[4,8],animations:project.characters[1].animations}};
    const before=createMatch(original,mode),after=createMatch(project,mode);
    for(let i=0;i<50;i++){
        const input=i===12?{press:['lk']}:{right:i<12};
        before.step(input);after.step(input);
        const [a,b]=[before,after].map(game=>game.state.fighters[0]);
        assert.deepEqual(boxes(a),boxes(b));
        assert.deepEqual([a.x,a.y,a.life,a.state],[b.x,b.y,b.life,b.state]);
    }
    const view=visualPose(fighter,'idle',0,1);
    assert.deepEqual(view.scale,[fighter.scale*1.6,fighter.scale*.65]);
    assert.equal(view.sample.frame.image,project.characters[1].animations.idle.frames[0].image);
});

test('movement and stage are configured independently',()=>{
    const match=createMatch(demo(),{ids:[heavy,courier],stageId:'hangar',...mode});
    const [a,b]=match.state.fighters;
    assert.deepEqual([a.x,b.x,match.state.stage.width],[490,1190,1720]);
    assert.equal(match.state.stage.camera.maxZoom,1.18);
    const versus=createMatch(demo(),{ids:[heavy,courier],stageId:'hangar'});
    versus.step({press:['jump']},{press:['jump']});
    assert(versus.state.fighters[1].y<versus.state.fighters[0].y);
    const dash=createMatch(demo(),{ids:[heavy,courier]});
    dash.step({press:['dash']},{press:['dash']});
    assert(dash.state.fighters[0].stun>dash.state.fighters[1].stun);
});

test('advancing move strikes in two windows and preserves hit-confirm cancels',()=>{
    const run=cancel=>{
        const events=[];
        const match=createMatch(demo(),{ids:[heavy,courier],...mode,observe:event=>events.push(event)});
        const [a,b]=match.state.fighters;
        a.x=600;b.x=655;a.meter=a.spec.meter;
        match.step({right:true,press:['hp']});
        for(let i=0;i<35;i++){
            const press=cancel&&events.some(event=>event.outcome==='hit')&&!events.some(event=>event.action==='special');
            match.step(press?{press:['special']}:{});
        }
        return {events,a};
    };
    const {events,a}=run(false);
    assert.equal(events.filter(event=>event.outcome==='hit'&&event.move==='drive').length,2);
    assert(a.x>600);
    assert(run(true).events.some(event=>event.kind==='cancel'&&event.accepted&&event.action==='special'));
});

test('schema and trusted behavior registry fail early and support isolated move logic',()=>{
    assert.throws(()=>validate({...original,schemaVersion:100}),/schema version/);
    const project=demo();
    const fighter=project.characters.find(actor=>actor.id===heavy);
    fighter.moves.drive.behavior='surge';
    assert.throws(()=>createMatch(project,{ids:[heavy,courier]}),/Unregistered behavior/);
    const match=createMatch(project,{ids:[heavy,courier],behaviors:{
        surge({actor}){if(actor.age===0)actor.vx=7;},
    }});
    const a=match.state.fighters[0],x=a.x;
    match.step({right:true,press:['hp']});
    assert.equal(a.x,x+7);
});
