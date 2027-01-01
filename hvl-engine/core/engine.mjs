import {smartSparInput,chooseCpuCombo,chooseCpuRoute} from './smart-spar.mjs';
import {teamSparInput} from './team-ai.mjs';
import {advancedCommands,compileCommands,directionCode,eligibleCommands,isAdvanced,matchCommands,normalizeDirections,resolveCommand,updateCommandInput,validateCommands} from './commands.mjs';
import {beginMovement,canMove,movementVelocity,onGround,validateMovement} from './movement.mjs';
import {validateAssets} from './assets.mjs';
import {movementOptions,impact,rebound} from './impact.mjs';
import {shake,settle,isShaken} from './pacing.mjs';
import {COMBO_TAG_COOLDOWN,RED_HEAL,SNAP_COST,SNAP_LOCK,SUPER_GLIDE,TAG_COST,TEAM_SUPER_COOLDOWN,aimOf,assistCalled,assistFor,assistSpot,bruise,carryCombo,
    connectedTag,holdForSuper,inSuper,moveAssist,noteCalls,teamSuperOf,teamSuperOn} from './team-combat.mjs';
import {FALL,GRIP,SHOVE,SOAR_LANDING,airGravity,airSteer,dashBurst,faceFoe,hopSpeed,leaningJumps,soar,touchGround,holdClocks,pauseOf,comboBreaker,fluidOptions,leapOf,noteWishes,specialJump,spendSpecialJump} from './arcade-rules.mjs';
import {buildAlterSpec,updateAlterForm} from './alter-form.mjs';
import {withMediumNormals} from './medium-normals.mjs';
import {alignStrikes} from './strike-boxes.mjs';
import {HIT_STOP,strengthOf} from './hit-feel.mjs';
import {startTrait,flowCancel,stride,strikePower,launchTrait,absorbBarge,traitContact,FINISHERS,readyFinisher,finishTrait} from './fighter-traits.mjs';

export const HZ = 60;
export const BUTTONS = ['lp','mp','hp','lk','mk','hk','special','throw','dash'];
// How high Ascension can carry its owner.
const FLIGHT_CEILING=-260;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
export const boxAt = (actor,b) => ({x:actor.x+(actor.facing===1?b.x:-b.x-b.w),y:actor.y+b.y,w:b.w,h:b.h});
const approach = (from,to,amount) => from < to ? Math.min(to,from+amount) : Math.max(to,from-amount);

