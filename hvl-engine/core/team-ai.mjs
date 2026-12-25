import {onGround} from './movement.mjs';
import {smartSparInput} from './smart-spar.mjs';
import {SNAP_COST,TAG_COST,inSuper} from './team-combat.mjs';

// The arcade team options, for every level but Easy: a partner's super on top
// of a super, a tag or a forced switch out of a combo, and assists mid-string.
function arcadeCall(actor,opponent,state,side,level){
    const team=state.teams[side],bench=team.reserves.find(reserve=>reserve?.life>0);
    if(level==='easy'||!bench||actor.stun||actor.attackOutcome!=='hit'||!onGround(actor)||
        !actor.spec.moves[actor.state]||!opponent.stun||opponent.life<=0)return null;
    const busy=team.assistCooldown>0||state.assists?.some(assist=>assist.owner===side);
    if(inSuper(actor))return busy?null:{press:['assist']};
    // One look per hit, varied by the moment it landed.
    if(actor.tagCall||actor.age%4)return null;
    const roll=(state.tick*7+side*31+actor.combo*13)%100,back=actor.facing>0?{left:true}:{right:true};
    if(!team.tagCooldown){
        const rival=state.teams[1-side].reserves?.find(reserve=>reserve?.life>0);
        if(rival&&actor.meter>=SNAP_COST&&rival.life<opponent.life*.6&&roll<6)return {press:['tag'],...back};
        const hurt=(actor.cap??actor.life)-actor.life>actor.spec.life*.12&&bench.life>actor.life*.7;
        if(actor.meter>=TAG_COST&&actor.meter<90&&roll<(hurt?24:7))return {press:['tag']};
    }
    if(!busy&&roll>=70)return {press:['assist'],...(roll%2?{down:true}:actor.facing>0?{right:true}:{left:true})};
    return null;
}

// Team decisions deliberately stay deterministic.  The same tick, roster and
// fighter state always produce the same command, which keeps recordings and
// replays reproducible while still varying the routes over a match.
export function teamSparInput(actor, opponent, state, side=1, careful=false, situational=false, lively=false, level='normal', arcade=false){
    const base=smartSparInput(actor,opponent,state,side,careful,situational,lively,level,arcade);
    const team=state.teams?.[side];
    if(!team||!team.reserves||team.rosterIds.length<2)return base;
    const call=arcade&&arcadeCall(actor,opponent,state,side,level);
    if(call)return call;
    const reserveAlive=team.reserves.some(reserve=>reserve?.life>0);
    if(!reserveAlive||actor.stun||actor.tagMotion||actor.mobilityAction||actor.customState||!onGround(actor))return base;
    const move=actor.spec.moves[actor.state];
    if(move||actor.throwMotion)return base;
    const phase=(state.tick+side*37)%120;
    const health=actor.life/Math.max(1,actor.spec.life);
    // MVC-style safe tag: leave before the final hit, but only during a
    // neutral window so a tag cannot erase a committed attack.
    if(team.tagCooldown===0&&health<=.3&&phase<24)return {press:['tag']};
    // Call an assist after a confirmed hit, during pressure, or while the
    // opponent is recovering.  The staggered phase prevents both CPUs from
    // spamming assists on the same tick.
    const assistReady=team.assistCooldown===0&&
        !state.assists?.some(assist=>assist.owner===side);
    const opponentOpen=opponent.stun>0||['hit','block','block-low','knockdown','rise','recovery-roll'].includes(opponent.state);
    const pressure=actor.combo>=2||actor.state==='dash'||Math.abs(actor.x-opponent.x)<122;
    if(assistReady&&(opponentOpen||pressure)&&phase>=38&&phase<56){
        // Close the distance for a far target, otherwise keep them guessing.
        const aim=!arcade?{}:Math.abs(actor.x-opponent.x)>105?opponent.x>actor.x?{right:true}:{left:true}:
            state.tick%3===0?{down:true}:{};
        return {press:['assist'],...aim};
    }
    return base;
}
