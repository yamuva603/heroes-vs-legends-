// Medium punch (MP) and medium kick (MK) for the six-button layout.
// A fighter that draws its own mp / mk moves keeps them. Otherwise each medium
// sits between that fighter's light and heavy: timing, damage, stun and push are
// averaged, and it reuses the heavy's drawings (and so its hitbox) on a faster
// clock. It never launches or knocks down. Light attacks chain into the medium on
// hit and the medium chains into the heavy, then into whatever the heavy cancels into.

export const MEDIUM_BUTTONS=[['mp','lp','hp','Punch'],['mk','lk','hk','Kick']];
const POSTURES=[['','Medium'],['crouch-','Crouching Medium'],['air-','Air Medium']];
// Heavy-only properties a medium leaves behind.
const HEAVY_ONLY=['launch','followJump','knockdown','fallFinish','movement','windows','hitboxes',
    'cost','cooldown','alterOnly','groundOnly'];
const clone=value=>JSON.parse(JSON.stringify(value));
const between=(light,heavy,key,round=true)=>{
    const a=light?.[key],b=heavy?.[key];
    if(!Number.isFinite(b))return undefined;
    const value=Number.isFinite(a)?(a+b)/2:b;
    return round?Math.round(value):Math.round(value*10)/10;
};

// Re-time a clip so its startup, active and recovery spans match the new move.
// Each span is stretched separately, so the contact drawing still covers the hit.
export function retimeClip(clip,from,to){
    if(!clip?.frames?.length)return null;
    const S=from.startup,A=from.active,R=Math.max(1,from.recovery);
    const map=t=>t<=S?t*to.startup/Math.max(1,S):t<=S+A?to.startup+(t-S)*to.active/Math.max(1,A):
        to.startup+to.active+(t-S-A)*to.recovery/R;
    const frames=[];let start=0;
    for(const frame of clip.frames){
        const end=start+frame.ticks;
        const ticks=Math.round(map(end))-Math.round(map(start));
        if(ticks>0)frames.push({...clone(frame),ticks});
        start=end;
    }
    return {...clone(clip),frames};
}

// Adds the missing mediums to one character, in place. Returns the ids added.
export function addMediumNormals(character){
    const moves=character.moves??{},animations=character.animations??{},added=[];
    if(!character.moves)return added;
    for(const [button,lightButton,heavyButton,kind] of MEDIUM_BUTTONS)for(const [prefix,label] of POSTURES){
        const id=prefix+button,light=moves[prefix+lightButton],heavy=moves[prefix+heavyButton];
        if(moves[id]||!heavy||heavy.projectile||heavy.noContact)continue;
        const medium=clone(heavy);
        for(const key of HEAVY_ONLY)delete medium[key];
        medium.name=label+' '+kind;
        for(const key of ['startup','active','recovery','damage','stun','block','stop']){
            const value=between(light,heavy,key);
            if(value!==undefined)medium[key]=value;
        }
        const push=between(light,heavy,'push',false);
        if(push!==undefined)medium.push=push;
        medium.startup=Math.max(1,medium.startup);medium.active=Math.max(1,medium.active);
        // Chains: light → medium → heavy, then the heavy's own cancels.
        if(Array.isArray(heavy.cancelRules)){
            const rules=[{on:'hit',to:heavyButton},...clone(heavy.cancelRules)];
            medium.cancelRules=rules.filter((rule,index)=>rule.to!==button&&
                rules.findIndex(other=>other.to===rule.to&&other.on===rule.on)===index);
        }
        if(Array.isArray(heavy.cancel))medium.cancel=[...new Set([heavyButton,...heavy.cancel])].filter(to=>to!==button);
        if(Array.isArray(light?.cancelRules)&&!light.cancelRules.some(rule=>rule.to===button))
            light.cancelRules.push({on:'hit',to:button});
        if(Array.isArray(light?.cancel)&&!light.cancel.includes(button))light.cancel.push(button);
        moves[id]=medium;
        const clip=retimeClip(animations[prefix+heavyButton],heavy,medium);
        if(clip&&!animations[id])animations[id]=clip;
        if(character.animationRequirements&&animations[id]&&!character.animationRequirements[id])
            character.animationRequirements[id]={frames:animations[id].frames.length,placeholder:false};
        added.push(id);
    }
    return added;
}

// A copy of the project in which every character has its mediums.
export function withMediumNormals(project){
    if(!project?.characters?.some(character=>character.moves&&
        MEDIUM_BUTTONS.some(([button])=>!character.moves[button])))return project;
    const copy={...project,characters:project.characters.map(character=>{
        if(!character.moves||MEDIUM_BUTTONS.every(([button])=>character.moves[button]))return character;
        const next=clone(character);addMediumNormals(next);return next;
    })};
    return copy;
}
