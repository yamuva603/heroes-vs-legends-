// How a body carries its weight between and within the drawn poses.
//
// Fighters are flat drawings with no skeleton, so each one is bent by height
// as it is drawn: feet, hips, shoulders and head can each move sideways a few
// pixels, and the reaching arm and trailing cloth can stretch. Whole rows move
// by whole pixels, so the art stays crisp.
//
// Everything here is for the eye. It reads the match and never writes to it:
// positions, hurtboxes, reach and timing are the simulation's alone.
import {strengthOf} from './hit-feel.mjs';
import {attackTransfer} from './attack-motion.mjs';
import {SHAPES} from './body-shapes.mjs';
import {FALL} from './arcade-rules.mjs';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// Pixels at one-to-one zoom, and ticks.
export const MOTION={
    lock:13,               // furthest a planted foot is held behind or ahead
    lean:7,                // head travel at full walking speed
    windup:{light:2.5,medium:5,heavy:9,super:9}, // pull back before a blow
    twist:.4,              // how far the hips go against the shoulders
    swing:2.4,             // shoulders against hips while walking
    blend:14,              // most a pose change is carried over
    body:8,arm:14,         // how far a landing blow is guided to its target
    hang:6,                // lift either side of the top of a jump
    trail:.09,             // stretch in cloth, hair and wings
};

const STRIDING=new Set(['walk','back-walk']);
const UPPER=[14,80],MIDDLE=[-22,10];
const RESTING=new Set(['idle','crouch','block','block-low']);
// Poses thrown by a blow have their own recoil (core/hit-feel.mjs).
const THROWN=/^(?:hit|knockdown|rise|detail-react|recovery|wake|tag)/;

// ---- Reading a drawing ----------------------------------------------------
// Done ahead of time by design/body-shapes.html, never while playing.

export const BOX={left:-200,right:260,top:288,step:2,row:4};

// Turns a drawing into its outline and the places that matter. `solid(x,y)`
// tells whether a point is painted; x is measured forward from the anchor and
// y up from the feet, both in stage pixels.
export function readShape(solid,{left,right,top,step,row}=BOX){
    const rows=[];let mass=0,sumY=0;const lines=[];
    for(let y=0;y<top;y+=row){
        let min=null,max=null,count=0,sum=0;
        for(let k=0;k<row;k+=step)for(let x=left;x<=right;x+=step)if(solid(x,y+k)){
            min=min===null?x:Math.min(min,x);max=max===null?x:Math.max(max,x);count++;sum+=x;
        }
        rows.push(min===null?null:[min,max]);lines.push({count,sum});mass+=count;sumY+=count*y;
    }
    if(!mass)return null;
    // The spine is the middle of the upper body or the hips by weight, so a
    // raised blade or a wide cape does not move it far.
    const middle=sumY/mass,centre=(from,to)=>{
        let n=0,s=0;lines.forEach((l,i)=>{if(i*row>=from&&i*row<=to){n+=l.count;s+=l.sum;}});return n?s/n:0;};
    const spine=Math.min(centre(middle+14,middle+80),centre(middle-22,middle+10))-6;
    // Feet: separate painted runs just above the ground.
    const columns=[];
    for(let x=left;x<=right;x+=step){let on=false;for(let y=0;y<=8&&!on;y+=step)on=solid(x,y);columns.push(on);}
    const feet=[];let from=-1,gap=0;
    columns.forEach((on,i)=>{
        if(on){if(from<0)from=i;gap=0;}
        else if(from>=0&&++gap*step>=6){feet.push([from,i-gap]);from=-1;}
    });
    if(from>=0)feet.push([from,columns.length-1-gap]);
    return {step:row,rows,middle:Math.round(middle),spine:Math.round(spine),
        feet:feet.filter(([a,b])=>(b-a)*step>=6).map(([a,b])=>Math.round(left+(a+b)/2*step))};
}

// One line of text per drawing: middle, spine, feet, then the outline as two
// characters a row.
export function packShape({rows,middle,spine,feet}){
    let n=rows.length;while(n&&!rows[n-1])n--;
    const mark=v=>String.fromCharCode(192+(v-BOX.left)/BOX.step);
    return [middle,spine,feet.join(','),rows.slice(0,n).map(r=>r?mark(r[0])+mark(r[1]):'  ').join('')].join('|');
}
export function unpackShape(text){
    const [middle,spine,feet]=text.split('|',3),line=text.slice(middle.length+spine.length+feet.length+3),rows=[];
    const read=c=>(c.charCodeAt(0)-192)*BOX.step+BOX.left;
    for(let i=0;i<line.length;i+=2)rows.push(line[i]===' '?null:[read(line[i]),read(line[i+1])]);
    return {step:BOX.row,rows,middle:+middle,spine:+spine,feet:feet?feet.split(',').map(Number):[]};
}

