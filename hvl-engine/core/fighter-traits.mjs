// Stock roster passives. All state lives on the active fighter, never on
// shared moves or clips. Tagging out resets temporary powers like flight.
const VEIL=40,HEAT=3,OVERHEAT=180,MOMENTUM=3;
export const TRAIT_TIPS={
    guy:'Decoy · Smoke Veil leaves a copy that absorbs a shot. After recovery, tap Signature again to return to it. You are vulnerable for 5 frames.',
    'pulseforge-reactor':'Heat · Land three melee hits to charge your next Reactor Burst for 35% more damage.',
    'vera-strike':'Flow · Each clean hit adds 2% movement speed and 3% strike damage, up to three stacks. At full Flow, cancel a grounded hit into Petal Step. Taking a hit clears Flow.',
    astrid:'Flight · Use Ascension and steer with the directions. Each aerial melee hit restores up to 20 frames of flight.',
    'synth-dual-saber':'Stance · Force Saber Dash switches between Swift for movement and Power for 12% more strike damage.',
    'arcane-katana-mage':'Corruption · Projectile hits build extra meter. Use Alter Awakening to switch to Crimson moves.',
    overload:'Overheat · Redline Break and Meltdown boost movement by 32% for 3 seconds. Your strikes deal 12% more damage, but enemy strikes deal 15% more to you.',
    'lion-blade':'Crest · Catch the claymore to earn a crest. Spend it to absorb one ordinary strike during Shoulder Barge startup or break guard with Siege Heel.',
};
// Full-meter finishers use the fighter's own strike windows and art.
export const FINISHERS={
    guy:{move:'twin-cut',name:'Ghost Cross',color:'#a0ffdd',power:1.85},
    'pulseforge-reactor':{move:'piston-cycle',name:'Fusion Drive',color:'#ff9a40',power:1.9},
    'vera-strike':{move:'orchid-chain',name:'Orchid Storm',color:'#ff88df',power:2},
    astrid:{move:'halo-lift',name:'Heavenward',color:'#fff5aa',power:2.05},
    'synth-dual-saber':{move:'servo-riser',name:'Overclock',color:'#62ecff',power:2.1},
    'arcane-katana-mage':{move:'palm-break',name:'Void Seal',color:'#c293ff',power:1.9},
    overload:{move:'split-flare',name:'Meltdown',color:'#ff4634',power:1.8},
    'lion-blade':{move:'crown-break',name:'Royal Siege',color:'#ffcf56',power:1.65},
};
export function readyFinisher(a,tick){
    const finisher=a.spec.abilityVersion&&FINISHERS[a.spec.id];
    if(finisher&&a.meter>=100&&a.spec.moves[finisher.move]&&(a.moveReady?.[finisher.move]??0)<=tick)return finisher;
}

export function finishTrait(a,tick){
    switch(a.spec.id){
    case 'guy':a.smokeClone={x:a.x,y:a.y,facing:a.facing,until:tick+VEIL};break;
    case 'pulseforge-reactor':a.heat=HEAT;break;
    case 'vera-strike':a.flowHits=MOMENTUM;a.flowUntil=tick+120;break;
    case 'astrid':a.flightUntil=tick+105;a.y=-1;a.vy=-10;break;
    case 'synth-dual-saber':a.powerStance=true;break;
    case 'arcane-katana-mage':a.meter=Math.min(a.spec.meter,a.meter+35);break;
    case 'overload':a.hotUntil=tick+OVERHEAT;break;
    case 'lion-blade':a.crest=true;break;
    }
}
export function traitReadout(a,tick){
    if(!a.spec.abilityVersion)return null;
    const gauge=(label,value,max,active=value>=max)=>({label,value:Math.max(0,Math.min(value,max)),max,active});
    switch(a.spec.id){
    case 'guy':return gauge('DECOY',(a.smokeClone?.until??0)-tick,VEIL,a.smokeClone?.until>tick);
    case 'pulseforge-reactor':return gauge('HEAT',a.heat??0,HEAT);
    case 'vera-strike':return gauge('FLOW',a.flowUntil>tick?a.flowHits:0,MOMENTUM);
    case 'astrid':return gauge('FLIGHT',(a.flightUntil??0)-tick,a.spec.moves.ascension?.flightDuration??105,a.flightUntil>tick);
    case 'synth-dual-saber':return gauge(a.powerStance?'POWER':'SWIFT',a.powerStance?1:0,1);
    case 'arcane-katana-mage':return a.formUntil?
        gauge('CRIMSON',a.formUntil-tick,a.baseSpec?.alterForm?.duration??600,true):
        gauge('CORRUPTION',a.meter,a.spec.moves['alter-awakening']?.cost||100);
    case 'overload':return gauge('OVERHEAT',(a.hotUntil??0)-tick,OVERHEAT,a.hotUntil>tick);
    case 'lion-blade':return gauge('CREST',a.crest?1:0,1);
    default:return null;
    }
}

