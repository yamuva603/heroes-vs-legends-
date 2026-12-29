import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SHAPES} from '../core/body-shapes.mjs';
import {celsOf} from '../design/body-shapes-read.mjs';
import {createMatch} from '../core/engine.mjs';
import {poseAge,visualPose} from '../core/render.mjs';
import {MOTION,createBodyMotion,gaitStep,hangLift,lockShift,packShape,readShape,settle,shareGap,shapeKey,shiftAt,slide,tipOf,unpackShape,willReach,windup} from '../core/body-motion.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));

// Two feet, legs, a body and an arm held out.
const figure=(dx=0,arm=60)=>readShape((x,y)=>{
    x-=dx;
    if(y<=40)return Math.abs(x-20)<8||Math.abs(x+20)<8;
    if(y>=110&&y<=118&&x>0&&x<arm)return true;
    return y<=160&&Math.abs(x)<16;
});

test('a drawing is read for its feet, reach and body',()=>{
    const shape=figure();
    assert.deepEqual(shape.feet.map(Math.round),[-20,20]);
    assert.equal(tipOf(shape,108,120),58);
    assert.equal(tipOf(shape,130,150),14);
    assert.equal(readShape(()=>false),null);
});

test('the walk cycle follows the ground covered, and is unchanged at full speed',()=>{
    assert.equal(gaitStep(6.2,6.2),1);
    assert.equal(gaitStep(-6.2,6.2),1);
    assert.ok(gaitStep(3,6)<1&&gaitStep(0,6)>0);
});

test('a planted foot stays put, within a limit',()=>{
    assert.equal(lockShift(100,100),0);
    assert.ok(Math.abs(lockShift(100,104)+4)<.5);
    assert.ok(Math.abs(lockShift(100,400))<=MOTION.lock);
});

test('a pose change eases out from the old pose and ends on the new one',()=>{
    assert.equal(settle(10,0,7),10);
    assert.equal(settle(10,7,7),0);
    for(let t=0;t<7;t++)assert.ok(settle(10,t,7)>settle(10,t+1,7));
    // The outline finds a body that moved, and ignores one that only reached.
    assert.ok(Math.abs(slide(figure(8),figure(),[14,80])-8)<=2);
    assert.equal(Math.abs(slide(figure(0,76),figure(0,20),[14,80])),0);
});

test('blows pull back first, drive through and settle',()=>{
    const move={startup:8,active:3,recovery:18};
    assert.equal(windup(0,move,'heavy'),0);
    assert.ok(windup(4,move,'heavy')<-5);
    assert.ok(windup(8,move,'heavy')>0);
    assert.equal(windup(40,move,'heavy'),0);
    assert.ok(Math.abs(windup(4,move,'light'))<Math.abs(windup(4,move,'heavy')));
});

test('a jump hangs either side of its top and lands where the match says',()=>{
    assert.equal(hangLift(-14,14),0);
    assert.equal(hangLift(14,14),0);
    assert.equal(hangLift(0,14),0);
    assert.ok(hangLift(-5,14)>4&&hangLift(5,14)<=MOTION.hang);
});

test('the torso and then the arm close a small gap, never a large one',()=>{
    assert.deepEqual(shareGap(-3),{body:0,arm:0});
    assert.deepEqual(shareGap(200),{body:0,arm:0});
    const {body,arm}=shareGap(12);
    assert.ok(Math.abs(body+arm-12)<1e-9&&body<=MOTION.body&&arm<=MOTION.arm);
    const [a,b]=createMatch(project,{ids:['guy','astrid']}).state.fighters;
    a.x=400;b.x=480;assert.ok(willReach(a,b,a.spec.moves.hp));
    b.x=900;assert.ok(!willReach(a,b,a.spec.moves.hp));
    b.x=300;assert.ok(!willReach(a,b,a.spec.moves.hp));
});

test('each part of the body moves by its own amount',()=>{
    const pose={foot:-4,hip:1,shoulder:6,head:9};
    assert.equal(shiftAt(pose,0),-4);
    assert.equal(shiftAt(pose,1.4),9);
    let last=-5;for(let u=0;u<1.2;u+=.02){const now=shiftAt(pose,u);assert.ok(now>=last);last=now;}
});

test('body motion never touches the match',()=>{
    const play=t=>t<30?{right:true}:t===30?{press:['hp'],held:['hp']}:t===70?{press:['jump'],held:[],jump:true}:{};
    const plain=createMatch(project,{ids:['guy','lion-blade']}),drawn=createMatch(project,{ids:['guy','lion-blade']});
    const motion=createBodyMotion();
    for(let t=0;t<140;t++){
        plain.step(play(t),{});drawn.step(play(t),{});
        const {fighters}=drawn.state;
        const before=JSON.stringify(drawn.state);
        fighters.forEach((a,side)=>{
            const age=motion.follow(side,a,drawn.state,poseAge(a.spec,a.state,a.age));
            assert.ok(Number.isFinite(age));
            motion.solve(side,a,fighters[1-side],drawn.state,visualPose(a.spec,a.state,age,a.facing));
        });
        assert.equal(JSON.stringify(drawn.state),before);
    }
    assert.equal(JSON.stringify(plain.state),JSON.stringify(drawn.state));
});

test('an outline survives being written down',()=>{
    const shape=figure(),again=unpackShape(packShape(shape));
    assert.deepEqual(again.feet,shape.feet);
    assert.equal(again.middle,shape.middle);
    assert.deepEqual(again.rows,shape.rows.slice(0,again.rows.length));
});

test('every drawing has been read (open design/body-shapes.html after changing art)',()=>{
    const missing=celsOf(project).filter(({frame,view})=>SHAPES[shapeKey(frame,view)]===undefined).map(({name})=>name);
    assert.deepEqual(missing,[]);
});
