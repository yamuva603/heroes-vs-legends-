export function validateMovement(definition,label){
    if(!definition||typeof definition!=='object')throw Error(label+' requires a movement definition');
    if(definition.posture!==undefined&&!['ground','air','any'].includes(definition.posture))
        throw Error(label+' has invalid posture');
    if(definition.direction!==undefined&&!['forward','back','input','absolute'].includes(definition.direction))
        throw Error(label+' has invalid direction');
    for(const [key,min,max,integer] of [
        ['duration',1,600,true],['cooldown',0,3600,true],['uses',1,20,true],
        ['vx',-80,80,false],['vy',-80,80,false],['distance',0,2000,false],
        ['gravity',0,8,false],['momentum',0,1,false],['cost',0,10000,false],['acceleration',0,80,false],
    ]){
        const value=definition[key];
        if(value!==undefined&&(!Number.isFinite(value)||value<min||value>max||integer&&!Number.isInteger(value)))
            throw Error(label+' has invalid '+key);
    }
    for(const key of ['lockDirection','stopAtEnd'])if(definition[key]!==undefined&&typeof definition[key]!=='boolean')
        throw Error(label+' invalid '+key);
    if(definition.states!==undefined&&(!Array.isArray(definition.states)||definition.states.some(state=>typeof state!=='string')))
        throw Error(label+' has invalid state restrictions');
}

export function canMove(definition,actor,key,tick){
    const ground=onGround(actor);
    return !(definition.posture==='air'&&ground||definition.posture==='ground'&&!ground)&&
        (!definition.states||definition.states.includes(actor.state))&&
        (actor.mobilityUse?.[key]??0)<(definition.uses??Infinity)&&
        (actor.mobilityReady?.[key]??0)<=tick&&actor.meter>=(definition.cost??0);
}

export function movementVelocity(actor,input,definition){
    const relative=definition.direction==='back'?-actor.facing:definition.direction==='absolute'?1:
        definition.direction==='input'?((input.right?1:0)-(input.left?1:0))||actor.facing:actor.facing;
    const momentum=definition.momentum??0;
    const speed=definition.vx??(definition.distance===undefined?undefined:definition.distance/(definition.duration??1));
    if(speed!==undefined)actor.vx=actor.vx*momentum+relative*speed*(1-momentum);
    if(definition.vy!==undefined)actor.vy=actor.vy*momentum+definition.vy*(1-momentum);
}

export function beginMovement(actor,key,definition,input,tick){
    if(definition.uses!==undefined){
        actor.mobilityUse??={};
        actor.mobilityUse[key]=(actor.mobilityUse[key]??0)+1;
    }
    if(definition.cooldown){
        actor.mobilityReady??={};
        actor.mobilityReady[key]=tick+definition.cooldown;
    }
    actor.meter-=definition.cost??0;
    actor.state=definition.state??key;
    actor.age=0;
    actor.mobilityAction={key,left:definition.duration??1};
    movementVelocity(actor,input,definition);
    if(onGround(actor)&&actor.vy<0){
        actor.y-=.01;
    }
}
export function onGround(actor){
    return actor.y>=0;
}

