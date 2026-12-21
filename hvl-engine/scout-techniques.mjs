// Run with node scout-techniques.mjs [normal|hard|easy] [--extended]. No scripted inputs.
import {readFileSync} from 'node:fs';
import {createMatch} from './core/engine.mjs';
import {withMediumNormals} from './core/medium-normals.mjs';
import {withPulseTuning} from './pulse-tuning.mjs';
import {buildAlterSpec} from './core/alter-form.mjs';
import {visualPose,poseAge} from './core/render.mjs';

const project=withMediumNormals(withPulseTuning(JSON.parse(readFileSync(new URL('./project.json',import.meta.url)))));
const roster=project.characters;
const forms=[...roster,...roster.filter(c=>c.alterForm).map(buildAlterSpec)];
const key=(spec,move)=>(spec.formName??spec.name)+' / '+move;
const levels=process.argv.slice(2).filter(arg=>arg!=='--extended');
const extended=process.argv.includes('--extended');
const standard=[0,78,155,320];
const gaps=extended?[...standard,105,200,260,400]:standard;
const heavy=c=>c.id==='lion-blade'||c.id==='overload';
for(const cpuLevel of levels.length?levels:['normal','hard','easy']){
    if(!['normal','hard','easy'].includes(cpuLevel))throw Error('Unknown difficulty '+cpuLevel);
    const rows=new Map();
    for(const spec of forms)for(const [id,m] of Object.entries(spec.moves)){
        if(m.technique)rows.set(key(spec,id),{starts:[0,0],hits:0,blocks:0,replies:0,poses:new Set()});
    }
    let rounds=0;
    for(const gap of gaps)for(const a of roster)for(const b of roster){
        // Extra heavy matchups include mirrors so slow, parryable strikes
        // are available to the slower Easy CPU on both sides.
        if(a===b||!standard.includes(gap)){
            if(!extended||!(heavy(a)||heavy(b)))continue;
        }
        const match=createMatch(project,{ids:[a.id,b.id],bots:[true,true],cpuLevel,seconds:60});
        const {state}=match,{fighters}=state;
        if(gap){
            const mid=(fighters[0].x+fighters[1].x)/2;
            fighters[0].x=mid-gap/2;
            fighters[1].x=mid+gap/2;
        }
        const counters=[null,null];
        match.setObserver(e=>{
            if(!e.move)return;
            const row=rows.get(key(fighters[e.side].spec,e.move));
            if(!row)return;
            if(e.kind==='action')row.starts[e.side]++;
            if(e.outcome==='hit')row.hits++;
            if(e.outcome==='blocked')row.blocks++;
        });
        while(state.phase==='fight'){
            if(state.tick>5000)throw Error('Round did not finish');
            for(const [i,f] of fighters.entries()){
                counters[i]=f.spec.moves[f.state]?.counter?rows.get(key(f.spec,f.state)):null;
            }
            match.step();
            // A parry switches directly into another move. Its damage is
            // attributed to the reply, so count the engine's counter event.
            for(const e of state.events)if(e.kind==='counter'&&counters[e.target])counters[e.target].replies++;
            for(const f of fighters){
                if(!f.spec.moves[f.state]?.technique)continue;
                const pose=visualPose(f.spec,f.state,poseAge(f.spec,f.state,f.age),f.facing);
                rows.get(key(f.spec,f.state)).poses.add(pose.sample.frame.pose);
            }
        }
        rounds++;
    }
    const used=[...rows.values()].filter(r=>r.starts.some(Boolean)).length;
    console.log(cpuLevel,rounds,'rounds',used+'/'+rows.size,'techniques used');
    console.log('Fighter / technique, P1 starts, P2 starts, hits, blocks, counters triggered, drawings seen');
    for(const [name,row] of rows)console.log([name,...row.starts,row.hits,row.blocks,row.replies,row.poses.size].join(','));
}