// Names a drawing by its picture and how it is placed, so new art that has not
// been read yet is left unbent rather than bent wrongly.
export function shapeKey(frame,view){
    const text=JSON.stringify([frame.image,frame.crop,frame.anchor,frame.offset,frame.scaleX,frame.scaleY,frame.flipX,frame.rotation,view.scale,view.offset]);
    let a=5381,b=52711;
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a,33)^c;b=Math.imul(b,31)^c;}
    return (a>>>0).toString(36)+(b>>>0).toString(36);
}
const shapes=new Map(),keys=new WeakMap();
function shapeOf(view){
    const frame=view.sample?.frame;
    if(!frame)return null;
    let known=keys.get(frame);
    if(!known||known.a!==view.scale[0]||known.b!==view.scale[1])
        keys.set(frame,known={a:view.scale[0],b:view.scale[1],key:shapeKey(frame,view)});
    if(!shapes.has(known.key))shapes.set(known.key,SHAPES[known.key]?unpackShape(SHAPES[known.key]):null);
    return shapes.get(known.key);
}

// How far forward a band of the body sat in the old drawing compared with the
// new one: the middle value of how far its edges moved. Heights are measured
// from the middle of the body. When the edges disagree (a cape flares, an arm
// goes out) it counts for less, so cloth is not mistaken for the body moving.
export function slide(was,now,[low,high]){
    const moved=[];
    for(let h=low;h<=high;h+=now.step){
        const p=was.rows[Math.round((was.middle+h)/now.step)],q=now.rows[Math.round((now.middle+h)/now.step)];
        if(p&&q)moved.push(p[0]-q[0],p[1]-q[1]);
    }
    if(!moved.length)return 0;
    moved.sort((a,b)=>a-b);
    const mid=moved[moved.length>>1],agree=moved.filter(v=>Math.abs(v-mid)<=4).length/moved.length;
    return mid*clamp((agree-.3)/.3,0,1);
}

// The furthest forward painted point between two heights.
export function tipOf(shape,low,high){
    let best=null;
    for(let i=Math.max(0,Math.floor(low/shape.step));i<=high/shape.step&&i<shape.rows.length;i++){
        const row=shape.rows[i];if(row&&(best===null||row[1]>best))best=row[1];
    }
    return best;
}

// ---- Pieces of motion -----------------------------------------------------

// Gait: the walk cycle turns with the ground covered, not the clock. At full
// speed it plays exactly as drawn.
export function gaitStep(speed,full){
    return clamp(Math.abs(speed)/Math.max(.1,full),.35,1.5);
}

// Anticipation and follow-through: the shoulders draw back before a blow, go
// through it and settle. Positive is forward. Zero by the end of recovery.
export function windup(age,move,strength){
    const size=MOTION.windup[strength]??0,start=Math.max(1,move.startup??1);
    if(age<=0||!size)return 0;
    if(age<start){
        const t=age/start;
        return t<.6?-size*smooth(t/.6):-size+size*1.7*smooth((t-.6)/.4);
    }
    const rest=Math.max(4,(move.active??1)+(move.recovery??8)*.7);
    return size*.7*(1-smooth((age-start)/rest));
}

// Hang time: raised either side of the apex and level at it, which rounds off
// the top of the arc. Nothing at take-off or landing.
export function hangLift(vy,jump){
    const f=Math.min(1,Math.abs(vy)/Math.max(1,jump));
    return MOTION.hang*4*f*(1-f);
}

// Foot locking: how far to hold the feet so the planted one stays put. Gives
// way softly instead of stopping dead at the limit.
export function lockShift(planted,foot){
    return MOTION.lock*Math.tanh((planted-foot)/MOTION.lock);
}

// Inertialization: what is left of the old pose `t` ticks after a change.
export function settle(offset,t,length){
    if(length<=0||t>=length)return 0;
    const k=1-t/length;return offset*k*k*(1+2*t/length);
}

