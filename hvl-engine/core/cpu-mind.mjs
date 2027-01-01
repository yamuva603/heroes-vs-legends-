// What the CPU knows about its opponent, and who it is. It only counts what
// anyone could see on screen (moves that started, guards, wake-ups), never
// the buttons being held. Everything is plain data on the match state, so
// replays play the same. Used with the arcade rules only.
import {onGround} from './movement.mjs';

// Levels differ mostly by the decisions they make: `adapt` is how strongly a
// level acts on habits, `height` how well it tells lows from overheads without
// having seen a habit, `drop` how often it fumbles the next hit of a combo.
export const THINK={
    easy:{react:[12,15],guard:.32,height:.5,adapt:0,punish:.12,tech:.15,antiAir:.2,mix:0,maxCombo:3,drop:.25,pressure:.6,'dash-in':.6},
    normal:{react:[7,9],guard:.8,height:.68,adapt:.4,punish:.5,tech:.35,antiAir:.45,mix:.5,drop:.07},
    hard:{react:[5,7],guard:.92,height:.8,adapt:.75,punish:.8,tech:.55,antiAir:.7,mix:.8,drop:.04},
    expert:{react:[4,5],guard:.97,height:.87,adapt:.9,punish:.92,tech:.68,antiAir:.84,mix:.95,drop:.015,approach:.85,hold:1.5,pressure:1.2},
    nightmare:{react:[3,4],guard:1,height:.93,adapt:1,punish:1,tech:.8,antiAir:.94,mix:1,drop:0,approach:.85,hold:1.8,pressure:1.6,bait:1.6},
};

// Who each fighter is when nobody holds the controller. aggro and zone set
// the pace; the rest multiply how often a plan or an attack is picked.
const PLAIN={title:'All-rounder',aggro:.5,zone:.3};
export const PERSONAS={
    guy:{title:'Trickster',aggro:.5,zone:.25,bait:1.8,hop:1.8,overhead:1.6,throw:1.3,space:1.2},
    'pulseforge-reactor':{title:'Power Brawler',aggro:.58,zone:.36,pressure:1.35,heavy:1.45,'jump-in':.5,hop:.4,throw:1.15},
    'vera-strike':{title:'Rushdown',aggro:.78,zone:.08,'dash-in':1.7,pressure:1.4,hold:.6,space:.5,hop:1.4,rush:1.8},
    astrid:{title:'Skirmisher',aggro:.46,zone:.6,'jump-in':1.35,poke:1.4,space:1.1,hop:1.2,throw:.8},
    'synth-dual-saber':{title:'Blade Dancer',aggro:.61,zone:.2,bait:1.55,poke:1.4,pressure:1.45,'dash-in':1.35,'jump-in':.6,throw:.8},
    'arcane-katana-mage':{title:'Stalker',aggro:.44,zone:.7,space:.8,bait:1.2,'jump-in':.7,poke:1.3},
    overload:{title:'Berserker',aggro:.74,zone:.22,pressure:1.3,hold:.45,bait:.4,'jump-in':1.4,heavy:1.8,rush:1.5},
    'lion-blade':{title:'Vanguard',aggro:.62,zone:.15,approach:1.4,poke:1.4,'jump-in':.6,hop:.5,heavy:1.6,throw:1.5},
};
export const personaOf=id=>PERSONAS[id]??PLAIN;

// The same fighter plays differently as its own power builds up.
export function moodOf(actor,tick){
    const persona=personaOf(actor.spec.id);
    let {aggro,zone}=persona;
    switch(actor.spec.id){
        case 'vera-strike':if(actor.flowUntil>tick)aggro+=.04*(actor.flowHits??0);break;
        case 'overload':if(actor.hotUntil>tick)aggro+=.18;aggro+=.15*(1-actor.life/actor.spec.life);break;
        case 'arcane-katana-mage':if(actor.formUntil>tick){aggro+=.35;zone-=.35;}break;
        case 'synth-dual-saber':if(actor.powerStance)aggro+=.14;break;
        case 'pulseforge-reactor':if(actor.heat>=3)zone+=.44;break;
        case 'lion-blade':if(actor.crest)aggro+=.12;break;
    }
    return {...persona,aggro,zone};
}

const RISING=['rise','recovery-roll'],GUARD=/^block/;
const push=(list,item,limit)=>{list.push(item);if(list.length>limit)list.shift();};
const fresh=()=>({acts:[],guard:[],wake:[],after:[]});

export function actKind(foe){
    const move=foe.spec.moves[foe.state];
    if(!move)return null;
    if(move.noContact)return null;
    if(move.level==='throw')return 'throw';
    if(move.projectile||move.effect?.kind==='beam')return 'shot';
    if(!onGround(foe))return 'air';
    return ['high','overhead'].includes(move.level)?'overhead':move.level==='low'?'low':'mid';
}
function actOf(foe,before){
    if(foe.spec.moves[foe.state])return actKind(foe);
    if(foe.state==='jump'&&before.ground&&foe.vy<0)return 'jump';
    if(foe.state==='dash')return 'dash';
    return null;
}

