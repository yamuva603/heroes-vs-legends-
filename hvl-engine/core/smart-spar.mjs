import {onGround} from './movement.mjs';
import {readyFinisher} from './fighter-traits.mjs';
import {comboRecipes} from '../combo-recipes.mjs';
import {THINK,attackWeights,guardsLow,habit,heightChance,moodOf,pickWeighted,planWeight,wakeWeights,watch,worthOf,actKind,tryIdea,soarReason} from './cpu-mind.mjs';
import {FALL,SOAR,airGravity} from './arcade-rules.mjs';
import {isShaken,breathOf,easeOf} from './pacing.mjs';
import {beginRoute,observeRoute,routeBonus} from './route-memory.mjs';

// Route-following CPU combos. When a CPU's opening hit lands, it picks one of
// the verified combo recipes that continues from that move and follows it
// step by step, avoiding the routes it used most recently. Choices depend only
// on match state, so replays stay deterministic. Fighters fall back to the
// hand-tuned follow-ups below when no recipe fits.
const ROUTE_MEMORY=4;
// Above this nothing thrown from the floor reaches, and nothing up there reaches down.
const HIGH=190;
// CPU difficulty. Normal is the reference behaviour; Easy reacts late, misses
// guards, rarely punishes and drops combos early; Hard reacts fast, punishes
// almost every whiff, holds its ground and favours the longest routes.
export const CPU_LEVELS={
    expert:{react:[2,3],guard:1,punish:.94,maxCombo:0,routeLength:2,hold:1.2,approach:1.1,poke:1.3,space:1.1},
    nightmare:{react:[1,2],guard:1,punish:1,maxCombo:0,routeLength:2.5,hold:1,approach:1.25,poke:1.5,space:1.1},
    easy:{react:[10,13],guard:.45,punish:.1,maxCombo:3,routeLength:.2,hold:.45,approach:1.5,poke:.6,space:.6},
    normal:{react:[4,6],guard:1,punish:.4,maxCombo:0,routeLength:.6,hold:1,approach:1,poke:1,space:1},
    hard:{react:[3,4],guard:1,punish:.9,maxCombo:0,routeLength:1.6,hold:1.35,approach:.85,poke:1.4,space:1.1},
};
export const cpuProfile=level=>CPU_LEVELS[level]??CPU_LEVELS.normal;
const nameHash=name=>[...name].reduce((hash,char)=>(hash*31+char.charCodeAt(0))>>>0,7);
// Evaluate a route from the confirmed hit, including moves other than the signature.
// Treat future meter gain conservatively. Don't plan to spend a cooldown twice.
function assessRoute(actor,target,state,recipe,at,level,rules){
    const hits=recipe.steps.slice(at+1).filter(step=>!step.jump);
    const current=actor.spec.moves[actor.state],spent=new Set();
    let meter=Math.min(actor.spec.meter,actor.meter+(current?.meterGain??12)),life=target.life;
    let index=actor.combo??1;
    for(const step of hits){
        const move=actor.spec.moves[step.move];
        if(!move||spent.has(step.move)||(actor.moveReady?.[step.move]??0)>state.tick||
            move.alterOnly&&!(actor.formUntil>state.tick)||move.transform&&actor.formUntil>state.tick||
            (move.cost??0)>meter)return null;
        if(move.cooldown)spent.add(step.move);
        meter-=move.cost??0;
        if(step.utility)continue;
        for(let j=0;j<(step.hits??1);j++){
            const ratio=life/target.spec.life,guts=rules.guts;
            const scale=guts&&ratio<guts.below?guts.floor+(1-guts.floor)*ratio/guts.below:1;
            const decay=Math.max(rules.minimumComboScale??.45,1-index++*(rules.comboDecay??.12));
            life-=Math.max(1,Math.round(move.damage*(rules.damageMultiplier??1)*scale*decay));
            meter=Math.min(actor.spec.meter,meter+(move.meterGain??12));
        }
    }
    const end=actor.spec.moves[hits.at(-1)?.move];
    // Prefer a knockdown against a healthy opponent and a quick guaranteed
    // finish against low life. Don't spend a super if a jab should do it.
    let bonus=end?.knockdown?1:0;
    if(cpuProfile(level).punish>=.9&&life<=0)
        bonus+=10-hits.length-(recipe.meter?2:0);
    if(end?.meterGain>12&&actor.meter<50)bonus+=2;
    if(end?.passThrough){
        // Side switches are most useful in the corner and at point-blank range.
        const gap=Math.abs(actor.x-target.x);
        const corner=Math.min(actor.x,state.stage.width-actor.x)<145;
        if(gap>105)bonus-=3;
        else if(hits.at(-1).move==='force-dash'){
            bonus+=corner?5:gap<=80?2:0;
            // A close switch into Power also sets up the next strike.
            if(!actor.powerStance)bonus+=3;
        }
    }
    return bonus;
}
export function chooseCpuRoute(actor,target,state,level='normal',rules={}){
    if(!onGround(target)||!onGround(actor)&&!(rules.arcadeImpact&&actor.state.startsWith('air-')))return null;
    const mind=rules.arcadeImpact&&level!=='easy'?state.minds?.[state.fighters.indexOf(actor)]:null;
    const distance=Math.abs(actor.x-target.x),recent=actor.cpuRoutes??[];
    let best=null;
    for(const recipe of comboRecipes){
        if(recipe.fighter!==actor.spec.id)continue;
        // Routes may contain utility steps (Ascension, Smoke Veil); the CPU
        // just never starts a route from one.
        const at=recipe.steps.findIndex(step=>!step.jump&&!step.utility&&step.move===actor.state);
        if(at<0||at>=recipe.steps.length-1)continue;
        if(distance>(at===0?recipe.gap+28:150))continue;
        const bonus=assessRoute(actor,target,state,recipe,at,level,rules);
        if(bonus===null)continue;
        const used=recent.lastIndexOf(recipe.name);
        // A follow jump isn't an extra strike. Counting it as one crowds
        // out grounded strings even when both lead to the same hit count.
        const attacks=recipe.steps.slice(at).filter(step=>!step.jump&&!step.utility);
        let score=10+attacks.length*cpuProfile(level).routeLength;
        // A short route that finishes on a signature special can ask for a nudge so
        // longer routes do not always crowd it out.
        score+=(recipe.cpuBias??0)+bonus+routeBonus(mind,actor,target,recipe,at,level);
        if(used>=0)score-=8-(recent.length-1-used)*1.5;
        if(target.life<=160&&recipe.steps.at(-1).move!=='jump')score+=2;
        if(recipe.meter&&actor.meter>=80)score+=2;
        score+=((state.tick*7+nameHash(recipe.name))%9)/3;
        if(!best||score>best.score)best={name:recipe.name,recipe,at,score};
    }
    if(!best)return null;
    actor.cpuRoutes=[...recent,best.name].slice(-ROUTE_MEMORY);
    if(mind)beginRoute(mind,actor,target,best.recipe,best.at,state.tick);
    return {name:best.name,at:best.at};
}