// Motion warping and hand IK share the gap between a blow that will land and
// the body it lands on: the torso takes up some, the arm the rest.
export function shareGap(gap){
    if(!(gap>0)||gap>(MOTION.body+MOTION.arm)*1.6)return {body:0,arm:0};
    const body=Math.min(MOTION.body,gap*.45);
    return {body,arm:Math.min(MOTION.arm,gap-body)};
}

// Will this blow reach? The same boxes the simulation uses, read only.
export function willReach(a,foe,move){
    const box=move?.box;
    if(!box||move.projectile||move.noContact||!foe||foe.life<=0)return false;
    const ahead=(foe.x-a.x)*a.facing,hurt=foe.spec.hurt;
    if(ahead<=0)return false;
    // Stances mirror, so the near edge depends on which way the foe faces.
    const near=foe.facing===a.facing?hurt.x:-(hurt.x+hurt.w);
    if(box.x+box.w<ahead+near)return false;
    const top=foe.y+hurt.y,y=a.y+box.y;
    return y+box.h>top&&y<top+hurt.h;
}

const POINTS=[[.07,'foot'],[.45,'hip'],[.72,'shoulder'],[.95,'head']];
// Sideways shift at `u`, the height as a share of a standing body.
export function shiftAt(pose,u){
    if(u<=POINTS[0][0])return pose.foot;
    for(let i=1;i<POINTS.length;i++)if(u<POINTS[i][0]){
        const [a,from]=POINTS[i-1],[b,to]=POINTS[i];
        return pose[from]+(pose[to]-pose[from])*smooth((u-a)/(b-a));
    }
    return pose.head;
}

// ---- In the air -----------------------------------------------------------

// How each body carries itself through a jump. `roll` is whole turns on an
// ordinary jump forward or back and on a super jump; `lean` is the tilt, in
// radians, of bodies whose cape, coat or wings look wrong upside down.
// `middle` is the height it turns about. `cels` picks the drawings: a number
// is a drawing of the jump clip, a name is another clip.
export const AIR={
    // Somersaults: compact bodies with nothing long behind them.
    guy:{roll:[1,2],middle:82,cels:{top:'block-air'}},
    'vera-strike':{roll:[1,2],middle:74,cels:{top:'block-air'}},
    'synth-dual-saber':{roll:[1,2],middle:78,cels:{top:'block-air'}},
    // Tucked heavy hop: tips into the rise, rolls once on a super jump.
    'pulseforge-reactor':{roll:[0,1],lean:[.34,.3],middle:80,cels:{top:'block-air'}},
    // Leans, for a coat, a cape, a long blade.
    overload:{roll:[0,1],lean:[.42,.3],middle:82},
    'arcane-katana-mage':{roll:[0,0],lean:[.4,.62],middle:86,cels:{top:1}},
    'lion-blade':{roll:[0,0],lean:[.32,.5],middle:88,cels:{top:'block-air'}},
    // Glide: her wings do the turning.
    astrid:{roll:[0,0],lean:[.24,.4],middle:84},
};
const PLAIN={roll:[0,0],lean:[.28,.42],middle:80};
export const airStyle=spec=>AIR[spec.alterOf??spec.id]??PLAIN;

// Where a jump is along its arc, read from height and speed alone so that a
// rewind, a pause or a skipped tick cannot upset it. `s` runs from -1 leaving
// the ground through 0 at the top to 1 landing; `leap` is the take-off speed.
export function arcOf(a){
    const g=a.spec.gravity??.85,down=g*FALL,vy=a.vy??0,h=Math.max(0,-a.y);
    const top=h+(vy<0?vy*(vy-g)/(2*g):Math.max(0,vy*(vy-down)/(2*down)));
    const speed=pull=>(Math.sqrt(pull*pull+8*pull*top)-pull)/2,leap=Math.max(.1,speed(g));
    const s=vy<0?-Math.min(1,-vy/leap):Math.min(1,vy/Math.max(.1,speed(down)));
    // Entered from the ground, not out of an attack half way.
    const flown=vy<0?(leap+vy)/g:leap/g+vy/down;
    return {s,top,leap,whole:(a.age??0)>=flown-4,super:!!a.soaring||leap>(a.spec.jump??14)*1.35};
}
// The gathered part of the arc: rolls begin and end inside it.
const GATHER=[-.62,.5];
export const phaseOf=s=>s<-.8?'push':s<GATHER[0]?'rise':s<GATHER[1]?'top':'fall';