// Once a tick: note what the other side visibly did.
export function watch(state,side,me,foe){
    const minds=state.minds??=[null,null],mind=minds[side]??=fresh();
    if(mind.tick===state.tick||state.freeze)return mind;
    mind.tick=state.tick;
    const before=mind.last,id=foe.spec.id;
    mind.last={id,state:foe.state,age:foe.age,ground:onGround(foe)};
    if(!before||before.id!==id){delete mind.answer;return mind;}
    if(before.state!==foe.state||foe.age<before.age){
        if(RISING.includes(before.state)&&!RISING.includes(foe.state))mind.answer={list:'wake',until:state.tick+16};
        else if(GUARD.test(before.state)&&!foe.stun)mind.answer={list:'after',until:state.tick+14};
        if(GUARD.test(foe.state))push(mind.guard,foe.state==='block-low'?'low':'high',12);
        else if(foe.state==='hit'&&!GUARD.test(before.state)&&before.state!=='hit'&&before.state!=='knockdown')push(mind.guard,'open',12);
        const act=actOf(foe,before);
        if(act){
            // Follow-ups of a combo aren't a habit, the way in is.
            if(!me.stun)push(mind.acts,act,16);
            if(mind.answer){
                push(mind[mind.answer.list],act==='jump'?'jump':act==='dash'?'move':'attack',6);
                delete mind.answer;
            }
        }
    }
    if(mind.answer&&state.tick>mind.answer.until){
        push(mind[mind.answer.list],'wait',6);
        delete mind.answer;
    }
    return mind;
}

// Keep score of its own ideas too: what life each plan or opening won or cost
// by the time the next one starts. What works is tried more, what gets
// punished less.
export function tryIdea(mind,slot,idea,me,foe){
    const trials=mind.trials??={},worth=mind.worth??={},last=trials[slot];
    if(last&&last.me===me.spec.id&&last.foe===foe.spec.id){
        const swing=(last.theirs-foe.life)/foe.spec.life-(last.mine-me.life)/me.spec.life;
        if(swing){
            const key=slot+':'+last.idea,value=Math.max(-1,Math.min(1,swing*6));
            worth[key]=Math.round(((worth[key]??0)*.7+value*.3)*1000)/1000;
        }
    }
    trials[slot]={idea,me:me.spec.id,foe:foe.spec.id,mine:me.life,theirs:foe.life};
}
export const worthOf=(mind,slot,idea,skill)=>Math.max(.35,Math.min(2.2,1+(mind.worth?.[slot+':'+idea]??0)*skill.adapt*2));

const rate=(list,...kinds)=>list.filter(item=>kinds.includes(item)).length/Math.max(1,list.length);
// 0: no sign of it. 1: they do it all the time. Needs a few looks first.
export function habit(mind,kind){
    if(!mind)return 0;
    const {acts,guard,wake,after}=mind,scale=(value,from,to)=>Math.min(1,Math.max(0,(value-from)/(to-from)));
    switch(kind){
        case 'block':return guard.length<4?0:scale(rate(guard,'low','high'),.3,.85);
        // -1 always stands, 1 always crouches.
        case 'crouch':{const held=guard.filter(item=>item!=='open');return held.length<3?0:rate(held,'low')*2-1;}
        case 'wake-attack':return wake.length<2?0:scale(rate(wake,'attack'),.25,.8);
        case 'wake-wait':return wake.length<2?0:scale(rate(wake,'wait'),.3,.9);
        case 'mash':return after.length<3?0:scale(rate(after,'attack'),.25,.8);
        default:return acts.length<5?0:scale(rate(acts,kind),.14,.42);
    }
}

// Lows against overheads, from what they have shown so far (0..1).
function heightOdds(mind,low){
    const lows=mind.acts.filter(act=>act==='low').length,highs=mind.acts.filter(act=>act==='overhead').length;
    return lows+highs<3?.5:(low?lows:highs)/(lows+highs);
}
// The chance to guard a visible low or overhead at the right height.
export function heightChance(mind,skill,move,low){
    const odds=heightOdds(mind,low),slow=move.startup-skill.react[0]>=6;
    const chance=skill.height+(odds-.5)*skill.adapt*.7;
    return Math.min(.98,Math.max(.1,slow?chance+(1-chance)*skill.height:chance));
}
// Which way to guard before anything has been shown.
export const guardsLow=(mind,skill)=>!(skill.adapt&&heightOdds(mind,true)<.35);

