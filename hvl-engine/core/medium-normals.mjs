// Medium punch (MP) and medium kick (MK) for the six-button layout.
// A fighter that draws its own mp / mk moves keeps them. Otherwise each medium
// sits between that fighter's light and heavy: timing, damage, stun and push are
// averaged. Built-ins use authored strike art. Imports without that art fall
// back to a retimed heavy. Mediums never launch or knock down. Lights chain on
// hit and the medium chains into the heavy, then into whatever the heavy cancels into.

import {withMoveArt} from './move-art.mjs';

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

// Keep collision data on its original clock. Split a cel at phase boundaries
// if needed so a contact drawing never leaks into startup or recovery.
const drawingFields=['image','pose','crop','offset','anchor','scaleX','scaleY','layers'];
function drawNormal(clip,move,art,lead,load,release){
    const {startup:s,active:a,recovery:r}=move;
    const contactEnd=s+a,frames=[];
    const prep=load?Math.min(2,Math.floor(s/2)):0;
    const settle=release?Math.min(3,Math.floor(r/2)):0;
    let tick=0;
    for(const source of clip.frames){
        const end=tick+source.ticks;
        while(tick<end){
            const next=Math.min(end,...[prep,s,contactEnd,contactEnd+settle].filter(t=>t>tick));
            const phase=tick<s?'startup':tick<contactEnd?'contact':'recovery';
            const drawing=phase==='contact'?art:tick<prep?lead:tick<s?load:tick<contactEnd+settle?release:null;
            const frame={...source,ticks:next-tick,phase};
            if(drawing){
                for(const key of drawingFields){
                    if(drawing[key]===undefined)delete frame[key];
                    else frame[key]=drawing[key];
                }
            }
            frames.push(frame);
            tick=next;
        }
    }
    return {...clip,frames};
}

function mediumAnimation(character,prefix,button,lightButton,heavyButton,medium){
    const {animations,normalArt}=character;
    // A gauntlet strike should never wind up or recover with a sword swing.
    const source=character.mediumGeometry?.[prefix+button]?.useLightClip?lightButton:heavyButton;
    const clip=retimeClip(animations[prefix+source],character.moves[prefix+source],medium);
    const art=normalArt?.[prefix+button];
    if(!clip||!art)return clip;
    const light=animations[prefix+lightButton].frames;
    // Draw through the chamber, strike, then recoil before returning to guard.
    let tick=0;
    const windup=clip.frames.find(f=>(tick+=f.ticks)>=medium.startup);
    const chamber=prefix===''&&button==='mp'&&normalArt.load?normalArt.load:windup;
    return drawNormal(clip,medium,art,light[0],chamber,light.at(-1));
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
        // A medium can strike with a fist even when its heavy swings a weapon.
        const geometry=character.mediumGeometry?.[id];
        if(geometry?.box)medium.box=clone(geometry.box);
        if(geometry?.movement)medium.movement=clone(geometry.movement);
        moves[id]=medium;
        const clip=mediumAnimation(character,prefix,button,lightButton,heavyButton,medium);
        if(clip&&!animations[id])animations[id]=clip;
        if(character.animationRequirements&&animations[id]&&!character.animationRequirements[id])
            character.animationRequirements[id]={frames:animations[id].frames.length,placeholder:false};
        added.push(id);
    }
    for(const [id,art] of Object.entries(character.normalArt??{})){
        if(!moves[id]||!animations[id]||!/^(air-|crouch-)?[lh][pk]$/.test(id))continue;
        animations[id]=drawNormal(animations[id],moves[id],art);
    }
    return added;
}

// A copy of the project in which every character has its mediums, wearing
// the hand-drawn attack art where a fighter has it.
export function withMediumNormals(project){return withMoveArt(addMediums(project));}
function addMediums(project){
    const missing=character=>character.moves&&MEDIUM_BUTTONS.some(([button,,heavy])=>
        POSTURES.some(([prefix])=>character.moves[prefix+heavy]&&!character.moves[prefix+button]));
    if(!project?.characters?.some(missing))return project;
    const copy={...project,characters:project.characters.map(character=>{
        if(!missing(character))return character;
        const next=clone(character);addMediumNormals(next);return next;
    })};
    return copy;
}
