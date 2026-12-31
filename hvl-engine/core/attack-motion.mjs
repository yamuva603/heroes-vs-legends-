import {strengthOf} from './hit-feel.mjs';

// Maximum shift in native pixels, when the back leg finishes loading,
// and how much of recovery the weapon takes to settle. The drawings
// already contain the full extension and rotation of each strike.
const profiles={
    guy:                 {load:4,peak:.53,carry:3,settle:.67},
    'pulseforge-reactor':{load:5,peak:.63,carry:4,settle:.74},
    'vera-strike':       {load:3,peak:.46,carry:3,settle:.60},
    astrid:              {load:4,peak:.65,carry:3,settle:.70},
    'synth-dual-saber':  {load:4,peak:.56,carry:2,settle:.52},
    'arcane-katana-mage':{load:4,peak:.68,carry:3,settle:.68},
    overload:            {load:5,peak:.55,carry:4,settle:.71},
    'lion-blade':        {load:6,peak:.70,carry:5,settle:.91}
};
const corrupted={load:5,peak:.47,carry:4,settle:.59};
const weight={light:.45,medium:.72,heavy:1,super:1.12};
const ease=t=>t*t*(3-2*t);
function arc(t,peak){
    if(t<=0||t>=1)return 0;
    return ease(t<=peak?t/peak:(1-t)/(1-peak));
}

// Time is the cel being displayed, including the engine's post-step
// correction. Nothing accumulates during hit-stop or a paused replay.
export function attackTransfer(actor,move,tick){
    const {spec,state}=actor;
    const style=spec.alterOf?corrupted:profiles[spec.id];
    if(!style||move.noContact||move.transform||move.throwArc)return null;
    const {startup,active,recovery}=move;
    const recovering=tick>=startup+active;
    if(tick>=startup&&!recovering)return null;
    const strength=strengthOf(state,move,actor.finisher===state);
    const kick=/(?:^|-)[lmh]k$|kick|siege-heel/.test(state);
    const shoot=!!move.projectile;
    const size=weight[strength]*(actor.y<0?.50:state.startsWith('crouch-')?.68:1);
    // A kick loads the supporting leg. A released projectile pushes the
    // shoulders back. Heavy blades continue forward into a longer recovery.
    const direction=recovering?(shoot?-1:1):-1;
    const distance=direction*size*(recovering?style.carry:style.load);
    const time=recovering?(tick-startup-active+1)/Math.max(1,recovery*style.settle):tick/Math.max(1,startup);
    const peak=recovering?(shoot?.18:.29):style.peak;
    const upper=distance*arc(time,peak)*(kick?.63:1);
    const hip=distance*arc(time,peak*.81)*(kick?.92:shoot?.32:.60);
    // The head, hands and shoulders travel together so the grip stays
    // aligned. No horizontal scaling of the weapon or trailing clothing.
    return {hip,shoulder:upper,head:upper};
}
