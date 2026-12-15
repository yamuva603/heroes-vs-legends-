import {readFile,writeFile} from 'node:fs/promises';
import {createMatch} from './core/engine.mjs';

const fighter='pulseforge-reactor';
const recipe=[
    ['lp','I','lp'],['crouch-lp','S+I','lp',{down:true}],
    ['lk','J','lk'],['crouch-lk','S+J','lk',{down:true}],
    ['hp','O','hp'],['crouch-hp','S+O','hp',{down:true}],
    ['hk','K','hk'],['crouch-hk','S+K','hk',{down:true}],
    ['piston-rush','Toward+O','hp',{right:true}],['special','P','special'],
    ['jump','W','jump',{up:true}],['air-lp','air I','lp'],['air-lk','air J','lk'],
    ['air-hp','air O','hp'],['air-hk','air K','hk'],['reactor-stomp','air S+K','hk',{down:true}],
];

export function searchCombos(project,distance,{depth=6,width=14,guard='none'}={}){
    const fresh=observe=>{
        const match=createMatch(project,{ids:[fighter,'guy'],stageId:'tokyo-station',observe});
        match.state.fighters[1].x=match.state.fighters[0].x+distance;
        return match;
    };
    const defend=guard==='none'?{}:{right:true,down:guard==='low'};
    const failures={};
    function branch(prefix,entry,delay){
        let events=[];
        const emit=e=>events.push(e);
        const match=fresh(emit);
        for(const input of prefix.tape)match.step(input,defend);
        const tape=prefix.tape.slice();
        const advance=input=>{tape.push(input);match.step(input,defend);};
        for(let age=0;age<delay;age++)advance({});
        events.length=0;
        const [move,label,button,directions]=entry;
        advance({...directions,press:[button]});
        const inputs=[...prefix.inputs,{key:label,tick:tape.length}];
        let accepted=false;
        for(let tick=0;tick<45;tick++){
            accepted||=events.some(e=>e.kind==='action'&&e.side===0&&e.move===move);
            const last=events.find(e=>e.kind==='contact'&&e.side===0&&e.move===move&&e.outcome);
            const actor=match.state.fighters[0];
            if(accepted&&move==='jump'&&actor.y<0)return {...prefix,tape,inputs,route:[...prefix.route,label],moves:[...prefix.moves,move]};
            if(last){
                if(accepted&&last.outcome==='hit'&&last.combo===prefix.hits+1)
                    return {tape,inputs,route:[...prefix.route,label],moves:[...prefix.moves,move],hits:last.combo,damage:last.comboDamage};
                return {failure:last.outcome==='blocked'?'guarded':'combo gap'};
            }
            if(accepted&&actor.state!==move)break;
            advance({});
        }
        const alternate=events.find(e=>e.kind==='action'&&e.side===0)?.move;
        return {failure:accepted?'started but whiffed':alternate?'resolved as '+alternate:'input never became that move'};
    }
    let frontier=[{tape:[],inputs:[],route:[],moves:[],hits:0,damage:0}];
    const found=[];
    for(let step=0;step<depth&&frontier.length;step++){
        const next=new Map();
        for(const route of frontier)for(const entry of recipe){
            if(route.moves.includes(entry[0])||entry[0]==='jump'&&route.moves.at(-1)!=='crouch-hp')continue;
            for(const delay of step?[0,3,7]:[0]){
                const result=branch(route,entry,delay);
                if(result.failure){
                    const key=route.moves.length?route.moves.at(-1)+' → '+entry[0]:entry[0];
                    failures[key]??={};
                    failures[key][result.failure]=(failures[key][result.failure]??0)+1;
                    continue;
                }
                const key=result.moves.join('/');
                const prior=next.get(key);
                if(!prior||result.tape.length<prior.tape.length)next.set(key,result);
            }
        }
        const ranked=[...next.values()].sort((a,b)=>b.hits-a.hits||b.damage-a.damage||a.tape.length-b.tape.length);
        found.push(...ranked);
        frontier=ranked.slice(0,width);
    }
    const routes=found.sort((a,b)=>b.hits-a.hits||b.damage-a.damage||a.tape.length-b.tape.length)
        .slice(0,10).map(({tape,...route})=>({...route,ticks:tape.length}));
    return {distance,guard,routes,failures};
}

if(process.argv[1]?.endsWith('analyze-pulseforge.mjs')){
    const project=JSON.parse(await readFile(new URL('./project.json',import.meta.url)));
    const current=[65,85,110,145].map(distance=>searchCombos(project,distance));
    const proposed=structuredClone(project);
    const pf=proposed.characters.find(c=>c.id===fighter);
    pf.moves.hp.cancelRules=pf.moves.hp.cancelRules.filter(rule=>rule.to!=='hk');
    const previous=[65,85,110].map(distance=>searchCombos(proposed,distance));
    const report={current,previous:{change:'Piston Cross previously had no heavy-kick cancel',results:previous},
        guard:[searchCombos(project,75,{guard:'high',depth:2}),searchCombos(project,75,{guard:'low',depth:2})]};
    await writeFile(process.argv[2]??'pulseforge-analysis.json',JSON.stringify(report,null,2));
    for(const {distance,routes} of current)console.log(distance,routes[0]);
}
