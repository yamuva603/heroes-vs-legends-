import {assetReferences} from './assets.mjs';

// Apply only to bundled data. Never discard a Studio import by display name.
const retired=new Set(['pulseforge','velastrike','volt','eclipse']);
export function stockRoster(project){
    const characters=project.characters.filter(c=>!retired.has(c.id));
    const ids=new Set(characters.map(c=>c.id));
    const result={...project,characters};
    if(project.defaultFighters){
        const pair=project.defaultFighters.filter(id=>ids.has(id));
        for(const id of ids)if(pair.length<2&&!pair.includes(id))pair.push(id);
        result.defaultFighters=pair;
    }
    if(project.teamMode){
        const rosters=project.teamMode.rosters.map((team,i)=>{
            const current=team.filter(id=>ids.has(id));
            return current.length?current:[result.defaultFighters[i]];
        });
        result.teamMode={...project.teamMode,rosters};
    }
    return result;
}

// A previous release could use a valid shipped file with the wrong crop or
// fighter. Only refresh old built-in artwork. Imported files stay editable.
export function upgradeStockArt(saved,defaults){
    const next=stockRoster(saved);
    next.characters=next.characters.map(c=>{
        const base=defaults.characters.find(f=>f.id===c.id);
        if(!base||c.rosterArt===1)return c;
        const refs=assetReferences(c);
        if(refs.some(({source})=>!source.startsWith('assets/')))return c;
        const fighter={...c,rosterArt:1};
        const fields=['normalArt','mediumArt','visualModel','visualModels','wings','reactionCels',
            'moveArt','techniqueArtVersion','animationRequirements'];
        for(const field of fields){
            if(Object.hasOwn(base,field))fighter[field]=structuredClone(base[field]);
            else delete fighter[field];
        }
        if(base.alterForm&&fighter.alterForm)fighter.alterForm={...fighter.alterForm,
            poses:structuredClone(base.alterForm.poses),frameFolder:base.alterForm.frameFolder};
        fighter.animations={...c.animations};
        for(const [state,clip] of Object.entries(base.animations)){
            const current=c.animations[state];
            if(!current){fighter.animations[state]=structuredClone(clip);continue}
            if(current.frames.length!==clip.frames.length){
                if(!c.moves[state]||['startup','active','recovery'].every(k=>c.moves[state][k]===base.moves[state]?.[k]))
                    fighter.animations[state]=structuredClone(clip);
                continue;
            }
            fighter.animations[state]={...current,frames:current.frames.map((f,i)=>{
                const copy={...f},source=clip.frames[i];
                for(const k of ['image','crop','offset','pose','scaleX','scaleY','flipX','rotation','layers']){
                    if(Object.hasOwn(source,k))copy[k]=structuredClone(source[k]);
                    else delete copy[k];
                }
                if(f.image!==source.image)copy.anchor=structuredClone(source.anchor);
                return copy;
            })};
        }
        return fighter;
    });
    return next;
}
