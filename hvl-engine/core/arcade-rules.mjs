// The arcade rules' movement, combo and defence options, on top of
// impact.mjs. Everything lives in plain fighter fields and simulation ticks,
// so online play, prediction and replays stay identical.
import {beginMovement,onGround} from './movement.mjs';

export const RUSH_COST=25,BREAKER_COST=50,GUARD_LIMIT=420,PERFECT_WINDOW=4;
// Weight: bodies drop faster than they rise, so jumps keep their height but
// lose the float. A shove starts harder and grips the floor sooner, covering
// about the same ground (distance goes with SHOVE squared over GRIP).
export const FALL=1.6,SHOVE=1.2,GRIP=.55;
const HOP_WINDOW=4,HOP_HEIGHT=53,WISH=8,NORMAL=/^(crouch-|air-)?[lmh][pk]$/;
const GUARDS=['block','block-low','block-air'];
// The arc of a jump: a fast rise, a short hang around the top and a harder
// fall. A super jump has its own lighter pull, the same for everybody.
export const HANG=.31,SOAR=.6,SOAR_LANDING=6,SOAR_SPEED=1.1;
const HANG_FROM=3.2,HANG_TO=1.1,AIR_DRAG=.2;
export function airGravity(a,base,fall=1){
    const own=!a.stun&&(a.soaring||a.sprung);
    if(own&&a.vy>-HANG_FROM&&a.vy<=HANG_TO)return HANG;
    return (own&&a.soaring?SOAR:base)*(a.vy>0?fall:1);
}
// The push that still reaches hop height from here, whenever jump is let go.
export function hopSpeed(a){
    const left=HOP_HEIGHT+a.y-HANG_FROM**2/2/HANG;
    return left>0?Math.sqrt(HANG_FROM**2+2*a.spec.gravity*left):2;
}
// Speed is carried through the air: let go and it fades, push back and it
// turns at the fighter's own rate. Chases after a launcher keep the old grip.
export function airSteer(a,direction,speed,grip){
    if(a.leap>1)a.leap=Math.max(1,a.leap-.012);
    const target=direction*speed*(a.soaring?SOAR_SPEED:direction===a.facing?a.leap??1:1);
    const carried=(a.sprung||a.soaring)&&!(a.airBurst&&Math.abs(a.vx)>speed)&&
        (!direction||a.vx*direction>Math.abs(target));
    const rate=carried?AIR_DRAG:grip;
    return a.vx<target?Math.min(target,a.vx+rate):Math.max(target,a.vx-rate);
}
// Down then up: straight up, or away with the speed of a run.
export function soar(a,input){
    const direction=(input.right?1:0)-(input.left?1:0);
    for(const key of ['sprung','leap','jumpedAt'])delete a[key];
    a.soaring=true;
    a.vx=direction?direction*Math.max(a.spec.speed*SOAR_SPEED,a.vx*direction):a.vx*.5;
}
export function touchGround(a){delete a.soaring;delete a.sprung;}
// The same command leaning forward or back.
export const leaningJumps=commands=>commands.flatMap(command=>command.action==='super-jump'&&command.direction==='8'?
    [command,...['7','9'].map(direction=>({...command,direction}))]:[command]);
// A dash is a burst that eases out, over the same ground.
export const dashBurst=(step,ticks,back)=>(back?.91:1)*(1.55-.95*step/Math.max(1,ticks-1));
// Someone passing high overhead turns a fighter round once, not back and forth.
export function faceFoe(a,b){
    if(Math.abs(a.y-b.y)>120&&Math.abs(a.x-b.x)<16)return a.facing;
    return a.x<=b.x?1:-1;
}
const LEAP={guy:1.45,'vera-strike':1.45,'synth-dual-saber':1.45,'lion-blade':1.2,'pulseforge-reactor':1.2};
// How much of a dash a jump out of it keeps: light fighters fly furthest.
export const leapOf=spec=>LEAP[spec.id]??1.32;
export const wished=(a,key,tick)=>tick-(a.wish?.[key]??-999)<=WISH;
export const inHitstun=a=>a.stun>0&&!a.throwMotion&&a.life>0&&
    (a.state==='hit'||a.state==='knockdown'&&!onGround(a));

// Runs on every tick, hitstop included: a button pressed while the hit is
// still ringing counts once the fight moves again.
export function noteWishes(a,input,tick){
    const note=(key,when)=>{if(when&&input.press?.includes(key))(a.wish??={})[key]=tick;};
    note('dash',!!a.spec.moves[a.state]);
    note('jump',a.state==='hit'&&a.stun>0);
    note('pushblock',inHitstun(a));
}

