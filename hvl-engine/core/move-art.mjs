// Hand-drawn attack art from Codex, laid over the moves in project.json.
// Only pictures change. Every clip keeps its length and every frame keeps its
// collision data, so timing, reach and damage stay exactly as tuned.
//
// To add a fighter: copy their drawings to assets/<id>/moves/ and effects to
// assets/<id>/effects/, then add an entry here.
//   moves    each state drawn as <state>-startup, -contact and -recovery.png
//   more     states with extra drawings: contact:2 also uses -contact-2.png
//   supers   other drawings for a move while it is the full-power super
//   shots    pictures for projectiles, with the pixel that sits on the shot
//   effects  a picture over an attack as it lands, with the pixel that sits on
//            the fighter's ground point. `frames` plays <file>-1.png, -2.png…
const NORMALS=['','crouch-','air-'].flatMap(from=>['lp','mp','hp','lk','mk','hk'].map(button=>from+button));
const THROWS=['throw','reverse-throw','air-throw','reverse-air-throw'];
const ANCHOR=[144,236];
export const MOVE_ART={
    guy:{
        moves:[...NORMALS,...THROWS,'special','advancing-cut','dive-kick','falling-slash','heel-snare','mist-reply','overhead','reed-vault',
            'retreating-cut','rising-slash','sky-bolt','smoke-veil','twin-cut','veil-cut'],
        more:{overhead:{startup:2},'twin-cut':{contact:2},'reed-vault':{contact:2},'ghost-cross':{contact:2}},
        supers:{'twin-cut':'ghost-cross'},
        shots:{special:['bolt',[20,8]],'sky-bolt':['sky-bolt',[20,16]]},
        effects:{'rising-slash':['ascending',[52,220]],'falling-slash':['descending',[0,160]],'veil-cut':['veil-edge',[-75,158]],
            'twin-cut:super':['ghost-cross',[12,158]]},
    },
    'pulseforge-reactor':{
        moves:[...NORMALS,...THROWS,'special','core-launch','flux-guard','jet-hammer','piston-cycle','piston-rush','pulse-beam','pulse-blast',
            'reactor-charge','reactor-stomp','vent-sweep'],
        more:{'piston-cycle':{contact:3},'fusion-drive':{contact:3},'core-launch':{contact:2}},
        supers:{'piston-cycle':'fusion-drive'},
        shots:{special:['reactor-burst',[26,16]]},
        effects:{'pulse-blast':['pulse-arc',[0,224]],'flux-guard':['flux-guard',[-20,157]],'piston-cycle:super':['fusion-ring',[-60,153]]},
    },
};
export const superClip=state=>state+':super';

const PICTURE=['image','crop','offset','scaleX','scaleY','pose','layers'];
const files=(name,phase,count=1)=>Array.from({length:count},(_,i)=>name+'-'+phase+(i?'-'+(i+1):'')+'.png');

