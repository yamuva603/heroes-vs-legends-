// Keep tournament decisions separate from the simulation and match tapes.
export const stories={
    guy:['A stolen bolt bears the seal of the tower. Guy follows the thief through the station.','The last guard falls. Guy returns the bolt and disappears before dawn.'],
    'pulseforge-reactor':['A failing grid needs a living power source. Pulseforge races to the summit.','Light returns to the city. For once the reactor runs quiet.'],
    astrid:['The wings of a fallen guardian call Astrid down to the arena.','Astrid carries the lost feathers home, one for each name she remembers.'],
    'vera-strike':['Vera bets her gym on a single night in the tower.','The gym opens at sunrise. The new sign reads First lesson free.'],
    'synth-dual-saber':['Ronin-7 has one order left. Find the engineer who built his blades.','He cuts the command wire and chooses his first destination.'],
    'arcane-katana-mage':['A crimson reflection challenges B from the summit mirror.','B sheaths the blade. For the first time both reflections follow.'],
    overload:['Overload must vent the heat in his blade before it consumes the city.','The blade finally cools in the rain. A red line still glows along its edge.'],
    'lion-blade':['The usurper has challenged the Lion to reclaim the crown alone.','He leaves the crown where it fell and walks back to his soldiers.']
};

export function circuit(kind,player,roster){
    const rivals=roster.filter(id=>id!==player);
    if(kind==='boss')rivals.unshift(player==='lion-blade'?'overload':'lion-blade');
    let bracket=[player,...rivals],wins=0,remaining=1;
    return {
        get wins(){return wins;},
        get remaining(){return remaining;},
        get rival(){return kind==='tournament'?bracket[1]:rivals[wins%rivals.length];},
        get label(){return kind==='boss'?'Crown duel':kind==='survival'?'Survival · '+(wins+1):
            bracket.length===2?'Final':bracket.length===4?'Semifinal':'Quarterfinal';},
        get level(){return kind==='boss'?'nightmare':kind==='survival'?['normal','hard','expert','nightmare'][Math.min(3,Math.floor(wins/3))]:['normal','hard','expert'][wins];},
        get draw(){return kind==='tournament'?bracket:[];},
        result(winner,life,random=Math.random){
            if(winner!==0)return 'out';
            wins++;
            if(kind==='boss')return 'won';
            if(kind==='survival'){remaining=Math.min(1,life+.12);return 'next';}
            const next=[player];
            for(let i=2;i<bracket.length;i+=2)next.push(bracket[i+1]&&random()<.5?bracket[i+1]:bracket[i]);
            bracket=next;
            return bracket.length===1?'won':'next';
        }
    };
}

export function challenge(recipes){
    let at=0,step=0;
    return {
        get recipe(){return recipes[at];},
        get label(){return at===recipes.length?'All routes cleared':(at+1)+' / '+recipes.length+' · '+recipes[at].name+'    '+recipes[at].steps.map((s,i)=>(i===step?'▸':'')+s.keys).join(' → ');},
        observe(e){
            if(!recipes[at]||e.side!==0)return;
            const steps=recipes[at].steps;
            if(e.kind==='action'&&(steps[step].jump||steps[step].utility)&&steps[step].move===e.move)step++;
            else if(e.outcome==='hit'){
                if(e.combo===1)step=0;
                if(e.move===steps[step].move)step++;
                else if(e.move!==steps[step-1]?.move)step=0;
            }else if(e.outcome==='blocked')step=0;
            if(step===steps.length){at++;step=0;return true;}
        }
    };
}