function routeInput(dummy,press,toward,away,state){
    const recipe=comboRecipes.find(r=>r.fighter===dummy.spec.id&&r.name===dummy.cpuRoute.name);
    if(!recipe){delete dummy.cpuRoute;return null;}
    // A follow-jump can be visible for a tick or already have led into an air move.
    const reached=recipe.steps.findIndex((step,i)=>i>dummy.cpuRoute.at&&i<=dummy.cpuRoute.at+2&&step.move===dummy.state);
    if(reached>=0)dummy.cpuRoute.at=reached;
    if(recipe.steps[dummy.cpuRoute.at].move!==dummy.state){delete dummy.cpuRoute;return null;}
    const next=recipe.steps[dummy.cpuRoute.at+1];
    if(!next){delete dummy.cpuRoute;return null;}
    if(next.wait&&dummy.age<next.wait)return {};
    const move=dummy.spec.moves[next.move];
    if(!next.jump&&(!move||(dummy.moveReady?.[next.move]??0)>state.tick||dummy.meter<(move.cost??0))){
        delete dummy.cpuRoute;
        return null;
    }
    if(next.jump)return press('jump',{up:true});
    if(next.move===dummy.spec.signature)return press('signature');
    if(next.move==='special')return press('special');
    const held={down:!!next.down,...(next.direction==='toward'?toward:next.direction==='away'?away:{})};
    return press(next.button,held);
}
export function chooseCpuCombo(actor,target,move,state){
    const distance=Math.abs(actor.x-target.x);
    const cancels=action=>move.cancelRules?.some(rule=>rule.to===action&&rule.on==='hit');
    if(!onGround(actor)||!onGround(target)||!['guy','pulseforge-reactor','astrid'].includes(actor.spec.id))return 0;
    const routes=[];
    const push=(style,score)=>routes.push({style,score:score-(actor.lastCpuFinish===style?4:0)});
    const grounded=actor.state.startsWith('crouch-');
    const signature=actor.spec.signature,ability=actor.spec.moves[signature];
    const canSpend=ability&&actor.meter+(move.meterGain??12)>=(ability.cost??0)&&
        (actor.moveReady?.[signature]??0)<=state.tick;
    if(cancels('hp')&&distance<=108)push(0,distance>89?4:5);
    if(actor.spec.id==='guy'){
        if((cancels('lk')&&actor.state==='lp'&&distance<=86||cancels('advancing-cut')&&distance<=132||
            cancels('special')&&distance>=80))push(1,target.life<130?9:5);
        if(grounded&&distance<=105&&(cancels('hk')||canSpend&&cancels('retreating-cut')))
            push(2,actor.x<125||actor.x>state.stage.width-125?8:5);
    }else if(actor.spec.id==='astrid'){
        if(cancels('hk')&&distance<=125)push(1,target.life<130?8:5);
        if(grounded&&distance<=100&&cancels('hp'))push(2,actor.x<125||actor.x>state.stage.width-125?8:5);
    }else{
        if((cancels('hp')||cancels('hk'))&&distance<=119)push(1,5);
        if(canSpend&&(cancels('hp')||cancels(signature))&&distance<=135)
            push(2,target.life<=150?12:actor.meter>=80?7:4);
    }
    return routes.sort((a,b)=>b.score-a.score)[0]?.style??0;
}

