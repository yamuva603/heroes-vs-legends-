import {compileCommands,directionCode,matchCommands,resolveCommand,validateCommands} from './commands.mjs';

export const HZ = 60;
export const BUTTONS = ['lp','hp','lk','hk','special','throw','dash'];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
export const boxAt = (actor,b) => ({x:actor.x+(actor.facing===1?b.x:-b.x-b.w),y:actor.y+b.y,w:b.w,h:b.h});
const approach = (from,to,amount) => from < to ? Math.min(to,from+amount) : Math.max(to,from-amount);

export function fixedClock(step) {
    let time=0;
    return seconds => {
        time+=clamp(seconds,0,.25)*HZ;
        let steps=0;
        while(time+1e-9>=1){time=Math.max(0,time-1);step();steps++;}
        return steps;
    };
}
export function validate(game,behaviors={}) {
    const {stage,characters}=game;
    if(game.schemaVersion!==undefined&&game.schemaVersion!==1)throw Error('Unsupported project schema version');
    if(game.commands!==undefined)validateCommands(game.commands,'Project');
    const number=(n,label,min=-Infinity,max=Infinity)=>{
        if(!Number.isFinite(n)||n<min||n>max)throw Error(label+' has an invalid number');
    };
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
        if(level.camera?.minZoom!==undefined&&level.camera.minZoom>(level.camera.maxZoom??1))throw Error('Camera minimum exceeds maximum');
        if(level.palette&&(!Array.isArray(level.palette)||level.palette.length!==4||
            level.palette.some(color=>typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))))throw Error('Stage palette requires four hex colors');
    }
    for(const [key,min,max] of [['seconds',1,3600],['comboWindow',1,600],['damageMultiplier',0,10],['minimumComboScale',0,1],['comboDecay',0,1]])
        if(game.rules?.[key]!==undefined)number(game.rules[key],'Rule '+key,min,max);
    const box=(b,label)=>{
        if(!b)throw Error('Missing '+label);
        for(const k of ['x','y','w','h'])number(b[k],label+' '+k,k==='w'||k==='h'?1:-1000,1000);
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
            for(const frame of clip.frames){
                validateFrame(frame,id,true);
                if(frame.layers!==undefined){
                    if(!Array.isArray(frame.layers))throw Error('Invalid layers in '+id);
                    for(const layer of frame.layers)validateFrame(layer,id,false);
                }
                if(collision&&frame.hurtbox)box(frame.hurtbox,'Frame hurtbox');
                if(collision&&frame.hitbox)box(frame.hitbox,'Frame hitbox');
            }
        }
    };
    for(const c of characters){
        if(c.commands!==undefined)validateCommands(c.commands,c.id);
        for(const model of Object.values(c.visualModels??{})){
            for(const key of ['scaleX','scaleY'])if(model[key]!==undefined)number(model[key],c.id+' '+key,.01,20);
            if(model.offset&&(!Array.isArray(model.offset)||model.offset.length!==2||model.offset.some(x=>!Number.isFinite(x))))throw Error(c.id+' invalid model offset');
            for(const clips of [model.animations,model.left,model.right])if(clips!==undefined)validateClips(clips,false);
        }
        if(c.visualModel&&!Object.hasOwn(c.visualModels??{},c.visualModel))throw Error(c.id+' unknown visual model');
        for(const key of ['airAcceleration','dashMultiplier','dashDuration','landingDuration','terminalVelocity'])
            if(c.mobility?.[key]!==undefined){
                number(c.mobility[key],c.id+' '+key,.01,5000);
                if(key.endsWith('Duration')&&!Number.isInteger(c.mobility[key]))throw Error(c.id+' '+key+' must be whole ticks');
            }
        for(const key of ['life','meter','push','speed','acceleration','friction','jump','gravity','scale'])
            number(c[key],c.id+' '+key,.01,5000);
        box(c.hurt,c.id+' hurtbox');
        if(!c.animations?.idle?.frames?.length)throw Error(c.id+' requires an idle animation');
        if(!c.moves||typeof c.moves!=='object'||Array.isArray(c.moves))throw Error(c.id+' requires a move map');
        validateClips(c.animations,true);
        for(const [id,m] of Object.entries(c.moves)){
            if(!m||typeof m!=='object')throw Error('Invalid move '+id);
            if(m.behavior&&(!Object.hasOwn(behaviors,m.behavior)||typeof behaviors[m.behavior]!=='function'))
                throw Error('Unregistered behavior: '+m.behavior);
            for(const key of ['startup','active','recovery','damage','stun','block','stop'])
                if(!Number.isInteger(m[key])||m[key]<(key==='active'?1:0))throw Error(c.id+' '+id+' invalid '+key);
            if(!['mid','low','overhead','throw'].includes(m.level))throw Error('Invalid attack level for '+id);
            if(m.advance!==undefined)number(m.advance,id+' advance',-80,80);
            if(m.windows&&(!Array.isArray(m.windows)||!m.windows.length||m.projectile||
                m.windows.some((range,i)=>!Array.isArray(range)||range.length!==2||
                    !Number.isInteger(range[0])||!Number.isInteger(range[1])||range[0]<m.startup||
                    range[0]>=range[1]||range[1]>m.startup+m.active||i>0&&range[0]<m.windows[i-1][1])))
                throw Error(id+' active windows must be ordered, disjoint and inside the active span');
            if(!m.projectile)box(m.box,'Attack '+id);
            else {box(m.projectile.box,'Projectile '+id);number(m.projectile.speed,'Projectile speed',.1,80);number(m.projectile.life,'Projectile life',1,600);}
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
const onGround=a=>a.y>=0;
const enter=(a,state)=>{if(a.state!==state){a.state=state;a.age=0;}};
const crouching=a=>a.state==='crouch'||a.state==='block-low'||a.state.startsWith('crouch-');
const hurt=a=>spriteOf(a)?.frame.hurtbox??(crouching(a)?{...a.spec.hurt,y:a.spec.hurt.y*.65,h:a.spec.hurt.h*.65}:a.spec.hurt);
export const activeWindow=(move,age)=>move.windows?move.windows.findIndex(([from,to])=>from<=age&&age<to):
    move.startup<=age&&age<move.startup+move.active?0:-1;
function attackBox(a){
    const m=a.spec.moves[a.state];
    if(!m||m.projectile)return null;
    const window=activeWindow(m,a.age);
    if(window<0||(m.windows?a.hitWindow===window:a.hit))return null;
    return boxAt(a,spriteOf(a)?.frame.hitbox??m.box);
}
export function boxes(a) {return {hurt:boxAt(a,hurt(a)),attack:attackBox(a),push:{x:a.x-a.spec.push,y:a.y-55,w:a.spec.push*2,h:55}};}

function createActor(spec,x,facing) {
    return {spec,x,y:0,vx:0,vy:0,facing,state:'idle',age:0,life:spec.life,meter:0,stun:0,
        pending:[],history:[],hit:false,combo:0,comboUntil:0};
}
const blank={};
export function createMatch(config,options={}) {
    const behaviors=options.behaviors??{};
    validate(config,behaviors);
    const stage=options.stageId?(config.stages??[]).find(stage=>stage.id===options.stageId)??(config.stage.id===options.stageId?config.stage:null):config.stage;
    if(!stage)throw Error('Unknown stage '+options.stageId);
    const rules=config.rules??{};
    const teams=options.teams??(options.ids??config.characters.slice(0,2).map(c=>c.id)).map(id=>[id]);
    if(teams.length!==2||teams.some(team=>!Array.isArray(team)||team.length<1||team.length>3||
        team.some(id=>!config.characters.some(c=>c.id===id))))throw Error('Each side requires one to three known fighters');
    const specs=teams.map(team=>config.characters.find(c=>c.id===team[0]));
    const registries=specs.map(spec=>compileCommands(spec,config.commands));
    const historyWindow=Math.max(30,...registries.flat().map(command=>command.window??30));
    if(specs.some(x=>!x))throw Error('Unknown fighter');
    const s={tick:0,roundTime:(options.seconds??rules.seconds??99)*HZ,phase:'fight',winner:null,freeze:0,
        fighters:specs.map((c,i)=>createActor(c,stage.spawn[i],i===0?1:-1)), projectiles:[], events:[],stage};
    s.teams=teams.map(rosterIds=>({rosterIds:[...rosterIds],activeIndex:0,tagCooldown:0,assistCooldown:0}));
    const training=options.training??{};
    let observe=options.observe;
    s.training=!!training.enabled;
    const emit=(kind,x,y,target=null)=>s.events.push({kind,x,y,target});

    function remember(a,input,side){
        const raw=Math.sign((input.right?1:0)-(input.left?1:0));
        const direction=raw*a.facing;
        const relative=directionCode(input,a.facing),absolute=directionCode(input,a.facing,true);
        if(a.history.at(-1)?.relative!==relative||a.history.at(-1)?.absolute!==absolute){
            a.history.push({direction,down:!!input.down,relative,absolute,tick:s.tick});
        }
        a.history=a.history.filter(x=>s.tick-x.tick<=historyWindow);
        const press=input.press??[];
        for(const button of press){
            const commands=matchCommands(registries[side],a,{...input,press},button,s.tick);
            if(!commands.length)continue;
            const candidates=commands[0].exclusive?[commands[0]]:commands;
            a.pending.push({action:candidates[0].action,commands:candidates,tick:s.tick});
            if(observe)observe({kind:'buffer',side,button,action:candidates[0].action,candidates:candidates.map(c=>c.move??c.action)});
        }
        a.pending=a.pending.filter(x=>x.commands.some(command=>s.tick-x.tick<=(command.buffer??8)));
    }
    function move(a,b,input,index){
        const mobility=a.spec.mobility??{};
        const current=a.spec.moves[a.state];
        let locked=!!current||a.stun>0;
        if(!locked&&onGround(a))a.facing=a.x<=b.x?1:-1;
        if(a.stun>0){
            a.stun--;
            if(a.state==='knockdown'&&a.stun===0&&onGround(a)){enter(a,'rise');a.stun=10;}
            else if(a.stun===0)enter(a,onGround(a)?'idle':'jump');
        }else {
            if(current&&a.age>=current.startup+current.active+current.recovery){
                enter(a,onGround(a)?'idle':'jump');locked=false;
            }
            let selected;
            const desired=a.pending.find(p=>{
                const command=resolveCommand(p,a,input,s.tick);
                if(!command)return false;
                const {action}=command,moveId=command.move??action;
                const candidate=a.spec.moves[moveId];
                selected=command;
                if(action==='jump'||action==='dash')return onGround(a)&&!locked;
                const eligible=!!candidate&&!(candidate.groundOnly&&!onGround(a))&&a.meter>=(candidate.cost??0);
                const accepted=eligible&&(!locked||(a.hit&&current?.cancel?.includes(action)));
                if(observe&&locked&&current)observe({kind:'cancel',side:index,from:a.state,
                    action,inputTick:p.tick,accepted:!!accepted});
                return accepted;
            });
            if(desired){
                const {action}=selected,moveId=selected.move??action;
                if(observe)observe({kind:'action',side:index,action,
                    move:moveId,
                    inputTick:desired.tick,delayTicks:s.tick-desired.tick});
                a.pending.splice(0,a.pending.indexOf(desired)+1);
                if(action==='jump'){a.vy=-a.spec.jump;a.y=-.01;enter(a,'jump');}
                else if(action==='dash'){a.vx=a.facing*a.spec.speed*(mobility.dashMultiplier??2.8);enter(a,'dash');a.stun=mobility.dashDuration??8;locked=true;}
                else{
                    enter(a,moveId);a.age=0;a.hit=false;locked=true;
                    delete a.hitWindow;
                    a.meter-=a.spec.moves[a.state].cost??0;
                }
            }
            if(!locked&&onGround(a)&&a.state!=='dash'){
                const d=(input.right?1:0)-(input.left?1:0);
                const target=input.down?0:d*a.spec.speed;
                a.vx=approach(a.vx,target,target===0?a.spec.friction:a.spec.acceleration);
                enter(a,input.down?'crouch':d?(d===a.facing?'walk':'back-walk'):'idle');
            }else if(!locked&&!onGround(a)){
                const d=(input.right?1:0)-(input.left?1:0);
                a.vx=approach(a.vx,d*a.spec.speed,mobility.airAcceleration??a.spec.acceleration*.28);
            }
        }
        const special=a.spec.moves[a.state];
        if(special?.advance!==undefined&&activeWindow(special,a.age)>=0)a.vx=a.facing*special.advance;
        if(special?.behavior)behaviors[special.behavior]({actor:a,opponent:b,move:special,tick:s.tick,input});
        if(special?.projectile&&a.age===special.startup&&!a.hit){
            a.hit=true;
            s.projectiles.push({owner:index,x:a.x+a.facing*24,y:a.y-55,facing:a.facing,
                age:0,move:special,spec:special.projectile});
            emit('launch',a.x,a.y-55);
        }
        a.x=clamp(a.x+a.vx,a.spec.push,stage.width-a.spec.push);
        if(a.y<0||a.vy<0){
            a.y+=a.vy;a.vy=Math.min(a.vy+a.spec.gravity,mobility.terminalVelocity??Infinity);
            if(a.y>=0){
                a.y=0;a.vy=0;
                if(a.stun===0){enter(a,'land');a.stun=mobility.landingDuration??4;}
            }
        }
        if(onGround(a))a.vx=approach(a.vx,0,locked?.38:.08);
    }
    const result=(a,b,m,input,position,target,contact)=>{
        const back=b.facing===1?input.left:input.right;
        const guard=m.level!=='throw'&&onGround(b)&&back&&
            (!b.spec.moves[b.state])&&b.state!=='hit'&&b.state!=='knockdown'&&
            (m.level!=='low'||input.down)&&(m.level!=='overhead'||!input.down);
        if(!guard){
            const sequence=s.tick<=a.comboUntil?a.combo+1:1;
            a.combo=sequence;a.comboUntil=s.tick+(rules.comboWindow??55);
            b.life=Math.max(0,b.life-Math.max(1,Math.round(m.damage*(rules.damageMultiplier??1)*
                Math.max(rules.minimumComboScale??.45,1-(sequence-1)*(rules.comboDecay??.12)))));
            enter(b,m.knockdown?'knockdown':'hit');
            if(m.launch){b.vy=-m.launch;b.y=Math.min(-.01,b.y);}
        }else enter(b,input.down?'block-low':'block');
        if(training.enabled&&training.infiniteHealth&&target===1)b.life=b.spec.life;
        b.stun=guard?m.block:m.stun;b.pending.length=0;
        b.vx=a.facing*(guard?(m.push??4)*.45:(m.push??4));
        a.meter=clamp(a.meter+(guard?5:12),0,a.spec.meter);
        b.meter=clamp(b.meter+6,0,b.spec.meter);
        s.freeze=Math.max(s.freeze,m.stop);
        emit(guard?'block':'hit',position.x,position.y,target);
        if(observe)observe({...contact,outcome:guard?'blocked':'hit',combo:guard?null:a.combo});
    };
    function step(first=blank,second=blank){
        s.events.length=0;
        if(s.phase!=='fight')return;
        s.tick++;
        if(training.enabled)second=training.dummy==='block'?
            {left:s.fighters[1].facing===1,right:s.fighters[1].facing===-1,down:true}:
            training.dummy==='jump'&&!s.fighters[1].stun&&onGround(s.fighters[1])?{press:['jump']}:blank;
        const inputs=[first,second],actors=s.fighters;
        if(observe)observe({kind:'effective-input',inputs});
        actors.forEach((a,i)=>remember(a,inputs[i],i));
        if(s.freeze>0){s.freeze--;return;}
        actors.forEach((a,i)=>move(a,actors[1-i],inputs[i],i));
        const [l,r]=actors[0].x<=actors[1].x?actors:[actors[1],actors[0]];
        const minimum=l.spec.push+r.spec.push;
        if(Math.abs(l.y-r.y)<46&&r.x-l.x<minimum){
            const center=clamp((l.x+r.x)/2,l.spec.push+minimum/2,stage.width-r.spec.push-minimum/2);
            l.x=center-minimum/2;r.x=center+minimum/2;
        }
        const contacts=[];
        actors.forEach((a,i)=>{
            const b=actors[1-i],m=a.spec.moves[a.state],hit=attackBox(a);
            if(hit){
                const hurtbox=boxAt(b,hurt(b)),intersects=overlap(hit,hurtbox);
                const eligible=m.level!=='throw'||onGround(b)&&b.stun===0;
                const contact=observe?{kind:'contact',source:'fighter',side:i,target:1-i,move:a.state,
                    age:a.age,hitbox:hit,hurtbox,intersects,eligible}:undefined;
                if(intersects&&eligible){
                    a.hit=true;
                    if(m.windows)a.hitWindow=activeWindow(m,a.age);
                    contacts.push([a,b,m,inputs[1-i],{x:hit.x+hit.w/2,y:hit.y+hit.h/2},1-i,contact]);
                }else if(observe)observe(contact);
            }
        });
        s.projectiles=s.projectiles.filter(p=>{
            p.x+=p.facing*p.spec.speed;p.age++;
            const target=1-p.owner,b=actors[target];
            const hitbox=boxAt(p,p.spec.box),hurtbox=boxAt(b,hurt(b)),intersects=overlap(hitbox,hurtbox);
            const contact=observe?{kind:'contact',source:'projectile',side:p.owner,target,move:'special',
                age:p.age,hitbox,hurtbox,intersects,eligible:true}:undefined;
            if(intersects){
                contacts.push([actors[p.owner],b,p.move,inputs[target],p,target,contact]);return false;
            }
            const remains=p.age<p.spec.life&&p.x>-100&&p.x<stage.width+100;
            if(observe)observe(remains?contact:{...contact,outcome:'miss'});
            return remains;
        });
        contacts.forEach(c=>result(...c));
        actors.forEach(a=>{a.age++;if(training.infiniteMeter)a.meter=a.spec.meter;});
        if(!training.enabled&&(--s.roundTime<=0||actors.some(a=>a.life===0))){
            const [a,b]=actors.map(x=>x.life/x.spec.life);
            s.phase='finish';s.winner=a===b?null:a>b?0:1;
        }
    }
    return {state:s,step,setObserver(callback){observe=callback;}};
}

