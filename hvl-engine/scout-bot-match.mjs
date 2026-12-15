import {readFile,writeFile} from 'node:fs/promises';
import {createMatch} from './core/engine.mjs';

const project=JSON.parse(await readFile(new URL('./project.json',import.meta.url)));
const stageId='tokyo-station';
const lineups=[
    {name:'Close',gap:64}, {name:'Close, reversed',gap:64,reverse:true},
    {name:'Mid-range',gap:108}, {name:'Mid-range, reversed',gap:108,reverse:true},
    {name:'Long-range',gap:310}, {name:'Long-range, reversed',gap:310,reverse:true},
    {name:'Left corner',gap:70,corner:'left',startMeter:65},
    {name:'Right corner',gap:70,corner:'right',reverse:true,startMeter:65},
    {name:'Beam coverage drill',gap:290,reverse:true,startMeter:65},
    {name:'Veil disengage drill',gap:74,startMeter:65,recovering:1},
];
const results=lineups.map(({name,gap,reverse,corner,startMeter=0,recovering})=>{
    const ids=reverse?['pulseforge-reactor','guy']:['guy','pulseforge-reactor'];
    const stats=ids.map(id=>({id,hits:0,damage:0,blocked:0,started:{},landed:{},maxCombo:0,bestRoute:[],route:[],
        signatureStarts:0,signatureHits:0,signatureBlocks:0,meterSpent:0,meterGained:0,blockedIncoming:0}));
    const specs=ids.map(id=>project.characters.find(c=>c.id===id));
    const match=createMatch(project,{ids,stageId,bots:[true,true],seconds:25,observe:event=>{
        if(event.side!==0&&event.side!==1)return;
        const rec=stats[event.side],spec=specs[event.side];
        if(event.kind==='action'){
            rec.started[event.move]=(rec.started[event.move]??0)+1;
            rec.meterSpent+=spec.moves[event.move]?.cost??spec.mobility?.abilities?.[event.move]?.cost??0;
            if(event.move===spec.signature)rec.signatureStarts++;
        }
        if(event.outcome==='blocked'){
            rec.blocked++;stats[1-event.side].blockedIncoming++;
            if(event.move===spec.signature)rec.signatureBlocks++;
        }
        if(event.outcome!=='hit')return;
        rec.hits++;rec.damage+=event.damage??0;
        rec.landed[event.move]=(rec.landed[event.move]??0)+1;
        if(event.move===spec.signature)rec.signatureHits++;
        rec.route=event.combo>1?[...rec.route,event.move]:[event.move];
        if(event.combo>rec.maxCombo){rec.maxCombo=event.combo;rec.bestRoute=rec.route;}
    }});
    const [left,right]=match.state.fighters,{width}=match.state.stage;
    const center=corner==='left'?left.spec.push+gap/2+2:corner==='right'?width-right.spec.push-gap/2-2:(left.x+right.x)/2;
    left.x=center-gap/2;right.x=center+gap/2;
    match.state.fighters.forEach(actor=>actor.meter=startMeter);
    if(recovering!==undefined){
        const actor=match.state.fighters[recovering],move=actor.spec.moves.hp;
        actor.state='hp';actor.age=move.startup+move.active+2;
    }
    while(match.state.phase==='fight'&&match.state.tick<3000){
        const before=match.state.fighters.map((actor,i)=>actor.meter+stats[i].meterSpent);
        match.step();
        match.state.fighters.forEach((actor,i)=>{stats[i].meterGained+=actor.meter+stats[i].meterSpent-before[i];});
    }
    return {name,gap,startMeter,ticks:match.state.tick,winner:match.state.winner===null?null:ids[match.state.winner],
        fighters:stats.map(({route,...rec},i)=>({...rec,life:match.state.fighters[i].life,endMeter:match.state.fighters[i].meter}))};
});
const report={description:'Deterministic CPU match samples, not matchup rankings. Training tests separately cover block, punish, cooldown and replay.',results};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));
for(const r of results)console.log(r.name,r.fighters.map(f=>[f.id,f.life,f.maxCombo,f.signatureStarts,f.signatureHits,f.signatureBlocks,f.meterSpent]));
