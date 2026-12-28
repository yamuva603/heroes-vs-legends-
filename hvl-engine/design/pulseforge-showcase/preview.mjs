// Optional local art review. Only the renderer receives these copies.
import {atlas,exposures,fighter,root} from './exposures.mjs';
export function preview(render,cache,meta){
    const variants=new WeakMap();
    const animated=(spec,superOn)=>{
        if(spec.id!==fighter)return spec;
        if(!variants.has(spec)){
            const clips=exposures(spec,meta);
            const moves={...spec.moves};
            for(const id of Object.keys(clips)){
                if(!moves[id])continue;
                moves[id]={...moves[id],technique:true,effect:undefined};
            }
            const regular={...spec,animations:{...spec.animations,...clips,'piston-cycle:super':clips['fusion-drive']},moves,moveArt:{},techniqueArtVersion:0,smoothSprites:false};
            variants.set(spec,[regular,{...regular,animations:{...regular.animations,'piston-cycle':clips['fusion-drive']}}]);
        }
        return variants.get(spec)[superOn?1:0];
    };
    const flight={loop:true,frames:Array.from({length:8},(_,i)=>({...atlas(meta,'flight',i),ticks:1}))};
    let last=-1,previous=[],ends=[],warmed=false;
    function warm(){
        if(warmed)return;
        warmed=true;
        for(const [id,counts] of Object.entries(meta.drawings))counts.forEach((count,p)=>{
            for(let n=1;n<=count;n++)cache(root+(n>4?'extended/':'')+id+'-'+['startup','contact','recovery'][p]+(n>1?'-'+n:'')+'.png');
        });
        for(const name of Object.keys(meta.atlases))cache(root+'effects/'+name+'.png');
    }
    return (state,debug,project,events=state.events,...rest)=>{
        if(!state.fighters.some(a=>a.spec.id===fighter)){
            last=-1;previous=[];ends=[];
            return render(state,debug,project,events,...rest);
        }
        warm();
        const fighters=state.fighters.map(a=>a.spec.id===fighter?{...a,spec:animated(a.spec,a.finisher==='piston-cycle')}:a);
        const shots=[];
        const projectiles=state.projectiles.map(p=>{
            if(fighters[p.owner]?.spec.id!==fighter||p.moveId!=='special')return p;
            shots.push({owner:p.owner,x:p.x,y:p.y,facing:p.facing,age:p.age});
            return {...p,spec:{...p.spec,visual:flight}};
        });
        if(state.tick<last||state.tick>last+10){previous=[];ends=[];}
        if(state.tick!==last){
            if(!state.freeze)ends=ends.filter(e=>++e.age<8);
            for(const shot of previous){
                if(shots.some(s=>s.owner===shot.owner&&s.age>=shot.age&&Math.abs(s.x-shot.x)<110))continue;
                const contact=events.find(e=>(e.kind==='hit'||e.kind==='block')&&e.target!==shot.owner&&
                    Math.abs(e.y-shot.y)<23&&Math.abs(e.x-shot.x)<90);
                if(contact)ends.push({...shot,x:contact.x,y:contact.y,age:0});
            }
            // Point-blank bursts can hit on the same tick they spawn.
            for(const e of events)if((e.kind==='hit'||e.kind==='block')&&e.contact?.hitbox?.w===31){
                const source=fighters[1-e.target];
                if(source?.spec.id===fighter&&source.state==='special'&&!ends.some(p=>p.age===0&&p.owner===1-e.target))
                    ends.push({owner:1-e.target,x:e.x,y:e.y,facing:source.facing,age:0});
            }
            previous=shots;last=state.tick;
        }
        for(const end of ends)projectiles.push({...end,spec:{visual:{frames:[{...atlas(meta,'collapse',end.age),ticks:1}]}}});
        return render({...state,fighters,projectiles},debug,project,events,...rest);
    };
}
