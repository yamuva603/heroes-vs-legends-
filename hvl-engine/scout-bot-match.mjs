import {readFile,writeFile} from 'node:fs/promises';
import {createMatch} from './core/engine.mjs';

const project=JSON.parse(await readFile(new URL('./project.json',import.meta.url)));
const stageId='guy-dojo';
const baseGap=108;
const tests=[
    {name:'Standard spawn',gap:baseGap},
    {name:'Point blank',gap:64},
    {name:'Long range, reversed sides',gap:280,reverse:true},
];
const results=tests.map(({name,gap,reverse})=>{
    const ids=reverse?['pulseforge-reactor','guy']:['guy','pulseforge-reactor'];
    const stats=ids.map(id=>({id,hits:0,damage:0,blocks:0,started:{},landed:{},maxCombo:0,bestRoute:[],route:[]}));
    const match=createMatch(project,{ids,stageId,bots:[true,true],seconds:25,observe:event=>{
        if(event.side!==0&&event.side!==1)return;
        const rec=stats[event.side];
        if(event.kind==='action')rec.started[event.move]=(rec.started[event.move]??0)+1;
        if(event.outcome==='blocked')rec.blocks++;
        if(event.outcome!=='hit')return;
        rec.hits++;
        rec.damage+=event.damage??0;
        rec.landed[event.move]=(rec.landed[event.move]??0)+1;
        rec.route=event.combo>1?[...rec.route,event.move]:[event.move];
        if(event.combo>rec.maxCombo){
            rec.maxCombo=event.combo;
            rec.bestRoute=rec.route;
        }
    }});
    if(gap!==baseGap){
        const [left,right]=match.state.fighters;
        const center=(left.x+right.x)/2;
        left.x=center-gap/2;right.x=center+gap/2;
    }
    while(match.state.phase==='fight'&&match.state.tick<2400)match.step();
    return {name,gap,ticks:match.state.tick,winner:match.state.winner===null?null:ids[match.state.winner],
        fighters:stats.map(({route,...rec},i)=>({...rec,life:match.state.fighters[i].life}))};
});
const report={description:'Deterministic CPU vs CPU at three starting distances. Damage and route totals are observations, not matchup rankings.',results};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));
for(const result of results)console.log(result.name,result.ticks,result.fighters.map(({id,maxCombo,bestRoute,hits})=>({id,maxCombo,bestRoute,hits})));

