// The playable tutorial: a guided training fight, one lesson at a time. The
// lessons and their progress are plain data and logic (no DOM) so tests can
// play them; createTutorialPanel draws the current lesson over the fight, with
// the player's own keys or controller buttons.
import {keyName,PAD_NAMES,BUTTON_LABELS} from './pause.mjs';

export const TUTORIAL={player:'overload',rival:'guy',spacing:200};
const hit=event=>event.kind==='contact'&&event.side===0&&event.outcome==='hit';
const button=(event,ids)=>hit(event)&&ids.includes(String(event.move).replace(/^(crouch|air)-/,''));

// goals: what to do, how many times (`need`), and how it is noticed: `each`
// counts frames of the fight, `event` counts things the engine reports.
// `show` is drawn as buttons: rows of action names; "+" joins buttons pressed
// together, a list plays in order.
export const LESSONS=[
    {id:'walk',title:'Walk',text:'Move toward your opponent, then away.',
        goals:[{label:'Walk toward',show:['toward'],need:24,each:view=>view.toward},
            {label:'Walk away',show:['away'],need:24,each:view=>view.away}]},
    {id:'jump',title:'Jump and crouch',text:'Jump over danger. Crouch to duck under it.',
        goals:[{label:'Jump',show:['jump'],need:1,once:view=>view.air},
            {label:'Crouch',show:['down'],need:24,each:view=>view.crouch}]},
    {id:'dash',title:'Dash',text:'Close the gap fast. Tapping toward twice works too.',
        goals:[{label:'Dash',show:['dash'],need:2,once:view=>view.dash}]},
    {id:'punch',title:'Punch',text:'Get close. Light punches are fast. Heavy ones hurt more.',
        goals:[{label:'Land a light punch',show:['lp'],need:1,event:event=>button(event,['lp'])},
            {label:'Land a heavy punch',show:['hp'],need:1,event:event=>button(event,['hp'])}]},
    {id:'kick',title:'Kick',text:'Three kicks: light, medium and heavy. Land any two.',
        goals:[{label:'Land kicks',show:['lk','/','mk','/','hk'],need:2,event:event=>button(event,['lk','mk','hk'])}]},
    {id:'block',title:'Block',text:'Hold away from your opponent as they attack. Add down to stop low kicks.',dummy:'spar',
        goals:[{label:'Block attacks',show:['away'],need:3,event:event=>event.kind==='contact'&&event.target===0&&event.outcome==='blocked'}]},
    {id:'throw',title:'Throw',text:'Blocking stops hits, but not throws. Stand right next to them.',
        goals:[{label:'Throw them',show:['throw'],need:1,event:event=>hit(event)&&/throw/.test(event.move)}]},
    {id:'special',title:'Special move',text:'Roll down to toward, then punch. The Special button is a shortcut.',
        goals:[{label:'Use your special',show:['down','down+toward','toward','lp'],or:['special'],need:2,event:event=>event.kind==='action'&&event.side===0&&event.move==='special'}]},
    {id:'combo',title:'Combo',text:'Press the next button as each hit lands, so they can’t block in between.',
        goals:[{label:'Land 3 hits in a row',show:['lp','mp','hp'],need:3,best:event=>hit(event)?event.combo:0}]},
    {id:'super',title:'Signature move',text:'Fighting fills the meter at the bottom. Spend it on your biggest attack.',meter:true,
        goals:[{label:'Use your signature',show:['signature'],need:1,event:event=>event.kind==='action'&&event.side===0&&event.move===event.signature}]},
    {id:'spar',title:'Your turn',text:'They fight back now. Use everything you learned.',dummy:'smart-spar',
        goals:[{label:'Land 8 hits',show:[],need:8,event:hit}]},
];

export function createTutorial(lessons=LESSONS){
    let index=0,counts=[],was=[],doneAt=null,ticks=0;
    const start=()=>{const lesson=lessons[index];counts=(lesson?.goals??[]).map(()=>0);was=counts.map(()=>true);doneAt=null;};
    const add=(i,to)=>{
        const goal=lessons[index].goals[i];
        counts[i]=Math.min(goal.need,Math.max(counts[i],to));
        if(doneAt===null&&lessons[index].goals.every((item,j)=>counts[j]>=item.need))doneAt=ticks;
    };
    start();
    return {
        // A cleared lesson stays up for a moment before the next one.
        PRAISE:75,
        get index(){return index;},
        get total(){return lessons.length;},
        get lesson(){return lessons[index]??null;},
        get counts(){return [...counts];},
        get cleared(){return doneAt!==null;},
        get finished(){return index>=lessons.length;},
        observe(event){
            if(this.finished||doneAt!==null)return;
            lessons[index].goals.forEach((goal,i)=>{
                if(goal.event?.(event))add(i,counts[i]+1);
                if(goal.best)add(i,goal.best(event));
            });
        },
        // One frame of the fight; true when a new lesson begins (or all are done).
        tick(view){
            if(this.finished)return false;
            ticks++;
            if(doneAt!==null){
                if(ticks-doneAt<this.PRAISE)return false;
                index++;start();return true;
            }
            lessons[index].goals.forEach((goal,i)=>{
                if(goal.each?.(view))add(i,counts[i]+1);
                // `once` counts separate times, not every frame of one.
                if(goal.once){const now=!!goal.once(view);if(now&&!was[i])add(i,counts[i]+1);was[i]=now;}
            });
            return false;
        },
        skip(){if(!this.finished){index++;start();}},
    };
}
// What the lessons look at, from the fight's own state.
export function tutorialView(match,input={}){
    const [me,foe]=match.state.fighters,right=me.facing===1,ground=me.y>=0;
    return {toward:!!(right?input.right:input.left)&&ground,away:!!(right?input.left:input.right)&&ground,
        air:me.y<0&&!me.stun,crouch:!!input.down&&ground&&!me.stun,dash:me.mobilityAction?.key==='dash'||me.state==='dash',
        gap:Math.abs(foe.x-me.x)};
}

