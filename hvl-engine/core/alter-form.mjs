// Alter forms: a fighter whose data carries `alterForm` can transform mid-fight
// into a stronger version of itself. The transformed fighter is the same
// character (same id, commands and move names) with:
//   - every animation frame taken from `frameFolder` beside the base frame
//     (assets/b/palm.png -> assets/b/alter/palm.png), so both forms share
//     outlines and anchors;
//   - move damage scaled by `damageScale`, hitboxes and projectiles enlarged by
//     `reachScale`, and every move colour (effects, swing trails, projectiles)
//     replaced by `color` / `trail`;
//   - per-move `moves` overrides merged on top (one level deep for nested
//     objects such as effect or projectile).
// A move with `transform:true` switches the actor into the form at its startup
// tick for `duration` ticks; the actor returns to the base form once the time
// is up and it is not in the middle of a move.

const clone=value=>JSON.parse(JSON.stringify(value));

export function alterImage(path,form){
    const cut=path.lastIndexOf('/');
    return cut<0?`${form.frameFolder}/${path}`:`${path.slice(0,cut)}/${form.frameFolder}${path.slice(cut)}`;
}

function scaleBox(box,scale){
    if(!box||scale===1)return box;
    return {...box,w:Math.round(box.w*scale),h:Math.round(box.h*scale),y:Math.round(box.y-(box.h*scale-box.h)/2)};
}

export function buildAlterSpec(spec){
    const form=spec.alterForm;
    if(!form)return null;
    const alter=clone(spec);
    delete alter.alterForm;
    alter.alterOf=spec.id;
    alter.formName=form.name??'alter';
    if(form.color)alter.color=form.color;
    if(form.signature)alter.signature=form.signature;
    const reach=form.reachScale??1,damage=form.damageScale??1;
    // The offline packer also visits this spec before medium clips are built.
    for(const frame of [...Object.values(alter.animations).flatMap(clip=>clip.frames),
        ...Object.values(alter.normalArt??{})]){
        // A redrawn form may register the same pose at a different atlas position.
        const pose=form.poses?.[frame.pose];
        if(pose)Object.assign(frame,clone(pose));
        frame.image=alterImage(frame.image,form);
        for(const layer of frame.layers??[])layer.image=alterImage(layer.image,form);
    }
    for(const move of Object.values(alter.moves)){
        if(move.damage)move.damage=Math.round(move.damage*damage);
        if(move.level!=='throw')move.box=scaleBox(move.box,reach);
        if(move.effect&&form.color){
            move.effect.color=form.color;
            if(form.core)move.effect.core=form.core;
        }
        if(move.swingTrail&&(form.trail??form.color))move.swingTrail.color=form.trail??form.color;
        if(move.projectile){
            if(form.color)move.projectile.color=form.color;
            move.projectile.scale=(move.projectile.scale??1)*reach;
            move.projectile.box=scaleBox(move.projectile.box,reach);
        }
    }
    for(const [id,override] of Object.entries(form.moves??{})){
        const move=alter.moves[id];
        if(!move)throw Error(`${spec.id} alterForm overrides unknown move ${id}`);
        for(const [key,value] of Object.entries(override)){
            move[key]=value&&typeof value==='object'&&!Array.isArray(value)&&move[key]&&typeof move[key]==='object'?
                {...move[key],...value}:value;
        }
    }
    return alter;
}

// Called once per tick for each actor, before its move is processed.
export function updateAlterForm(actor,tick,alterSpecs,emit){
    const move=actor.spec.moves[actor.state];
    if(move?.transform&&actor.age===move.startup&&!actor.formUntil){
        const alter=alterSpecs.get(actor.spec.id);
        if(alter){
            actor.baseSpec=actor.spec;
            actor.spec=alter;
            actor.formUntil=tick+(actor.baseSpec.alterForm.duration??600);
            emit?.('transform',actor);
        }
    }
    if(actor.formUntil&&tick>=actor.formUntil&&!actor.spec.moves[actor.state]){
        actor.spec=actor.baseSpec;
        delete actor.baseSpec;delete actor.formUntil;
        emit?.('revert',actor);
    }
}
