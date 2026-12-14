import {onGround} from './movement.mjs';
import {smartSparInput} from './smart-spar.mjs';

// Team decisions deliberately stay deterministic.  The same tick, roster and
// fighter state always produce the same command, which keeps recordings and
// replays reproducible while still varying the routes over a match.
export function teamSparInput(actor, opponent, state, side=1, careful=false, situational=false, lively=false, level='normal'){
    const base=smartSparInput(actor,opponent,state,side,careful,situational,lively,level);
    const team=state.teams?.[side];
    if(!team||!team.reserves||team.rosterIds.length<2)return base;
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
    if(assistReady&&(opponentOpen||pressure)&&phase>=38&&phase<56)return {press:['assist']};
    return base;
}
