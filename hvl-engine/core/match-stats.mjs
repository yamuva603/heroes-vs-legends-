// Per-side numbers for the results screen: damage dealt, best combo and
// perfect rounds. DOM-free; app.mjs feeds it each live tick and each round end.
export function createMatchStats(){
    const stats={damage:[0,0],bestCombo:[0,0],perfects:[0,0]};
    let last=null;
    // Damage is the drop in the other side's life while the same actor stays
    // in (a tag swap brings in a new actor, which is not a hit).
    stats.observe=state=>{
        const fighters=state.fighters;
        fighters.forEach((actor,side)=>{
            if(side>1)return;
            if(last&&last.actors[side]===actor&&actor.life<last.life[side])stats.damage[1-side]+=last.life[side]-actor.life;
            if((actor.combo??0)>stats.bestCombo[side])stats.bestCombo[side]=actor.combo;
        });
        last={actors:[fighters[0],fighters[1]],life:[fighters[0]?.life,fighters[1]?.life]};
    };
    // A round won without losing any life.
    stats.endRound=state=>{
        const winner=state.winner,actor=state.fighters[winner];
        if(winner!==null&&winner!==undefined&&actor&&actor.life>=actor.spec.life)stats.perfects[winner]++;
        last=null;
    };
    return stats;
}
