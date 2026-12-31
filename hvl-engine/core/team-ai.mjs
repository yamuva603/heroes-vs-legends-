import {onGround} from './movement.mjs';
import {smartSparInput} from './smart-spar.mjs';
import {SNAP_COST,TAG_COST,inSuper} from './team-combat.mjs';

// Tag and assist calls use the next living slot, including after a rotation.
function partner(team){
    for(let i=1;i<team.rosterIds.length;i++){
        const reserve=team.reserves[(team.activeIndex+i)%team.rosterIds.length];
        if(reserve?.life>0)return reserve;
    }
}

// On the first controllable frame of a combo tag the opponent is still held
// for the incoming partner. Start a new string before that opening closes.
function tagPickup(actor,opponent,state){
    if(actor.state!=='idle'||actor.age!==1||!actor.combo||actor.comboUntil<state.tick||
        actor.tagInvulnerableUntil===undefined||actor.tagInvulnerableUntil<state.tick-1||
        opponent.state!=='hit'||opponent.stun<=0||opponent.life<=0||opponent.throwMotion)return null;
    const gap=(opponent.x-actor.x)*actor.facing;
    const choices=onGround(opponent)?['lp','mp']:['crouch-hp','mp','lp'];
    for(const name of choices){
        const move=actor.spec.moves[name],box=move?.box;
        if(!box||move.startup>=opponent.stun||move.cost>actor.meter||
            (actor.moveReady?.[name]??0)>state.tick)continue;
        if(gap+opponent.spec.push<box.x||gap-opponent.spec.push>box.x+box.w)continue;
        if(name==='crouch-hp')return {down:true,press:['hp']};
        return {press:[name]};
    }
    return null;
}

// The arcade team options, for every level but Easy: a partner's super on top
// of a super, a tag or a forced switch out of a combo, and assists mid-string.
function arcadeCall(actor,opponent,state,side,level,base){
    const team=state.teams[side],bench=partner(team);
    if(level==='easy'||actor.stun||actor.tagMotion||actor.throwMotion||!onGround(actor))return null;
    const pickup=tagPickup(actor,opponent,state);
    if(pickup)return pickup;
    const move=actor.spec.moves[actor.state];
    if(!bench||actor.attackOutcome!=='hit'||!move||move.level==='throw'||
        !opponent.stun||opponent.life<=0||opponent.throwMotion)return null;
    const busy=team.assistCooldown>0||state.assists?.some(assist=>assist.owner===side);
    if(inSuper(actor))return busy?null:{press:['assist']};
    // Read the confirmation once when hit-stop releases. Repeated rolls
    // during a long freeze used to spend meter before a route could start.
    // The engine advances ages after collision. Hitstun can persist across
    // chained attacks, so a follow-up reads the attack's first active tick.
    if(state.freeze||actor.tagCall||actor.assistCall||opponent.state!=='hit'||
        (opponent.age!==1&&actor.age!==move.startup+1))return null;
    const roll=(state.tick*7+side*31+actor.combo*13)%100,back=actor.facing>0?{left:true}:{right:true};
    if(!team.tagCooldown&&!state.assists?.some(assist=>assist.owner===side)){
        const rival=partner(state.teams[1-side]);
        if(rival&&actor.meter>=SNAP_COST&&rival.life<opponent.life*.6&&roll<6)return {press:['tag'],...back};
        const hurt=(actor.cap??actor.life)-actor.life>actor.spec.life*.12&&bench.life>actor.life*.7;
        const extend=actor.combo>=2&&onGround(opponent)&&bench.life>=actor.life*.65&&
            (move.recovery>=opponent.stun||Math.abs(actor.x-opponent.x)>100);
        if(actor.meter>=TAG_COST&&actor.meter<90&&(hurt||extend||roll<7))return {press:['tag']};
    }
    if(busy||opponent.stun<6||actor.combo>10)return null;
    const gap=(opponent.x-actor.x)*actor.facing;
    if(gap<=0||gap>210||opponent.y< -115)return null;
    // Catch a low juggle with a rising assist. At longer range chase
    // pushback instead. Aim the partner independently of the lead's cancel.
    const juggle=!onGround(opponent);
    if(!juggle&&actor.combo<2&&gap<=105&&roll<70)return null;
    const launch=gap<=105&&(juggle||actor.combo>=2);
    const aim=launch?{down:true}:actor.facing>0?{right:true}:{left:true};
    return {...base,aim,press:[...(base.press??[]),'assist']};
}

// Team decisions deliberately stay deterministic.  The same tick, roster and
// fighter state always produce the same command, which keeps recordings and
// replays reproducible while still varying the routes over a match.
export function teamSparInput(actor, opponent, state, side=1, careful=false, situational=false, lively=false, level='normal', arcade=false){
    // Avoid buffering a neutral jump during the partner's six entry ticks.
    if(arcade&&level!=='easy'&&actor.tagMotion&&actor.combo>0)return {};
    const base=smartSparInput(actor,opponent,state,side,careful,situational,lively,level,arcade);
    const team=state.teams?.[side];
    if(!team||!team.reserves||team.rosterIds.length<2)return base;
    const call=arcade&&arcadeCall(actor,opponent,state,side,level,base);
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