export function fixedClock(step) {
    let time=0;
    const run=seconds => {
        time+=clamp(seconds,0,.25)*HZ;
        let steps=0;
        while(time+1e-9>=1){time=Math.max(0,time-1);step();steps++;}
        return steps;
    };
    // Fraction of the next simulation tick already elapsed. Renderers use it
    // to interpolate between ticks; it never feeds back into the simulation.
    Object.defineProperty(run,'alpha',{get:()=>clamp(time,0,1)});
    return run;
}
export function validate(game,behaviors={}) {
    validateAssets(game);
    const {stage,characters}=game;
    if(game.input?.opposites!==undefined&&!['legacy','neutral','up-priority'].includes(game.input.opposites))
        throw Error('Unknown opposite direction policy');
    for(const axis of ['deadZoneX','deadZoneY'])if(game.input?.[axis]!==undefined&&
        (!Number.isFinite(game.input[axis])||game.input[axis]<0||game.input[axis]>=1))throw Error('Invalid '+axis);
    for(const device of ['keyboard','controller'])if(game.input?.[device]!==undefined&&
        (!Array.isArray(game.input[device])||game.input[device].length>2||game.input[device].some(map=>
            map!==null&&(!map||typeof map!=='object'||Array.isArray(map)||Object.values(map).some(value=>typeof value!=='string'||!value)))))
        throw Error('Invalid '+device+' remapping');
    if(game.schemaVersion!==undefined&&game.schemaVersion!==1)throw Error('Unsupported project schema version');
    if(game.commands!==undefined)validateCommands(game.commands,'Project');
    const number=(n,label,min=-Infinity,max=Infinity)=>{
        if(!Number.isFinite(n)||n<min||n>max)throw Error(label+' has an invalid number');
    };
    for(const field of ['master','music','effects','voice'])if(game.audio?.[field]!==undefined)
        number(game.audio[field],'Audio '+field,0,1);
    if(game.audio?.maxVoices!==undefined&&(!Number.isInteger(game.audio.maxVoices)||
        game.audio.maxVoices<1||game.audio.maxVoices>32))throw Error('Invalid audio voice limit');
    for(const [key,cue] of Object.entries(game.audio?.events??{})){
        if(typeof cue?.src!=='string'||!cue.src||cue.channel!==undefined&&!['effects','voice','music'].includes(cue.channel))
            throw Error('Invalid audio cue '+key);
        if(cue.volume!==undefined)number(cue.volume,'Audio cue '+key,0,1);
    }
    if(game.training?.inputs!==undefined&&(!Array.isArray(game.training.inputs)||game.training.inputs.length>18000||
        game.training.inputs.some(input=>!input||typeof input!=='object'||Array.isArray(input)||
            ['press','held','release'].some(key=>input[key]!==undefined&&(!Array.isArray(input[key])||
                input[key].some(button=>typeof button!=='string'))))))throw Error('Invalid training input tape');
    if(!Array.isArray(characters)||characters.length<2||characters.some(c=>typeof c?.id!=='string'||!c.id)||
        new Set(characters.map(c=>c.id)).size!==characters.length)
        throw Error('Supply at least two unique character IDs');
    const levels=[stage,...(game.stages??[])];
    if(new Set(levels.map(level=>level?.id)).size!==levels.length)throw Error('Stage IDs must be unique');
    for(const level of levels){
        if(!level?.id||!Array.isArray(level.spawn)||level.spawn.length!==2)throw Error('Stage requires ID and two spawns');
        number(level.width,'Stage width',480,8000);number(level.ground,'Stage ground',150,900);
        level.spawn.forEach(x=>number(x,'Stage spawn',18,level.width-18));
        if(level.spawn[0]>=level.spawn[1]-30)throw Error('Stage spawns must be ordered and separated');
        for(const key of ['minZoom','maxZoom','neutralDistance'])if(level.camera?.[key]!==undefined)
            number(level.camera[key],level.id+' '+key,.01,8000);
        for(const key of ['margin','verticalTracking','verticalLimit','shake','smoothing','zoomSmoothing'])if(level.camera?.[key]!==undefined)
            number(level.camera[key],level.id+' '+key,0,['smoothing','zoomSmoothing'].includes(key)?1:8000);
        if(level.backdrop!==undefined){
            const named=key=>typeof level.backdrop?.[key]==='string'&&level.backdrop[key];
            if(!named('image')&&!named('painter'))throw Error(level.id+' backdrop requires an image or a painter');
            number(level.backdrop.floor,level.id+' backdrop floor',.1,.98);
            if(level.backdrop.bleed!==undefined)number(level.backdrop.bleed,level.id+' backdrop bleed',0,1000);
        }
        if(level.audience!==undefined){
            const audience=level.audience;
            if(!level.backdrop||!audience||typeof audience.image!=='string'||!audience.image||
                !audience.clips||typeof audience.clips!=='object'||!Array.isArray(audience.people)||audience.people.length>64)
                throw Error(level.id+' invalid audience');
            number(audience.rail,level.id+' audience rail',0,level.backdrop.floor);
            number(audience.baseline,level.id+' audience baseline',audience.rail,level.backdrop.floor);
            for(const frames of Object.values(audience.clips)){
                if(!Array.isArray(frames)||frames.length!==4)throw Error(level.id+' audience clip needs four cels');
                for(const frame of frames)if(!frame||!Array.isArray(frame.crop)||frame.crop.length!==4||
                    frame.crop.some((value,index)=>!Number.isInteger(value)||value<(index<2?0:1))||
                    !Array.isArray(frame.anchor)||frame.anchor.length!==2||frame.anchor.some(value=>!Number.isFinite(value)))
                    throw Error(level.id+' invalid audience cel');
            }
            for(const person of audience.people){
                if(!person||!Object.hasOwn(audience.clips,person.clip)||![-1,1].includes(person.facing))
                    throw Error(level.id+' invalid audience member');
                number(person.x,level.id+' audience position',-1000,level.width+1000);
                number(person.phase,level.id+' audience phase',0,2000);
                number(person.scale,level.id+' audience scale',.025,2);
                if(person.speed!==undefined)number(person.speed,level.id+' audience speed',-20,20);
            }
        }
        if(level.crowd!==undefined){
            if(!level.crowd||typeof level.crowd.src!=='string'||!level.crowd.src)
                throw Error(level.id+' crowd requires audio');
            number(level.crowd.volume,level.id+' crowd volume',0,1);
            number(level.crowd.cooldown,level.id+' crowd cooldown',1,3600);
        }
        if(level.camera?.edgePadding!==undefined)number(level.camera.edgePadding,'Camera edge padding',0,300);
        if(level.camera?.minZoom!==undefined&&level.camera.minZoom>(level.camera.maxZoom??1))throw Error('Camera minimum exceeds maximum');
        if(level.palette&&(!Array.isArray(level.palette)||level.palette.length!==4||
            level.palette.some(color=>typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))))throw Error('Stage palette requires four hex colors');
    }
    for(const [key,min,max] of [['seconds',1,3600],['comboWindow',1,600],['damageMultiplier',0,10],['minimumComboScale',0,1],['comboDecay',0,1],['juggleLimit',0,99]])
        if(game.rules?.[key]!==undefined)number(game.rules[key],'Rule '+key,min,max);
    if(game.rules?.juggleLimit!==undefined&&!Number.isInteger(game.rules.juggleLimit))throw Error('Juggle limit must be an integer');
    if(game.rules?.guts!==undefined){
        if(!game.rules.guts||typeof game.rules.guts!=='object')throw Error('Rule guts must be an object');
        number(game.rules.guts.below,'Rule guts.below',.01,1);number(game.rules.guts.floor,'Rule guts.floor',0,1);
    }
    if(game.teamMode!==undefined){
        const {rosters,tagCooldown,assistCooldown,reserveRecovery,sharedMeter,
            tagEntryDuration,tagEntryDistance,tagInvulnerability}=game.teamMode??{};
        if(!Array.isArray(rosters)||rosters.length!==2||rosters.some(roster=>
            !Array.isArray(roster)||roster.length<1||roster.length>3||roster.some(id=>!characters.some(c=>c.id===id))))
            throw Error('Team mode needs two rosters with one to three known fighters each');
        if(tagCooldown!==undefined&&(!Number.isInteger(tagCooldown)||tagCooldown<0||tagCooldown>3600))
            throw Error('Invalid tag cooldown');
        if(assistCooldown!==undefined&&(!Number.isInteger(assistCooldown)||assistCooldown<0||assistCooldown>3600))
            throw Error('Invalid assist cooldown');
        if(reserveRecovery!==undefined)number(reserveRecovery,'Reserve recovery',0,10);
        if(tagEntryDuration!==undefined&&(!Number.isInteger(tagEntryDuration)||tagEntryDuration<1||tagEntryDuration>60))
            throw Error('Invalid tag entry duration');
        if(tagEntryDistance!==undefined)number(tagEntryDistance,'Tag entry distance',0,300);
        if(tagInvulnerability!==undefined&&(!Number.isInteger(tagInvulnerability)||tagInvulnerability<0||tagInvulnerability>60))
            throw Error('Invalid tag invulnerability');
        if(sharedMeter!==undefined&&typeof sharedMeter!=='boolean')throw Error('Invalid shared meter setting');
    }
    const box=(b,label)=>{
        if(!b)throw Error('Missing '+label);
        for(const k of ['x','y','w','h'])number(b[k],label+' '+k,k==='w'||k==='h'?1:-1000,1000);
    };
    const boxList=(list,label)=>{
        if(!Array.isArray(list)||list.length>16)throw Error(label+' requires an array of at most 16 boxes');
        for(const region of list){
            box(region,label);
            if(region.group!==undefined&&(typeof region.group!=='string'||!region.group))throw Error(label+' invalid group');
            if(region.mask!==undefined&&(!Array.isArray(region.mask)||region.mask.some(group=>typeof group!=='string')))
                throw Error(label+' invalid mask');
        }
    };
    const validateFrame=(frame,label,timed)=>{
        if(typeof frame?.image!=='string'||!frame.image||timed&&(!Number.isInteger(frame.ticks)||frame.ticks<1))
            throw Error('Invalid frame in '+label);
        for(const key of ['anchor','offset'])if(key==='anchor'||frame[key]!==undefined){
            if(!Array.isArray(frame[key])||frame[key].length!==2||frame[key].some(x=>!Number.isFinite(x)))
                throw Error('Invalid '+key+' in '+label);
        }
        if(frame.crop&&(!Array.isArray(frame.crop)||frame.crop.length!==4||
            frame.crop.some((n,i)=>!Number.isInteger(n)||n<(i<2?0:1))))throw Error('Invalid atlas crop in '+label);
        if(frame.rotation!==undefined)number(frame.rotation,label+' rotation');
    };
    const validateClips=(clips,collision)=>{
        for(const [id,clip] of Object.entries(clips)){
            if(!Array.isArray(clip?.frames)||!clip.frames.length||clip.loopFrom!==undefined&&
                (!Number.isInteger(clip.loopFrom)||clip.loopFrom<0||clip.loopFrom>=clip.frames.length))
                throw Error('Invalid animation '+id);
            if(clip.speed!==undefined)number(clip.speed,id+' playback speed',.01,16);
            for(const frame of clip.frames){
                validateFrame(frame,id,true);
                if(frame.layers!==undefined){
                    if(!Array.isArray(frame.layers))throw Error('Invalid layers in '+id);
                    for(const layer of frame.layers)validateFrame(layer,id,false);
                }
                if(collision&&frame.hurtbox)box(frame.hurtbox,'Frame hurtbox');
                if(collision&&frame.hitbox)box(frame.hitbox,'Frame hitbox');
                if(collision&&frame.hurtboxes!==undefined)boxList(frame.hurtboxes,'Frame hurtboxes');
                if(collision&&frame.hitboxes!==undefined)boxList(frame.hitboxes,'Frame hitboxes');
            }
        }
    };
    for(const [key,effect] of Object.entries(game.effects??{})){
        if(!effect||typeof effect!=='object')throw Error('Invalid effect '+key);
        for(const [field,max] of [['life',300],['scale',20],['opacity',1],['shake',50]])if(effect[field]!==undefined)
            number(effect[field],key+' '+field,field==='life'?1:0,max);
        if(effect.animation)validateClips({[key]:effect.animation},false);
    }
    for(const c of characters){
        if(c.commands!==undefined)validateCommands(c.commands,c.id);
        for(const model of Object.values(c.visualModels??{})){
            for(const key of ['scaleX','scaleY'])if(model[key]!==undefined)number(model[key],c.id+' '+key,.01,20);
            if(model.offset&&(!Array.isArray(model.offset)||model.offset.length!==2||model.offset.some(x=>!Number.isFinite(x))))throw Error(c.id+' invalid model offset');
            for(const clips of [model.animations,model.left,model.right])if(clips!==undefined)validateClips(clips,false);
        }
        if(c.visualModel&&!Object.hasOwn(c.visualModels??{},c.visualModel))throw Error(c.id+' unknown visual model');
        for(const key of ['airAcceleration','turnAcceleration','dashMultiplier','dashDuration','landingDuration','terminalVelocity'])
            if(c.mobility?.[key]!==undefined){
                number(c.mobility[key],c.id+' '+key,key==='landingDuration'?0:.01,5000);
                if(key.endsWith('Duration')&&!Number.isInteger(c.mobility[key]))throw Error(c.id+' '+key+' must be whole ticks');
            }
        for(const [key,definition] of Object.entries(c.mobility?.abilities??{}))validateMovement(definition,c.id+' '+key);
        for(const [key,state] of Object.entries(c.states??{})){
            if(!state||!Number.isInteger(state.duration)||state.duration<1||state.duration>3600||
                (state.next!==undefined&&typeof state.next!=='string')||
                (state.posture!==undefined&&!['air','ground'].includes(state.posture))||
                (state.events!==undefined&&(!Array.isArray(state.events)||state.events.some(event=>
                    !event||!Number.isInteger(event.tick)||event.tick<0||event.tick>=state.duration||
                    typeof event.kind!=='string'||!event.kind))))throw Error(c.id+' invalid state '+key);
        }
        for(const key of ['life','meter','push','speed','acceleration','friction','jump','gravity','scale'])
            number(c[key],c.id+' '+key,.01,5000);
        box(c.hurt,c.id+' hurtbox');
        if(c.hurtboxes!==undefined)boxList(c.hurtboxes,c.id+' hurtboxes');
        if(!c.animations?.idle?.frames?.length)throw Error(c.id+' requires an idle animation');
        if(!c.moves||typeof c.moves!=='object'||Array.isArray(c.moves))throw Error(c.id+' requires a move map');
        if(c.signature!==undefined&&(!Object.hasOwn(c.moves,c.signature)||typeof c.signature!=='string'))
            throw Error(c.id+' signature must name a move');
        if(c.alterForm!==undefined){
            const form=c.alterForm;
            if(!form||typeof form.frameFolder!=='string'||!/^[a-z0-9-]+$/.test(form.frameFolder)||
                !Number.isInteger(form.duration)||form.duration<60||form.duration>3600)throw Error(c.id+' invalid alter form');
            if(!Object.values(c.moves).some(move=>move.transform))throw Error(c.id+' alter form needs a transform move');
            if(form.signature!==undefined&&!c.moves[form.signature]?.alterOnly)throw Error(c.id+' alter form signature must name an alter-only move');
            for(const key of ['color','core','trail'])if(form[key]!==undefined&&!/^#[0-9a-f]{6}$/i.test(form[key]))throw Error(c.id+' alter form '+key+' must be a hex colour');
        }
        if(c.assist!==undefined&&(!Object.hasOwn(c.moves,c.assist)||c.moves[c.assist]?.projectile))
            throw Error(c.id+' assist must name a melee move');
        if(c.defense?.reactionGravity!==undefined)number(c.defense.reactionGravity,c.id+' reaction gravity',.01,20);
        for(const key of ['throwEscapeWindow','recoveryRollDuration'])if(c.defense?.[key]!==undefined){
            number(c.defense[key],c.id+' '+key,1,30);
            if(!Number.isInteger(c.defense[key]))throw Error(c.id+' '+key+' must be whole ticks');
        }
        if(c.defense?.pushblock!==undefined)
            number(c.defense.pushblock,c.id+' pushblock distance',1,100);
        validateClips(c.animations,true);
        for(const [id,m] of Object.entries(c.moves)){
            if(!m||typeof m!=='object')throw Error('Invalid move '+id);
            if(m.behavior&&(!Object.hasOwn(behaviors,m.behavior)||typeof behaviors[m.behavior]!=='function'))
                throw Error('Unregistered behavior: '+m.behavior);
            for(const key of ['startup','active','recovery','damage','stun','block','stop'])
                if(!Number.isInteger(m[key])||m[key]<(key==='active'?1:0))throw Error(c.id+' '+id+' invalid '+key);
            if(!['mid','low','overhead','high','throw'].includes(m.level))throw Error('Invalid attack level for '+id);
            if(m.advance!==undefined)number(m.advance,id+' advance',-80,80);
            if(m.movement!==undefined)validateMovement(m.movement,id);
            for(const key of ['cost','cooldown','meterGain','blockMeterGain'])if(m[key]!==undefined)
                number(m[key],id+' '+key,0,key==='cooldown'?3600:1000);
            if(m.cooldown!==undefined&&!Number.isInteger(m.cooldown))throw Error(id+' invalid cooldown');
            for(const key of ['noContact','brakeOnStart','flightOnly','passThrough'])if(m[key]!==undefined&&typeof m[key]!=='boolean')
                throw Error(id+' invalid '+key);
            if(m.flightDuration!==undefined&&(!Number.isInteger(m.flightDuration)||m.flightDuration<1||m.flightDuration>600))
                throw Error(id+' invalid flight duration');
            if(m.noContact&&(m.projectile||m.windows))throw Error(id+' non-contact move has offensive properties');
            if(m.effect!==undefined){
                const effect=m.effect;
                if(!effect||!['beam','veil','rush','motes'].includes(effect.kind)||!/^#[0-9a-f]{6}$/i.test(effect.color)||
                    !Number.isInteger(effect.from)||!Number.isInteger(effect.until)||effect.from<0||
                    effect.until<=effect.from||effect.until>m.startup+m.active+m.recovery)
                    throw Error(id+' invalid timed effect');
                if(effect.opacity!==undefined)number(effect.opacity,id+' effect opacity',.25,1);
                if(effect.darkCore!==undefined&&!/^#[0-9a-f]{6}$/i.test(effect.darkCore))throw Error(id+' effect dark core must be a hex colour');
                if(effect.kind==='beam'&&!m.box)throw Error(id+' beam effect requires an attack box');
            }
            if(m.fallFinish!==undefined)number(m.fallFinish,id+' fall speed',1,32);
            if(m.airThrow!==undefined&&(typeof m.airThrow!=='boolean'||m.airThrow&&
                (m.level!=='throw'||m.groundOnly)))throw Error(id+' invalid air throw');
            if(m.throwSide!==undefined&&(m.level!=='throw'||m.throwSide!=='back'))
                throw Error(id+' invalid throw direction');
            if(m.throwArc!==undefined&&(!Number.isInteger(m.throwArc)||m.throwArc<4||m.throwArc>30||m.level!=='throw'))
                throw Error(id+' invalid throw arc duration');
            if(m.landingRecovery!==undefined&&(!Number.isInteger(m.landingRecovery)||
                m.landingRecovery<0||m.landingRecovery>120))throw Error(id+' invalid landing recovery');
            if(m.cancelRules!==undefined&&(!Array.isArray(m.cancelRules)||m.cancelRules.some(rule=>
                !rule||typeof rule.to!=='string'||!rule.to||
                (rule.on!==undefined&&!['hit','block','whiff','any'].includes(rule.on))||
                (rule.from!==undefined&&(!Number.isInteger(rule.from)||rule.from<0))||
                (rule.until!==undefined&&(!Number.isInteger(rule.until)||rule.until<=(rule.from??0)))||
                (rule.meter!==undefined&&(!Number.isFinite(rule.meter)||rule.meter<0)))))
                throw Error(id+' invalid cancel rule');
            if(m.finishLast!==undefined&&(typeof m.finishLast!=='boolean'||!m.windows))
                throw Error(id+' final hit requires active windows');
            if(m.windows&&(!Array.isArray(m.windows)||!m.windows.length||m.projectile||
                m.windows.some((range,i)=>!Array.isArray(range)||range.length!==2||
                    !Number.isInteger(range[0])||!Number.isInteger(range[1])||range[0]<m.startup||
                    range[0]>=range[1]||range[1]>m.startup+m.active||i>0&&range[0]<m.windows[i-1][1])))
                throw Error(id+' active windows must be ordered, disjoint and inside the active span');
            if(!m.projectile&&!m.noContact){
                if(m.hitboxes!==undefined)boxList(m.hitboxes,'Attack '+id);
                else box(m.box,'Attack '+id);
            }else if(m.projectile){
                if(m.projectile.hitboxes!==undefined)boxList(m.projectile.hitboxes,'Projectile '+id);
                else box(m.projectile.box,'Projectile '+id);
                number(m.projectile.speed,'Projectile speed',.1,80);number(m.projectile.life,'Projectile life',1,600);
                for(const key of ['vy','acceleration','gravity'])if(m.projectile[key]!==undefined)
                    number(m.projectile[key],id+' projectile '+key,-80,80);
                if(m.projectile.duckable!==undefined&&typeof m.projectile.duckable!=='boolean')
                    throw Error(id+' projectile duckable must be boolean');
                if(m.projectile.checkMuzzle!==undefined&&typeof m.projectile.checkMuzzle!=='boolean')
                    throw Error(id+' projectile checkMuzzle must be boolean');
                if(m.projectile.airTargetsOnly!==undefined&&typeof m.projectile.airTargetsOnly!=='boolean')
                    throw Error(id+' projectile airTargetsOnly must be boolean');
                if(m.projectile.visual)validateClips({[id]:m.projectile.visual},false);
                const chase=m.projectile.pursuit;
                if(chase!==undefined){
                    const p=m.projectile;
                    if(!chase||!Number.isInteger(chase.delay)||chase.delay<1||chase.delay>=p.life||
                        !Number.isInteger(p.life)||!p.checkMuzzle||p.gravity||p.acceleration||p.linger||
                        p.fallAfter||m.movement||m.active!==p.life||!m.groundOnly)
                        throw Error(id+' invalid projectile pursuit');
                    for(const key of ['handX','handY'])number(chase[key],id+' catch offset',-500,500);
                }
            }
        }
    }
    return game;
}

export function animationFrame(clip,tick){
    if(!clip?.frames?.length)return null;
    const total=clip.frames.reduce((sum,f)=>sum+f.ticks,0);
    const from=clip.loopFrom??0;
    const prefix=clip.frames.slice(0,from).reduce((sum,f)=>sum+f.ticks,0);
    if(tick>=total)tick=clip.loop ? prefix+(tick-prefix)%(total-prefix) : total-1;
    for(const [index,frame] of clip.frames.entries()){
        if(tick<frame.ticks)return {frame,index};
        tick-=frame.ticks;
    }
}
export function spriteOf(actor){
    return animationFrame(actor.spec.animations[actor.state],actor.age);
}
const enter=(a,state)=>{if(a.state!==state){a.state=state;a.age=0;delete a.finisher;}};
const crouching=a=>a.state==='crouch'||a.state==='block-low'||a.state.startsWith('crouch-');
const hurt=a=>spriteOf(a)?.frame.hurtbox??(crouching(a)?{...a.spec.hurt,y:a.spec.hurt.y*.65,h:a.spec.hurt.h*.65}:a.spec.hurt);
export const activeWindow=(move,age)=>move.windows?move.windows.findIndex(([from,to])=>from<=age&&age<to):
    move.startup<=age&&age<move.startup+move.active?0:-1;
function worldRegions(actor,regions){
    return regions.map(region=>({...boxAt(actor,region),
        ...(region.group!==undefined?{group:region.group}:{}),
        ...(region.mask!==undefined?{mask:region.mask}:{}),
        ...(region.invulnerable?{invulnerable:true}:{})}));
}
function hurtRegions(a){
    if(a.throwMotion)return [];
    const frame=spriteOf(a)?.frame;
    return worldRegions(a,frame?.hurtboxes??(frame?.hurtbox?[frame.hurtbox]:a.spec.hurtboxes??[hurt(a)]));
}
export function targetRecovery(actor){
    if(actor.throwMotion)return 'thrown';
    if(actor.state==='recovery-roll')return 'rolling';
    if(actor.spec.defense?.groundRecovery&&onGround(actor)&&['knockdown','rise'].includes(actor.state))
        return actor.state;
    return null;
}
function attackRegions(a){
    const m=a.spec.moves[a.state];
    if(!m||m.projectile||m.noContact)return [];
    const window=activeWindow(m,a.age);
    if(window<0||(m.windows?a.hitWindow===window:a.hit))return [];
    const frame=spriteOf(a)?.frame;
    return worldRegions(a,frame?.hitboxes??(frame?.hitbox?[frame.hitbox]:m.hitboxes??[m.box]));
}
export function boxes(a) {
    return {hurt:hurtRegions(a)[0]??null,attack:attackRegions(a)[0]??null,
        push:{x:a.x-a.spec.push,y:a.y-55,w:a.spec.push*2,h:55}};
}
export function allBoxes(a){
    return {hurt:hurtRegions(a),attack:attackRegions(a),push:[boxes(a).push]};
}
function collision(hitboxes,hurtboxes){
    let firstIntersection;
    for(const hitbox of hitboxes)for(const hurtbox of hurtboxes)if(overlap(hitbox,hurtbox)){
        const pair={hitbox,hurtbox,intersects:true};
        firstIntersection??=pair;
        if(!hurtbox.invulnerable&&(!hitbox.mask||hitbox.mask.includes(hurtbox.group??'hurt'))&&
            (!hurtbox.mask||hurtbox.mask.includes(hitbox.group??'attack')))return {...pair,allowed:true};
    }
    return {...(firstIntersection??{hitbox:hitboxes[0]??null,hurtbox:hurtboxes[0]??null,intersects:false}),allowed:false};
}

function createActor(spec,x,facing) {
    return {spec,x,y:0,vx:0,vy:0,facing,state:'idle',age:0,life:spec.life,meter:0,stun:0,
        pending:[],history:[],hit:false,combo:0,comboUntil:0};
}
const blank={};
export function createMatch(config,options={}) {
    // Six-button layout: fighters without drawn medium attacks get them built from their light and heavy ones.
    config=withMediumNormals(config);
    // Arcade fights strike where the attack is drawn.
    if(config.rules?.arcadeImpact)config=alignStrikes(config);
    const behaviors=options.behaviors??{};
    validate(config,behaviors);
    const stage=options.stageId?(config.stages??[]).find(stage=>stage.id===options.stageId)??(config.stage.id===options.stageId?config.stage:null):config.stage;
    if(!stage)throw Error('Unknown stage '+options.stageId);
    const rules=config.rules?.arcadeImpact?{juggleLimit:7,minimumComboScale:.35,...config.rules}:config.rules??{};
    // CPU difficulty: easy, normal (default) or hard, from the match options or project
    // rules; a [p1,p2] pair sets each side separately.
    const cpuSetting=options.cpuLevel??rules.cpuLevel??'normal';
    const cpuLevel=side=>(Array.isArray(cpuSetting)?cpuSetting[side]:cpuSetting)??'normal';
    const refined=actor=>config.combatRefinement===true||actor.spec.refinedCombat===true;
    const teams=options.teams??(options.ids??config.characters.slice(0,2).map(c=>c.id)).map(id=>[id]);
    if(teams.length!==2||teams.some(team=>!Array.isArray(team)||team.length<1||team.length>3||
        team.some(id=>!config.characters.some(c=>c.id===id))))throw Error('Each side requires one to three known fighters');
    const specs=teams.map(team=>config.characters.find(c=>c.id===team[0]));
    const registries=new Map(config.characters.map(spec=>[spec.id,leaningJumps(compileCommands(spec,config.commands)).map(command=>{
        const buffer=command.buffer??(command.action==='jump'?spec.jumpBuffer??spec.commandBuffer:spec.commandBuffer);
        return buffer===undefined?command:{...command,buffer};
    })]));
    const alterSpecs=new Map(config.characters.filter(c=>c.alterForm).map(c=>[c.id,buildAlterSpec(c)]));
    const enhanced=new Set([...registries].filter(([,registry])=>registry.some(isAdvanced)).map(([id])=>id));
    const historyWindow=Math.max(30,...[...registries.values()].flat().map(command=>Math.max(command.window??30,
        command.charge?(command.charge.ticks+(command.charge.grace??6)):0)));
    if(specs.some(x=>!x))throw Error('Unknown fighter');
    const s={tick:0,roundTime:(options.seconds??rules.seconds??99)*HZ,phase:'fight',winner:null,freeze:0,
        fighters:specs.map((c,i)=>createActor(c,stage.spawn[i],i===0?1:-1)), projectiles:[], events:[],stage};
    // What the CPU learned about its opponent in earlier rounds.
    if(options.minds)s.minds=structuredClone(options.minds);
    s.teams=teams.map(rosterIds=>({rosterIds:[...rosterIds],activeIndex:0,tagCooldown:0,assistCooldown:0}));
    const training=options.training??{};
    if(training.enabled&&['stand-guard','crouch-guard'].includes(training.dummy)){
        const [a,b]=s.fighters,gap=Math.max(80,a.spec.push+b.spec.push+8);
        const middle=(stage.spawn[0]+stage.spawn[1])/2;
        a.x=clamp(middle-gap/2,a.spec.push,stage.width-a.spec.push);
        b.x=clamp(middle+gap/2,b.spec.push,stage.width-b.spec.push);
    }
    if(training.enabled&&Number.isFinite(training.spacing)){
        const [left,right]=s.fighters;
        const gap=clamp(training.spacing,left.spec.push+right.spec.push,stage.width-left.spec.push-right.spec.push);
        const center=clamp((stage.spawn[0]+stage.spawn[1])/2,left.spec.push+gap/2,stage.width-right.spec.push-gap/2);
        left.x=center-gap/2;right.x=center+gap/2;
    }
    // Team state is independent from the training rules. This lets a
    // two-character roster be practiced without disabling tags, assists or
    // reserve recovery. Training still suppresses the round timer and
    // applies its dummy/infinite-resource rules below.
    const teamPlay=!!options.teamPlay;
    const teamRules=config.teamMode??{};
    if(teamPlay){
        s.assists=[];
        s.teams.forEach(team=>{
            team.reserves=team.rosterIds.map((id,index)=>index===0?null:{
                life:config.characters.find(spec=>spec.id===id).life,meter:0,
            });
        });
    }
    let observe=options.observe;
    s.training=!!training.enabled;
    const emit=(kind,x,y,target=null)=>s.events.push({kind,x,y,target});

    function remember(a,input,side){
        const registry=registries.get(a.spec.id);
        const raw=Math.sign((input.right?1:0)-(input.left?1:0));
        const direction=raw===0?0:raw*a.facing;
        const relative=directionCode(input,a.facing),absolute=directionCode(input,a.facing,true);
        const changed=a.history.at(-1)?.relative!==relative||a.history.at(-1)?.absolute!==absolute;
        if(changed){
            a.history.push({direction,down:!!input.down,relative,absolute,tick:s.tick});
        }
        const recent=a.history.filter(x=>s.tick-x.tick<=historyWindow);
        if(enhanced.has(a.spec.id)&&a.history.length>recent.length){
            const boundary=a.history[a.history.length-recent.length-1];
            recent.unshift(boundary);
        }
        a.history=recent;
        const press=input.press??[];
        const advanced=enhanced.has(a.spec.id)?advancedCommands(registry,a,input,updateCommandInput(a,input,s.tick),s.tick,changed,
            observe?event=>observe({...event,side}):null):[];
        function buffer(commands,button){
            if(!commands.length)return;
            const candidates=commands[0].exclusive?[commands[0]]:commands;
            a.pending.push({action:candidates[0].action,commands:candidates,tick:s.tick});
            if(observe)observe({kind:'buffer',side,button,action:candidates[0].action,candidates:candidates.map(c=>c.move??c.action)});
        }
        const heavyPunch=buttons=>buttons?.includes('hp')||buttons?.includes('arcade-heavy');
        const chord=heavyPunch(press)&&(press.includes('hk')||input.held?.includes('hk'))||
            press.includes('hk')&&heavyPunch(input.held);
        const superMove=rules.arcadeImpact&&onGround(a)&&chord&&readyFinisher(a,s.tick);
        if(superMove)buffer([{action:superMove.move,finisher:true,posture:'ground'}],'hp+hk');
        const used=new Set();
        for(const button of superMove?[]:press){
            const normal=matchCommands(registry,a,{...input,press},button,s.tick);
            const special=advanced.filter(command=>(command.trigger??'press')==='press'&&command.buttons.includes(button));
            if(special.some(command=>used.has(command)))continue;
            for(const command of special)used.add(command);
            buffer([...special,...normal].sort((x,y)=>(y.priority??0)-(x.priority??0)),button);
        }
        if(!superMove)buffer(advanced.filter(command=>!used.has(command)),null);
        a.pending=a.pending.filter(x=>x.commands.some(command=>s.tick-x.tick<=(command.buffer??8)));
    }
    // `kind`: false asks for a tag from neutral, true replaces a defeated
    // fighter, 'combo' tags out of a hit and 'snap' is forced by the opponent.
    function tag(side,kind){
        const team=s.teams[side],outgoing=s.fighters[side],forced=!!kind,combo=kind==='combo',opponent=s.fighters[1-side];
        if(!forced&&(team.tagCooldown||outgoing.stun||!onGround(outgoing)||outgoing.spec.moves[outgoing.state]||
            outgoing.mobilityAction||outgoing.customState||outgoing.tagMotion))return false;
        let next=-1;
        for(let offset=1;offset<team.rosterIds.length;offset++){
            const index=(team.activeIndex+offset)%team.rosterIds.length;
            if(team.reserves[index]?.life>0){next=index;break;}
        }
        if(next<0)return false;
        const reserve=team.reserves[next],spec=config.characters.find(c=>c.id===team.rosterIds[next]);
        const targetX=clamp(combo?opponent.x-outgoing.facing*(spec.push+opponent.spec.push+6):outgoing.x,spec.push,stage.width-spec.push);
        const entryDistance=teamRules.tagEntryDistance??90;
        const startX=clamp(targetX+outgoing.facing*(combo||kind==='snap'?-entryDistance:entryDistance),spec.push,stage.width-spec.push);
        const incoming=createActor(spec,startX,outgoing.facing);
        incoming.life=reserve.life;
        if(reserve.cap!==undefined)incoming.cap=reserve.cap;
        incoming.meter=teamRules.sharedMeter?Math.min(outgoing.meter,spec.meter):reserve.meter;
        if(reserve.moveReady)incoming.moveReady={...reserve.moveReady};
        team.reserves[team.activeIndex]={life:outgoing.life,meter:outgoing.meter,
            ...(outgoing.cap!==undefined?{cap:outgoing.cap}:{}),
            ...(outgoing.moveReady?{moveReady:{...outgoing.moveReady}}:{})};
        team.reserves[next]=null;team.activeIndex=next;team.tagCooldown=teamRules.tagCooldown??180;
        s.fighters[side]=incoming;
        incoming.state='tag-in';
        incoming.tagMotion={fromX:startX,toX:targetX,age:0,duration:combo?6:teamRules.tagEntryDuration??10};
        const entryProtection=Math.max(incoming.tagMotion.duration,teamRules.tagInvulnerability??8);
        incoming.tagInvulnerableUntil=s.tick+entryProtection;
        s.projectiles=s.projectiles.filter(projectile=>projectile.owner!==side);
        s.assists=s.assists.filter(assist=>assist.owner!==side&&!assist.finisher);
        if(combo){
            carryCombo(outgoing,incoming,opponent,s.tick,incoming.tagMotion.duration);
            team.tagCooldown=COMBO_TAG_COOLDOWN;
        }
        emit(forced&&!combo?'replacement':'tag',incoming.x,incoming.y,side);
        const transition=s.events.at(-1);
        if(transition)Object.assign(transition,{from:outgoing.spec.id,to:incoming.spec.id,
            entry:{fromX:startX,toX:targetX,duration:incoming.tagMotion.duration,
                invulnerability:entryProtection}});
        return true;
    }
    // Tag as an attack connects: the partner carries on the combo, or, holding
    // back, the opponent is knocked out of the fight for their own partner.
    function tagFromHit(side){
        const team=s.teams[side],a=s.fighters[side],b=s.fighters[1-side],kind=connectedTag(a,b,s.tick);
        if(!kind||team.tagCooldown)return false;
        const cost=kind==='snap'?SNAP_COST:TAG_COST;
        if(a.meter<cost)return false;
        if(kind==='combo'){
            a.meter-=cost;
            if(tag(side,'combo')){emit('combo-tag',b.x,b.y-90,side);return true;}
            a.meter+=cost;return false;
        }
        const {x,y}=b;
        if(!tag(1-side,'snap'))return false;
        a.meter-=cost;delete a.tagCall;a.combo=0;a.comboUntil=s.tick;
        s.teams[1-side].tagCooldown=SNAP_LOCK;team.tagCooldown=teamRules.tagCooldown??180;
        emit('snap',x,y-90,1-side);
        return true;
    }
    // Assist during a super: once it connects, the partner adds their own.
    function joinSuper(side,pressed){
        const a=s.fighters[side],team=s.teams[side];
        if(!inSuper(a)){delete a.superCall;return false;}
        // Called a moment before the super began: it was meant for the super.
        if(a.age<=2&&s.assists.some(assist=>assist.owner===side&&!assist.finisher&&assist.age<=12&&!assist.hit)){
            s.assists=s.assists.filter(assist=>assist.owner!==side);
            team.assistCooldown=0;a.superCall=true;
        }

        if(!a.superCall||a.attackOutcome!=='hit'||team.assistCooldown||teamSuperOn(s,side))return pressed;
        const b=s.fighters[1-side];
        for(let offset=1;offset<team.rosterIds.length;offset++){
            const slot=(team.activeIndex+offset)%team.rosterIds.length;
            if(!(team.reserves[slot]?.life>0)||b.life<=0)continue;
            const spec=config.characters.find(character=>character.id===team.rosterIds[slot]),finisher=teamSuperOf(spec);
            if(!finisher)continue;
            s.assists=s.assists.filter(assist=>assist.owner!==side);
            s.assists.push({owner:side,id:spec.id,state:finisher.move,age:0,facing:a.facing,finisher:true,glide:SUPER_GLIDE,
                x:clamp(a.x-a.facing*70,spec.push,stage.width-spec.push),y:0,hit:false});
            team.assistCooldown=TEAM_SUPER_COOLDOWN;delete a.superCall;
            holdForSuper(b,spec.moves[finisher.move].startup);
            emit('team-super',b.x,b.y-90,side);
            Object.assign(s.events.at(-1),{color:finisher.color});
            break;
        }
        return true;
    }
    function callAssist(side,input){
        const team=s.teams[side],actor=s.fighters[side];
        if(team.assistCooldown||actor.stun||actor.tagMotion||s.assists.some(assist=>assist.owner===side))return;
        for(let offset=1;offset<team.rosterIds.length;offset++){
            const slot=(team.activeIndex+offset)%team.rosterIds.length;
            if(!(team.reserves[slot]?.life>0))continue;
            const spec=config.characters.find(character=>character.id===team.rosterIds[slot]);
            if(!spec.assist)continue;
            const choice=rules.arcadeImpact?assistFor(spec,aimOf(input,actor.facing)):{state:spec.assist};
            s.assists.push({owner:side,id:spec.id,state:choice.state,age:0,
                facing:actor.facing,x:clamp(rules.arcadeImpact?assistSpot(actor,s.fighters[1-side]):actor.x+actor.facing*35,spec.push,stage.width-spec.push),
                y:0,hit:false,...(choice.glide?{glide:choice.glide}:{}),...(choice.lift?{lift:choice.lift}:{})});
            team.assistCooldown=choice.cooldown??teamRules.assistCooldown??300;
            emit('assist',actor.x,actor.y,side);
            break;
        }
    }
    function playReaction(actor,key){
        const clip=actor.spec.reactionCels?.[key];
        if(clip&&Object.hasOwn(actor.spec.animations,clip))actor.reaction={clip,age:0};
        else delete actor.reaction;
    }
    function updateThrow(victim,attacker,index){
        const arc=victim.throwMotion;
        const progress=++arc.age/arc.duration;
        const previousX=victim.x,previousY=victim.y;
        victim.x=arc.from+(arc.to-arc.from)*progress;
        victim.y=(arc.fromY??0)*(1-progress)-arc.height*4*progress*(1-progress);
        victim.vx=victim.x-previousX;victim.vy=victim.y-previousY;
        if(progress>=.55&&!arc.falling){
            arc.falling=true;
            playReaction(victim,'fall');
        }
        if(progress<1)return;
        victim.y=0;victim.vx=0;victim.vy=0;
        if(Math.abs(victim.x-attacker.x)<victim.spec.push+attacker.spec.push)
            attacker.x=clamp(victim.x-arc.releaseSide*(victim.spec.push+attacker.spec.push+4),
                attacker.spec.push,stage.width-attacker.spec.push);
        victim.facing=victim.x<=attacker.x?1:-1;
        victim.stun=wakeTiming(index,arc.landingStun);
        delete victim.throwMotion;
        delete victim.hardLanding;
        delete victim.reaction;
        enter(victim,'knockdown');victim.age=0;
        emit('ground-impact',victim.x,0,index);
    }
    function updateTagMotion(actor,index){
        const motion=actor.tagMotion;
        const previous=actor.x;
        motion.age++;
        const t=clamp(motion.age/Math.max(1,motion.duration),0,1);
        const eased=t*t*(3-2*t);
        actor.x=clamp(motion.fromX+(motion.toX-motion.fromX)*eased,actor.spec.push,stage.width-actor.spec.push);
        actor.y=0;actor.vx=actor.x-previous;actor.vy=0;actor.age=motion.age;
        if(t<1)return;
        delete actor.tagMotion;
        actor.state='idle';actor.age=0;actor.vx=0;
        emit('tag-entry',actor.x,actor.y,index);
    }
    function wakeTiming(side,duration){
        return training.enabled&&training.quickWake&&side===1?Math.min(duration,4):duration;
    }
    function recoveryCommand(actor,input){
        if(!input.press?.includes('throw'))return null;
        const defense=actor.spec.defense;
        if(actor.throwMotion&&actor.throwMotion.age<(defense?.throwEscapeWindow??0)+(rules.arcadeImpact&&defense?.throwEscapeWindow?3:0))return {type:'throw-escape'};
        const direction=Number(!!input.right)-Number(!!input.left);
        if(direction&&defense?.recoveryRollDuration&&onGround(actor)&&actor.state==='knockdown')
            return {type:'recovery-roll',direction};
        return null;
    }
    function applyRecovery(actor,opponent,index){
        const command=actor.recoveryCommand;
        if(!command)return;
        delete actor.recoveryCommand;
        actor.pending.length=0;
        delete actor.reaction;
        delete actor.hardLanding;
        if(command.type==='throw-escape'){
            delete actor.throwMotion;
            delete actor.juggle;
            const direction=actor.x===opponent.x?-actor.facing:Math.sign(actor.x-opponent.x);
            actor.vx=direction*3.5;
            actor.vy=0;
            actor.stun=onGround(actor)?5:0;
            enter(actor,onGround(actor)?'land':'jump');
        }else{
            actor.stun=actor.spec.defense.recoveryRollDuration;
            actor.vx=command.direction*6;
            enter(actor,'recovery-roll');
        }
        emit(command.type,actor.x,actor.y,index);
        observe?.({kind:command.type,side:index});
    }
    function move(a,b,input,index,foeInput){
        if(a.smokeClone?.until<=s.tick)delete a.smokeClone;
        applyRecovery(a,b,index);
        if(a.throwMotion){updateThrow(a,b,index);return;}
        if(a.tagMotion){updateTagMotion(a,index);return;}
        const mobility=a.spec.mobility??{};
        const ability=key=>Object.hasOwn(mobility.abilities??{},key)?mobility.abilities[key]:null;
        if(mobility.crouchDashBrake&&input.down&&['dash','backdash'].includes(a.mobilityAction?.key)){
            a.mobilityAction.left=0;
            a.vx=0;
        }
        if(a.mobilityAction&&a.mobilityAction.left===0){
            delete a.mobilityAction;
            if(a.stun===0)enter(a,onGround(a)?'idle':'jump');
        }
        let custom=a.customState?a.spec.states?.[a.state]:null;
        if(custom&&a.age>=custom.duration){
            if(custom.exitEvent)emit(custom.exitEvent,a.x,a.y,index);
            const next=custom.next??(onGround(a)?'idle':'jump');
            a.state=next;a.age=0;
            if(!Object.hasOwn(a.spec.states,next))delete a.customState;
            custom=a.customState?a.spec.states[next]:null;
        }
        updateAlterForm(a,s.tick,alterSpecs,kind=>{emit(kind,a.x,a.y,index);observe?.({kind,side:index,form:a.spec.formName??null});});
        if(a.flightUntil!==undefined&&a.flightUntil<=s.tick)delete a.flightUntil;
        const current=a.spec.moves[a.state];
        let locked=!!current||a.stun>0||!!a.mobilityAction||!!custom&&!custom.allowMovement;
        if(!locked&&onGround(a))a.facing=faceFoe(a,b);
        settle(a);
        if(a.stun>0||a.hardLanding){
            a.stun=Math.max(0,a.stun-1);
            if(a.state==='knockdown'&&a.stun===0&&onGround(a)){enter(a,'rise');a.stun=wakeTiming(index,10);}
            else if(a.stun===0&&!a.hardLanding){
                if(a.state==='recovery-roll')a.vx=0;
                enter(a,onGround(a)?'idle':'jump');
            }
            if(a.stun===0&&!a.hardLanding)delete a.reaction;
        }else {
            if(current&&a.age>=current.startup+current.active+current.recovery){
                enter(a,onGround(a)?'idle':'jump');delete a.moveDirection;locked=false;
            }
            let selected;
            const canAct=(p,command)=>{
                const {action}=command,moveId=command.move??action;
                const candidate=a.spec.moves[moveId];
                if(candidate&&isShaken(a)&&!command.finisher)return false;
                if(command.finisher&&readyFinisher(a,s.tick)?.move!==moveId)return false;
                selected=command;
                if(moveId==='smoke-veil'&&a.smokeClone?.until>s.tick){
                    selected={...command,recall:true};
                    return !locked&&onGround(a)&&!custom;
                }
                const cancel=()=>{
                    if(!current)return false;
                    if(command.finisher)return a.attackOutcome==='hit'&&/^(crouch-)?[lmh][pk]$/.test(a.state)||
                        a.age<=2&&/^(crouch-)?h[pk]$/.test(a.state);
                    if(rules.arcadeImpact&&a.attackOutcome==='hit'&&a.spec.abilityVersion){
                        if(['mp','mk','crouch-mp','crouch-mk'].includes(a.state)&&moveId==='crouch-hp')return true;
                        if(['air-mp','air-mk'].includes(a.state)&&['air-hp','air-hk'].includes(moveId))return true;
                    }
                    if(flowCancel(a,moveId,s.tick))return true;
                    if(!current.cancelRules)return a.hit&&current.cancel?.includes(action);
                    return current.cancelRules.some(rule=>rule.to===action&&
                        (!rule.on||rule.on==='any'||rule.on==='whiff'&&
                            !a.attackOutcome&&a.age>=current.startup+current.active||rule.on===a.attackOutcome)&&
                        a.age>=(rule.from??0)&&a.age<(rule.until??Infinity)&&
                        a.meter>=(rule.meter??0)&&(!rule.airOnly||!onGround(a))&&
                        (!rule.groundOnly||onGround(a))&&a.combo>=(rule.combo??0));
                };
                const nextState=a.spec.states?.[moveId];
                if(nextState)return (!locked||!!custom?.interruptible)&&
                    (!nextState.posture||nextState.posture===(onGround(a)?'ground':'air'));
                const motion=ability(moveId);
                if(motion)return canMove(motion,a,moveId,s.tick)&&
                    (!locked||!!motion.cancel&&cancel());
                if(action==='jump'&&rules.arcadeImpact&&(a.mobilityAction?.key==='dash'&&onGround(a)&&a.age>=2||
                    specialJump(a,current,s.tick)))return true;
                if(action==='jump'||action==='dash')return onGround(a)&&(!locked||!!current?.cancelRules&&cancel());
                const eligible=!!candidate&&!(candidate.groundOnly&&!onGround(a))&&!(candidate.airThrow&&onGround(a))&&(!candidate.flightOnly||a.flightUntil>s.tick)&&(!candidate.alterOnly||a.formUntil>s.tick)&&!(candidate.transform&&a.formUntil>s.tick)&&a.meter>=(candidate.cost??0)&&(a.moveReady?.[moveId]??0)<=s.tick;
                const dashOpen=refined(a)&&['dash','backdash'].includes(a.mobilityAction?.key)&&a.age>=2;
                const accepted=eligible&&(!locked||dashOpen||!!custom?.allowAttack||cancel());
                if(observe&&locked&&current)observe({kind:'cancel',side:index,from:a.state,
                    action,inputTick:p.tick,accepted:!!accepted,reason:accepted?'authorized':!eligible?'move unavailable':'cancel conditions'});
                return accepted;
            };
            const desired=a.pending.find(p=>{
                if(refined(a))return eligibleCommands(p,a,input,s.tick).some(command=>canAct(p,command));
                const command=resolveCommand(p,a,input,s.tick);
                return command&&canAct(p,command);
            });
            if(desired){
                const {action}=selected,moveId=selected.move??action;
                if(observe)observe({kind:'action',side:index,action,
                    move:moveId,
                    inputTick:desired.tick,delayTicks:s.tick-desired.tick});
                a.pending.splice(0,a.pending.indexOf(desired)+1);
                if(selected.consume&&a.commandInput)a.commandInput.consumed=s.tick;
                const fromSpecial=rules.arcadeImpact&&action==='jump'&&specialJump(a,current,s.tick);
                delete a.attackOutcome;
                delete a.moveDirection;
                const motion=ability(moveId);
                const nextState=a.spec.states?.[moveId];
                if(custom?.exitEvent)emit(custom.exitEvent,a.x,a.y,index);
                delete a.customState;
                if(rules.arcadeImpact&&action==='jump'&&!motion){
                    if(a.mobilityAction?.key==='dash')a.leap=leapOf(a.spec);
                    if(fromSpecial)spendSpecialJump(a,s.tick);
                    a.jumpedAt=s.tick;
                }
                if(refined(a))delete a.mobilityAction;
                if(nextState){
                    a.state=moveId;a.age=0;a.customState=true;locked=true;
                }else if(motion){
                    beginMovement(a,moveId,motion,input,s.tick);locked=true;
                    if(moveId==='super-jump')soar(a,input);
                }
                else if(selected.recall){
                    emit('decoy',a.x,a.y-85,index);
                    a.x=a.smokeClone.x;a.vx=0;a.facing=a.x<=b.x?1:-1;
                    delete a.smokeClone;
                    enter(a,'idle');a.stun=5;locked=true;
                    emit('decoy',a.x,a.y-85,index);
                }
                else if(action==='jump'){
                    a.vy=-(current?.followJump??a.spec.jump);a.y=-.01;enter(a,'jump');
                    // A chase after a launcher keeps the arc its combos were tuned on.
                    if(!current?.followJump)a.sprung=true;
                    // A tap shorter than one frame is a short hop too.
                    if(rules.arcadeImpact&&input.press?.includes('jump')&&input.release?.includes('jump')&&a.sprung)a.vy=-hopSpeed(a);
                    if(refined(a)){
                        const direction=(input.right?1:0)-(input.left?1:0);
                        a.vx=direction*a.spec.speed+(current?.followJump&&!direction?a.facing*1.2:0);
                        if(a.leap)a.vx=(direction||a.facing)*a.spec.speed*a.leap;
                        locked=false;
                    }
                }
                else if(action==='dash'){a.vx=a.facing*a.spec.speed*(mobility.dashMultiplier??2.8);enter(a,'dash');a.stun=mobility.dashDuration??8;locked=true;}
                else{
                    enter(a,moveId);a.age=0;a.hit=false;locked=true;
                    delete a.hitWindow;
                    const move=a.spec.moves[a.state];
                    startTrait(a,moveId,s.tick);
                    if(selected.finisher){
                        a.meter-=100;a.finisher=moveId;
                        emit('super',a.x,a.y-90,index);
                        Object.assign(s.events.at(-1),FINISHERS[a.spec.id]);
                    }else a.meter-=move.cost??0;
                    if(move.brakeOnStart)a.vx=0;
                    if(move.cooldown){
                        a.moveReady??={};
                        a.moveReady[moveId]=s.tick+move.cooldown;
                    }
                    const pause=rules.arcadeImpact?pauseOf(move,selected.finisher):0;
                    if(pause){
                        const show=selected.finisher?FINISHERS[a.spec.id]:null;
                        s.freeze=Math.max(s.freeze,pause);
                        s.cinema={side:index,move:moveId,name:show?.name??move.name??moveId,color:show?.color??a.spec.color,at:s.tick,length:pause,
                            foe:{...foeInput,press:[],release:[]}};
                        for(const actor of s.fighters)holdClocks(actor,pause,s.tick);
                        for(const team of s.teams??[])for(const reserve of team.reserves??[])holdClocks(reserve,pause,s.tick);
                        if(!selected.finisher)emit('cinema',a.x,a.y-90,index);
                    }
                    if(move.movement?.lockDirection)
                        a.moveDirection=(input.right?1:0)-(input.left?1:0)||a.facing;
                }
            }
            if(!locked&&onGround(a)&&a.state!=='dash'){
                const d=input.trainingHold?0:(input.right?1:0)-(input.left?1:0);
                const target=input.down?0:d*a.spec.speed*stride(a,s.tick);
                // Turning round drops the old speed at once.
                const turning=target*a.vx<0;
                if(turning)a.vx=0;
                const acceleration=target===0?a.spec.friction:
                    turning?(mobility.turnAcceleration??a.spec.acceleration):a.spec.acceleration;
                a.vx=approach(a.vx,target,acceleration);
                if(!a.customState)enter(a,input.down?'crouch':d?(d===a.facing?'walk':'back-walk'):'idle');
            }else if(!locked&&!onGround(a)){
                const d=(input.right?1:0)-(input.left?1:0);
                a.vx=airSteer(a,d,a.spec.speed*stride(a,s.tick),mobility.airAcceleration??a.spec.acceleration*.28);
                if(a.flightUntil>s.tick)a.vy=approach(a.vy,((input.down?1:0)-(input.up?1:0))*4,1.5);
            }else if(refined(a)&&!onGround(a)&&a.spec.moves[a.state]?.airDrift){
                const d=(input.right?1:0)-(input.left?1:0);
                if(d)a.vx=approach(a.vx,d*a.spec.speed,mobility.airAcceleration*.55);
            }
        }
        const stateDefinition=a.customState?a.spec.states?.[a.state]:null;
        if(stateDefinition){
            if(a.age===0&&stateDefinition.entryEvent)emit(stateDefinition.entryEvent,a.x,a.y,index);
            for(const event of stateDefinition.events??[])if(event.tick===a.age)emit(event.kind,a.x,a.y,index);
        }
        const special=a.spec.moves[a.state];
        if(special?.flightDuration&&a.age===special.startup){
            a.flightUntil=s.tick+special.flightDuration;
            a.y=Math.min(a.y,-20);a.vy=-3;
        }
        const movement=a.mobilityAction?ability(a.mobilityAction.key):null;
        if(movement){
            if(movement.acceleration!==undefined)a.vx+=a.facing*movement.acceleration;
            else if(movement.vx&&movement.duration&&['dash','backdash'].includes(a.mobilityAction.key))
                a.vx=Math.sign(a.vx)*movement.vx*dashBurst(movement.duration-a.mobilityAction.left,movement.duration,a.mobilityAction.key==='backdash');
            a.mobilityAction.left--;
        }
        const moveMotion=special?.movement;
        const moveMotionActive=moveMotion&&a.age>=(moveMotion.start??0)&&
            a.age<(moveMotion.start??0)+(moveMotion.duration??1);
        if(moveMotionActive)movementVelocity(a,a.moveDirection===undefined?input:{left:a.moveDirection<0,right:a.moveDirection>0},moveMotion);
        else if(moveMotion?.stopAtEnd&&a.age===(moveMotion.start??0)+(moveMotion.duration??1))a.vx=0;
        // Launch towards the catch point after the weapon has a head start.
        // Simulation ticks stop during hitstop, so the arc and sword stay in sync.
        const weapon=special?.projectile,chase=weapon?.pursuit;
        if(chase){
            const elapsed=a.age-special.startup;
            if(elapsed===chase.delay){
                const blade=s.projectiles.find(p=>p.owner===index&&p.moveId===a.state);
                if(blade){
                    const n=weapon.life-elapsed;
                    const dx=blade.x-a.x+a.facing*(weapon.speed*n-chase.handX);
                    const dy=blade.y-a.y+(weapon.vy??0)*n-chase.handY;
                    a.vx=dx/n;
                    a.vy=dy/n-a.spec.gravity*(n-1)/2;
                }
            }else if(elapsed===weapon.life)a.vx=0;
        }
        if(special?.advance!==undefined&&activeWindow(special,a.age)>=0)a.vx=a.facing*special.advance;
        if(special?.behavior)behaviors[special.behavior]({actor:a,opponent:b,move:special,tick:s.tick,input});
        if(special?.projectile&&a.age===special.startup&&!a.hit){
            a.hit=true;
            const projectile={owner:index,x:a.x+a.facing*(special.projectile.offsetX??24),
                y:a.y+(special.projectile.offsetY??-55),facing:a.facing,
                age:0,move:special,moveId:a.state,spec:special.projectile};
            if(['vy','acceleration','gravity'].some(key=>projectile.spec[key]!==undefined)){
                projectile.vx=a.facing*projectile.spec.speed;
                projectile.vy=projectile.spec.vy??0;
            }
            launchTrait(a,projectile);
            s.projectiles.push(projectile);
            emit('launch',a.x,a.y+(special.projectile.offsetY??-55));
        }
        a.x=clamp(a.x+a.vx,a.spec.push,stage.width-a.spec.push);
        if(!onGround(a)||a.vy<0){
            if(a.reaction&&a.stun>0&&a.vy>2&&a.spec.reactionCels?.fall&&a.reaction.clip!==a.spec.reactionCels.fall)
                playReaction(a,'fall');
            const flying=a.flightUntil>s.tick&&!a.stun;
            const authored=moveMotionActive?moveMotion.gravity:movement?.gravity;
            const from=a.y;
            a.y+=a.vy;
            if(flying){
                const bounded=clamp(a.y,Math.min(FLIGHT_CEILING,from),-14);
                if(bounded!==a.y)a.vy=0;
                a.y=bounded;
            }
            const baseGravity=(a.reaction||a.hardLanding)?(a.spec.defense?.reactionGravity??a.spec.gravity):a.spec.gravity;
            // Authored paths and blade chases keep their exact arcs.
            const exact=!rules.arcadeImpact||special?.projectile?.pursuit&&!a.stun;
            const pull=flying?0:authored===undefined?airGravity(a,baseGravity,exact?1:FALL):baseGravity*authored;
            a.vy=Math.min(a.vy+pull,mobility.terminalVelocity??Infinity);
            if(rules.arcadeImpact)rebound(a,stage,emit,index);
            if(a.y>=0){
                a.y=0;a.vy=0;
                delete a.reaction;
                delete a.juggle;
                delete a.mobilityUse;
                delete a.mobilityAction;
                if(a.hardLanding){
                    delete a.hardLanding;
                    enter(a,'knockdown');a.stun=wakeTiming(index,Math.max(a.stun,16));
                    emit('ground-impact',a.x,a.y,index);
                }else if(a.stun===0){
                    enter(a,'land');a.stun=special?.landingRecovery??mobility.landingDuration??4;
                    if(a.soaring){a.stun=Math.max(a.stun,SOAR_LANDING);emit('touchdown',a.x,0,index);}
                }
            }
        }
        if(rules.arcadeImpact&&onGround(a)&&a.bounce==='wall')rebound(a,stage,emit,index);
        if(onGround(a))a.vx=approach(a.vx,0,rules.arcadeImpact&&a.stun>0&&/^(hit|block|knockdown)/.test(a.state)?GRIP:locked?.38:.08);
    }
    // Guts: below rules.guts.below of their life a fighter takes less damage,
    // easing linearly down to rules.guts.floor at zero, so a losing fighter
    // survives a few more hits and comebacks stay possible.
    const gutsScale=fighter=>{
        const guts=rules.guts,ratio=fighter.life/fighter.spec.life;
        return guts&&ratio<guts.below?guts.floor+(1-guts.floor)*ratio/guts.below:1;
    };
    const result=(a,b,m,input,position,target,contact)=>{
        // Keep the defender in hitstun until the finishing window of a string.
        const ownSuper=contact?.source==='fighter'&&a.finisher&&a.finisher===a.state&&FINISHERS[a.spec.id];
        const superHit=ownSuper||contact?.finisher;
        const finish=!(m.finishLast||superHit&&m.windows)||
            activeWindow(m,contact?.source==='assist'?contact.age:a.age)===m.windows.length-1;
        // A super the partner is joining keeps the opponent standing for them.
        const held=ownSuper&&(a.superCall||teamSuperOn(s,1-target));
        const lift=contact?.lift;
        const knockdown=finish&&!held&&!lift&&m.knockdown,launch=finish&&!held&&(lift??m.launch);
        const damageReadout=a.spec.damageReadout===true;
        const back=b.facing===1?input.left:input.right;
        const high=m.level==='overhead'||m.level==='high',low=m.level==='low';
        const grounded=onGround(b),guardMode=!grounded?'air':input.down?'crouch':'stand';
        const correctGuard=!grounded&&b.spec.defense?.guardRules?!low:(!low||input.down)&&(!high||!input.down);
        if(absorbBarge(b,m)){
            emit('armor',b.x,b.y-90,target);
            observe?.({...contact,outcome:'armor'});
            return;
        }
        const breakGuard=a.crest&&m===a.spec.moves['siege-heel'];
        if(breakGuard)a.crest=false;
        const guard=!breakGuard&&m.level!=='throw'&&(grounded||b.spec.defense?.airGuard)&&back&&
            !(b.spec.defense?.groundRecovery&&recovering.has(b))&&
            (!b.spec.moves[b.state])&&b.state!=='hit'&&b.state!=='knockdown'&&
            b.spec.states?.[b.state]?.allowDefense!==false&&
            correctGuard;
        if(!guard&&!onGround(b)&&rules.juggleLimit!==undefined&&(b.juggle??0)>=rules.juggleLimit){
            if(observe)observe({...contact,outcome:'juggle-limit'});
            return;
        }
        let damage=0;
        if(!guard){
            const sequence=s.tick<=a.comboUntil&&(!refined(a)||b.stun>0||
                b.spec.defense?.groundRecovery&&recovering.has(b))?a.combo+1:1;
            if(sequence===1&&rules.variedCpuCombos&&m.level!=='throw'&&
                (options.bots?.[1-target]||target===0&&training.enabled&&training.dummy==='smart-spar'))a.comboStyle=((a.comboStyle??-1)+1)%3;
            a.combo=sequence;a.comboUntil=s.tick+(rules.comboWindow??55);
            const power=superHit?superHit.power:strikePower(a,b,m,contact,s.tick);
            damage=Math.min(b.life,Math.max(1,Math.round(m.damage*power*(rules.damageMultiplier??1)*
                Math.max(rules.minimumComboScale??.45,1-(sequence-1)*(rules.comboDecay??.12))*gutsScale(b))));
            b.life-=damage;
            if(teamPlay&&rules.arcadeImpact)bruise(b,damage);
            traitContact(a,b,m,contact,s.tick);
            if(ownSuper&&finish)finishTrait(a,s.tick);
            delete b.flightUntil;
            const cpu=options.bots?.[1-target]||target===0&&training.enabled&&training.dummy==='smart-spar';
            if(cpu&&m.level!=='throw'&&rules.variedCpuCombos){
                if(rules.situationalCpuCombos){
                    if(sequence===1){
                        a.comboStyle=chooseCpuCombo(a,b,m,s);
                        const route=chooseCpuRoute(a,b,s,cpuLevel(1-target),rules);
                        if(route)a.cpuRoute=route;else delete a.cpuRoute;
                    }
                    if(m.followJump)a.lastCpuFinish=0;
                    else if(m.projectile&&sequence>1)a.lastCpuFinish=1;
                    else if(m.effect?.kind==='beam'||a.spec.cpuAbilityRoutes&&a.state===a.spec.signature||knockdown&&onGround(a)||a.state==='retreating-cut'&&sequence>1)a.lastCpuFinish=2;
                }else if(sequence===1)a.comboStyle=((a.comboStyle??-1)+1)%3;
            }
            if(damageReadout){
                a.lastDamage=damage;
                a.comboDamage=(sequence===1?0:a.comboDamage??0)+damage;
            }
            enter(b,knockdown?'knockdown':'hit');
            if(launch&&!m.throwArc){
                b.vy=-launch;
                b.y=Math.min(-.01,b.y);
            }
            if(b.spec.reactionCels){
                if(m.throwArc)playReaction(b,'launch');
                else if(launch)playReaction(b,'launch');
                else if(!onGround(b))playReaction(b,m.fallFinish?'fall':'airHit');
                else if(low&&!knockdown)playReaction(b,'lowHit');
                else delete b.reaction;
            }
            if(m.fallFinish&&!onGround(b)){
                b.vy=Math.max(b.vy,m.fallFinish);
                b.hardLanding=true;
            }
            if(knockdown&&!m.throwArc&&!onGround(b)&&b.spec.defense?.groundRecovery)b.hardLanding=true;
            if(rules.juggleLimit!==undefined&&!onGround(b))b.juggle=(b.juggle??0)+1;
        }else{
            enter(b,guardMode==='air'&&b.spec.defense?.guardRules?'block-air':input.down?'block-low':'block');
            delete b.reaction;
            if(b.spec.defense?.pushblock)delete b.pushblockUsed;
        }
        if(m.cancelRules&&a.spec.moves[a.state]===m)a.attackOutcome=guard?'block':'hit';
        if(training.enabled&&training.infiniteHealth&&(target===1||training.infiniteBoth))b.life=b.spec.life;
        b.stun=guard?m.block:m.stun;b.pending.length=0;delete b.shaken;
        if(!guard&&knockdown&&onGround(b))b.stun=wakeTiming(target,b.stun);
        if(!guard&&held)b.stun=Math.max(b.stun,24);
        delete b.mobilityAction;
        delete b.customState;
        delete b.moveDirection;
        if(!guard&&m.throwArc){
            const releaseSide=a.facing*(m.throwSide==='back'?-1:1);
            const distance=m.throwSide==='back'?76:120;
            b.throwMotion={from:b.x,to:clamp(a.x+releaseSide*distance,b.spec.push,stage.width-b.spec.push),
                age:0,duration:m.throwArc,...(m.airThrow?{fromY:b.y}:{}),height:m.throwSide==='back'?43:32,landingStun:m.stun,releaseSide};
            if(!m.airThrow)b.y=0;
            b.vy=0;
            delete b.hardLanding;
        }else if(!guard&&m.throwSide==='back'){
            const gap=a.spec.push+b.spec.push+8;
            b.x=clamp(a.x-a.facing*gap,b.spec.push,stage.width-b.spec.push);
            a.x=clamp(b.x+a.facing*gap,a.spec.push,stage.width-a.spec.push);
            b.facing=a.facing;
        }
        b.vx=a.facing*(m.throwSide==='back'?-1:1)*(guard?(m.push??4)*.45:(m.push??4))*
            (rules.arcadeImpact&&onGround(b)&&!launch&&!m.throwArc?SHOVE:1);
        a.meter=clamp(a.meter+(guard?(m.blockMeterGain??5):(m.meterGain??12)),0,a.spec.meter);
        b.meter=clamp(b.meter+6,0,b.spec.meter);
        if(rules.arcadeImpact)impact(a,b,m,guard,s.tick,emit,target,finish);
        if(superHit&&finish&&!held&&!guard&&b.life>0&&!launch&&!b.bounced){
            b.vx=a.facing*(a.spec.id==='lion-blade'?16:12);
            b.vy=-5;b.y=Math.min(-1,b.y);b.bounce='wall';b.hardLanding=true;
        }
        const strike=rules.arcadeImpact&&!guard&&finish&&(contact?.source==='fighter'||contact?.finisher)&&m.level!=='throw';
        const heavy=strike&&(superHit||launch||m.damage>=80);
        if(strike&&!onGround(a)&&!grounded&&!knockdown&&!launch&&!m.fallFinish&&/^air-[lm][pk]$/.test(a.state)){
            // Carry a falling opponent for the next link without resetting the juggle budget.
            b.vy=Math.min(b.vy,Math.max(-3,a.vy-1));b.vx*=.65;
        }
        // Leave chain starters on their authored timing so buffered follow-ups survive.
        // Mediums and heavies hold the contact longer, so the three strengths feel different.
        // The last blow of anything that stopped the fight lands as a super.
        const closing=superHit?finish:rules.arcadeImpact&&!guard&&pauseOf(m)>0&&(!m.windows||contact?.source!=='fighter'||activeWindow(m,a.age)===m.windows.length-1);
        const strength=strengthOf(a.spec.moves[a.state]===m?a.state:null,m,closing||superHit&&b.life<=0);
        if(rules.arcadeImpact&&!guard)shake(b,strength,knockdown);
        s.freeze=Math.max(s.freeze,m.stop+(closing&&rules.arcadeImpact&&!guard?14:superHit&&finish?5:heavy&&(knockdown||launch)?2:0),strike?HIT_STOP[strength]:0);
        if(refined(a)&&contact?.hitbox&&contact.hurtbox){
            const {hitbox,hurtbox}=contact;
            emit(guard?'block':'hit',(Math.max(hitbox.x,hurtbox.x)+Math.min(hitbox.x+hitbox.w,hurtbox.x+hurtbox.w))/2,
                (Math.max(hitbox.y,hurtbox.y)+Math.min(hitbox.y+hitbox.h,hurtbox.y+hurtbox.h))/2,target);
            s.events.at(-1).contact={hitbox,hurtbox};
        }else emit(guard?'block':'hit',position.x,position.y,target);
        if(rules.arcadeImpact&&!guard)s.events.at(-1).force=Math.min(2,Math.max(.55,(m.damage??50)/65));
        if(rules.arcadeImpact)Object.assign(s.events.at(-1),{strength,from:a.facing,...(onGround(a)?{}:{plunging:true})});
        if(heavy)Object.assign(s.events.at(-1),{direction:a.facing,lift:!!launch,
            force:superHit?2:Math.max(1.35,s.events.at(-1).force),tint:(contact?.finisher??FINISHERS[a.spec.id])?.color});
        if(damageReadout)s.events.at(-1).damage=damage;
        if(a.spec.defense?.guardRules||b.spec.defense?.guardRules)
            Object.assign(s.events.at(-1),{attackLevel:high?'overhead':m.level,guardMode,holdingBack:!!back});
        if(observe)observe({...contact,outcome:guard?'blocked':'hit',combo:guard?null:a.combo,
            ...(a.spec.defense?.guardRules||b.spec.defense?.guardRules?{attackLevel:high?'overhead':m.level,guardMode}:{}),
            ...(damageReadout?{damage,comboDamage:guard?0:a.comboDamage}:{})});
    };
    const guarding=actor=>actor.stun>0&&['block','block-low','block-air'].includes(actor.state);
    const recovering=new Set();
    const canHit=(defender,move)=>{
        if((defender.tagInvulnerableUntil??0)>s.tick)return false;
        const recovery=targetRecovery(defender);
        if(move.level==='throw'&&(onGround(defender)===!!move.airThrow||defender.stun>0))return false;
        return recovery===null||(recovery!=='thrown'&&recovery!=='rolling'&&!!move.otg);
    };
    function pushblock(defender,attacker,side){
        if(!defender.pushblockQueued)return;
        delete defender.pushblockQueued;
        if(!guarding(defender)||defender.pushblockUsed)return;
        const direction=attacker.x===defender.x?defender.facing:Math.sign(attacker.x-defender.x);
        defender.pushblockMotion={direction,step:defender.spec.defense.pushblock/5,left:5};
        attacker.vx=0;
        defender.pushblockUsed=true;
        emit('pushblock',defender.x,defender.y-75,side);
        if(observe)observe({kind:'pushblock',side,distance:defender.spec.defense.pushblock});
    }
    function applyPushblockMotion(defender,attacker){
        const push=defender.pushblockMotion;
        if(!push)return;
        const before=attacker.x;
        attacker.x=clamp(before+push.direction*push.step,attacker.spec.push,stage.width-attacker.spec.push);
        const leftover=push.step-Math.abs(attacker.x-before);
        defender.x=clamp(defender.x-push.direction*leftover,defender.spec.push,stage.width-defender.spec.push);
        if(--push.left===0)delete defender.pushblockMotion;
    }
    function step(first=blank,second=blank){
        s.events.length=0;
        if(s.phase!=='fight')return;
        s.tick++;
        if(training.enabled&&!options.bots?.[1]){
            const dummy=s.fighters[1],back={left:dummy.facing===1,right:dummy.facing===-1};
            switch(training.dummy){
                case 'block':second={...back,down:true};break;
                case 'stand-guard':second={...back,trainingHold:true};break;
                case 'crouch-guard':second={...back,down:true,trainingHold:true};break;
                case 'crouch':second={down:true};break;
                case 'jump':second=!dummy.stun&&onGround(dummy)?{press:['jump']}:blank;break;
                case 'playback':{
                    const tape=config.training?.inputs??[];
                    const frame=s.tick-1;
                    second=tape[config.training?.loop&&tape.length?frame%tape.length:frame]??blank;
                    break;
                }
                case 'smart-spar':second=teamPlay&&s.teams?.[1]?.rosterIds.length>1?
                    teamSparInput(dummy,s.fighters[0],s,1,rules.carefulCpu,rules.situationalCpuCombos,rules.livelyCpu,cpuLevel(1),rules.arcadeImpact):
                    smartSparInput(dummy,s.fighters[0],s,1,rules.carefulCpu,rules.situationalCpuCombos,rules.livelyCpu,cpuLevel(1),rules.arcadeImpact);break;
                case 'spar':{
                    const opponent=s.fighters[0],profile=dummy.spec.ai??{};
                    const distance=Math.abs(dummy.x-opponent.x),cadence=profile.cadence??24,range=profile.range??80;
                    second=distance>range?{left:opponent.x<dummy.x,right:opponent.x>dummy.x}:
                        profile.guard&&s.tick%cadence>=Math.floor(cadence/2)?{...back,down:true}:
                        s.tick%cadence===0?{press:[profile.attack??'lp']}:blank;
                    break;
                }
                default:second=blank;
            }
        }
        const actors=s.fighters;
        const inputs=[first,second].map((input,side)=>normalizeDirections(
            options.bots?.[side]?(teamPlay&&s.teams?.[side]?.rosterIds.length>1?
                teamSparInput(actors[side],actors[1-side],s,side,rules.carefulCpu,rules.situationalCpuCombos,rules.livelyCpu,cpuLevel(side),rules.arcadeImpact):
                smartSparInput(actors[side],actors[1-side],s,side,rules.carefulCpu,rules.situationalCpuCombos,rules.livelyCpu,cpuLevel(side),rules.arcadeImpact)):input,config.input?.opposites));
        // The cut-in buys no reaction time: until the attack comes out, the
        // opponent keeps doing whatever they were holding when it began.
        if(s.cinema){
            const {side,move:id,at,length,foe}=s.cinema,a=actors[side];
            if(s.tick<=at+length||a.state===id&&a.age<=a.spec.moves[id].startup)inputs[1-side]={...foe,press:[],release:[]};
        }
        if(s.freeze===0)actors.forEach((actor,side)=>{
            if(refined(actor)&&!actor.stun&&!actor.spec.moves[actor.state]&&!actor.mobilityAction&&!actor.customState)
                actor.facing=faceFoe(actor,actors[1-side]);
        });
        if(observe)observe({kind:'effective-input',inputs});
        actors.forEach((a,i)=>{
            const recovery=recoveryCommand(a,inputs[i]);
            if(recovery){
                a.recoveryCommand??=recovery;
                inputs[i]={...inputs[i],press:inputs[i].press.filter(button=>button!=='throw')};
            }
            if(rules.arcadeImpact){
                noteWishes(a,inputs[i],s.tick);
                if(teamPlay)noteCalls(a,inputs[i],s.tick,s.freeze>0);
                const breakable=!(teamPlay&&teamSuperOn(s,1-i));
                if(!s.freeze&&!(breakable&&comboBreaker(a,actors[1-i],s.tick,emit,i)))
                    inputs[i]=fluidOptions(a,actors[1-i],inputs[i],s.tick,emit,i);
            }
            if(rules.arcadeImpact&&!s.freeze)inputs[i]=movementOptions(a,inputs[i],s.tick,emit,i)??inputs[i];
            remember(a,inputs[i],i);
            if(a.spec.defense?.pushblock&&guarding(a)&&!a.pushblockUsed&&inputs[i].press?.includes('pushblock'))
                a.pushblockQueued=true;
        });
        if(s.freeze>0){s.freeze--;return;}
        if(teamPlay)s.teams.forEach((team,side)=>{
            team.tagCooldown=Math.max(0,team.tagCooldown-1);
            team.assistCooldown=Math.max(0,team.assistCooldown-1);
            const calls=rules.arcadeImpact?assistCalled(s.fighters[side],inputs[side],s.tick):
                inputs[side].press?.includes('assist')?inputs[side]:null;
            const tagged=rules.arcadeImpact&&tagFromHit(side)||inputs[side].press?.includes('tag')&&tag(side,false);
            if(!tagged&&!(rules.arcadeImpact&&joinSuper(side,!!calls))&&calls)callAssist(side,calls);
            if(teamRules.reserveRecovery)team.reserves.forEach((reserve,index)=>{
                if(!reserve||reserve.life<=0)return;
                const spec=config.characters.find(character=>character.id===team.rosterIds[index]);
                reserve.life=rules.arcadeImpact?Math.min(reserve.cap??spec.life,reserve.life+RED_HEAL):
                    Math.min(spec.life,reserve.life+teamRules.reserveRecovery);
            });
        });
        actors.forEach((a,i)=>pushblock(a,actors[1-i],i));
        recovering.clear();
        for(const actor of actors)if(actor.stun===1&&actor.state==='hit')recovering.add(actor);
        actors.forEach((a,i)=>move(a,actors[1-i],inputs[i],i,inputs[1-i]));
        for(const actor of actors)if(onGround(actor))touchGround(actor);
        actors.forEach((a,i)=>applyPushblockMotion(a,actors[1-i]));
        const [l,r]=actors[0].x<=actors[1].x?actors:[actors[1],actors[0]];
        const minimum=l.spec.push+r.spec.push;
        // A passThrough move (a dash through the opponent) skips body push while it runs.
        const passing=a=>{const m=a.spec.moves[a.state];return !!m?.passThrough&&a.age<m.startup+m.active;};
        if(!l.throwMotion&&!r.throwMotion&&!passing(l)&&!passing(r)&&Math.abs(l.y-r.y)<46&&r.x-l.x<minimum){
            const center=clamp((l.x+r.x)/2,l.spec.push+minimum/2,stage.width-r.spec.push-minimum/2);
            l.x=center-minimum/2;r.x=center+minimum/2;
        }
        const contacts=[];
        actors.forEach((a,i)=>{
            const b=actors[1-i],m=a.spec.moves[a.state],hitboxes=attackRegions(a);
            if(hitboxes.length){
                const hurtboxes=hurtRegions(b),pair=collision(hitboxes,hurtboxes),hit=pair.hitbox;
                const eligible=canHit(b,m);
                const contact=observe||refined(a)?{kind:'contact',source:'fighter',side:i,target:1-i,move:a.state,
                    age:a.age,...pair,hitboxes,hurtboxes,eligible}:undefined;
                if(pair.allowed&&eligible){
                    const stance=b.spec.moves[b.state];
                    // Counter direct strikes during the guard window only. Throws bypass it.
                    if(stance?.counter&&m.level!=='throw'&&b.age>=stance.startup&&b.age<stance.startup+stance.active){
                        const reply=b.spec.moves[stance.counter];
                        enter(b,stance.counter);b.age=reply.startup;
                        b.hit=true;delete b.hitWindow;delete b.attackOutcome;
                        a.hit=true;
                        emit('counter',b.x,b.y-104,1-i);
                        contacts.push([b,a,reply,inputs[i],{x:b.x+b.facing*42,y:b.y-110},i,
                            {kind:'contact',source:'fighter',side:1-i,target:i,move:b.state,age:b.age}]);
                        return;
                    }
                    a.hit=true;
                    if(m.windows)a.hitWindow=activeWindow(m,a.age);
                    contacts.push([a,b,m,inputs[1-i],{x:hit.x+hit.w/2,y:hit.y+hit.h/2},1-i,contact]);
                }else if(observe)observe(contact);
            }
        });
        s.projectiles=s.projectiles.filter(p=>{
            const chase=p.spec.pursuit,owner=actors[p.owner];
            if(chase&&owner.state!==p.moveId)return false;
            const atMuzzle=p.spec.checkMuzzle&&p.age===0;
            p.age++;
            if(!atMuzzle)p.x+=p.vx??p.facing*p.spec.speed;
            if(p.burning&&p.age>=p.expires)return false;
            if(!atMuzzle&&!p.burning&&p.vx!==undefined&&p.age>(p.spec.fallAfter??0)){
                p.y+=p.vy;
                p.vx=clamp(p.vx+p.facing*(p.spec.acceleration??0),-120,120);
                p.vy=clamp(p.vy+(p.spec.gravity??0),-120,120);
                if(p.spec.linger&&p.y>=-24){
                    p.y=-24;p.vx=p.vy=0;p.burning=true;p.expires=p.age+p.spec.linger;
                    p.spec={...p.spec,life:p.expires,box:{x:-35,y:-24,w:70,h:48}};
                    p.move={...p.move,damage:Math.round(p.move.damage*.32),stun:7,stop:1,block:4,push:1};
                }
            }
            if(chase){
                // Body push and arena walls can stop the fighter early. Close
                // the remaining gap to the actual gauntlet over the last ticks.
                const left=p.spec.life-p.age;
                if(left===0&&owner.spec.id==='lion-blade'&&owner.spec.abilityVersion)owner.crest=true;
                if(left<5){
                    const weight=(5-left)/5;
                    p.x+=(owner.x+owner.facing*chase.handX-p.x)*weight;
                    p.y+=(owner.y+chase.handY-p.y)*weight;
                }
                if(p.spent)return left>0;
            }
            const target=1-p.owner,b=actors[target];
            const hitboxes=worldRegions(p,p.spec.hitboxes??[p.spec.box]),hurtboxes=hurtRegions(b);
            if(b.smokeClone&&!chase&&!p.spec.linger&&!p.spec.airTargetsOnly&&
                collision(hitboxes,worldRegions(b.smokeClone,[b.spec.hurt])).allowed){
                emit('decoy',b.smokeClone.x,b.smokeClone.y-85,target);
                delete b.smokeClone;
                return false;
            }
            const pair=collision(hitboxes,hurtboxes);
            const ducked=p.spec.duckable&&onGround(b)&&crouching(b);
            const eligible=!ducked&&!(p.spec.airTargetsOnly&&onGround(b))&&p.age>=(p.nextBurn??0)&&canHit(b,p.move);
            const contact=observe||refined(actors[p.owner])?{kind:'contact',source:'projectile',side:p.owner,target,move:p.moveId??'special',
                age:p.age,...pair,hitboxes,hurtboxes,eligible,...(ducked?{ducked:true}:{})}:undefined;
            if(pair.allowed&&eligible){
                // Online prediction works on a copy of the match, where the shot's
                // move is a copy too. Hand on the owner's own move when they agree.
                const authored=actors[p.owner].spec.moves[p.moveId];
                const landed=authored&&JSON.stringify(authored)===JSON.stringify(p.move)?authored:p.move;
                contacts.push([actors[p.owner],b,landed,inputs[target],p,target,contact]);
                if(chase){
                    // Keep a struck or blocked sword visible until the catch,
                    // but never grant a second collision on its return.
                    p.spent=true;
                    return p.age<p.spec.life;
                }
                if(p.spec.linger){
                    // A direct hit still drops to the floor before the first burn.
                    p.nextBurn=p.age+18;
                    if(!p.burning){p.vx=0;p.vy=13;}
                    return true;
                }
                return false;
            }
            const remains=p.age<p.spec.life&&p.x>-100&&p.x<stage.width+100&&
                (p.vy===undefined||p.y>-1500&&p.y<300);
            if(observe)observe(remains?contact:{...contact,outcome:'miss'});
            return remains;
        });
        if(teamPlay)s.assists=s.assists.filter(assist=>{
            const spec=config.characters.find(character=>character.id===assist.id),move=spec.moves[assist.state];
            const target=1-assist.owner,b=actors[target];
            moveAssist(assist,move,b,stage,spec.push);
            const hitboxes=attackRegions({...assist,spec}),hurtboxes=hurtRegions(b);
            const pair=collision(hitboxes,hurtboxes);
            if(pair.allowed&&canHit(b,move)){
                assist.hit=true;
                if(move.windows)assist.hitWindow=activeWindow(move,assist.age);
                const contact={kind:'contact',source:'assist',side:assist.owner,target,move:assist.state,
                    age:assist.age,...pair,hitboxes,hurtboxes,eligible:true,
                    ...(assist.lift?{lift:assist.lift}:{}),...(assist.finisher?{finisher:teamSuperOf(spec)}:{})};
                contacts.push([actors[assist.owner],b,move,inputs[target],assist,target,contact]);
            }
            return ++assist.age<move.startup+move.active+move.recovery;
        });
        contacts.forEach(c=>result(...c));
        if(contacts.length&&s.projectiles.some(p=>p.spec.pursuit))
            s.projectiles=s.projectiles.filter(p=>!p.spec.pursuit||actors[p.owner].state===p.moveId);
        actors.forEach(a=>{a.age++;if(a.reaction)a.reaction.age++;if(training.infiniteMeter)a.meter=a.spec.meter;});
        if(teamPlay)actors.forEach((actor,side)=>{if(actor.life===0)tag(side,true);});
        if(!training.enabled&&(--s.roundTime<=0||actors.some(a=>a.life===0))){
            const [a,b]=actors.map((actor,side)=>{
                if(!teamPlay)return actor.life/actor.spec.life;
                const team=s.teams[side];
                if(actor.life<=0)return 0;
                return (actor.life+team.reserves.reduce((life,reserve)=>life+(reserve?.life??0),0))/
                    team.rosterIds.reduce((life,id)=>life+config.characters.find(character=>character.id===id).life,0);
            });
            s.phase='finish';s.winner=a===b?null:a>b?0:1;
        }
    }
    return {state:s,step,setObserver(callback){observe=callback;}};
}