// How habits, personality and the clock change the weight of a plan.
export function planWeight(kind,persona,mind,skill,foe){
    const know=name=>habit(mind,name)*skill.adapt;
    let weight=(persona[kind]??1)*worthOf(mind,'plan',kind,skill);
    const jump=know('jump'),shot=know('shot'),block=know('block'),grab=know('throw'),rush=know('dash');
    const blocking=GUARD.test(foe.state);
    switch(kind){
        case 'approach':weight*=(1-jump*.4)*(1+shot*.7);break;
        case 'dash-in':weight*=(1+shot*.8+block*.5)*(1-jump*.4);break;
        case 'jump-in':weight*=(1+shot*1.4+block*.4+grab*.6)*(1-jump*.3);break;
        case 'hold':weight*=(1+jump*.9+rush*.9)*(1-block*.6)*(1-shot*.5)*(1-grab*.5);
            if(blocking)weight*=1+know('mash')*3;break;
        case 'space':weight*=(1+grab*1.1+jump*.3)*(1-shot*.4);break;
        case 'bait':weight*=1+know('mash')+know('low')*.8+know('mid')*.6;break;
        case 'zone':weight*=(1+block*.3)*(1-shot*.4)*(1-jump*.5);break;
        case 'pressure':weight*=1+block*.6;
            if(blocking)weight*=1-know('mash')*.5;break;
    }
    return weight;
}

// How to open them up from close range.
export function attackWeights(persona,mind,skill,{distance,overhead,hop}){
    const know=name=>habit(mind,name)*skill.adapt,block=know('block'),crouch=habit(mind,'crouch')*skill.adapt;
    const grab=know('throw'),mix=skill.mix,taste=name=>persona[name]??1;
    const weights={
        jab:1.2+know('mash')*.8,
        low:(1.1+grab)*(1+block*Math.max(0,-crouch)*2.5)*(1-Math.max(0,crouch)*.4*block),
        medium:.4+.6*mix,
        heavy:.45*taste('heavy')*(1-block*.4),
        throw:distance<69?.5*taste('throw')*(1+block*3):0,
        overhead:overhead?.4*mix*taste('overhead')*(1+block*Math.max(0,crouch)*4):0,
        hop:hop?.22*mix*taste('hop')*(1+block*Math.max(0,crouch)*2+grab*1.5):0,
    };
    for(const idea of Object.keys(weights))weights[idea]*=worthOf(mind,'open',idea,skill);
    return weights;
}

// Super jumps are rare and always for something: out of a corner, up after
// somebody who was knocked into the air, or over a player who keeps shooting.
export const SOAR_REST=480;
export function soarReason(mind,skill,persona,{tick,side,room,distance,foe,roll}){
    if(tick<240||tick-(mind.soarAt??-SOAR_REST)<SOAR_REST)return null;
    if(foe.stun>8&&foe.y<-70&&foe.vy<4&&!foe.throwMotion&&distance<150)
        return roll({tick:tick-foe.age},side,151)<.12+.6*skill.adapt?'chase':null;
    // One thought every 24 ticks, not one every tick.
    if(foe.stun||foe.y<0||tick%24!==side*11)return null;
    if(room<95&&distance<180)return roll({tick},side,153)<.4+.35*skill.adapt?'escape':null;
    if(distance>170&&distance<440)
        return roll({tick},side,157)<(.13+.2*habit(mind,'shot')*skill.adapt)*(persona['jump-in']??1)?'cross':null;
    return null;
}

// What to do as they get up.
export function wakeWeights(persona,mind,skill,{overhead}){
    const know=name=>habit(mind,name)*skill.adapt,attack=know('wake-attack'),wait=know('wake-wait');
    const crouch=Math.max(0,habit(mind,'crouch'))*skill.adapt;
    return {
        press:(.6+persona.aggro)*(1-attack*.75),
        guard:(.75-persona.aggro*.5)*(1+attack*5)*(1-wait*.7),
        throw:.35*(persona.throw??1)*(1+wait*3)*(1-attack*.6),
        overhead:overhead?.25*skill.mix*(persona.overhead??1)*(1+wait*crouch*4)*(1-attack*.6):0,
        space:persona.zone*.8,
    };
}

export function pickWeighted(weights,roll){
    const entries=Object.entries(weights).filter(([,weight])=>weight>0);
    let at=roll*entries.reduce((sum,[,weight])=>sum+weight,0);
    return (entries.find(([,weight])=>(at-=weight)<0)??entries.at(-1))?.[0];
}

// The next round starts with what was learned, not with where everyone stood.
export function carryMinds(minds){
    return minds?.map(mind=>mind&&structuredClone({acts:mind.acts,guard:mind.guard,wake:mind.wake,after:mind.after,worth:mind.worth??{}}));
}

// The habit that stood out most, for the results screen.
const NOTES={
    jump:'You jump in a lot. Mix in walking and dashing.',
    shot:'You lean on projectiles. Move in behind one.',
    throw:'You throw a lot. Try an overhead or a low instead.',
    dash:'You dash in a lot. Stop short sometimes.',
    low:'You start low most of the time. Add an overhead.',
    overhead:'You like overheads. Add a low.',
    'wake-attack':'You attack as you get up. Try blocking first.',
    mash:'You attack right after blocking. Wait a beat sometimes.',
    block:'You block a lot, so expect throws. Punch as they reach you.',
};
export function cpuNote(mind){
    let best=null;
    for(const kind of Object.keys(NOTES)){
        const value=habit(mind,kind);
        if(value>=.45&&(!best||value>best.value))best={kind,value};
    }
    return best&&NOTES[best.kind];
}