// The drawing for this moment of a jump: {clip,age,phase}, or null when the
// fighter is not simply in the air.
export function airCel(a,tick){
    if(a.state!=='jump'||a.reaction||!(a.y<0))return null;
    const clips=a.spec.animations,frames=clips?.jump?.frames;
    if(!frames)return null;
    const flying=a.flightUntil>tick,phase=flying?'top':phaseOf(arcOf(a).s);
    // Clips repeat a drawing to hold it. Count the different ones.
    const cels=[];let at=0;
    for(const f of frames){
        const last=cels.at(-1),key=f.image+'|'+(f.crop??'');
        if(last?.key===key)last.ticks+=f.ticks;else cels.push({key,at,ticks:f.ticks});
        at+=f.ticks;
    }
    const last=cels.length-1,pick=airStyle(a.spec).cels?.[phase]??(phase==='top'?Math.min(1,last):phase==='fall'?(last>1?last:0):0);
    if(typeof pick==='string'&&!flying&&clips[pick])return {clip:pick,age:0,phase};
    const cel=cels[typeof pick==='number'?Math.min(pick,last):Math.min(1,last)],age=Math.max(0,a.age??0);
    // Wings beat with the age, so it runs up and down inside one drawing.
    const span=Math.max(1,cel.ticks-1),swing=age%(2*span);
    return {clip:'jump',phase,age:cel===cels[last]&&flying?cel.at+age:cel.at+Math.min(swing,2*span-swing)};
}

// How far round a roll is (0 to 1) at `s`. Quick in the middle, soft at both ends.
export function rollAt(s){
    const t=clamp((s-GATHER[0])/(GATHER[1]-GATHER[0]),0,1);
    return t*.55+smooth(t)*.45;
}
// A leaning body tips into the rise and lays back to reach for the ground.
export function leanAt(s){
    if(s<-.55)return smooth((s+1)/.45);
    if(s<.45)return 1-1.45*smooth((s+.55)/1);
    return .45*(smooth((s-.45)/.5)-1);
}
// Long at push-off, gathered at the top, long again reaching down.
export function stretchAt(s,size){
    if(s<-.5)return 1+.13*size*smooth((-.5-s)/.3);
    if(s<.35)return 1-.035*size*Math.sin((s+.5)/.85*Math.PI);
    return 1+.05*size*smooth((s-.35)/.3)*(1-smooth((s-.8)/.2)*.5);
}
// Landing: down at once, up slowly. Zero after `LANDING` ticks.
export const LANDING=11;
const landingAt=since=>since<0||since>=LANDING?0:since<1?.7:since<3?1:1-smooth((since-2)/(LANDING-2));
export const landingSize=height=>clamp((height-25)/370,0,1)*.15+(height>25?.05:0);
const SOFT=new Set(['idle','land','walk','back-walk','crouch']);

// How each drawn fighter was turned and stretched on its last ticks, so that
// an afterimage can repeat it.
const postures=new WeakMap();
export const postureAt=(a,tick)=>postures.get(a)?.findLast(m=>m.tick<=tick)??null;

// ---- Per-fighter memory ---------------------------------------------------

const REST={foot:0,hip:0,shoulder:0,head:0};
const fresh=(a,tick)=>({id:a.spec.id,tick,gait:0,state:a.state,facing:a.facing,x:a.x,vx:0,
    lean:0,leanV:0,head:0,headV:0,cloth:0,clothV:0,reach:{body:0,arm:0,y:0},
    key:null,shape:null,shown:null,carry:null,carryAt:0,carryFor:0,plant:null});

