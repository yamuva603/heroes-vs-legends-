// Pacing: whoever lands a hit keeps the turn. After hitstun a fighter is
// still shaken for a moment: guarding, walking, dashing and jumping all work,
// swinging back does not. Hitstun itself is unchanged, so no string gets
// longer. A full-bar super is still a way out. Arcade rules only.
export const SHAKEN={light:9,medium:13,heavy:18,super:18};
const WAKE=8;

export function shake(b,strength,down){
    b.shaken=down?WAKE:SHAKEN[strength]??SHAKEN.medium;
}
// Counts only once the fighter can move again, outside hitstop.
export function settle(a){
    if(a.shaken===undefined||a.stun>0||a.throwMotion||a.hardLanding)return;
    if(--a.shaken<=0)delete a.shaken;
}
export const isShaken=a=>a.shaken>0;

// The CPU takes a breath after being hit before it looks for its own turn.
// Better levels need less of one.
const BREATH={easy:[16,30],normal:[8,22],hard:[5,15],expert:[2,10],nightmare:[0,6]};
export function breathOf(level,roll){
    const [min,max]=BREATH[level]??BREATH.normal;
    return Math.round(min+(max-min)*roll);
}
// How often a CPU steps back and lets a shaken opponent recover instead of
// pressing on, and how long it leaves them alone afterwards.
const EASE={easy:[.95,22],normal:[.7,12],hard:[.4,6],expert:[.2,3],nightmare:[.1,0]};
export function easeOf(level,roll){
    const [chance,extra]=EASE[level]??EASE.normal;
    return roll<chance?extra:null;
}
