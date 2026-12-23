import {createMatch} from './engine.mjs';

// The confirmed engine itself is the rollback checkpoint. Restore all
// mutable combat data and replay the bounded unconfirmed input journal.
// This engine has no observer. Only confirmed frames publish side effects.
export function previewFight(project,settings){
    const shadow=createMatch(project,settings);
    return (state,pairs)=>{
        if(!pairs.length||state.phase!=='fight')return state;
        const {fighters,stage,...dynamic}=state;
        const actors=fighters.map(({spec,baseSpec,...actor})=>({
            ...structuredClone(actor),spec,...(baseSpec?{baseSpec}:{})
        }));
        for(const key of Object.keys(shadow.state))delete shadow.state[key];
        Object.assign(shadow.state,structuredClone(dynamic),{stage,fighters:actors});
        for(const pair of pairs){
            // A pair can depend on the fight so far (core/party.mjs).
            shadow.step(...structuredClone(typeof pair==='function'?pair(shadow.state):pair));
            if(shadow.state.phase!=='fight')break;
        }
        // Simulate health, stun, meter, projectiles, freeze, movement and
        // the timer together. A predicted KO cannot advance the round.
        return {...shadow.state,events:state.events,phase:state.phase,winner:state.winner};
    };
}
