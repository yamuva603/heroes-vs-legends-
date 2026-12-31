import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FIGHTER_TALL,FOOT_ROOM,HEAD_ROOM,LIFT_RATE,framePicture,liftCap,lostEdge,moveLift,steadyLift,steadyZoom} from '../core/steady-camera.mjs';
import {ROOF} from '../core/stage-heights.mjs';
import {STAND_IN} from '../core/grounding.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stages=[project.stage,...project.stages];
const SCREEN=540;
// The view of one stage at its resting size, and where things land in it.
function viewOf({camera,ground,backdrop},zoom=camera.maxZoom){
    const cap=liftCap(zoom,ground,STAND_IN+SCREEN*backdrop.floor+ROOF),place={zoom,ground,cap,screen:SCREEN};
    return {cap,place,lift:(high,low=0)=>steadyLift({...place,high,low}),row:(lift,height)=>ground+lift-height*zoom};
}
// A super jump tick by tick: up at 26, and falling faster than it rose.
function superJump(){
    const path=[];let y=0,vy=-26;
    for(;;){y+=vy;vy+=.85*(vy>0?1.6:1);if(y>=0)break;path.push({high:-y,rise:-vy});}
    for(let i=0;i<40;i++)path.push({high:0,rise:0});
    return path;
}
// The same jump drawn `rate` times a second while the match runs at 60.
function filmed(stage,rate){
    const {place,row}=viewOf(stage),path=superJump(),shots=[];
    let lift=0;
    for(let i=0;i<path.length*rate/60;i++){
        const at={...place,...path[Math.min(path.length-1,Math.floor(i*60/rate))]};
        lift=moveLift(lift,steadyLift(at),1-Math.pow(1-LIFT_RATE,60/rate),at);
        shots.push({lift,high:at.high,head:row(lift,at.high+FIGHTER_TALL),feet:row(lift,at.high)});
    }
    return shots;
}

test('the view holds one size until the fighters would leave the sides',()=>{
    for(const {id,camera} of stages){
        const zoom=gap=>steadyZoom(gap,960,camera.maxZoom,camera.minZoom);
        for(const gap of [0,108,300,500,600])assert.equal(zoom(gap),camera.maxZoom,id+' '+gap);
        assert(zoom(1000)<camera.maxZoom&&zoom(1000)*1000<=830.001,id+' pulls back to keep both in');
        assert(zoom(5000)>=camera.minZoom,id);
    }
});

test('a hop leaves the view alone, a jump raises it a little, a super jump leaves the floor behind',()=>{
    for(const stage of stages){
        const {id}=stage,{lift,row}=viewOf(stage);
        for(const height of [0,20,45,65])assert.equal(lift(height),0,id+' hop '+height);
        for(const height of [130,150,160]){
            const l=lift(height);
            assert(l>20&&row(l,0)<SCREEN-5,id+' jump '+height+' keeps the floor in view');
            assert(row(l,height+FIGHTER_TALL)>=HEAD_ROOM,id+' jump '+height+' stays under the life bars');
        }
        for(const height of [390,410,430]){
            const l=lift(height),head=row(l,height+FIGHTER_TALL),feet=row(l,height);
            assert(row(l,0)-STAND_IN*stage.camera.maxZoom>SCREEN+100,id+' super jump '+height+' drops the floor');
            assert(head>110&&(head+feet)/2>200&&(head+feet)/2<330,id+' super jump '+height+' stands mid screen');
        }
        // One smooth curve: neither its height nor its speed ever jumps.
        let last=0,speed=0;
        for(let height=0;height<=700;height++){
            const l=lift(height);
            assert(l>=last&&Math.abs(l-last-speed)<.08,id+' kink at '+height);
            speed=l-last;last=l;
        }
    }
});

test('nothing above the painted heights ever shows, at any size of the view',()=>{
    for(const stage of stages)for(const zoom of [stage.camera.minZoom,1,stage.camera.maxZoom,stage.camera.maxZoom*1.3]){
        const {cap,lift,place}=viewOf(stage,zoom),{ground,backdrop:{floor}}=stage;
        for(const height of [0,410,900,3000]){
            const l=moveLift(undefined,lift(height),1,{...place,high:height});
            assert(l>=0&&l<=cap,stage.id);
            const {top,ky}=framePicture({height:SCREEN,floor:SCREEN*floor,line:Math.round(ground+l-STAND_IN*zoom),zoom,screen:SCREEN});
            assert(top-ROOF*ky<=0,stage.id+' '+zoom+' shows over the roof');
        }
    }
});

