// Only pass read-only presentation copies to the stock renderer.
export function preview(render,cache,data,lookup=spec=>data[spec.id+(spec.alterOf?'/alter':'')]){
    const variants=new WeakMap(),loaded=new Set(),isolated=Object.values(data).some(p=>p.isolated);
    function display(spec){
        if(variants.has(spec))return variants.get(spec);
        const pack=lookup(spec);
        if(!pack)return spec;
        if(!loaded.has(pack)){
            const keys=new Set();
            if(pack.wings)keys.add(pack.wings.image);
            for(const clip of [...Object.values(pack.clips),...Object.values(pack.shots),{frames:pack.end}]){
                for(const f of clip.frames){
                    keys.add(f.image);
                    f.layers?.forEach(l=>keys.add(l.image));
                }
            }
            for(const image of keys)cache(image);
            loaded.add(pack);
        }
        const moves={...spec.moves};
        for(const k of Object.keys(moves))if(pack.clips[k])moves[k]={...moves[k],technique:true,effect:undefined,swingTrail:undefined};
        const wings=spec.wings&&{...spec.wings,mounts:{...spec.wings.mounts,...pack.mounts}};
        const variant={...spec,moves,wings,animations:{...spec.animations,...pack.clips},moveArt:{},techniqueArtVersion:0,smoothSprites:false};
        if(isolated)Object.assign(variant,{
            animations:pack.clips,visualModel:null,visualModels:{},states:{},steadyGuard:true,
            wings:pack.wings&&{...pack.wings,mounts:pack.mounts}
        });
        variants.set(spec,variant);
        return variant;
    }
    // Keep the display actor stable for landing, recoil and last-ready pose
    // caches. Clear expired gameplay flags when refreshing the view.
    const actors=new WeakMap();
    function actor(a){
        let copy=actors.get(a);
        const spec=display(a.spec);
        if(!copy||copy.spec!==spec){copy={};actors.set(a,copy)}
        for(const key of Object.keys(copy))if(!Object.hasOwn(a,key))delete copy[key];
        Object.assign(copy,a);
        copy.spec=spec;
        return copy;
    }
    let previous=[],ends=[],last=-1,lastState;
    const owners=new WeakMap();
    return (state,debug,project,events=state.events??[],...rest)=>{
        if(state!==lastState&&state.tick<=last){previous=[];ends=[];last=-1}
        lastState=state;
        const fighters=state.fighters.map(actor);
        if(state.assists?.length&&project?.characters){
            const ids=new Set(state.assists.map(a=>a.id));
            project={...project,characters:project.characters.map(s=>ids.has(s.id)?display(s):s)};
        }
        const shots=[];
        const projectiles=state.projectiles.map(p=>{
            if(!state.fighters[p.owner])return p;
            // A tag or transformation must not repaint a projectile already in flight.
            if(!owners.has(p))owners.set(p,lookup(state.fighters[p.owner].spec));
            const pack=owners.get(p),visual=pack?.shots[p.moveId];
            if(!visual||p.burning)return p;
            const {owner,x,y,facing,age}=p;
            shots.push({owner,x,y,facing,age,pack});
            return {...p,spec:{...p.spec,visual,pursuit:true}};
        });
        if(state.tick<last||state.tick>last+10){previous=[];ends=[]}
        if(state.tick!==last){
            if(!state.freeze)ends=ends.filter(e=>++e.age<8);
            for(const shot of previous){
                if(shots.some(s=>s.owner===shot.owner&&s.age>=shot.age&&Math.abs(s.x-shot.x)<110))continue;
                const contact=events.find(e=>(e.kind==='hit'||e.kind==='block')&&e.target!==shot.owner&&
                    Math.abs(e.y-shot.y)<55&&Math.abs(e.x-shot.x)<145);
                if(contact)ends.push({...shot,x:contact.x,y:contact.y,age:0});
            }
            for(const e of events){
                if(!['hit','block'].includes(e.kind))continue;
                const owner=1-e.target,a=state.fighters[owner],pack=a&&lookup(a.spec);
                if(pack?.shots[a.state]&&Math.abs(a.age-a.spec.moves[a.state].startup)<=1&&
                    !ends.some(p=>!p.age&&p.owner===owner))ends.push({owner,x:e.x,y:e.y,facing:a.facing,age:0,pack});
            }
            previous=shots;last=state.tick;
        }
        for(const {pack,age,...e} of ends)projectiles.push({...e,age,spec:{visual:{frames:[{...pack.end[age],ticks:1}]}}});
        return render({...state,fighters,projectiles},debug,project,events,...rest);
    };
}
