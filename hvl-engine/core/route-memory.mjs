import {habit,THINK} from './cpu-mind.mjs';

const key=(a,b,name)=>'route:'+a.spec.id+':'+b.spec.id+':'+name;

// Remember results separately for each matchup. Never inspect pending inputs
// or future opponent actions. Only the small scores carry into a new round.
export function routeBonus(mind,actor,target,recipe,at,level){
    if(!mind)return 0;
    const adapt=(THINK[level]??THINK.normal).adapt;
    if(!adapt)return 0;
    const learned=mind.worth?.[key(actor,target,recipe.name)]??0;
    const end=actor.spec.moves[recipe.steps.at(-1).move];
    let extra=0;
    if(end?.knockdown)extra+=2*habit(mind,'wake-wait');
    if(end?.projectile)extra+=1.5*habit(mind,'mash');
    if(recipe.steps.slice(at+1).some(s=>s.jump))
        extra+=1.5*habit(mind,'shot')-habit(mind,'wake-attack');
    return adapt*(learned*4+extra);
}

export function beginRoute(mind,actor,target,recipe,at,tick){
    const steps=recipe.steps.slice(at+1).filter(s=>!s.jump&&!s.utility);
    if(!steps.length)return;
    mind.routeTrial={key:key(actor,target,recipe.name),actor:actor.spec.id,target:target.spec.id,
        at:tick,end:steps.at(-1).move,needed:actor.combo+steps.reduce((n,s)=>n+(s.hits??1),0)};
}

export function observeRoute(mind,actor,target,state,side){
    const trial=mind?.routeTrial;
    if(!trial||state.freeze||state.tick<=trial.at)return;
    // Do not credit a teammate's hit, a super override or a target switch.
    if(actor.spec.id!==trial.actor||target.spec.id!==trial.target||actor.finisher||
        state.assists?.some(a=>a.owner===side)||actor.tagMotion||target.tagMotion){
        delete mind.routeTrial;
        return;
    }
    const done=actor.combo>=trial.needed&&actor.state===trial.end;
    const stopped=actor.stun>0||actor.attackOutcome==='block'||actor.comboUntil<state.tick||
        (!target.stun&&actor.state==='idle'&&!state.projectiles.some(p=>p.owner===side));
    if(!done&&!stopped)return;
    delete mind.routeTrial;
    if(!done&&(target.life<=0||actor.life<=0))return;
    const worth=mind.worth??={};
    worth[trial.key]=Math.round(1000*((worth[trial.key]??0)*.65+(done?.35:-.35)))/1000;
}
