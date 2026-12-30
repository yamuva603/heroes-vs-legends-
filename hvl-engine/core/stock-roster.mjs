// Apply only to bundled data. Never discard a Studio import by display name.
const retired=new Set(['pulseforge','velastrike','volt','eclipse']);
export function stockRoster(project){
    const characters=project.characters.filter(c=>!retired.has(c.id));
    const ids=new Set(characters.map(c=>c.id));
    const result={...project,characters};
    if(project.defaultFighters){
        const pair=project.defaultFighters.filter(id=>ids.has(id));
        for(const id of ids)if(pair.length<2&&!pair.includes(id))pair.push(id);
        result.defaultFighters=pair;
    }
    if(project.teamMode){
        const rosters=project.teamMode.rosters.map((team,i)=>{
            const current=team.filter(id=>ids.has(id));
            return current.length?current:[result.defaultFighters[i]];
        });
        result.teamMode={...project.teamMode,rosters};
    }
    return result;
}