// CPU fighters send player inputs through the same command and collision system.
export function smartSparInput(dummy,opponent,state,side=1,careful=false,situational=false,lively=false,level='normal',arcade=false){
    const mind=arcade?watch(state,side,dummy,opponent):null;
    if(mind)observeRoute(mind,dummy,opponent,state,side);
    const skill=mind?{...cpuProfile(level),...THINK[level]??THINK.normal}:cpuProfile(level);
    const persona=mind&&moodOf(dummy,state.tick);
    const distance=Math.abs(dummy.x-opponent.x);
    const toward=opponent.x>=dummy.x?{right:true}:{left:true};
    const away=toward.right?{left:true}:{right:true};
    const guy=dummy.spec.id==='guy';
    const pulse=dummy.spec.id==='pulseforge-reactor';
    const astrid=dummy.spec.id==='astrid';
    const lion=dummy.spec.id==='lion-blade'&&dummy.spec.moves['sky-hunt'];
    const synth=dummy.spec.id==='synth-dual-saber';
    const vera=(dummy.spec.id==='vera-strike'||synth)&&dummy.spec.cpuAbilityRoutes;
    const dive=dummy.spec.cpuDiveMove??'violet-dive';
    const own=dummy.spec.moves[dummy.state],threat=opponent.spec.moves[opponent.state];
    const signature=dummy.spec.signature,ability=dummy.spec.moves[signature];
    const signatureReady=ability&&dummy.meter>=(ability.cost??0)&&(dummy.moveReady?.[signature]??0)<=state.tick;
    const phase=(state.tick+side*29)%89;
    const press=(button,held={})=>({...held,press:[button]});
    // One roll per visible move of theirs (or of ours), however long it runs.
    const seen={tick:state.tick-opponent.age},mine={tick:state.tick-dummy.age};
    const blockThreat=()=>{
        const air=!onGround(opponent),low=threat.level==='low'&&!air;
        const high=air||['high','overhead'].includes(threat.level);
        const wrong=(low||high&&!air)&&roll(seen,side,37)>=heightChance(mind,skill,threat,low);
        return {...away,down:high===wrong};
    };
    // Head-high shots are ducked; the rest are jumped only if a jump clears them.
    const jumpable=shot=>!shot.duckable&&
        -((shot.offsetY??-55)+(shot.box?.y??0))<dummy.spec.jump**2/2/dummy.spec.gravity-12;
    const leap=()=>{dummy.cpuOver=state.tick;return press('jump',{...toward,up:true});};
    const canCancel=action=>own.cancelRules?.some(rule=>rule.to===action&&rule.on==='hit');
    if(arcade&&!state.freeze&&!dummy.throwMotion&&!dummy.hardLanding){
        if(guy&&dummy.smokeClone?.until>state.tick&&!own&&!dummy.stun&&!dummy.mobilityAction&&onGround(dummy)){
            const gap=Math.abs(dummy.smokeClone.x-opponent.x);
            const escape=threat&&opponent.age<threat.startup&&distance<95&&gap>distance+40;
            const punish=threat&&opponent.age>=threat.startup+threat.active&&
                opponent.age+10<threat.startup+threat.active+threat.recovery&&gap<80&&distance>110;
            if(escape||punish)return press('signature');
        }
        // Roll once per stun, so a missed recovery doesn't get five retries.
        if(dummy.state==='hit'&&dummy.stun===5&&!onGround(dummy)&&roll(state,side,81)<skill.punish)
            return press('jump',away);
        // Now and then, spend half a bar to get out of a long combo.
        if(dummy.state==='hit'&&dummy.age===1&&dummy.meter>=50&&opponent.combo>=4&&level!=='easy'&&
            roll(state,side,83)<skill.punish*(mind&&dummy.life<dummy.spec.life*.35?.6:.3))return press('pushblock');
        const finisher=onGround(dummy)&&onGround(opponent)&&!dummy.stun&&readyFinisher(dummy,state.tick);
        if(finisher&&opponent.state==='hit'&&opponent.stun>0&&dummy.attackOutcome==='hit'&&
            /^(crouch-)?[lmh][pk]$/.test(dummy.state)&&!dummy.pending.length){
            const move=dummy.spec.moves[finisher.move],range=move.box.x+move.box.w;
            const projected=distance+Math.max(0,opponent.vx*dummy.facing)*move.startup;
            if(projected<=range+10&&opponent.stun>move.startup&&
                (level!=='easy'||opponent.life<55)&&
                (dummy.combo>=2||opponent.life<55||skill.punish>=.9&&distance<90))
                return {press:['hp','hk']};
        }
    }
    // Only count visible starts. A rolling history forgets stale habits.
    if(!mind&&skill.punish>.9&&!state.freeze){
        const memory=dummy.scouting??={recent:[]};
        if(opponent.age===1&&(threat||opponent.state==='jump')){
            memory.recent.push(opponent.state==='jump'?'jump':threat.projectile?'shot':threat.level);
            if(memory.recent.length>8)memory.recent.shift();
        }
        if(!own&&!dummy.stun&&!dummy.throwMotion&&onGround(dummy)&&!dummy.pending.length){
            const often=kind=>memory.recent.filter(x=>x===kind).length>=3;
            if(often('shot')&&threat?.projectile&&opponent.age===skill.react[0]&&distance>145)
                return press('jump',{...toward,up:true});
            if(often('throw')&&distance<76&&opponent.state==='walk')return press('lk',{down:true});
            if(often('jump')&&opponent.vy>0&&opponent.y<-25&&distance<100&&!opponent.stun)
                return press('hp',{down:true});
            if(often('low')&&distance<95&&!threat&&phase<20)return {...away,down:true};
            if(dummy.meter>=80&&signatureReady&&distance<110&&opponent.stun>8&&onGround(opponent))return press('signature');
        }
    }
    if(mind&&dummy.throwMotion)return dummy.throwMotion.age<2&&
        roll({tick:state.tick-dummy.throwMotion.age},side,31)<skill.tech+(1-skill.tech)*skill.adapt*habit(mind,'throw')?press('throw'):{};
    if(dummy.throwMotion)return dummy.throwMotion.age<2&&phase<65?press('throw'):{};
    if(dummy.state==='knockdown'&&dummy.age===2)return press('throw',away);
    if(state.freeze)return own?{}:away;
    if(mind&&dummy.stun&&/^block/.test(dummy.state)){
        const held=threat&&threat.level!=='throw'?blockThreat():{...away,down:dummy.state==='block-low'};
        // Shove them off now and then, more often with a wall behind.
        const walled=Math.min(dummy.x,state.stage.width-dummy.x)<130;
        if(dummy.age===3&&!dummy.pushblockUsed&&roll(state,side,85)<skill.mix*(walled?.35:.1))return press('pushblock',held);
        return held;
    }
    if(dummy.stun)return away;
    // Just hit: cover up and let the moment pass before swinging back.
    if(mind&&!own&&onGround(dummy)){
        if(isShaken(dummy))dummy.cpuBreath=state.tick+dummy.shaken+breathOf(level,roll({tick:state.tick+dummy.shaken},side,109));
        if(dummy.cpuBreath>state.tick){
            if(threat?.level==='throw'&&opponent.age<threat.startup&&distance<90)return press('jump',{...away,up:true});
            // The other side is wide open: no need to wait.
            const open=!isShaken(dummy)&&threat&&opponent.attackOutcome!=='hit'&&opponent.age>=threat.startup+threat.active;
            if(!open)return !threat?{...away,down:distance<130}:roll(seen,side,113)<skill.guard?blockThreat():{};
        }
        // Their turn to recover: step back rather than crowd them.
        if(isShaken(opponent)&&!opponent.stun&&onGround(opponent)){
            const end=state.tick+opponent.shaken,extra=easeOf(level,roll({tick:end},side,127));
            if(extra!==null)dummy.cpuEase=end+extra;
        }
        if(dummy.cpuEase>state.tick&&!threat)return distance<150?away:{};
    }
    // Follow the verified first air button and delayed flight cancels. They
    // don't have an attackOutcome of their own, unlike a normal hit confirm.
    if(arcade&&dummy.cpuRoute){
        if(state.tick>dummy.comboUntil||dummy.attackOutcome==='block'||!opponent.stun){
            delete dummy.cpuRoute;
        }else if((dummy.state==='jump'||dummy.state==='ascension')&&!dummy.pending.length){
            if(skill.maxCombo&&dummy.combo>=skill.maxCombo)return {};
            const follow=routeInput(dummy,press,toward,away,state);
            if(follow)return follow;
        }
    }
    if(own){
        // Guy: slash out of Smoke Veil when it ends next to the opponent.
        if(guy&&dummy.state==='smoke-veil'&&dummy.age>=6&&distance<125&&onGround(opponent)&&phase<62&&!dummy.pending.length)
            return press('hp');
        // Blocked: pay for a dash and keep the pressure on.
        if(mind&&dummy.attackOutcome==='block'&&skill.adapt>=.7&&dummy.meter>=50&&onGround(dummy)&&onGround(opponent)&&
            !dummy.pending.length&&!own.projectile&&dummy.spec.mobility?.abilities?.dash&&roll(mine,side,47)<.14*(persona.rush??.5)){
            dummy.cpuPlan={kind:'pressure',start:state.tick-1,until:state.tick+26,gap:0,low:true,ability:false,poke:0};
            dummy.cpuPlanLife=dummy.life;
            return press('dash',toward);
        }
        if(dummy.attackOutcome!=='hit'||dummy.pending.length)return {};
        if(mind&&roll(mine,side,101)<skill.drop)return {};
        // Easy CPUs drop their combos after a few hits.
        if(skill.maxCombo&&state.tick<=dummy.comboUntil&&dummy.combo>=skill.maxCombo)return {};
        if(own.finishLast&&dummy.age<own.windows.at(-1)[0])return {};
        if(dummy.cpuRoute){
            const routed=routeInput(dummy,press,toward,away,state);
            if(routed)return routed;
        }
        if(own.followJump)return press('jump',{up:true});
        if(arcade&&skill.punish>=.9&&onGround(opponent)&&distance<96&&
            /^(crouch-)?m[pk]$/.test(dummy.state)&&dummy.spec.moves['crouch-hp']?.followJump)
            return press('hp',{down:true});
        if(arcade&&skill.punish>=.9&&dummy.state==='air-lp'&&canCancel('mp')&&
            !onGround(opponent)&&distance<87&&Math.abs(opponent.y-dummy.y)<40)return press('mp');
        if(arcade&&['air-mp','air-mk'].includes(dummy.state))return press('hk');
        const style=dummy.comboStyle;
        if(vera){
            if(!onGround(dummy)){
                if(dummy.state==='air-lk'&&onGround(opponent)&&distance<107&&dummy.y<-33&&canCancel(dive))
                    return press('hk',{down:true});
            }else if(onGround(opponent)){
                if(signatureReady&&canCancel(signature)&&distance<132&&(dummy.lastCpuFinish!==2||opponent.life<115))return press('signature');
                // Vera: Whip Kick into Phantom Spin while Violet Rush recharges.
                if(dummy.spec.id==='vera-strike'&&dummy.state==='hk'&&canCancel('phantom-spin')&&distance<125&&
                    (dummy.moveReady?.['phantom-spin']??0)<=state.tick)return press('special',toward);
                if(dummy.state===signature&&canCancel('lk')&&distance<80)return press('lk',{down:phase<57});
                if(dummy.state==='crouch-lk'&&canCancel('hk')&&distance<105)return press('hk',{down:true});
                if(canCancel('hp')&&distance<110)return press('hp',{down:dummy.state==='crouch-lp'&&phase<25});
            }
        }
        if(onGround(dummy)){
            if(style!==undefined&&onGround(opponent)){
                if(guy){
                    if(style===1&&dummy.state==='lp'&&distance<=86&&canCancel('lk'))return press('lk');
                    if(style===1&&distance<=132&&canCancel('advancing-cut'))return press('arcade-heavy',toward);
                    if(situational&&style===1&&distance>=80&&canCancel('special'))return press('special');
                    if(style===2&&signatureReady&&distance<=105&&canCancel('retreating-cut'))return press('arcade-heavy',away);
                    if(style===2&&dummy.state.startsWith('crouch-')&&distance<=105&&canCancel('hk'))return press('hk',{down:true});
                    if(style===0&&distance<=92&&canCancel('rising-slash')&&phase<44)return press('special',{...toward,down:true});
                }
                if(pulse&&style!==0&&['lp','crouch-lp','crouch-lk','lk'].includes(dummy.state)&&
                    distance<=119&&canCancel('hp'))return press('hp');
                if(pulse&&style===1&&canCancel('hk')&&distance<=115)return press('hk');
                // Reactor Charge ends a confirm while Pulse Beam recharges.
                if(pulse&&style!==1&&!signatureReady&&canCancel('reactor-charge')&&distance<=140&&
                    (dummy.moveReady?.['reactor-charge']??0)<=state.tick)return press('special',toward);
            if(astrid&&onGround(opponent)){
                if(style===2&&dummy.state.startsWith('crouch-')&&distance<=100&&canCancel('hp'))return press('hp',{down:true});
                if(style===1&&dummy.state==='lp'&&distance<=90&&canCancel('lk'))return press('lk');
                if(style===1&&canCancel('hk')&&distance<=125)return press('hk');
                if(style!==1&&canCancel('hp')&&distance<=120)return press('hp');
            }
            }
            if(pulse&&style===undefined&&signatureReady&&phase<30&&distance<104&&canCancel('hp')&&onGround(opponent))return press('hp');
            if((guy||pulse)&&canCancel('hp')&&distance<108&&onGround(opponent))return press('hp',{down:true});
            if(signatureReady&&canCancel(signature)&&onGround(opponent)&&(!situational||!pulse||style===2))return press('signature');
            if(pulse&&dummy.state==='hp'&&canCancel('hk')&&distance<115)return press('hk');
            if(canCancel('special')&&onGround(opponent)&&(!astrid||phase<30&&distance>=90))return press('special');
        }else if(dummy.state==='air-lp')return press(pulse&&style!==2?'hp':'lk');
        else if(guy&&dummy.state==='air-lk'&&distance<88)return press('hk');
        else if(guy&&['air-lk','air-hp'].includes(dummy.state))return press('hp',{down:true});
        else if(['air-lk','air-hp'].includes(dummy.state))return press('hk');
        return {};
    }
    if(onGround(dummy)&&state.projectiles.some(projectile=>{
        if(projectile.owner===side||!projectile.spec.duckable)return false;
        const velocity=projectile.vx??projectile.facing*projectile.spec.speed;
        const gap=(dummy.x-projectile.x)*Math.sign(velocity);
        const height=projectile.y-dummy.y;
        return gap>=-38&&gap<=Math.abs(velocity)*11+24&&height<-30&&height>dummy.spec.hurt.y-24;
    }))return {down:true};
    // Anything else in the air on its way here is guarded, or jumped when they
    // keep sending more.
    const shot=mind&&onGround(dummy)&&state.projectiles.find(projectile=>{
        if(projectile.owner===side||projectile.burning)return false;
        const velocity=projectile.vx??projectile.facing*projectile.spec.speed;
        const gap=(dummy.x-projectile.x)*Math.sign(velocity);
        return gap>-20&&gap<Math.abs(velocity)*14+44&&projectile.age>=2;
    });
    if(shot){
        const sent={tick:state.tick-shot.age};
        const eta=(Math.abs(dummy.x-shot.x)-30)/Math.max(1,Math.abs(shot.vx??shot.spec.speed));
        if(eta>=8&&jumpable(shot.spec)&&roll(sent,side,91)<skill.adapt*(.15+.5*habit(mind,'shot')))return leap();
        if(roll(sent,side,93)<skill.guard)return {...away,down:!['high','overhead'].includes(shot.move?.level)};
    }
    const protectedTarget=opponent.throwMotion||['knockdown','rise','recovery-roll'].includes(opponent.state);
    if(mind&&skill.mix&&protectedTarget&&!opponent.throwMotion&&onGround(dummy)){
        // They are down: pick a spot and an idea for when they get up.
        mind.oki??={kind:pickWeighted(wakeWeights(persona,mind,skill,{overhead:!!overheadInput(Infinity)}),roll(state,side,87))};
        mind.oki.until=state.tick+18;
        const spot={press:62,throw:56,overhead:66,guard:96,space:190}[mind.oki.kind];
        return distance>spot+8?toward:distance<spot-14?away:{};
    }
    if(careful&&protectedTarget)return {};
    // Astrid in flight: rain Wing Shots from range, Wingspear up close.
    if(astrid&&dummy.flightUntil>state.tick&&!dummy.stun){
        const shotReady=(dummy.moveReady?.['wing-shot']??0)<=state.tick&&dummy.spec.moves['wing-shot'];
        const rise=dummy.y>-90?{up:true}:{};
        // Ascension leaves her standing; lift off first, since Wing Shot is air-only.
        if(onGround(dummy))return {...toward,up:true};
        const shooting=shotReady&&!state.projectiles.some(p=>p.owner===side);
        if(shooting&&distance>=100&&distance<=360)return press('special',rise);
        // Too close to shoot safely: climb and back off, or Wingspear from above.
        if(distance>=58&&distance<=140&&dummy.y<-68&&onGround(opponent)&&
            dummy.spec.moves['starfall-dive']&&(dummy.moveReady?.['starfall-dive']??0)<=state.tick)
            return press('special',{down:true});
        if(distance<100&&dummy.y<-70)return press('hp',toward);
        return {...(shooting||distance<100?away:toward),...rise};
    }
    if(dummy.cpuSoar&&onGround(dummy)){
        // Down, then up: the same two inputs a player makes.
        const {tick,to}=dummy.cpuSoar;
        if(state.tick-tick===1)return press('jump',{...(to>0?{right:true}:to<0?{left:true}:{}),up:true});
        if(state.tick-tick>3)delete dummy.cpuSoar;
    }
    if(dummy.soaring){
        const {to=0,why}=dummy.cpuSoar??{},over=(dummy.x-opponent.x)*to;
        if(why==='chase'&&!onGround(opponent)&&distance<112&&Math.abs(dummy.y-opponent.y)<64)return press('lp',toward);
        // Travel first: nothing down there can be hit from up here.
        const on=to>0?{right:true}:to<0?{left:true}:toward;
        if(dummy.vy<0||dummy.y<-HIGH)return why==='chase'?toward:over>90?{}:on;
        // Already past them: land beyond, don't drift back on top.
        if(why!=='chase'&&over>30)return on;
    }
    if(!onGround(dummy)&&dummy.cpuHop&&state.tick-dummy.cpuHop<30){
        // A short hop: let go of jump at once, then swing on the way over.
        if(state.tick-dummy.cpuHop===1)return {...toward,release:['jump']};
        if(dummy.vy>-3&&distance<112&&onGround(opponent))return press(distance<70?'lk':'hk',toward);
        return toward;
    }
    // On the way over a projectile: arrive first, swing after.
    if(!onGround(dummy)&&dummy.cpuOver&&state.tick-dummy.cpuOver<50&&distance>112)return toward;
    if(!onGround(dummy)){
        // Choose a falling attack while there is still time for startup. Roll
        // once per jump rather than requiring a particular global clock phase.
        const liningUp=dummy.cpuPlan?.kind==='air-shot';
        // Dives that keep getting swatted are used less.
        const dives=!mind||roll(mine,side,103)<worthOf(mind,'air','dive',skill);
        const dived=input=>{if(mind&&input)tryIdea(mind,'air','dive',dummy,opponent);return input;};
        if(dives&&situational&&dummy.vy>0&&dummy.y<-44&&onGround(opponent)&&!opponent.stun&&
            (liningUp||roll({tick:state.tick-dummy.age},side,63)<(level==='easy'?.32:skill.punish>=.9?.86:.7))){
            const air=techniqueInput(dummy,opponent,state,distance,toward,away,'air',side);
            if(air)return dived(air);
        }
        if(liningUp&&dummy.vy<=0)return distance<190?away:{};
        // Keep room for the forward travel of a plunge. Airborne fighters
        // keep their takeoff facing, even when the target runs underneath.
        if(situational&&dummy.vy<=0&&onGround(opponent)&&!opponent.stun){
            const plunge=lion?'anvil-drop':'ash-vault';
            if(dummy.spec.moves[plunge]&&(dummy.moveReady?.[plunge]??0)<=state.tick&&
                (opponent.x-dummy.x)*dummy.facing<65)
                return dummy.facing===1?{left:true}:{right:true};
        }
        // Astrid closes the gap from a normal jump with Starfall Dive; up close she
        // uses air normals instead.
        if(dives&&astrid&&dummy.spec.moves['starfall-dive']&&onGround(opponent)&&distance>=52&&distance<150&&dummy.y<-50&&dummy.vy>0&&
            (dummy.moveReady?.['starfall-dive']??0)<=state.tick&&phase%2===0)return dived(press('special',{down:true}));
        if(vera&&onGround(opponent)&&distance<100&&dummy.y<-40&&dummy.vy>1&&phase%2===0)return press('hk',{...toward,down:true});
        if(vera&&onGround(opponent)&&distance<92&&dummy.y<-5&&dummy.y>-92)return press('lk');
        if(!onGround(opponent)&&distance<112&&Math.abs(dummy.y-opponent.y)<58)return press('lp',toward);
        if((guy||pulse)&&distance<95&&dummy.y<-32&&dummy.vy>2)return press('hk',{...toward,down:true});
        if(mind&&skill.mix&&onGround(opponent)&&distance<92&&dummy.vy>1&&dummy.y<-24&&dummy.y>-80)return press('hk',toward);
        return toward;
    }
    if(opponent.y<-HIGH-(opponent.vy>0?50:0)&&!opponent.stun){
        // Far overhead: be standing where they come down, a step out from
        // under them, and leave the buttons alone until they are in reach.
        const up=-opponent.y,rise=Math.max(0,-opponent.vy),flying=opponent.flightUntil>state.tick;
        const left=rise/SOAR+Math.sqrt(2*(up+rise*rise/2/SOAR)/(SOAR*FALL));
        const land=Math.max(0,Math.min(state.stage.width,opponent.x+(flying||skill.punish<.2?0:opponent.vx*left)));
        const gap=land-dummy.x,step=way=>way>0?{right:true}:{left:true};
        if(Math.abs(gap)>(flying?170:98))return step(gap);
        if(Math.abs(gap)<58){
            const out=gap>0?-1:1,room=out>0?state.stage.width-dummy.x:dummy.x;
            return step(room<110?-out:out);
        }
        return {down:true};
    }
    // Intercept rising opponents before the claymore would pass under them.
    if(lion&&!onGround(opponent)&&!opponent.stun&&distance>=60&&distance<=230&&
        opponent.y<-30&&opponent.y>-HIGH&&opponent.vy<3&&(dummy.moveReady?.['sky-hunt']??0)<=state.tick)
        return press('special',{down:true});
    // Anti-airs against a jump-in: Guy's invincible Skyward Cut, Pulseforge's Pulse Blast,
    // Vera's Violet Crescent and Astrid's Seraph Pillar.
    const antiAir=guy?'rising-slash':pulse?'pulse-blast':dummy.spec.id==='vera-strike'?'violet-crescent':astrid?'seraph-pillar':null;
    if(!mind&&antiAir&&dummy.spec.moves[antiAir]&&!onGround(opponent)&&!opponent.stun&&!(opponent.flightUntil>state.tick)&&
        distance<112&&opponent.y<-35&&opponent.y>-170&&opponent.vy>0&&(skill.punish>=.4?phase%3===0:phase%5===0))
        return press('special',{...toward,down:true});
    // Use new tools in neutral only after the reaction delay. Never read the
    // opponent's queued inputs. Close-range punishes start a confirmed route.
    const ready=id=>dummy.spec.moves[id]&&(dummy.moveReady?.[id]??0)<=state.tick&&
        dummy.meter>=(dummy.spec.moves[id].cost??0);
    const red=dummy.spec.id==='overload';
    const routed=dummy.spec.abilityVersion&&situational&&level!=='easy';
    if(mind&&!onGround(opponent)&&!opponent.stun&&!(opponent.flightUntil>state.tick)&&opponent.vy>0&&distance<128){
        // One call per jump: swat it, or guard and hope. Jumping in over and
        // over makes the answer all but certain.
        const waiting=skill.antiAir+(1-skill.antiAir)*skill.adapt*habit(mind,'jump');
        if(roll(seen,side,43)<waiting){
            if(opponent.y<-30&&opponent.y>-(opponent.soaring?235:150)&&distance<106){
                if(antiAir&&ready(antiAir))return press('special',{...toward,down:true});
                if(lion&&ready('crown-break'))return press('mk',away);
                if(red&&ready('flare-rise'))return press('special',{...toward,down:true});
                if(synth&&ready('servo-riser')||ready('moon-rise'))return press('mp',away);
                if(opponent.y>-96&&distance<88)return press('hp',{down:true});
            }
            return threat?blockThreat():{};
        }
        return roll(seen,side,45)<skill.guard?away:{};
    }
    // They swing whenever we are close: guard first and answer the recovery.
    if(mind&&onGround(opponent)&&!opponent.stun&&distance<112){
        const swings=skill.adapt*Math.max(habit(mind,'mid'),habit(mind,'low'),habit(mind,'mash'));
        const window={tick:state.tick-state.tick%14},over=!threat||opponent.age>=threat.startup+threat.active;
        const due=threat&&threat.startup+threat.active+threat.recovery-opponent.age<=5;
        const counter=due&&roll(window,side,97)<swings*.45&&dummy.spec.commands?.find(cmd=>
            !cmd.motion&&dummy.spec.moves[cmd.action]?.counter&&ready(cmd.action));
        if(counter)return {press:[...counter.buttons],...away};
        // Blocked it: the turn is ours for a moment, so take it.
        if(threat&&over&&opponent.attackOutcome!=='hit'&&distance<=86&&roll(seen,side,99)<skill.punish)return press('lp');
        if(!threat&&roll(window,side,95)<swings*.6)return {...away,down:guardsLow(mind,skill)};
    }
    // Go over a projectile they can be expected to throw.
    if(mind&&threat?.projectile&&onGround(opponent)&&distance>145&&distance<420&&opponent.age>=skill.react[0]&&opponent.age<=threat.startup){
        const eta=threat.startup-opponent.age+(distance-70)/Math.max(1,threat.projectile.speed??20);
        if(eta>=8&&eta<=15&&jumpable(threat.projectile)&&roll(seen,side,49)<skill.adapt*(.2+.7*habit(mind,'shot')))return leap();
    }
    // Someone who always walks in to throw gets a low kick on the way.
    if(mind&&opponent.state==='walk'&&!opponent.stun&&distance<80&&roll(seen,side,53)<skill.adapt*habit(mind,'throw'))
        return press('lk',{down:true});
    if(routed&&!onGround(opponent)&&opponent.vy>0&&opponent.y<-32&&opponent.y>-145&&distance<98&&!opponent.stun){
        if(lion&&ready('crown-break'))return press('mk',away);
        if(red&&ready('flare-rise'))return press('special',{...toward,down:true});
        if(synth&&ready('servo-riser')||ready('moon-rise'))return press('mp',away);
    }
    if(dummy.spec.abilityVersion&&situational&&onGround(opponent)&&threat&&!opponent.stun&&opponent.age>=skill.react[0]){
        const remaining=threat.startup-opponent.age;
        // A parry must actually become active before the strike. Give each
        // visible attack one chance, not another roll on every startup tick.
        if(distance<=135&&!threat.projectile&&!threat.noContact&&threat.level!=='throw'&&
            remaining>=3&&roll({tick:state.tick-opponent.age},side,58)<(level==='easy'?.15:skill.punish>=.9?.72:.48)){
            const counter=techniqueInput(dummy,opponent,state,distance,toward,away,'counter',side);
            if(counter)return counter;
        }
        if(routed&&remaining+threat.active<=0&&opponent.attackOutcome!=='hit'&&distance<=78&&
            threat.recovery+remaining+threat.active>=dummy.spec.moves.lp.startup&&roll(mind?seen:state,side,56)<skill.punish)
            return press('lp');
    }
    // Give visible attacks a short reaction window so pressure can still catch the bot.
    const threatRange=threat?.effect?.kind==='beam'?threat.box.x+threat.box.w:120;
    // One guard roll per opposing attack; Normal and Hard always try to guard.
    const guards=skill.guard>=1||roll({tick:state.tick-opponent.age},side,23)<skill.guard;
    if(mind){
        // A move they keep using is recognised sooner.
        const known=threat?Math.round(2.4*skill.adapt*habit(mind,actKind(opponent))):0;
        if(guards&&threat&&threat.level!=='throw'&&opponent.age>=Math.max(3,skill.react[roll(seen,side,29)<.5?0:1]-known)&&
            distance<threatRange&&opponent.age<threat.startup+threat.active)return blockThreat();
        // They are up: carry out the idea from the knockdown.
        const oki=mind.oki;
        if(oki){
            const done=()=>{delete mind.oki;delete dummy.cpuPlan;dummy.cpuLastPress=state.tick;};
            if(state.tick>oki.until||opponent.stun||!onGround(opponent)||oki.kind==='space')delete mind.oki;
            else if(oki.kind==='guard')return {...away,down:guardsLow(mind,skill)};
            else if(!threat&&distance<100){
                done();
                if(oki.kind==='throw')return distance<69?press('throw'):toward;
                if(oki.kind==='overhead')return overheadInput()??press('mk');
                return roll(state,side,89)<.55?press('lk',{down:true}):press('mk');
            }
        }
    }else
    if(guards&&threat&&threat.level!=='throw'&&opponent.age>=(phase<48?skill.react[0]:skill.react[1])&&distance<threatRange&&
        opponent.age<threat.startup+threat.active){
        const overhead=['high','overhead'].includes(threat.level)||!onGround(opponent);
        return {...away,down:!overhead};
    }
    if(mind&&!threat&&!dummy.pending.length&&!dummy.mobilityAction){
        const room=toward.right?dummy.x:state.stage.width-dummy.x;
        const why=soarReason(mind,skill,persona,{tick:state.tick,side,room,distance,foe:opponent,roll});
        if(why){
            mind.soarAt=state.tick;
            dummy.cpuSoar={tick:state.tick,why,to:why==='chase'&&distance<50?0:toward.right?1:-1};
            return {down:true};
        }
    }
    // In lively mode abilities come out only during plans that allow them.
    const plan=lively&&onGround(opponent)?currentPlan(dummy,opponent,state,side,distance,skill,mind,persona):null;
    const abilities=!plan||plan.ability;
    // Make room for a diagonal shot when disengaging, or close the gap
    // against a distant opponent. Recheck range on descent.
    if(situational&&plan?.start===state.tick&&!threat&&!opponent.stun&&
        (ready('sky-bolt')||ready('seal-fall'))&&!state.projectiles.some(p=>p.owner===side)){
        const retreat=plan.kind==='space'&&distance>=100&&distance<=220&&
            Math.min(dummy.x,state.stage.width-dummy.x)>200&&roll(state,side,76)<.55;
        const advance=plan.kind==='zone'&&distance>=315&&distance<=415&&roll(state,side,75)<.45;
        if(retreat||advance){
            plan.kind='air-shot';
            plan.until=state.tick;
            return press('jump',{...(retreat?away:toward),up:true});
        }
    }
    // One decision per plan. Leave room for the existing grounded confirms,
    // defensive plans, throws and each fighter's long-range specials.
    if(plan?.start===state.tick&&situational&&!opponent.stun&&!threat&&
        !dummy.pending.length&&['pressure','poke','space','approach'].includes(plan.kind)){
        const chance=level==='easy'?.18:skill.punish>=.9?.53:.4;
        if(roll(state,side,71)<chance){
            const technique=techniqueInput(dummy,opponent,state,distance,toward,away,plan.kind,side);
            if(technique){
                plan.until=state.tick;
                dummy.cpuLastPress=state.tick;
                return technique;
            }
        }
    }
    if(routed&&abilities&&onGround(opponent)&&!opponent.stun&&!threat){
        if(distance<91&&phase>=51&&phase<57){
            if(ready('core-launch')||ready('halo-lift'))return press('mk',toward);
            if(ready('servo-riser')||ready('moon-rise'))return press('mp',away);
            if(red&&ready('flare-rise'))return press('special',{...toward,down:true});
            if(lion||guy||vera)return press('hp',{down:true});
        }
        if(red&&distance>=112&&distance<=200&&ready('split-flare')&&phase<22)return press('special',toward);
        if(red&&distance>205&&distance<390&&ready('special')&&phase<18)return press('special');
        // Take the space with a cleave, then confirm into Gatebreaker.
        if(lion&&distance>=145&&distance<=256&&ready('gatebreaker')&&phase>=35&&phase<53)
            return press('hp');
        if(lion&&opponent.state==='crouch'&&distance<112&&ready('siege-heel'))return press('hk',toward);
        if(distance>95&&distance<144&&phase>=72&&phase<78){
            if(ready('horizon-sweep')||ready('ribbon-slide')||ready('vent-sweep')||ready('heel-snare'))return press('special',{down:true});
            if(ready('wire-cut')||ready('lotus-trip')||ready('iron-reap'))return press('mk',toward);
        }
    }
    if(abilities&&signatureReady&&onGround(opponent)){
        if(pulse&&distance>=180&&distance<=375&&(phase<21||threat&&opponent.age>=threat.startup+threat.active))
            return press('signature');
        if(guy&&distance<95&&threat&&opponent.age>=threat.startup+threat.active&&phase<32)
            return press('signature',away);
        // Veil in from mid range and slash out of the smoke with Veil Ambush.
        if(guy&&distance>=140&&distance<=230&&phase>=40&&phase<47)return press('signature',toward);
    }
    if(lion&&abilities&&onGround(opponent)){
        if(signatureReady&&distance<180&&phase<20)return press('signature');
        if(distance>=105&&distance<=225&&phase<34&&(dummy.moveReady?.['shoulder-barge']??0)<=state.tick)
            return press('special',away);
        if(distance>225&&distance<=345&&phase<48&&(dummy.moveReady?.special??0)<=state.tick)
            return press('special');
    }
    // Pulseforge crashes through mid range with Reactor Charge.
    if(abilities&&pulse&&onGround(opponent)&&dummy.spec.moves['reactor-charge']&&
        (dummy.moveReady?.['reactor-charge']??0)<=state.tick&&distance>=130&&distance<=250&&phase>=34&&phase<41)
        return press('special',toward);
    if(abilities&&astrid&&signatureReady&&onGround(opponent)&&
        (distance>=140&&distance<=340&&phase<30||distance>=72&&phase>=62&&phase<82))return press('signature');
    // B: wake the crimson alter form from a safe distance, then use its
    // Crimson Cataclysm; Arcane Lance from long range, Crescent Iai from mid range.
    if(abilities&&dummy.spec.id==='arcane-katana-mage'&&onGround(opponent)){
        const ready=move=>{const m=dummy.spec.moves[move];return m&&dummy.meter>=(m.cost??0)&&(dummy.moveReady?.[move]??0)<=state.tick;};
        if(!dummy.formUntil&&ready('alter-awakening')&&distance>=150&&phase<40)return press('signature');
        if(dummy.formUntil>state.tick&&ready('crimson-cataclysm')&&distance>=110&&distance<=320&&phase<45)return press('signature');
        if(ready('arcane-lance')&&distance>=190&&distance<=360&&phase>=45&&phase<58)return press('special',{down:true});
        if(ready('crescent-iai')&&distance>=110&&distance<=190&&phase>=58&&phase<64)return press('special',{...toward,down:true});
    }
    // Vera whiff-punishes from just outside poke range with Phantom Spin.
    if(dummy.spec.id==='vera-strike'&&onGround(opponent)&&dummy.spec.moves['phantom-spin']&&
        (dummy.moveReady?.['phantom-spin']??0)<=state.tick&&distance>=90&&distance<=170&&threat&&
        opponent.attackOutcome!=='hit'&&opponent.age>=threat.startup+threat.active&&roll(state,side,41)<skill.punish+.35)
        return press('special',toward);
    if(abilities&&synth&&onGround(opponent)&&!state.projectiles.some(p=>p.owner===side)){
        const ready=move=>(dummy.moveReady?.[move]??0)<=state.tick;
        // Lunge through the gap with Twin Saber Thrust, or throw the saber from range.
        if(ready('twin-thrust')&&distance>=120&&distance<=220&&phase>=40&&phase<56)return press('special',toward);
        // Force Saber Dash slashes through to the far side from mid range.
        if(ready('force-dash')&&distance>=90&&distance<=200&&phase>=56&&phase<64)return press('special',{down:true});
        if(ready('saber-throw')&&distance>=150&&distance<=300&&phase<16)return press('special',away);
        if(distance>230&&phase>=20&&phase<34)return press('special');
    }
    if(lively){
        const planned=livelyNeutral(dummy,opponent,state,side,distance,plan,{press,toward,away,threat,seen:mind?seen:state},skill);
        if(planned)return planned;
        const pressed=closeRange();
        if(pressed.press)dummy.cpuLastPress=state.tick;
        return pressed;
    }
    return closeRange();
    // The first ready overhead that can be done standing, if the fighter has one.
    function overheadInput(reach=distance){
        const found=dummy.spec.commands?.find(cmd=>{
            const m=dummy.spec.moves[cmd.action];
            return m&&!cmd.motion&&cmd.posture==='ground'&&m.level==='overhead'&&!m.projectile&&
                (dummy.moveReady?.[cmd.action]??0)<=state.tick&&dummy.meter>=(m.cost??0)&&
                !(m.alterOnly&&!(dummy.formUntil>state.tick))&&(reach===Infinity||reach<=m.box.x+m.box.w+20);
        });
        if(!found)return null;
        const {direction,buttons}=found;
        return {press:[...buttons],down:direction==='2'||direction==='3',
            ...(direction==='4'?away:direction==='6'||direction==='3'?toward:{})};
    }
    function mixUp(){
        if(opponent.stun>0)return press('lp');
        const overhead=overheadInput(),weights=attackWeights(persona,mind,skill,{distance,overhead,hop:distance>40});
        if(threat&&opponent.age<threat.startup+threat.active)weights.throw=0;
        // Nothing is swung from too far away to land.
        const reaches=id=>{const m=dummy.spec.moves[id];return !!m&&distance<=m.box.x+m.box.w+opponent.spec.push-4;};
        for(const [idea,id] of [['jab','lp'],['low','crouch-lk'],['medium','mk'],['heavy','hk']])if(!reaches(id))weights[idea]=0;
        if(!Object.values(weights).some(weight=>weight>0))return toward;
        const idea=pickWeighted(weights,roll(state,side,61));
        tryIdea(mind,'open',idea,dummy,opponent);
        switch(idea){
            case 'low':return press('lk',{down:true});
            case 'medium':return press('mk');
            case 'heavy':return press('hk');
            case 'throw':return press('throw');
            case 'overhead':return overhead;
            case 'hop':dummy.cpuHop=state.tick;return press('jump',{...toward,up:true});
            default:return press('lp');
        }
    }
    function closeRange(){
    if(distance>230&&(pulse||astrid&&(state.tick>>6)%2===0)&&!state.projectiles.some(p=>p.owner===side)&&phase<18)return press('special');
    if(distance>140)return dummy.mobilityAction?toward:press('dash',toward);
    if(pulse&&distance>96&&distance<=142&&threat&&opponent.age>=threat.startup+threat.active&&
        onGround(opponent)&&phase<46&&dummy.spec.moves.special?.projectile?.duckable)return press('hp',toward);
    if(!onGround(opponent)&&distance<85&&opponent.y<-12&&opponent.y>-HIGH)return press('hp',{down:true});
    if(!onGround(opponent)||distance>100)return toward;
    if(opponent.stun>0&&['knockdown','rise','block','block-low'].includes(opponent.state))return {};
    if(mind&&skill.mix)return mixUp();
    if(vera&&distance>=50&&distance<=85&&phase>=63)return press('jump',{up:true});
    if(distance<69&&phase<12&&(!careful||!threat||opponent.age>=threat.startup+threat.active))return press('throw');
    if(guy&&opponent.state==='crouch'&&phase>=76)return press('arcade-heavy');
    if(astrid){
        if(phase<16&&distance<=72)return press('hp',{down:true});
        if(phase<34)return press('lp');
        if(phase<52)return press('lk',{down:true});
        if(phase<66)return press('hk');
        return press('lp',{down:true});
    }
    if(phase<40)return press('lk',{down:true});
    if(guy&&phase<51)return press('lp',{down:true});
    return press('lp');
    }
}