// Supers that cost half the meter or more stop the fight for a cut-in.
export const SUPER_PAUSE=42,SPECIAL_PAUSE=30;
export const pauseOf=(move,finisher)=>finisher?SUPER_PAUSE:(move?.cost??0)>=50?SPECIAL_PAUSE:0;
// Everything timed by the match clock waits out that pause: combos stay
// alive, powers and cooldowns lose nothing.
export function holdClocks(a,ticks,now){
    if(!a)return;
    for(const key of ['comboUntil','flowUntil','hotUntil','flightUntil','formUntil','tagInvulnerableUntil'])if(a[key]>now)a[key]+=ticks;
    for(const timer of [a.smokeClone,a.cancels])if(timer?.until>now)timer.until+=ticks;
    for(const ready of [a.moveReady,a.mobilityReady])for(const key in ready??{})if(ready[key]>now)ready[key]+=ticks;
}

// How many times this string has already used a cancel; it lapses with time.
function used(a,key,tick){return a.cancels&&a.cancels.until>tick?a.cancels[key]:0;}
function spend(a,key,tick){
    if(!(a.cancels?.until>tick))a.cancels={rush:0,jump:0,until:0};
    a.cancels[key]++;a.cancels.until=tick+150;
}
const plain=(a,move)=>move&&move.level!=='throw'&&!move.noContact&&a.finisher!==a.state;

// Each Rush Cancel in one string costs a quarter bar more than the last.
export const rushCost=(a,tick)=>RUSH_COST*(used(a,'rush',tick)+1);

// Once a string, a special that hit on the ground can be jumped out of.
export function specialJump(a,move,tick){
    return plain(a,move)&&onGround(a)&&!NORMAL.test(a.state)&&!move.projectile&&!move.cost&&
        a.attackOutcome==='hit'&&(!move.windows||a.hitWindow===move.windows.length-1)&&!used(a,'jump',tick);
}
export const spendSpecialJump=(a,tick)=>spend(a,'jump',tick);

// Before a fighter moves, outside hitstop.
export function fluidOptions(a,b,input,tick,emit,side){
    if(a.guardWear&&!GUARDS.includes(a.state)&&tick-a.guardWearTick>50)a.guardWear=Math.max(0,a.guardWear-3);
    if(onGround(a))delete a.leap;
    // Short hop: let go of jump at once. A chase after a launcher never shrinks.
    if(input.release?.includes('jump')&&a.state==='jump'&&a.sprung&&!a.stun&&a.vy<0&&tick-(a.jumpedAt??-999)<=HOP_WINDOW){
        a.vy=-hopSpeed(a);delete a.jumpedAt;
    }
    const own=a.spec.moves[a.state],dash=a.spec.mobility?.abilities?.dash,cost=rushCost(a,tick);
    if(!own||!dash||!wished(a,'dash',tick)||!onGround(a)||a.stun||!plain(a,own)||
        !['hit','block'].includes(a.attackOutcome)||a.meter<cost)return input;
    // Rush Cancel: cut an attack that connected short with a dash.
    spend(a,'rush',tick);a.meter-=cost;
    delete a.wish.dash;delete a.attackOutcome;delete a.hitWindow;delete a.moveDirection;delete a.finisher;
    a.pending.length=0;a.facing=a.x<=b.x?1:-1;
    beginMovement(a,'dash',dash,input,tick);
    emit('rush',a.x,a.y-70,side);
    return {...input,press:input.press?.filter(button=>button!=='dash')??[]};
}

// Combo Breaker: half a bar to push the attacker off. Supers can't be broken.
export function comboBreaker(a,b,tick,emit,side){
    if(!wished(a,'pushblock',tick))return false;
    if(!inHitstun(a)||a.meter<BREAKER_COST||b.finisher&&b.finisher===b.state)return false;
    a.meter-=BREAKER_COST;
    for(const key of ['wish','reaction','hardLanding','bounce','flightUntil'])delete a[key];
    a.stun=0;a.vx=0;a.pending.length=0;a.state=onGround(a)?'idle':'jump';a.age=0;
    a.tagInvulnerableUntil=Math.max(a.tagInvulnerableUntil??0,tick+16);
    for(const key of ['mobilityAction','customState','moveDirection','attackOutcome','hitWindow','finisher','flightUntil'])delete b[key];
    if(!b.throwMotion&&!b.tagMotion){
        const away=a.x===b.x?a.facing:Math.sign(b.x-a.x);
        b.state='hit';b.age=0;b.stun=18;b.vx=away*13;if(!onGround(b))b.vy=-3;
    }
    b.pending.length=0;b.combo=0;b.comboUntil=tick;
    emit('breaker',a.x,a.y-90,side);
    return true;
}

// A block that wasn't perfect wears the guard down; it recovers when the
// pressure stops. A full gauge breaks the guard wide open.
export function wearGuard(b,move,tick,emit,target){
    b.guardWear=Math.min(GUARD_LIMIT,(b.guardWear??0)+(move.damage??0));b.guardWearTick=tick;
    if(b.guardWear<GUARD_LIMIT||!onGround(b))return;
    b.guardWear=0;b.state='hit';b.age=0;b.stun=46;b.vx*=.4;
    emit('guard-break',b.x,b.y-96,target);
}

// Past twelve hits every further one stuns less, so no string goes on forever.
export function decayStun(a,b){
    if(a.combo>12&&b.state==='hit')b.stun=Math.max(5,b.stun-(a.combo-12)*2);
}