// ---- Drawing --------------------------------------------------------------
const NAMES={toward:'Toward',away:'Away',down:'Down',jump:'Up',dash:'Dash',throw:'Throw',special:'Special',signature:'Signature',
    lp:'Light punch',mp:'Medium punch',hp:'Heavy punch',lk:'Light kick',mk:'Medium kick',hk:'Heavy kick'};
const ARROW={down:'↓',jump:'↑',left:'←',right:'→','down+right':'↘','down+left':'↙'};
// One button to press as {key,name}: the player's key, their controller's
// button, or the touch screen's label. Directions follow which way they face.
export function promptFor(token,{device='keys',keys={},pad={},facing=1}={}){
    const parts=token.split('+').map(part=>part==='toward'?(facing===1?'right':'left'):part==='away'?(facing===1?'left':'right'):part);
    const name=token.split('+').map(part=>NAMES[part]??part).join(' + ');
    const direction=ARROW[parts.join('+')];
    const find=(map,action)=>Object.entries(map).find(([,bound])=>bound===action||action==='hp'&&bound==='arcade-heavy')?.[0];
    if(device!=='keys'&&direction)return {key:direction,name};
    if(device==='touch')return {key:BUTTON_LABELS[parts[0]]??parts[0].toUpperCase(),name};
    const names=parts.map(part=>{
        const code=find(device==='pad'?pad:keys,part);
        return code===undefined?null:device==='pad'?PAD_NAMES[code]??'Button '+code:keyName(code);
    });
    return {key:names.every(Boolean)?names.join(' + '):'Not set',name};
}
export function createTutorialPanel({host,onSkip,doc=document}){
    const el=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const root=el('section','tutorial');root.hidden=true;root.setAttribute('aria-live','polite');
    host.append(root);
    let painted='';
    return {
        element:root,
        hide(){root.hidden=true;painted='';},
        paint(tutorial,input){
            const lesson=tutorial.lesson;
            if(!lesson){this.hide();return;}
            const key=JSON.stringify([tutorial.index,tutorial.counts,tutorial.cleared,input.device,input.facing,input.keys,input.pad]);
            root.hidden=false;
            if(key===painted)return;
            painted=key;
            root.classList.toggle('cleared',tutorial.cleared);
            const head=el('div','tutorial-head');
            head.append(el('span','tutorial-step',(tutorial.index+1)+' / '+tutorial.total),el('h2','',tutorial.cleared?'Nice!':lesson.title));
            const skip=el('button','tutorial-skip','Skip');skip.type='button';skip.title='Skip this lesson';
            skip.onclick=()=>{skip.blur();onSkip();};head.append(skip);
            const goals=el('div','tutorial-goals');
            lesson.goals.forEach((goal,i)=>{
                const count=tutorial.counts[i],done=count>=goal.need,row=el('div','tutorial-goal'+(done?' done':''));
                // Holding something fills a bar; doing something counts up.
                row.append(el('span','tutorial-check',done?'✓':''),el('span','tutorial-label',goal.label+(goal.each||goal.need===1?'':'  '+count+' / '+goal.need)));
                const show=el('span','tutorial-keys');
                const draw=list=>list.forEach(token=>{
                    if(token==='/'){show.append(el('i','','or'));return;}
                    const prompt=promptFor(token,input),chip=el('span','tutorial-key');
                    chip.append(el('kbd','',prompt.key),el('small','',prompt.name));show.append(chip);
                });
                draw(goal.show);
                if(goal.or){show.append(el('i','','or'));draw(goal.or);}
                row.append(show);
                if(goal.each){const bar=el('span','tutorial-bar');bar.style.setProperty('--done',String(count/goal.need));row.append(bar);}
                goals.append(row);
            });
            root.replaceChildren(head,el('p','tutorial-text',lesson.text),goals);
        },
    };
}
