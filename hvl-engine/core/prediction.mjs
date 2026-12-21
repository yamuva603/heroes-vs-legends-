import {createMatch} from './engine.mjs';

// Never rewind the authoritative timeline or fire speculative game events.
// Rebuild the short presentation timeline from the last agreed frame. A
// late remote input automatically replaces the assumed held direction.
export function previewFight(project,settings){
    const shadow=createMatch(project,settings);
    return (state,pairs)=>{
        if(!pairs.length||state.phase!=='fight')return state;
        const {fighters,stage,...dynamic}=state;
        const actors=fighters.map(({spec,baseSpec,...actor})=>({
            ...structuredClone(actor),spec,...(baseSpec?{baseSpec}:{})
        }));
        Object.assign(shadow.state,structuredClone(dynamic),{stage,fighters:actors});
        for(const pair of pairs){
            shadow.step(...pair);
            if(shadow.state.phase!=='fight')return state;
        }
        // Cosmetic prediction only. Wait for confirmation before changing
        // health, score, timer, sparks, audio or announcing a knockout.
        return {...state,fighters:actors.map((f,i)=>({...state.fighters[i],
            x:f.x,y:f.y,facing:f.facing,age:f.age,state:f.state,reaction:f.reaction,spec:f.spec}))};
    };
}