// When each drawing starts, in ticks from the start of the move.
function schedule(move,name,more={}){
    const {startup,active,recovery}=move,end=startup+active,out=[];
    const add=(phase,from,length)=>{
        const list=files(name,phase,more[phase]);
        const hits=phase==='contact'&&move.windows?.length===list.length?move.windows:null;
        list.forEach((file,i)=>out.push({from:hits?i?hits[i][0]:from:from+Math.floor(length*i/list.length),file,phase}));
    };
    add('startup',0,startup);add('contact',startup,active);add('recovery',end,recovery);
    return out;
}
function redraw(clip,move,folder,plan){
    const total=move.startup+move.active+move.recovery,frames=[];
    // A long grounded recovery still eases back through the old ready stance.
    const last=clip.frames.at(-1),settle=!last.crop&&move.recovery>=12&&/ready/.test(last.image??'')?total-3:Infinity;
    let tick=0;
    for(const source of clip.frames){
        const end=tick+source.ticks;
        while(tick<end){
            const next=Math.min(end,settle>tick?settle:Infinity,...plan.map(cel=>cel.from).filter(from=>from>tick));
            const was=source.was??source.image;
            if(tick>=settle)frames.push({...source,...last,ticks:next-tick,was});
            else{
                const cel=plan.findLast(item=>item.from<=tick),frame={...source,ticks:next-tick,phase:cel.phase};
                for(const key of PICTURE)delete frame[key];
                frames.push({...frame,image:folder+cel.file,anchor:ANCHOR,was});
            }
            tick=next;
        }
    }
    return {...clip,frames};
}
function redrawFighter(spec){
    const art=MOVE_ART[spec.id],home='assets/'+spec.id+'/';
    if(!art||spec.moveArt)return spec;
    const animations={...spec.animations},moves={...spec.moves},effects={};
    // A clip someone has redrawn in the Studio keeps their pictures.
    const ours=clip=>clip?.frames?.length&&clip.frames.every(frame=>frame.image?.startsWith(home));
    let changed=false;
    for(const state of art.moves){
        const move=spec.moves[state],clip=spec.animations[state];
        if(!move||!ours(clip))continue;
        const folder=home+'moves/',other=art.supers[state];changed=true;
        animations[state]=redraw(clip,move,folder,schedule(move,state,art.more[state]));
        if(other)animations[superClip(state)]=redraw(clip,move,folder,schedule(move,other,art.more[other]));
        const shot=art.shots[state];
        if(shot&&move.projectile)moves[state]={...move,projectile:{...move.projectile,painted:true,visual:{frames:[{image:home+'effects/'+shot[0]+'.png',anchor:shot[1],ticks:1}]}}};
        for(const key of [state,superClip(state)]){
            const [file,anchor,count]=art.effects[key]??[];
            if(file)effects[key]={anchor,images:count?Array.from({length:count},(_,i)=>home+'effects/'+file+'-'+(i+1)+'.png'):[home+'effects/'+file+'.png']};
        }
    }
    return changed?{...spec,animations,moves,moveArt:effects}:spec;
}
export function withMoveArt(project){
    if(!project?.characters?.some(spec=>MOVE_ART[spec.id]&&!spec.moveArt&&spec.moves&&spec.animations))return project;
    return {...project,characters:project.characters.map(spec=>spec.moves&&spec.animations?redrawFighter(spec):spec)};
}

// Which clip to draw for a fighter or a partner: supers can have their own.
export function clipOf(spec,state,finisher){
    const special=superClip(state);
    return finisher&&spec.animations[special]?special:state;
}

// The hand-drawn effect for this moment, or null: which picture, how far it
// has swept open and how strongly it shows. Each hit of a string strikes anew.
export function effectCue(actor){
    const move=actor.spec.moves[actor.state];
    const effect=move&&actor.spec.moveArt?.[clipOf(actor.spec,actor.state,actor.finisher===actor.state)];
    if(!effect)return null;
    const windows=move.windows??[[move.startup,move.startup+move.active-1]],end=windows.at(-1)[1]+1,age=actor.age-1,FADE=6;
    if(age<windows[0][0]||age>=end+FADE)return null;
    const index=windows.findLastIndex(([from])=>age>=from),since=age-windows[index][0],length=end+FADE-windows[0][0];
    const final=index===windows.length-1;
    return {...effect,image:effect.images[Math.min(effect.images.length-1,Math.floor((age-windows[0][0])/length*effect.images.length))],
        open:Math.min(1,(since+1)/3),size:final?1:.78,alpha:age<end?1:1-(age-end+1)/(FADE+1)};
}
export function drawMoveArt(c,actor,x,y,zoom,cache){
    const cue=effectCue(actor);
    if(!cue)return false;
    const image=cache(cue.image);
    if(!image)return false;
    const [ax,ay]=cue.anchor,w=image.width,h=image.height;
    c.save();c.translate(x,y);c.scale(actor.facing*zoom,zoom);c.globalAlpha*=cue.alpha;c.imageSmoothingEnabled=false;
    // Grows about its own middle and sweeps open away from the fighter.
    c.translate(w/2-ax,h/2-ay);c.scale(cue.size,cue.size);c.translate(-w/2,-h/2);
    c.beginPath();c.rect(-2,-2,(w+4)*cue.open,h+4);c.clip();
    c.drawImage(image,0,0);c.restore();
    return true;
}
