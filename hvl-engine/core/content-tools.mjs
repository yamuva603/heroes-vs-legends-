import {auditAssets,resolveAsset} from './assets.mjs';

export function animationRequirements(project,character){
    const requirements=new Map();
    const add=(animation,link)=>{
        if(!requirements.has(animation))requirements.set(animation,[]);
        requirements.get(animation).push(link);
    };
    for(const state of ['idle','walk','back-walk','crouch','jump','land','dash','hit','block','block-low','knockdown','rise'])
        add(character.states?.[state]?.animation??state,{state});
    for(const [state,value] of Object.entries(character.states??{}))add(value.animation??state,{state,events:value.events??[]});
    for(const move of Object.keys(character.moves))add(character.states?.[move]?.animation??move,{move});
    for(const [ability,value] of Object.entries(character.mobility?.abilities??{}))add(value.state??ability,{ability});
    for(const animation of Object.keys(character.animationRequirements??{}))if(!requirements.has(animation))requirements.set(animation,[]);
    const model=character.visualModels?.[character.visualModel];
    return [...requirements].map(([animation,links])=>{
        const clip=model?.animations?.[animation]??character.animations[animation];
        const directions=[['left',model?.left?.[animation]],['right',model?.right?.[animation]]]
            .filter(([,variant])=>variant).map(([direction,variant])=>({direction,frames:variant.frames.length}));
        const expectations=character.animationRequirements?.[animation]??{};
        const frames=clip?.frames??[];
        return {animation,links,required:links.length>0,missing:!frames.length&&!directions.length,
            directions,expectedDirections:expectations.directions??[],
            expectedFrames:expectations.frames??null,frames:frames.length,duration:frames.reduce((total,frame)=>total+frame.ticks,0),
            placeholder:!!expectations.placeholder||frames.some(frame=>frame.placeholder),
            missingVisuals:frames.flatMap((frame,index)=>resolveAsset(project,frame.image)?[]:[index]),
            anchors:frames.map(frame=>frame.anchor)};
    });
}

export function animationChecklist(character,rows){
    return [character.name+' artwork checklist','',...rows.map(row=>{
        const coverage=row.missing?'MISSING':row.frames+' base frames, '+row.duration+' ticks';
        const expected=row.expectedFrames===null?'':' / expected '+row.expectedFrames;
        const references=row.links.map(link=>link.move??link.state??link.ability).join(', ');
        return row.animation+' — '+coverage+expected+(row.placeholder?' (placeholder)':'')+
            '\n  Uses: '+(references||'optional')+'\n  Anchors: '+JSON.stringify(row.anchors)+
            '\n  Explicit artwork: '+(row.directions.map(side=>side.direction+' '+side.frames).join(', ')||'mirrored base')+
            (row.expectedDirections.length?' · expected '+row.expectedDirections.join(', '):'')+
            (row.missingVisuals.length?'\n  Missing asset references: '+row.missingVisuals.join(', '):'');
    })].join('\n');
}

export function qualityReport(project){
    const warnings=[];
    for(const character of project.characters){
        for(const row of animationRequirements(project,character)){
            if(row.required&&row.missing)warnings.push(character.id+': missing animation '+row.animation);
            if(row.expectedFrames!==null&&row.frames<row.expectedFrames)
                warnings.push(character.id+': '+row.animation+' has '+row.frames+' of '+row.expectedFrames+' expected frames');
        }
        const commands=character.commands??[];
        const states=new Set(Object.keys(character.states??{}));
        const reachable=new Set(commands.map(command=>command.move??command.action));
        for(const state of Object.values(character.states??{}))if(state.next)reachable.add(state.next);
        for(const state of states)if(!reachable.has(state))warnings.push(character.id+': no local entry route found for '+state);
        const signatures=new Map();
        for(const command of commands){
            const {action,move,...pattern}=command;
            const target=move??action;
            const signature=JSON.stringify(Object.entries(pattern).sort(([a],[b])=>a.localeCompare(b)));
            if(signatures.has(signature))warnings.push(character.id+': overlapping commands '+signatures.get(signature)+' and '+target);
            signatures.set(signature,target);
            if(!['jump','dash'].includes(target)&&!Object.hasOwn(character.moves,target)&&
                !Object.hasOwn(character.mobility?.abilities??{},target)&&!states.has(target))
                warnings.push(character.id+': command target has no configured behavior '+target);
        }
    }
    return {warnings,assets:auditAssets(project)};
}

export function createFighterTemplate(project,archetype){
    const fighter=structuredClone(project.characters[0]);
    const id='dev-'+archetype;
    let suffix=1;
    fighter.id=id;
    while(project.characters.some(actor=>actor.id===fighter.id))fighter.id=id+'-'+(++suffix);
    fighter.name=archetype.replace(/-/g,' ')+' development fighter';
    switch(archetype){
        case 'heavy':fighter.life*=1.25;fighter.speed*=.72;fighter.jump*=.8;break;
        case 'aerial':fighter.life*=.84;fighter.jump*=1.3;fighter.gravity*=.8;break;
        case 'projectile':
            if(fighter.moves.special?.projectile){
                fighter.moves.special.projectile.speed*=1.2;
                fighter.moves.special.cost=0;
            }
            break;
        case 'grappler':
            fighter.speed*=.8;
            if(fighter.moves.throw){fighter.moves.throw.damage*=2;fighter.moves.throw.knockdown=true;}
            break;
        case 'flight':
            fighter.mobility={...fighter.mobility,abilities:{...fighter.mobility?.abilities,
                hover:{posture:'air',state:'jump',vx:3,vy:0,gravity:0,duration:24,uses:1}}};
            fighter.commands=[{buttons:['dash'],posture:'air',action:'hover',priority:40},...(fighter.commands??[])];
            break;
        case 'nonhuman':
            fighter.visualModel='creature';
            fighter.visualModels={...fighter.visualModels,creature:{scaleX:1.55,scaleY:.7}};
            fighter.push*=1.2;fighter.hurt={...fighter.hurt,y:-60,h:60};
            break;
    }
    return fighter;
}