test('a super jump never loses the fighter, moves smoothly, and settles on the same view at 60 and 144 Hz',()=>{
    for(const stage of stages){
        const slow=filmed(stage,60),fast=filmed(stage,144),top=shots=>Math.max(...shots.map(s=>s.lift));
        for(const [rate,shots] of [[60,slow],[144,fast]]){
            for(const {head,feet} of shots)assert(head>=HEAD_ROOM-.001&&feet<=SCREEN-FOOT_ROOM+.001,stage.id+' '+rate+' '+head+' '+feet);
            // The view never moves much faster than the fighter falls, nor turns
            // round more than once.
            let turns=0,way=1;
            shots.forEach((s,i)=>{
                const move=i?s.lift-shots[i-1].lift:0;
                assert(Math.abs(move)<=70*60/rate*(rate>60?2.4:1),stage.id+' '+rate+' jerks '+move);
                if(move&&Math.sign(move)!==way){way=-way;turns++;}
            });
            assert.equal(turns,1,stage.id+' '+rate);
            assert(shots.slice(-8).every(s=>s.lift===0),stage.id+' comes back to rest');
        }
        assert(Math.abs(top(slow)-top(fast))<12,stage.id);
    }
});

test('the easing covers the same way in the same time at any refresh rate',()=>{
    const place={high:100,zoom:1,ground:428,cap:600};
    const after=rate=>{let lift=0;for(let i=0;i<rate/10;i++)lift=moveLift(lift,60,1-Math.pow(1-LIFT_RATE,60/rate),place);return lift;};
    assert(Math.abs(after(60)-after(240))<.6&&Math.abs(after(60)-after(120))<.6);
});

test('a view at rest is exactly still',()=>{
    const {place,lift}=viewOf(stages[0]);
    for(const high of [0,65,150,410]){
        let at;for(let i=0;i<60;i++)at=moveLift(at===undefined?0:at,lift(high),LIFT_RATE,{...place,high});
        assert.equal(at,lift(high));
        assert.equal(moveLift(at,lift(high),LIFT_RATE,{...place,high}),at);
    }
});

test('after a K.O. the view glides down to a loser far below the winner',()=>{
    const {place,lift}=viewOf(stages[0]),from=lift(410),at={...place,high:0,hold:false};
    assert(moveLift(from,lift(0),LIFT_RATE,at)>from*.6,'no jump');
    let l=from;for(let i=0;i<40;i++)l=moveLift(l,lift(0),LIFT_RATE,at);
    assert.equal(l,0);
});

test('the higher fighter is followed, and the lower kept in view while that is possible',()=>{
    for(const stage of stages){
        const {lift,row}=viewOf(stage);
        assert.equal(lift(410,0),lift(410),'one on the ground does not hold the view back');
        const both=lift(300,190);
        assert(row(both,300+FIGHTER_TALL)>=HEAD_ROOM+39&&row(both,190)<=SCREEN,stage.id+' both in view');
        assert(row(lift(430,160),430+FIGHTER_TALL)>=HEAD_ROOM+39,stage.id+' the higher one first');
    }
});

test('a fighter is only marked once no part of them shows',()=>{
    assert.equal(lostEdge(300,530,540),0);
    assert.equal(lostEdge(539,770,540),0);
    assert.equal(lostEdge(541,772,540),1);
    assert.equal(lostEdge(-200,1,540),0);
    assert.equal(lostEdge(-232,-1,540),-1);
});

test('a stage picture keeps its shape at every zoom and lift',()=>{
    for(const zoom of [.7,1,1.16,1.34])for(const line of [410,440,500,560,1000]){
        const {top,ky,kf}=framePicture({height:540,floor:454,line,zoom,screen:540});
        assert(Math.abs(ky-zoom)<1e-9,'as tall as it is wide');
        assert(Math.abs(top+454*ky-line)<1e-9,'the floor meets the fighters');
        assert(line+(540-454)*kf>=540-1e-9,'and reaches the bottom of the screen');
        assert(kf>=ky,'the floor never turns inside out below the screen');
    }
});