export function startTrait(a,id,tick){
    if(!a.spec.abilityVersion)return;
    switch(a.spec.id){
    case 'guy':
        if(id==='smoke-veil')a.smokeClone={x:a.x,y:a.y,facing:a.facing,until:tick+VEIL};
        break;
    case 'synth-dual-saber':
        if(id==='force-dash')a.powerStance=!a.powerStance;
        break;
    case 'overload':
        if(id==='redline')a.hotUntil=tick+OVERHEAT;
        break;
    case 'vera-strike':
        if(id==='petal-step')a.flowHits=0;
        break;
    }
}

export function flowCancel(a,id,tick){
    return id==='petal-step'&&a.flowHits>=MOMENTUM&&a.flowUntil>tick&&
        a.attackOutcome==='hit'&&a.state!=='petal-step'&&a.y===0;
}

const flow=(a,tick)=>a.flowUntil>tick?a.flowHits:0;
export function strikePower(a,b,m,contact,tick){
    if(contact?.source!=='fighter'||m.level==='throw'||m.projectile||m.effect?.kind==='beam')return 1;
    const offense=a.powerStance||a.hotUntil>tick?1.12:1+.03*flow(a,tick);
    return offense*(b.hotUntil>tick?1.15:1);
}

export function stride(a,tick){
    if(a.hotUntil>tick)return 1.32;
    if(a.spec.id==='synth-dual-saber'&&a.spec.abilityVersion)return a.powerStance ? .94 : 1.1;
    return 1+.02*flow(a,tick);
}

// Spend heat only at release. A charged shot keeps its own damage if the
// owner builds more heat or tags out before impact.
export function launchTrait(a,projectile){
    if(a.heat>=HEAT&&projectile.moveId==='special'){
        a.heat=0;
        projectile.move={...projectile.move,damage:Math.round(projectile.move.damage*1.35)};
    }
}

export function absorbBarge(b,m){
    if(!b.crest||b.state!=='shoulder-barge'||b.age>=b.spec.moves[b.state].startup||
        m.level==='throw'||m.level==='low'||m.knockdown||m.launch)return false;
    b.crest=false;
    return true;
}

export function traitContact(a,b,m,contact,tick){
    if(b.flowHits)b.flowHits=0;
    if(!a.spec.abilityVersion||m.level==='throw'||contact?.source==='assist')return;
    switch(a.spec.id){
    case 'pulseforge-reactor':
        if(!m.projectile&&m.effect?.kind!=='beam')a.heat=Math.min(HEAT,(a.heat??0)+1);
        break;
    case 'vera-strike':
        a.flowHits=Math.min(MOMENTUM,(a.flowUntil>tick?a.flowHits:0)+1);
        a.flowUntil=tick+75;
        break;
    case 'astrid':
        if(a.flightUntil>tick&&a.y<0&&!m.projectile)
            a.flightUntil=Math.min(tick+(a.spec.moves.ascension?.flightDuration??105),a.flightUntil+20);
        break;
    case 'arcane-katana-mage':
        if(!a.formUntil&&m.projectile)a.meter=Math.min(a.spec.meter,a.meter+8);
        break;
    }
}