export function createBodyMotion(){
    const sides=[],flights=[];let canvas=null,ctx=null,whole=null,wctx=null;

    // Springs and phases move once per simulation tick, so they hold still
    // through hit-stop and a pause.
    function advance(m,a,ticks){
        const vx=(a.x-m.x)/ticks,full=a.spec.speed||5,air=a.y<0;
        // A teleport or a side switch is not speed.
        const speed=Math.abs(vx)>full*5?0:vx*a.facing;
        for(let i=0;i<ticks;i++){
            if(STRIDING.has(a.state))m.gait+=gaitStep(speed,full);
            const push=clamp(speed/full,-1.6,1.6),change=clamp((speed-m.vx)/full,-1,1);
            m.vx+=(speed-m.vx)*.35;
            const target=THROWN.test(a.state)?0:MOTION.lean*push*(air?.6:1)+change*5;
            m.leanV=(m.leanV+(target-m.lean)*.12)*.62;m.lean+=m.leanV;
            // The head and the cloth follow the body late and overshoot.
            m.headV=(m.headV+(m.lean-m.head)*.14)*.78;m.head+=m.headV;
            const drag=clamp(m.vx/full*.6+change*.8-(air?a.vy/30:0),-1.2,1.2);
            m.clothV=(m.clothV+(drag-m.cloth)*.1)*.84;m.cloth+=m.clothV;
        }
        m.x=a.x;
    }

    function memory(side,a,tick){
        let m=sides[side];
        if(!m||m.id!==a.spec.id||tick<m.tick||tick-m.tick>30)m=sides[side]=fresh(a,tick);
        return m;
    }

    // Call first. Returns the age to show: walk cycles follow the ground.
    function follow(side,a,state,age){
        const m=memory(side,a,state.tick),ticks=state.tick-m.tick;
        if(a.state!==m.state){
            m.state=a.state;
            if(STRIDING.has(a.state))m.gait=0;
        }
        if(a.facing!==m.facing){m.facing=a.facing;m.carry=null;m.shown=null;m.plant=null;m.lean=m.leanV=m.head=m.headV=0;}
        if(ticks>0){advance(m,a,ticks);m.tick=state.tick;}
        return STRIDING.has(a.state)?Math.floor(m.gait):airCel(a,state.tick)?.age??age;
    }

    // Works out the bend for the drawing about to be shown.
    function solve(side,a,foe,state,view){
        const m=sides[side];
        if(!m||a.spec.trainingRig||state.phase==='finish')return null;
        const shape=shapeOf(view);
        if(!shape){m.shown=m.carry=m.key=m.shape=null;return null;}
        const tick=state.tick,frame=view.sample.frame,move=a.spec.moves[a.state];
        const thrown=THROWN.test(a.state)||!!a.reaction||!!a.turn,grounded=a.y>=0;
        const key=frame.image+'|'+(frame.crop??'')+'|'+a.state;
        // The published attacks have a complete drawing per tick. Never
        // blend them with a previous stride, pull their hands to an enemy
        // or warp a blade on contact. Imported clips retain their own path.
        if(move&&a.spec.steadyGuard&&!thrown){
            m.shown=m.carry=m.plant=m.key=null;
            m.reach={body:0,arm:0,y:0};
            m.shape=shape;
            const tickShown=Math.max(0,a.age-(move.technique?1:0));
            const pose=attackTransfer(a,move,tickShown);
            if(!pose)return null;
            return {...pose,foot:0,arm:0,armY:0,tip:0,spine:shape.spine,
                stride:1,middle:0,trail:0,tall:1,lift:0};
        }
        if(a.spec.reactionCels&&(thrown||a.state==='idle')){
            m.shown=m.carry=m.plant=m.key=null;
            m.reach={body:0,arm:0,y:0};
            m.shape=shape;
            return null;
        }
        const pose={...REST},walking=STRIDING.has(a.state)&&grounded;

        // Inertialization: when the drawing changes, start from where the old
        // one was and ease across. A struck body snaps: that is the impact.
        if(key!==m.key){
            const was=m.shown,limit=MOTION.blend;
            if(was&&!thrown&&was.grounded===grounded){
                const gap=(part,band)=>clamp(slide(was.shape,shape,band)+was[part],-limit,limit);
                // Only stances change height; a raised weapon does not.
                m.carry={head:gap('head',UPPER),hip:gap('hip',MIDDLE),
                    tall:move||was.move?0:clamp(was.middle/shape.middle-1,-.1,.1)};
                m.carryAt=tick;
                m.carryFor=move?Math.min(5,Math.max(2,(move.startup??4)-1)):walking?4:7;
            }else m.carry=null;
            m.key=key;
        }
        // A blow is exactly on its drawing by the time it can connect.
        const since=tick-m.carryAt+(move&&a.age>=(move.startup??0)?9:0);
        const left=part=>m.carry?settle(m.carry[part],since,m.carryFor):0;
        const carried={head:left('head'),hip:left('hip'),tall:left('tall')};

        // Foot locking.
        const {feet}=shape;
        if(!feet.length||!grounded||thrown)m.plant=null;
        else if(walking){
            // The foot that carries on from the last step is the planted one.
            const world=feet.map(f=>a.x+f*a.facing);
            if(!m.plant||m.plant.key!==key){
                const last=m.plant?.world;
                const near=last===undefined?null:world.reduce((p,c)=>Math.abs(c-last)<Math.abs(p-last)?c:p);
                const index=near===null?0:world.indexOf(near);
                m.plant={key,index,world:near!==null&&Math.abs(near-last)<MOTION.lock?last:world[index]};
            }
            pose.foot=lockShift(m.plant.world*a.facing,world[m.plant.index]*a.facing);
        }else if(RESTING.has(a.state)){
            // Standing: feet stay where the stance was struck while the chest moves.
            if(m.plant?.stance!==a.state)m.plant={stance:a.state,feet};
            const drift=m.plant.feet[0]-feet[0];
            if(m.plant.feet.length===feet.length&&Math.abs(drift)<=6)pose.foot=drift;
        }else m.plant=null;

        if(!thrown){
            // Lean, with the head arriving after the shoulders.
            pose.shoulder+=m.lean*.7;pose.head+=m.head;pose.hip+=m.lean*.25;
            if(move){
                const drive=windup(a.age,move,strengthOf(a.state,move));
                const late=windup(a.age-2,move,strengthOf(a.state,move));
                pose.shoulder+=drive;pose.hip-=drive*MOTION.twist;pose.head+=late*.8;
            }else if(walking){
                const clip=a.spec.animations[a.state],length=clip.frames.reduce((n,f)=>n+f.ticks,0);
                const turn=Math.sin(m.gait/length*Math.PI*2)*MOTION.swing;
                pose.shoulder+=turn;pose.hip-=turn*.7;pose.head+=turn*.3;
            }
            pose.head+=carried.head;pose.shoulder+=carried.head*.8+carried.hip*.2;pose.hip+=carried.hip;
        }

        // Motion warping and hand IK toward a blow that is going to land.
        const reach={body:0,arm:0,y:0};
        const until=(move?.startup??0)+(move?.active??0);
        if(move&&!thrown&&a.age<=until+6&&(a.age>=move.startup||willReach(a,foe,move))){
            const other=sides[1-side],box=move.box;
            if(a.age>=move.startup&&m.reach.for===a.state){
                Object.assign(reach,m.reach);
                const held=1-smooth((a.age-until)/6);
                reach.body*=held;reach.arm*=held;
            }
            else if(other?.shape&&foe&&willReach(a,foe,move)){
                const low=-(box.y+box.h),high=-box.y,tip=tipOf(shape,low,high);
                const rise=a.y-foe.y,mirrored=foe.facing!==a.facing;
                let edge=null;
                for(let h=Math.max(0,low);h<=high;h+=shape.step){
                    const row=other.shape.rows[Math.round((h-rise)/shape.step)];
                    if(!row)continue;
                    const near=mirrored?-row[1]:row[0];
                    if(edge===null||near<edge)edge=near;
                }
                // A little past the outline, so the blow sinks in.
                if(tip!==null&&edge!==null&&tip>20)Object.assign(reach,shareGap((foe.x-a.x)*a.facing+edge+5-tip));
                reach.y=(low+high)/2;reach.tip=tip??0;
                const ready=smooth((a.age/Math.max(1,move.startup)-.4)/.6);
                m.reach={...reach,for:a.state};
                reach.body*=ready;reach.arm*=ready;
            }
        }else m.reach={body:0,arm:0,y:0};
        pose.shoulder+=reach.body;pose.head+=reach.body*.8;pose.hip+=reach.body*.6;

        pose.head=clamp(pose.head,-20,20);pose.shoulder=clamp(pose.shoulder,-18,18);
        const speed=Math.min(2.2,Math.abs(m.vx)/(a.spec.speed||5));
        const result={...pose,
            // Stride warping: shorter steps when slow, longer when fast.
            stride:walking||a.state==='dash'&&grounded?clamp(.9+.1*speed,.9,1.12):1,
            middle:feet.length?(Math.min(...feet)+Math.max(...feet))/2:0,
            trail:thrown?0:clamp(m.cloth,-1,1)*MOTION.trail,
            arm:reach.arm,armY:reach.y,tip:reach.tip??0,spine:shape.spine,
            tall:1+carried.tall,
            lift:!grounded&&!a.sprung&&!a.soaring&&a.state==='jump'&&!(a.flightUntil>tick)?hangLift(a.vy,a.spec.jump):0};
        m.shape=shape;
        m.shown={shape,head:carried.head,hip:carried.hip,middle:shape.middle*result.tall,grounded,move:!!move};
        return result;
    }

    // Paints `draw` bent by `pose`, about a fighter standing at x,y.
    function paint(c,{W,H,x,y,zoom,facing,tall},pose,draw){
        const rest=!pose||![pose.foot,pose.hip,pose.shoulder,pose.head,pose.arm].some(v=>Math.abs(v*zoom)>=.5)&&
            Math.abs(pose.stride-1)<.02&&Math.abs(pose.trail)<.015;
        if(rest||typeof document==='undefined'){draw(c);return;}
        if(!canvas){canvas=document.createElement('canvas');ctx=canvas.getContext('2d');}
        if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
        const x0=Math.max(0,Math.floor(x-330*zoom)),x1=Math.min(W,Math.ceil(x+330*zoom));
        const y0=Math.max(0,Math.floor(y-350*zoom)),y1=Math.min(H,Math.ceil(y+110*zoom));
        if(x1<=x0||y1<=y0)return;
        ctx.clearRect(x0,y0,x1-x0,y1-y0);
        ctx.imageSmoothingEnabled=c.imageSmoothingEnabled;ctx.imageSmoothingQuality=c.imageSmoothingQuality;
        draw(ctx);
        const px=v=>Math.round(x+v*facing*zoom),spine=clamp(px(pose.spine),x0,x1),shoulder=clamp(px(pose.spine+18),x0,x1),mid=clamp(px(pose.middle),x0,x1);
        // Rows that bend the same way are copied together.
        const rowOf=row=>{
            const h=(y-row)/zoom,u=h/tall;
            const shift=Math.round(shiftAt(pose,u)*facing*zoom);
            const stride=1+(pose.stride-1)*(1-smooth((u-.12)/.33));
            const cloth=1+pose.trail*smooth((u-.2)/.2);
            const near=Math.max(0,1-Math.abs(h-pose.armY)/34);
            const arm=pose.arm?pose.arm*smooth(near)*zoom:0;
            return [shift,Math.round(stride*50)/50,Math.round(cloth*33)/33,Math.round(arm/3)*3];
        };
        const piece=(a,b,top,rows,pivot,scale,shift)=>{
            if(b<=a)return;
            c.drawImage(canvas,a,top,b-a,rows,pivot+(a-pivot)*scale+shift,top,(b-a)*scale,rows);
        };
        // Turned or stretched, the strips would show their seams. Put the
        // body together upright first, then place it in one piece.
        const placed=c,t=c.getTransform?.();
        if(t&&(t.b||t.c||t.a!==1||t.d!==1)){
            if(!whole){whole=document.createElement('canvas');wctx=whole.getContext('2d');}
            if(whole.width!==W||whole.height!==H){whole.width=W;whole.height=H;}
            wctx.clearRect(x0-40,y0,x1-x0+80,y1-y0);c=wctx;c.imageSmoothingEnabled=placed.imageSmoothingEnabled;
        }
        const quality=c.imageSmoothingQuality;c.imageSmoothingQuality='low';
        let from=y0,now=rowOf(y0);
        for(let row=y0+2;row<y1+2;row+=2){
            if(row>y1)row=y1;
            const next=row<y1?rowOf(row):null;
            if(next&&next[0]===now[0]&&next[1]===now[1]&&next[2]===now[2]&&next[3]===now[3])continue;
            const [shift,stride,cloth,arm]=now,rows=row-from;
            if(stride!==1)piece(x0,x1,from,rows,mid,stride,shift);
            else if(cloth===1&&!arm)piece(x0,x1,from,rows,x0,1,shift);
            else{
                // Behind the spine trails; past the shoulder reaches.
                const length=Math.max(30*zoom,Math.abs(px(pose.tip)-shoulder)),stretch=arm?1+arm/length:1;
                const reachOut=(a,b)=>{
                    if(!arm){piece(a,b,from,rows,a,1,shift);return;}
                    piece(a,shoulder,from,rows,shoulder,facing>0?1:stretch,shift);
                    piece(shoulder,b,from,rows,shoulder,facing>0?stretch:1,shift);
                };
                if(facing>0){
                    piece(x0,spine,from,rows,spine,cloth,shift);reachOut(spine,x1);
                }else{
                    piece(spine,x1,from,rows,spine,cloth,shift);reachOut(x0,spine);
                }
            }
            from=row;now=next;
        }
        c.imageSmoothingQuality=quality;
        if(c!==placed){
            const l=Math.max(0,x0-40),r=Math.min(W,x1+40);
            placed.drawImage(whole,l,y0,r-l,y1-y0,l,y0,r-l,y1-y0);
        }
    }
    // What the body is doing off its feet, remembered for the last ticks so
    // that a rewind picks up exactly where it was.
    const KEEP=40;
    function flight(side,a,state){
        const kept=flights[side]??=[],tick=state.tick;
        while(kept.length&&kept.at(-1).tick>tick)kept.pop();
        let m=kept.at(-1);
        const still=!!m&&m.id===a.spec.id&&(state.freeze>0||m.tick===tick);
        // A new body, or one not seen for a while, starts already settled.
        const fresh=!m||m.id!==a.spec.id||tick-m.tick>30;
        if(fresh){kept.length=0;m={id:a.spec.id,tick,lean:0,sx:1,sy:1,dir:0,roll:0,peak:0,up:false,landed:-99,size:0};}
        else if(m.tick===tick)return m;
        else m={...m,tick,landed:m.landed+(still?tick-m.tick:0)};
        const ticks=fresh?99:still?0:tick-kept.at(-1).tick;
        kept.push(m);if(kept.length>KEEP)kept.shift();
        const up=a.y<0;
        if(up)m.peak=Math.max(m.up?m.peak:0,-a.y);
        else if(m.up){m.landed=tick;m.size=landingSize(m.peak);}
        m.up=up;
        let lean=0,sx=1,sy=1;
        const loose=!a.reaction&&!a.turn&&state.phase!=='finish'&&!a.spec.trainingRig&&!a.throwMotion;
        const dash=a.mobilityAction?.key,dashing=loose&&(a.state==='dash'||a.state==='backdash')&&!(a.stun>0&&!dash);
        const jumping=loose&&up&&a.state==='jump'&&!(a.stun>0),soft=loose&&!up&&SOFT.has(a.state);
        // Blows, guards and falls are drawn exactly as they were made.
        if(!jumping&&!dashing&&!soft){m.dir=m.roll=m.lean=0;m.sx=m.sy=1;return m;}
        if(still)return m;
        if(jumping){
            const style=airStyle(a.spec),arc=arcOf(a),flying=a.flightUntil>tick,run=a.vx/(a.spec.speed||5);
            const way=Math.abs(run)>.35?Math.sign(run)*a.facing:0;
            if(flying){m.dir=0;m.roll=0;lean=clamp(run*a.facing,-1,1)*.16;}
            else{
                // Which way it goes over is settled as the feet leave the ground.
                if(!m.dir&&arc.s<GATHER[0]&&arc.whole&&arc.leap>(a.spec.jump??14)*.8){
                    m.dir=way||(arc.super?1:0);m.world=m.dir*a.facing;
                    m.roll=m.dir?style.roll[arc.super?1:0]:0;
                }else if(m.dir&&arc.super&&arc.s<GATHER[0])m.roll=style.roll[1];
                const tilt=style.lean?.[arc.super?1:0]??.16;
                lean=(m.dir?m.dir:way*.6)*tilt*leanAt(arc.s)*(m.roll?.35:1);
                const size=clamp(arc.leap/(a.spec.jump??14),.5,1.7);
                sy=arc.whole?stretchAt(arc.s,size):1;sx=1-(sy-1)*.6;
            }
        }else{m.dir=0;m.roll=0;}
        if(dashing){
            const t=Math.max(0,1-(a.age??0)/9),back=a.state==='backdash'||dash==='backdash';
            lean=(back?-.1:.1)*t;sx=1+.1*t;sy=1-.05*t;
        }else if(soft){
            const k=m.size*landingAt(tick-m.landed);
            sy=1-k;sx=1+k*.55;
        }
        const near=(v,to,step)=>v+clamp(to-v,-step*ticks,step*ticks);
        m.lean=near(m.lean,lean,.09);
        // A landing hits at once; everything else eases.
        const quick=!up&&tick-m.landed<2?.2:.045;
        m.sx=near(m.sx,sx,quick);m.sy=near(m.sy,sy,quick);
        return m;
    }

    // The airborne body: turn in radians (positive tips forward), stretch, and
    // the height it turns about. See docs/ARCADE_MOTION.md.
    function air(side,a,state){
        const m=flight(side,a,state);
        postures.set(a,flights[side]);
        // The roll follows the arc itself, so it always ends upright.
        const over=m.roll?m.world*a.facing*m.roll*rollAt(arcOf(a).s):0;
        m.turn=m.lean+(over-Math.trunc(over))*Math.PI*2;m.pivot=m.up?airStyle(a.spec).middle:0;
        return {turn:m.turn,sx:m.sx,sy:m.sy,pivot:m.pivot};
    }
    return {follow,solve,paint,air};
}
