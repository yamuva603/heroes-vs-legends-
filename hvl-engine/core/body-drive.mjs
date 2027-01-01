// The whole body behind every pose: loading up before a blow, throwing its
// weight into it, snapping back when hit, breathing while it waits.
//
// A move has only a few drawings. What sells it in an arcade game is how the
// body is carried between them: a slow pull back, no time at all on the way
// out, a long hold on the blow, a loose return. This gives each drawing that
// carriage by leaning it from planted soles (rows slide sideways, so nothing
// lifts off the floor) and by squashing and stretching it a little.
//
// Read from the match's own clock, so it holds still through hit-stop, pauses
// and rewinds. Hit boxes, reach and timing never change. Drawing only.
import {strengthOf} from './hit-feel.mjs';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// `lean` is how far the head travels for each pixel of height.
export const DRIVE={
    blow:{light:.55,medium:.85,heavy:1.2,super:1.3},
    load:.12,throw:.15,stretch:.09,crouch:.06,
    struck:{light:.11,medium:.19,heavy:.3,super:.34},
    hold:{light:9,medium:14,heavy:20,super:22},
    breath:.022,breathe:52,
    stride:.05,bob:.022,
};
// Heavy bodies breathe slower and swing further; light ones are quick.
const BUILD={
    guy:[1,1],'vera-strike':[.86,.95],'synth-dual-saber':[.88,.9],overload:[1.06,1],
    'arcane-katana-mage':[1.1,.9],astrid:[1.12,.9],'pulseforge-reactor':[1.15,1.1],'lion-blade':[1.3,1.15],
};
export const REST=Object.freeze({lean:0,sx:1,sy:1,dx:0});

// Before the blow (0 to 1 over startup): sinks back, waits, and lets go late.
export const loadAt=u=>u<=0||u>=1?0:u<.72?ease(u/.6):1-ease((u-.72)/.28);
// After it: falls through, passes upright, and settles.
export const followAt=u=>u>=1?0:u<=0?1:Math.cos(u*Math.PI*.9)*(1-u)**1.4;
// A struck body is furthest gone at once, sags, and rights itself.
export const sagAt=u=>u>=1?0:u<=.12?1:(1-ease((u-.12)/.88))*(1-.35*Math.sin(u*Math.PI));

function attack(a,move){
    const {startup=0,active=0,recovery=0}=move,age=a.age-1;
    if(move.noContact||move.transform||move.throwArc||a.throwMotion||move.grab)return REST;
    const size=(DRIVE.blow[strengthOf(a.state,move,a.finisher===a.state)]??.55)*
        (a.y<0?.6:a.state.startsWith('crouch-')?.7:1)*(BUILD[a.spec.alterOf??a.spec.id]?.[1]??1);
    const kick=/(?:^|-)[lmh]k$|kick|heel/.test(a.state),shot=!!move.projectile;
    // A kick is thrown from the hips: the chest goes back as the leg goes out.
    const way=shot?-.55:kick?-.6:1;
    if(age<startup){
        const k=loadAt((age+1)/Math.max(1,startup))*size;
        return {lean:-DRIVE.load*k*(kick?-.5:1),sx:1+.03*k,sy:1-DRIVE.crouch*k,dx:-5*k};
    }
    if(age<startup+active){
        const since=age-startup,snap=since<2?1:Math.max(.55,1-.12*(since-1));
        return {lean:DRIVE.throw*size*way*(.7+.3*snap),sx:1+DRIVE.stretch*size*snap,sy:1-.035*size*snap,dx:(shot?-3:8)*size*snap};
    }
    const k=followAt((age-startup-active+1)/Math.max(1,recovery))*size;
    return {lean:DRIVE.throw*way*.85*k,sx:1+.03*Math.max(0,k),sy:1-.03*Math.max(0,k),dx:(shot?-3:5)*k};
}
function struck(a,hit,freeze){
    const guard=/^block/.test(a.state),power=DRIVE.struck[hit.strength]??DRIVE.struck.light;
    const u=Math.max(0,a.age-1)/(DRIVE.hold[hit.strength]??9),k=sagAt(u)*(guard?.35:1),f=power*k;
    if(!k)return REST;
    // Away from the blow is backwards for someone facing it.
    const away=hit.dir*a.facing;
    // The rattle of a hard blow while the match holds its breath.
    const rattle=freeze>0&&!guard&&power>.15?(freeze%4<2?2:-2)*(power>.25?1.5:1):0;
    switch(guard?'guard':hit.zone){
    case 'body':return {lean:-away*f*.75,sx:1+f*.2,sy:1-f*.38,dx:away*f*46+rattle};
    case 'low':return {lean:-away*f*.5,sx:1,sy:1-f*.42,dx:away*f*18+rattle};
    case 'slam':return {lean:-away*f*.4,sx:1+f*.4,sy:1-f*.62,dx:rattle};
    case 'launch':return {lean:away*f*.8,sx:1-f*.25,sy:1+f*.4,dx:rattle};
    default:return {lean:away*f,sx:1,sy:1-f*.12,dx:away*f*22+rattle};
    }
}

// How the body is carried this tick: `lean` and `dx` forward, `sx` `sy` size.
// `hit` is the last blow it took ({strength,zone,dir}) or nothing.
export function driveOf(a,state,hit=null){
    if(!a||a.spec.trainingRig||a.turn||a.reaction||a.throwMotion||state.phase==='finish')return REST;
    if(a.stun>0){
        if(!hit||a.y<0||a.state!=='hit'&&!/^block/.test(a.state))return REST;
        return struck(a,hit,state.freeze??0);
    }
    const move=a.spec.moves?.[a.state];
    if(move)return attack(a,move);
    if(a.y<0)return REST;
    const [slow]=BUILD[a.spec.alterOf??a.spec.id]??[1];
    if(a.state==='idle'||a.state==='crouch'){
        // Four held steps to a breath, like drawings, not a smooth wobble. It
        // starts from rest, so coming back to guard never jumps.
        const part=Math.floor((a.age??0)/(DRIVE.breathe*slow/8))%8,breath=[0,.5,1,1,.5,0,-.35,-.35][part]*(a.state==='crouch'?.5:1);
        return {lean:.016*breath,sx:1-.008*breath,sy:1+DRIVE.breath*breath,dx:0};
    }
    if(a.state==='walk'||a.state==='back-walk'){
        const step=Math.floor((a.age??0)/4)%4,down=[0,1,0,-.5][step],begin=ease((a.age??0)/8);
        return {lean:(a.state==='walk'?DRIVE.stride:-DRIVE.stride*.7)*begin,sx:1,sy:1-DRIVE.bob*down*begin,dx:0};
    }
    return REST;
}