// Lively neutral game. Instead of pressing a button on almost every tick up
// close, the CPU commits to a short plan — walk in, back off, hold its guard,
// poke at the edge of its reach, jump in, zone with a special, or a burst of
// pressure with gaps between attacks — picked from spacing, health and each
// fighter's temperament. Rolls hash the tick, so replays stay deterministic.
const TEMPER={
    overload:{aggro:.67,zone:.32},
    'lion-blade':{aggro:.64,zone:.29},
    guy:{aggro:.5,zone:.3},
    'pulseforge-reactor':{aggro:.4,zone:.65},
    'vera-strike':{aggro:.66,zone:.15},
    astrid:{aggro:.42,zone:.6},
    'synth-dual-saber':{aggro:.55,zone:.45},
    'arcane-katana-mage':{aggro:.5,zone:.5},
};
const roll=(state,side,salt)=>(Math.imul((state.tick+salt*977)^(side*0x9e37+salt),2654435761)>>>0)%1000/1000;
// Read the same shortcuts as the player. Check posture, resources and reach
// before ranking the legal techniques for the current opening.
function techniqueInput(actor,target,state,distance,toward,away,kind,side){
    const air=kind==='air',low=target.state==='crouch'||target.state==='block-low';
    let best=null;
    for(const cmd of actor.spec.commands??[]){
        const id=cmd.action,m=actor.spec.moves[id];
        if(!m||(!m.technique&&!(kind==='counter'&&m.counter))||cmd.motion||cmd.posture!==(air?'air':'ground')||
            (actor.moveReady?.[id]??0)>state.tick||(m.cost??0)>actor.meter||
            m.alterOnly&&!(actor.formUntil>state.tick)||m.flightOnly&&!(actor.flightUntil>state.tick))continue;
        if(kind==='counter'){
            if(!m.counter)continue;
            const remaining=target.spec.moves[target.state].startup-target.age;
            if(remaining<m.startup||remaining>=m.startup+m.active)continue;
        }else if(m.counter||m.noContact)continue;
        let score=roll(state,side,nameHash(id)%997)*3;
        if(air){
            const ahead=(target.x-actor.x)*actor.facing;
            if(ahead<0)continue;
            if(m.projectile){
                if(distance<130||distance>315||state.projectiles.some(p=>p.owner===side))continue;
            }else{
                const dive=m.movement?.vy>5;
                if(distance>(dive?118:155)||(!dive&&distance<45))continue;
                if(dive){
                    const {start=0,vx,vy}=m.movement;
                    const travel=m.startup+1-start;
                    // The engine moves before checking contact. Reject a dive
                    // that would clear the target or land during its startup.
                    if(ahead<vx*travel||
                        actor.y+actor.vy*start+airGravity(actor,actor.spec.gravity,FALL)*start*(start-1)/2+vy*travel>=0)continue;
                }
                if(dive&&(low||distance<90))score+=3;
            }
        }else if(kind!=='counter'){
            const back=m.movement?.direction==='back';
            if(kind==='space'&&!back)continue;
            if(m.projectile)continue; // Zoning plans handle projectiles.
            const advance=back?-24:Math.min(65,(m.movement?.vx??0)*Math.max(0,m.startup-(m.movement?.start??0)));
            if(distance>m.box.x+m.box.w+advance||m.passThrough&&distance>105)continue;
            if(back&&(target.state==='walk'||target.state==='dash'))score+=3;
            if(m.level==='overhead'&&low)score+=4;
            if(m.level==='low')score+=low?-3:.5;
            if(m.followJump&&distance<100)score+=1;
            if(m.meterGain>12&&actor.meter<50)score+=2;
            if(m.passThrough&&Math.min(actor.x,state.stage.width-actor.x)<130)score+=3;
            if(kind==='pressure'&&m.windows)score+=1;
        }
        if(!best||score>best.score)best={cmd,score};
    }
    if(!best)return null;
    const {direction,buttons}=best.cmd;
    return {press:[...buttons],down:direction==='2'||direction==='3',
        ...(direction==='4'?away:direction==='6'||direction==='3'?toward:{})};
}
function choosePlan(dummy,opponent,state,side,distance,skill=CPU_LEVELS.normal,mind=null,persona=null){
    const temper=persona??TEMPER[dummy.spec.id]??{aggro:.5,zone:.3};
    const health=dummy.life/dummy.spec.life,theirs=opponent.life/opponent.spec.life;
    // Press a lead and finish a weak opponent; turtle a little when losing badly.
    // An opponent who has neither attacked nor moved for three seconds is
    // turtling: walk in and press instead of zoning and waiting forever.
    const passive=state.tick-(dummy.cpuOppActiveAt??state.tick)>180;
    const aggro=Math.min(.9,Math.max(.15,temper.aggro+(health-theirs)*.25+(theirs<.25?.2:0)-(health<.25?.12:0)+(passive?.3:0)+
        // Last fifteen seconds: sit on a lead, or go and get it back.
        // Pairs have twice the health to get through, so they keep the pace up.
        (mind&&skill.mix&&state.assists?.16:0)+
        (mind&&skill.mix&&!state.training&&state.roundTime<900?health>theirs&&!state.assists?-.2:.25:0)));
    const cornered=Math.min(dummy.x,state.stage.width-dummy.x)<120;
    const options=[];
    const add=(kind,weight,min,max)=>{weight*=skill[kind]??1;if(mind)weight*=planWeight(kind,persona,mind,skill,opponent);if(passive&&(kind==='zone'||kind==='hold'))weight*=.3;if(weight>0)options.push({kind,weight,min,max});};
    if(distance>230){
        add('approach',2,30,60);add('dash-in',aggro*1.2,1,1);
        add('hold',1.1*(1-aggro),18,36);add('zone',temper.zone*2.4,1,1);
    }else if(distance>120){
        add('approach',1.2,18,36);add('poke',1.3,1,1);add('jump-in',aggro*.8,1,1);
        if(mind&&skill.mix)add('bait',(state.assists?.2:.45)*skill.mix,24,46);
        add('hold',1.4*(1.1-aggro),16,32);add('space',cornered?0:1.1*(1-aggro)+.2,18,34);add('zone',temper.zone*1.4,1,1);
    }else{
        add('pressure',aggro*1.5,16,34);add('poke',.7,1,1);add('hold',1.6*(1.15-aggro),16,30);
        add('space',cornered?0:2*(1-aggro)+.3,16,32);add('jump-in',aggro*.3,1,1);
    }
    const total=options.reduce((sum,option)=>sum+option.weight,0);
    let pick=roll(state,side,3)*total;
    const option=options.find(item=>(pick-=item.weight)<0)??options.at(-1);
    if(mind)tryIdea(mind,'plan',option.kind,dummy,opponent);
    return {kind:option.kind,start:state.tick,until:state.tick+Math.round(option.min+(option.max-option.min)*roll(state,side,5)),
        low:mind?guardsLow(mind,skill):roll(state,side,11)<.55,ability:roll(state,side,19)<.2+temper.zone*.45,gap:6+Math.round(roll(state,side,13)*14),poke:Math.floor(roll(state,side,17)*3)};
}
function currentPlan(dummy,opponent,state,side,distance,skill,mind,persona){
    const active=opponent.spec.moves[opponent.state]||['walk','back-walk','dash','backdash'].includes(opponent.state);
    if(active||dummy.cpuOppActiveAt===undefined)dummy.cpuOppActiveAt=state.tick;
    // A new plan when the old one runs out or the CPU just took damage.
    if(!dummy.cpuPlan||state.tick>=dummy.cpuPlan.until||dummy.cpuPlanLife!==dummy.life){
        dummy.cpuPlan=choosePlan(dummy,opponent,state,side,distance,skill,mind,persona);
        dummy.cpuPlanLife=dummy.life;
    }
    return dummy.cpuPlan;
}
function livelyNeutral(dummy,opponent,state,side,distance,plan,{press,toward,away,threat,seen},skill=CPU_LEVELS.normal){
    // Punish an attack that whiffed or was guarded while it recovers.
    if(threat&&onGround(opponent)&&distance<100&&opponent.attackOutcome!=='hit'&&
        opponent.age>=threat.startup+threat.active&&roll(seen,side,7)<skill.punish)return press(distance<82?'lp':'lk');
    if(!plan)return null;
    const end=()=>{plan.until=state.tick;};
    const ownShot=state.projectiles.some(projectile=>projectile.owner===side);
    switch(plan.kind){
        case 'approach':
            if(distance<125)end();
            return toward;
        case 'dash-in':end();return dummy.mobilityAction?toward:press('dash',toward);
        case 'hold':
            // Guard stance: crouch-guard or stand ready; visible attacks are blocked above.
            return distance<170?(plan.low?{...away,down:true}:{}):{};
        case 'bait':
            // Step in and out of their reach and wait for the swing that misses.
            return (state.tick-plan.start)%26<13&&distance>108?toward:away;
        case 'space':
            if(distance>280||Math.min(dummy.x,state.stage.width-dummy.x)<90)end();
            return away;
        case 'jump-in':end();return press('jump',{...toward,up:true});
        case 'zone':{
            end();
            if(ownShot)return {};
            const ready=move=>dummy.spec.moves[move]&&(dummy.moveReady?.[move]??0)<=state.tick;
            if(dummy.spec.id==='synth-dual-saber'&&ready('saber-throw')&&distance<=320)return press('special',away);
            if(ready('special')&&dummy.spec.moves.special.projectile)return press('special');
            return {};
        }
        case 'poke':{
            if(dummy.spec.id==='lion-blade'&&distance>=145&&distance<=256){
                end();return press('hp');
            }
            if(distance>125)return toward;
            end();
            return plan.poke===0?press('hk'):plan.poke===1?press('lk',{down:true}):press('hk',{down:true});
        }
        case 'pressure':
            // A short breath between attacks, guarding, so strings are not endless.
            if(state.tick-(dummy.cpuLastPress??-99)<plan.gap)return {...away,down:true};
            return null;
    }
    return null;
}
