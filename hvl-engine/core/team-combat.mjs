// Team fights under the arcade rules: combo tags, forced switches, a choice of
// assists, team supers and recoverable health. Everything lives in plain state
// and simulation ticks, so online play, prediction and replays stay identical.
import {onGround} from './movement.mjs';
import {FINISHERS} from './fighter-traits.mjs';

export const TAG_COST=25,SNAP_COST=50,SNAP_LOCK=300,COMBO_TAG_COOLDOWN=180,TEAM_SUPER_COOLDOWN=600;
// Two fifths of every hit can be healed on the bench, at this much a tick.
export const RED_SHARE=.4,RED_HEAL=.11;
const CALL_WINDOW=12;
// Holding toward calls a rush that closes in; holding down calls a launcher.
const ASSISTS={
    guy:{forward:'advancing-cut',down:'rising-slash'},
    'pulseforge-reactor':{forward:'piston-rush',down:'core-launch'},
    'vera-strike':{forward:'orchid-chain',down:'violet-crescent'},
    astrid:{forward:'dawn-lance',down:'halo-lift'},
    'synth-dual-saber':{forward:'storm-fang',down:'servo-riser'},
    'arcane-katana-mage':{forward:'violet-flurry',down:'moon-rise'},
    overload:{forward:'ember-rush',down:'flare-rise'},
    'lion-blade':{forward:'gatebreaker',down:'crown-break'},
};
export const SUPER_GLIDE=24;
// Launchers that would only knock down lift their target this fast instead.
const LIFT=10;
const COOLDOWN={forward:210,down:240},GLIDE={forward:16,down:7},REACH=56;
const usable=(spec,id)=>id&&Object.hasOwn(spec.moves,id)&&!spec.moves[id].projectile;

// Where a call is aimed: a partner on the bench has their own directions.
export function aimOf(input,facing){
    const held=input.aim??input;
    if(held.down)return 'down';
    const direction=((held.right?1:0)-(held.left?1:0))*facing;
    return direction>0?'forward':direction<0?'back':null;
}
export function assistFor(spec,aim){
    const id=ASSISTS[spec.id]?.[aim];
    return usable(spec,id)?{state:id,glide:GLIDE[aim],cooldown:COOLDOWN[aim],...(aim==='down'&&!spec.moves[id].launch?{lift:LIFT}:{})}:{state:spec.assist};
}
export const inSuper=a=>!!a.finisher&&a.finisher===a.state;
export const teamSuperOf=spec=>usable(spec,FINISHERS[spec.id]?.move)?FINISHERS[spec.id]:null;
export const teamSuperOn=(state,side)=>!!state.assists?.some(assist=>assist.owner===side&&assist.finisher);

// Runs on every tick, hitstop included, so a tag can be pressed as the hit lands.
export function noteCalls(a,input,tick,frozen){
    if(input.press?.includes('tag'))a.tagCall={tick,back:aimOf(input,a.facing)==='back'};
    if(!input.press?.includes('assist'))return;
    if(inSuper(a))a.superCall=true;
    else if(frozen)a.assistCall={tick,aim:input.aim??{left:!!input.left,right:!!input.right,down:!!input.down}};
}
// Beside the caller, but never too close to the opponent to hit them.
export function assistSpot(a,b){
    const beside=a.x+a.facing*35,ahead=(b.x-a.x)*a.facing>0;
    return ahead&&(b.x-beside)*a.facing<REACH?b.x-a.facing*REACH:beside;
}
// The assist asked for now or while the last hit was still ringing.
export function assistCalled(a,input,tick){
    const kept=a.assistCall;delete a.assistCall;
    if(input.press?.includes('assist'))return input;
    return kept&&tick-kept.tick<=CALL_WINDOW?kept:null;
}
// The tag asked for while an attack is connecting: 'combo', 'snap' or null.
export function connectedTag(a,b,tick){
    const move=a.spec.moves[a.state];
    if(!(tick-(a.tagCall?.tick??-99)<=CALL_WINDOW)||!move||move.level==='throw'||a.attackOutcome!=='hit'||
        a.stun||!onGround(a)||inSuper(a)||!b.stun||b.life<=0||b.throwMotion)return null;
    return a.tagCall.back?'snap':'combo';
}
// The partner takes over the string and the opponent is held for them.
export function carryCombo(from,to,b,tick,entry){
    to.combo=from.combo;to.comboUntil=tick+55;
    if(from.comboDamage!==undefined)to.comboDamage=from.comboDamage;
    if(from.cancels)to.cancels={...from.cancels};
    if(from.combo>12)return;
    if(!onGround(b)){
        b.state='hit';b.vy=Math.min(b.vy,-7);b.vx*=.3;
        delete b.hardLanding;delete b.bounce;
    }else b.vx*=.4;
    if(b.state==='hit')b.stun=Math.max(b.stun,entry+16);
}
// A partner joining a super: hold the opponent in place until they strike.
export function holdForSuper(b,startup){
    b.state='hit';b.stun=Math.max(b.stun,startup+16);b.vx*=.2;
    if(!onGround(b))b.vy=Math.min(3,Math.max(-4,b.vy));
    delete b.hardLanding;delete b.bounce;
}
// Rushes and launchers slide in while they wind up, and rising ones leave the ground.
export function moveAssist(assist,move,b,stage,push){
    if(assist.glide&&(assist.age<move.startup||assist.finisher)){
        const gap=b.x-assist.facing*REACH-assist.x;
        if(gap*assist.facing>0||assist.finisher)
            assist.x+=Math.sign(gap)*Math.min(assist.glide,Math.abs(gap));
        assist.x=Math.min(stage.width-push,Math.max(push,assist.x));
    }
    if(assist.glide&&move.movement?.vy<0){
        const start=move.movement.start??0,span=move.startup+move.active+move.recovery-start;
        assist.y=assist.age<start?0:-Math.round(55*Math.sin(Math.PI*Math.min(1,(assist.age-start)/span)));
    }
}
// Health that is still worth resting for.
export function bruise(b,damage){
    b.cap=Math.max(b.life,(b.cap??b.spec.life)-damage*(1-RED_SHARE));
}
