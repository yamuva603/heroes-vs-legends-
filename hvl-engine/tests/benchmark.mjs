import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createMatch} from '../core/engine.mjs';
import {makeDemo} from '../demo.mjs';

const stock=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const demo=makeDemo(stock);
for(const [label,project,settings] of [
    ['1v1',stock,{seconds:3600,training:{enabled:true,infiniteMeter:true}}],
    ['3v3',demo,{seconds:3600,teamPlay:true,teams:demo.teamMode.rosters}],
]){
    let match=createMatch(project,settings);
    const samples=[],ticks=18000;
    let peakAssists=0,peakProjectiles=0;
    const started=performance.now();
    for(let tick=0;tick<ticks;tick++){
        if(match.state.phase==='finish')match=createMatch(project,settings);
        const inputs=[0,1].map(side=>{
            const actor=match.state.fighters[side],other=match.state.fighters[1-side];
            const approach=Math.abs(actor.x-other.x)>63;
            const button=tick%239===0?'assist':tick%313===0?'tag':tick%31===0?'special':
                tick%17===0?'hp':tick%13===0?'lp':null;
            return {left:approach&&other.x<actor.x,right:approach&&other.x>actor.x,press:button?[button]:[]};
        });
        const before=performance.now();
        match.step(...inputs);
        samples.push(performance.now()-before);
        peakAssists=Math.max(peakAssists,match.state.assists?.length??0);
        peakProjectiles=Math.max(peakProjectiles,match.state.projectiles.length);
    }
    const elapsed=performance.now()-started;
    samples.sort((a,b)=>a-b);
    console.log(JSON.stringify({label,ticks,elapsedMs:Math.round(elapsed),p95TickMs:+samples[Math.floor(ticks*.95)].toFixed(3),
        peakAssists,peakProjectiles}));
}
