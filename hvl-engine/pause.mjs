import {FINISHERS,TRAIT_TIPS} from './core/fighter-traits.mjs';
// Pause menu for the full-screen fight view: Resume, Move List, Controls,
// Fullscreen, Training settings and Quit. The builders at the top are pure
// (no DOM) so tests can check them; createPauseMenu wires the overlay.
// Move lists are generated from each fighter's project.json commands and
// moves plus combo-recipes.mjs, so new moves show up without edits here.

// Numpad notation, drawn for a fighter facing right (6 = toward, 4 = away).
export const ARROWS={1:'↙',2:'↓',3:'↘',4:'←',5:'',6:'→',7:'↖',8:'↑',9:'↗'};
export const BUTTON_LABELS={lp:'LP',mp:'MP',hp:'HP',mk:'MK','arcade-heavy':'HP',lk:'LK',hk:'HK',special:'SP',signature:'SIG',
    throw:'THROW',dash:'DASH',jump:'↑',tag:'TAG',assist:'ASSIST',pushblock:'PUSHBLOCK'};
export const ACTION_LABELS={left:'Left (walk / guard)',right:'Right (walk / guard)',down:'Crouch',jump:'Jump',
    lp:'Light punch (LP)',mp:'Medium punch (MP)','arcade-heavy':'Heavy punch (HP)',hp:'Heavy punch (HP)',lk:'Light kick (LK)',
    mk:'Medium kick (MK)',hk:'Heavy kick (HK)',special:'Special (SP)',signature:'Signature (SIG)',throw:'Throw',dash:'Dash',
    pushblock:'Pushblock',tag:'Tag partner',assist:'Call assist'};
// Moves everyone has (core/arcade-rules.mjs, core/impact.mjs). The gauge at
// the bottom of the fight is split into quarters.
export const UNIVERSAL=[
    ['Short hop','Tap Jump and let go at once'],
    ['Dash jump','Jump during a forward dash'],
    ['Air dash','Dash in the air, toward or away'],
    ['Super jump','Down, then Jump'],
    ['Rush Cancel','Dash as a ground attack connects · 1 quarter, then 2, then 3'],
    ['Special jump cancel','Jump as a close special hits · once per combo'],
    ['Perfect Guard','Start holding away just before the hit'],
    ['Combo Breaker','Pushblock while being hit · 2 quarters'],
    ['Air recovery','Jump with a direction as the stun ends'],
    ['Throw escape','Throw as soon as you are grabbed'],
    ['Guard Break','Blocking too much opens you up. The GUARD bar warns you'],
];
// And these with a partner on the bench.
export const TEAM_MOVES=[
    ['Tag','Tag while standing free'],
    ['Combo Tag','Tag as a ground attack connects · 1 quarter'],
    ['Forced Switch','Hold away and Tag as a ground attack connects · 2 quarters'],
    ['Strike assist','Assist'],
    ['Rush assist','Hold toward and Assist · closes the distance'],
    ['Launch assist','Hold ↓ and Assist · knocks them up'],
    ['Team Super','Assist during your super · your partner joins in'],
    ['Red health','Some of the damage you take heals while you rest on the bench'],
];
const ACTION_ORDER=['left','right','down','jump','lp','mp','arcade-heavy','hp','lk','mk','hk','special','signature','throw','dash','pushblock','tag','assist'];
const MOVEMENT={dash:'Dash',backdash:'Back dash','super-jump':'Super jump','air-boost':'Air dash'};
export const SECTION_ORDER=['Specials','Signature','Command normals','Normals','Throws','Movement'];
const DIRECTION_GROUPS=[['123','↓'],['789','↑'],['147','←'],['369','→']];
export const PAD_NAMES={0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',6:'LT',7:'RT',8:'View',9:'Menu / Start',
    10:'Left stick',11:'Right stick',12:'D-pad up',13:'D-pad down',14:'D-pad left',15:'D-pad right'};
const NAMED_KEYS={ShiftLeft:'Left Shift',ShiftRight:'Right Shift',ControlLeft:'Left Ctrl',ControlRight:'Right Ctrl',
    AltLeft:'Left Alt',AltRight:'Right Alt',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',
    BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'=',Backquote:'`',Space:'Space',Enter:'Enter',Tab:'Tab',
    ArrowLeft:'Left arrow',ArrowRight:'Right arrow',ArrowUp:'Up arrow',ArrowDown:'Down arrow',
    NumpadDecimal:'Num .',NumpadEnter:'Num Enter',NumpadAdd:'Num +',NumpadSubtract:'Num -',
    NumpadMultiply:'Num *',NumpadDivide:'Num /'};

const humanize=id=>String(id).replace(/[-_]+/g,' ').replace(/^./,c=>c.toUpperCase());
export function keyName(code){
    if(Object.hasOwn(NAMED_KEYS,code))return NAMED_KEYS[code];
    const match=/^(?:Key|Digit)([A-Z0-9])$/.exec(code)??/^Numpad(\d)$/.exec(code);
    if(match)return (code.startsWith('Numpad')?'Num ':'')+match[1];
    return String(code);
}
export const buttonLabel=button=>BUTTON_LABELS[button]??String(button).toUpperCase();

// One arrow for a set of directions that share a row or column (1/2/3 is
// "any down"), otherwise every direction in order.
export function directionSymbol(directions){
    const set=[...new Set(directions.filter(d=>d!==undefined&&d!==null).map(String))].filter(d=>d!=='5').sort();
    if(!set.length)return '';
    const joined=set.join('');
    for(const [group,symbol] of DIRECTION_GROUPS)if(joined===group)return symbol;
    return set.map(d=>ARROWS[d]??d).join('/');
}
// "↓↘→ + LP", "← + SP", "→→". `directions` lets merged commands share one entry.
export function inputNotation(command,directions=[command.direction]){
    const motion=(command.motion??[]).map(String);
    let dir=directionSymbol(directions);
    if(motion.length&&directions.length===1&&String(directions[0])===motion.at(-1))dir='';
    const arrows=motion.map(d=>ARROWS[d]??'').join('')+dir;
    const buttons=(command.buttons??[]).filter(button=>!(button==='jump'&&arrows.endsWith('↑'))).map(buttonLabel);
    if(!buttons.length)return arrows;
    return arrows?arrows+' + '+buttons.join(' + '):buttons.join(' + ');
}
// Combo-route steps from combo-recipes.mjs in the same notation.
export function stepNotation(step){
    if(step.jump)return '↑';
    const air=/^Air\b/.test(step.keys??'');
    const motion=step.motion?String(step.motion).split('').map(d=>ARROWS[d]??'').join(''):'';
    const dir=step.direction==='toward'?'→':step.direction==='away'?'←':step.down?'↓':'';
    const arrows=motion+dir;
    if(!step.button)return step.keys??'';
    return (air?'Air ':'')+(arrows?arrows+' + ':'')+buttonLabel(step.button);
}
// `inputs` maps move ids to their listed input, so a step done with the SP / SIG
// shortcut reads as the move's motion instead.
export function routeNotation(route,inputs=null){
    return route.steps.map(step=>{
        const input=['special','signature'].includes(step.button)&&inputs?.get(step.move);
        return input?(/^Air\b/.test(step.keys??'')?'Air ':'')+input:stepNotation(step);
    }).join(' › ');
}

// Keys bound to the given buttons, e.g. "I / U". Without a fighter that uses
// the separate arcade heavy button, its key (O) sends HP.
export function buttonKeys(bindings,buttons,usesArcadeHeavy=false){
    if(!bindings)return '';
    return buttons.map(button=>Object.entries(bindings).filter(([,action])=>action===button||
        !usesArcadeHeavy&&button==='hp'&&action==='arcade-heavy').map(([code])=>keyName(code)).join(' / ')).filter(Boolean).join(' + ');
}
// Direction keys for the arrows at the start of an input, facing right:
// "↓↘→" with W/A/S/D reads "S, S+D, D".
const ARROW_ACTIONS={'↓':['down'],'↑':['jump'],'←':['left'],'→':['right'],'↙':['down','left'],'↘':['down','right'],'↖':['jump','left'],'↗':['jump','right']};
const LEADING_ARROWS=/^[↓↑←→↙↘↖↗]+/;
export function directionKeys(bindings,input){
    if(!bindings)return '';
    const arrows=LEADING_ARROWS.exec(input??'')?.[0]??'';
    const first=action=>{const found=Object.entries(bindings).find(([,bound])=>bound===action);return found?keyName(found[0]):'';};
    return [...arrows].map(arrow=>ARROW_ACTIONS[arrow].map(first).filter(Boolean).join('+')).filter(Boolean).join(', ');
}
// The whole key sequence for an input: "S, S+D, D + I / U".
export function inputKeys(bindings,input,buttons,usesArcadeHeavy=false){
    const directions=directionKeys(bindings,input);
    const pressed=buttonKeys(bindings,buttons.filter(button=>!(button==='jump'&&/↑$/.test(LEADING_ARROWS.exec(input??'')?.[0]??''))),usesArcadeHeavy);
    return directions&&pressed?directions+' + '+pressed:directions||pressed;
}
function moveName(fighter,moveId){
    return fighter.moves?.[moveId]?.name??MOVEMENT[moveId]??humanize(moveId);
}
function categorize(fighter,command,moveId){
    const buttons=command.buttons??[],move=fighter.moves?.[moveId];
    // Moves that only exist in an alter form (B's Crimson Cataclysm) are specials
    // even when they share the signature button.
    if(move?.alterOnly&&moveId!==fighter.signature)return 'Specials';
    if(moveId===fighter.signature||buttons.includes('signature'))return 'Signature';
    if(MOVEMENT[moveId]||command.trigger==='direction')return 'Movement';
    if(buttons.includes('throw'))return 'Throws';
    if(move?.technique||command.motion?.length||buttons.includes('special')||move?.projectile||moveId==='special')return 'Specials';
    return 'Command normals';
}
// {id,name,sections:[{title,entries:[{id,name,input,where,keys}]}],routes:[{name,input,meter}]}
export function buildMoveList(fighter,{recipes=[],bindings=null}={}){
    const moves=fighter.moves??{},commands=fighter.commands??[];
    const usesArcadeHeavy=commands.some(command=>command.buttons?.includes('arcade-heavy'));
    const sections=new Map(SECTION_ORDER.map(title=>[title,[]]));
    const seen=new Map();
    const add=(title,moveId,input,buttons,posture)=>{
        const entry={id:moveId,name:moveName(fighter,moveId),input,where:moves[moveId]?.flightOnly?'Flight':posture==='air'?'Air':moves[moveId]?.alterOnly?'Alter form':'',
            keys:inputKeys(bindings,input,buttons,usesArcadeHeavy)};
        const key=title+'|'+entry.name+'|'+entry.input+'|'+entry.where;
        const existing=seen.get(key);
        if(existing){
            // Same input on another button (HP and the arcade heavy key): list both keys.
            existing.buttons=[...new Set([...existing.buttons,...buttons])];
            const either=[...new Set(existing.buttons.flatMap(button=>buttonKeys(bindings,[button],usesArcadeHeavy).split(' / ')).filter(Boolean))].join(' / ');
            const directions=directionKeys(bindings,input);
            existing.keys=directions&&either?directions+' + '+either:directions||either;
            return;
        }
        Object.defineProperty(entry,'buttons',{value:[...buttons],writable:true,enumerable:false});
        seen.set(key,entry);sections.get(title).push(entry);
    };
    // The plain throw comes first in its section.
    if(moves.throw)add('Throws','throw','THROW',['throw'],'ground');
    // Every special is listed by its own input; the SP / SIG shortcut buttons
    // are left out of the list when the move has one.
    const shortcut=command=>!command.motion?.length&&(command.buttons??[]).some(button=>button==='special'||button==='signature');
    const hasMotion=new Set(commands.filter(command=>!shortcut(command)).map(command=>command.move??command.action));
    // Fighters without their own special command use the engine default: quarter circle forward and any attack.
    if(moves.special&&!hasMotion.has('special')){
        add('Specials','special','↓↘→ + any punch or kick',[],'ground');
        const entry=sections.get('Specials').at(-1);
        if(bindings)entry.keys=directionKeys(bindings,entry.input)+' + any attack key';
    }
    // Commands that differ only by direction (1/2/3 = any down) share a row.
    const groups=new Map();
    for(const command of commands){
        const moveId=command.move??command.action;
        if(!moveId||fighter.alterOf&&moves[moveId]?.transform)continue;
        if(shortcut(command)&&(hasMotion.has(moveId)||moveId==='special'))continue;
        const key=JSON.stringify([moveId,command.buttons??[],command.motion??[],command.posture??'',command.trigger??'']);
        const group=groups.get(key)??{command,moveId,directions:[]};
        group.directions.push(command.direction);
        groups.set(key,group);
    }
    for(const {command,moveId,directions} of groups.values())
        add(categorize(fighter,command,moveId),moveId,inputNotation(command,directions),command.buttons??[],command.posture);
    for(const button of ['lp','mp','hp','lk','mk','hk']){
        const pressed=usesArcadeHeavy&&button==='hp'?'hp':button;
        if(moves[button])add('Normals',button,buttonLabel(button),[pressed],'ground');
        if(moves['crouch-'+button])add('Normals','crouch-'+button,'↓ + '+buttonLabel(button),[pressed],'ground');
        if(moves['air-'+button])add('Normals','air-'+button,buttonLabel(button),[pressed],'air');
    }
    const inputs=new Map(),entryKeys=new Map();
    for(const title of ['Specials','Signature','Command normals'])
        for(const entry of sections.get(title))if(!inputs.has(entry.id)){inputs.set(entry.id,entry.input);entryKeys.set(entry.id,entry.keys);}
    // Keys for each combo step, read the same way as the table rows.
    const routeKeys=route=>bindings?route.steps.map(step=>{
        if(['special','signature'].includes(step.button)&&entryKeys.has(step.move))return entryKeys.get(step.move);
        if(step.jump)return buttonKeys(bindings,['jump']);
        return inputKeys(bindings,stepNotation(step).replace(/^Air /,''),step.button?[step.button]:[],usesArcadeHeavy);
    }).join(' › '):'';
    return {
        id:fighter.id,name:fighter.name??fighter.id,
        sections:[...sections].filter(([,entries])=>entries.length).map(([title,entries])=>({title,entries})),
        routes:recipes.filter(route=>route.fighter===fighter.id).map(route=>({name:route.name,input:routeNotation(route,inputs),keys:routeKeys(route),meter:route.meter??0})),
    };
}
// ---- Command list look ----------------------------------------------------
// An input like "↓↘→ + LP" as tokens the overlay draws as icons: direction
// circles, arcade buttons coloured by strength, + and / between them.
const BUTTON_STYLE={LP:'punch light',MP:'punch medium',HP:'punch heavy',LK:'kick light',MK:'kick medium',HK:'kick heavy',
    SP:'special',SIG:'signature'};
export function inputTokens(text){
    const tokens=[];
    for(const part of String(text??'').split(/(\s*\+\s*|\s*\/\s*|[↓↑←→↙↘↖↗])/)){
        if(!part||!part.trim())continue;
        const word=part.trim();
        if(/^[↓↑←→↙↘↖↗]$/.test(word))tokens.push({type:'direction',value:word});
        else if(word==='+')tokens.push({type:'plus'});
        else if(word==='/')tokens.push({type:'or'});
        else if(/^[A-Z]{2,9}$/.test(word))tokens.push({type:'button',value:word,style:BUTTON_STYLE[word]??'other'});
        else tokens.push({type:'text',value:word});
    }
    return tokens;
}
// The usual fighting-game name for the motion an input starts with.
const MOTION_NAMES={'↓↘→':'Quarter-circle forward','↓↙←':'Quarter-circle back','→↓↘':'Dragon punch motion',
    '←↓↙':'Reverse dragon punch motion','←↙↓↘→':'Half-circle forward','→↘↓↙←':'Half-circle back',
    '→↓':'Forward, down','←↓':'Back, down','↓↓':'Down, down','→→':'Tap forward twice','←←':'Tap back twice',
    '↓↑':'Down, then up','↓→':'Down, forward','↓←':'Down, back'};
export function motionName(text){
    const arrows=/^[↓↑←→↙↘↖↗]+/.exec(String(text??''))?.[0]??'';
    return MOTION_NAMES[arrows]??'';
}
// What each section is called on screen (the builder's titles stay short).
export const SECTION_NAMES={Specials:'Special Moves',Signature:'Signature Super','Command normals':'Command Attacks',
    Normals:'Normal Attacks',Throws:'Throws',Movement:'Movement'};

// [{action,label,keys:[...]}] for one side's keyboard bindings.
export function controlsList(bindings){
    const byAction=new Map();
    for(const [code,action] of Object.entries(bindings??{})){
        if(!action)continue;
        if(!byAction.has(action))byAction.set(action,[]);
        byAction.get(action).push(keyName(code));
    }
    const rank=action=>{const index=ACTION_ORDER.indexOf(action);return index<0?ACTION_ORDER.length:index;};
    return [...byAction].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b))
        .map(([action,keys])=>({action,label:ACTION_LABELS[action]??humanize(action),keys}));
}
// P1 and P2 side by side: [{action,label,p1:[...],p2:[...]}]. Actions with the
// same label (P1's arcade heavy key and P2's HP) share one row.
export function controlsTable(p1,p2){
    const rows=new Map(),byLabel=new Map();
    for(const [side,list] of [['p1',controlsList(p1)],['p2',controlsList(p2)]])for(const row of list){
        const existing=rows.get(row.action)??byLabel.get(row.label);
        const target=existing??{action:row.action,label:row.label,p1:[],p2:[]};
        if(!existing){rows.set(row.action,target);byLabel.set(row.label,target);}
        target[side]=[...new Set([...target[side],...row.keys])];
    }
    const rank=action=>{const index=ACTION_ORDER.indexOf(action);return index<0?ACTION_ORDER.length:index;};
    return [...rows.values()].sort((a,b)=>rank(a.action)-rank(b.action)||a.action.localeCompare(b.action));
}
export function gamepadList(padMap){
    const rows=controlsList(Object.fromEntries(Object.entries(padMap??{}).map(([button,action])=>[button,action])))
        .map(row=>({...row,keys:row.keys.map(button=>PAD_NAMES[button]??'Button '+button)}));
    return [{action:'move',label:'Move / jump / crouch',keys:['Left stick','D-pad']},...rows.filter(row=>!['left','right','down','jump'].includes(row.action)),
        {action:'pause',label:'Pause',keys:[PAD_NAMES[9]]}];
}

// ---- Overlay ------------------------------------------------------------
const NAV={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
    Enter:'ok',NumpadEnter:'ok',KeyU:'ok',Space:'ok',Escape:'back',Backspace:'back'};

// `heading` and `itemsFor(context)` let the same panel serve as the title's
// How to Play (Move List and Controls only).
export function createPauseMenu({host,getContext,canOpen=()=>true,onOpen,onClose,onQuit,onSelect,onShare,onTrainingSettings,onSkipLesson,onEscape,
    heading='Paused',itemsFor=null,doc=document,win=window}){
    const el=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;
        if(text!==undefined)node.textContent=text;return node;};
    // Input text with each run of arrows in a larger span, so motions read at a glance.
    const withArrows=(node,text)=>{
        node.textContent='';
        for(const part of String(text).split(/([↓↑←→↙↘↖↗]+)/))if(part)
            node.append(/^[↓↑←→↙↘↖↗]+$/.test(part)?el('span','arrows',part):doc.createTextNode(part));
        return node;
    };
    const root=el('div','pause');root.hidden=true;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',heading);
    const box=el('div','pause-box');
    const title=el('h2','pause-title',heading);
    const list=el('div','pause-list');
    const view=el('section','pause-view');view.hidden=true;
    const viewTitle=el('h3','pause-view-title'),tabs=el('div','pause-tabs'),body=el('div','pause-body');
    const foot=el('div','pause-foot'),back=el('button','pause-back','Back'),hint=el('span','pause-hint');
    back.type='button';back.onclick=()=>handle('back');
    foot.append(back,hint);view.append(viewTitle,tabs,body,foot);
    box.append(title,list,view);root.append(box);host.append(root);
    root.addEventListener('pointerdown',event=>{if(event.target===root)event.preventDefault();});

    let isOpen=false,screen='main',index=0,tab=0,items=[],context=null;
    const fullscreenOn=()=>!!doc.fullscreenElement;
    function menuItems(){
        if(itemsFor)return itemsFor(context);
        return [{id:'resume',label:'Resume'},{id:'moves',label:'Move List'},{id:'controls',label:'Controls'},
            {id:'fullscreen',label:'Fullscreen: '+(fullscreenOn()?'On':'Off')},
            ...(context?.training?[{id:'training',label:'Training settings'}]:[]),
            ...(context?.lesson?[{id:'skip',label:'Skip this lesson'}]:[]),
            // Back to the fighter picks for this mode (Training and Versus; not Arcade).
            ...(onShare?[{id:'share',label:'Share match'}]:[]),
            ...(context?.select?[{id:'select',label:'Character Select'}]:[]),
            {id:'quit',label:'Quit to Main Menu'}];
    }
    function paintMain(){
        list.replaceChildren(...items.map((item,i)=>{
            const button=el('button','pause-item'+(i===index?' active':''),item.label);
            button.type='button';button.dataset.item=item.id;
            button.onclick=()=>{index=i;choose();};
            // Hover only moves the highlight: rebuilding the buttons under the
            // pointer would swallow the click that follows.
            button.onpointerenter=()=>{
                index=i;
                for(const other of list.children)other.classList.toggle('active',other===button);
            };
            return button;
        }));
    }
    function showMain(){
        screen='main';title.textContent=heading;list.hidden=false;view.hidden=true;
        items=menuItems();index=Math.min(index,items.length-1);paintMain();
    }
    function paintTabs(){
        const fighters=context?.fighters??[];
        tabs.hidden=screen!=='moves'||fighters.length<2;
        tabs.replaceChildren(...(screen==='moves'?fighters:[]).map((fighter,i)=>{
            const button=el('button','pause-tab'+(i===tab?' active':''),fighter.label);
            button.type='button';button.onclick=()=>{tab=i;paintView();};
            return button;
        }));
    }
    function row(cells,head=false,arrowColumn=false){
        const tr=el('tr');
        cells.forEach((cell,i)=>tr.append(!head&&i===1&&arrowColumn?withArrows(el('td'),cell):el(head?'th':'td','',cell)));
        return tr;
    }
    function table(head,rows,arrowColumn=false,extra=''){
        const node=el('table','pause-table'+(extra?' '+extra:''));
        node.append(row(head,true),...rows.map(cells=>row(cells,false,arrowColumn)));
        return node;
    }
    // An input drawn as icons (see inputTokens); `where` (Air, Alter form) leads as a tag.
    function inputIcons(text,where=''){
        const line=el('div','ml-input');
        if(where)line.append(el('span','ml-where',where));
        for(const token of inputTokens(text)){
            if(token.type==='direction')line.append(el('span','ml-dir',token.value));
            else if(token.type==='plus')line.append(el('span','ml-plus','+'));
            else if(token.type==='or')line.append(el('span','ml-or','or'));
            else if(token.type==='button')line.append(el('span','ml-btn '+token.style,token.value));
            else line.append(el('span','ml-text',token.value));
        }
        return line;
    }
    function paintMoves(){
        const fighter=context.fighters[tab];
        if(!fighter){body.replaceChildren(el('p','','No fighter selected.'));return;}
        const moveList=buildMoveList(fighter.spec,{recipes:context.recipes,bindings:context.bindings?.[fighter.side]});
        // The tabs name the fighter; the header shows who this list is for.
        viewTitle.textContent='';
        const header=el('div','ml-header');
        const face=el('img','ml-face');face.alt='';face.src='assets/portraits/'+fighter.spec.id+'.png';
        face.onerror=()=>{face.hidden=true;};
        const named=el('div','ml-named');
        named.append(el('div','ml-name',fighter.label??moveList.name),el('div','ml-sub','Command List · '+(fighter.side?'Player 2':'Player 1')+' keys'));
        header.append(face,named);
        const legend=el('p','pause-note ml-legend','Inputs are shown facing right: → is toward the opponent, ← is away.');
        const parts=[header,legend];
        const finisher=fighter.spec.abilityVersion&&FINISHERS[fighter.spec.id];
        if(finisher)parts.push(el('p','pause-note ml-legend',TRAIT_TIPS[fighter.spec.id]));
        if(finisher)parts.push(el('p','pause-note ml-legend',finisher.name+' · HP + HK together on the ground at 100 meter. Can cancel a connected normal. Shares the cooldown of '+(fighter.spec.moves[finisher.move]?.name??finisher.move)+'.'));
        if(finisher)parts.push(el('p','pause-note ml-legend','Air combo · MK → ↓ + HP → jump → LP → MP → HK. Press each attack as the last one hits.'));
        if(finisher){
            for(const [title,moves] of [['Every fighter',UNIVERSAL],['Team fights',TEAM_MOVES]]){
                const block=el('section','ml-section');
                block.append(el('h4','ml-banner',title));
                for(const [name,how] of moves){
                    const row=el('div','ml-row'),left=el('div','ml-left'),right=el('div','ml-right');
                    left.append(el('div','ml-move',name));right.append(el('div','ml-caption',how));
                    row.append(left,right);block.append(row);
                }
                parts.push(block);
            }
        }
        for(const section of moveList.sections){
            const block=el('section','ml-section');
            block.append(el('h4','ml-banner',SECTION_NAMES[section.title]??section.title));
            for(const entry of section.entries){
                const move=fighter.spec.moves[entry.id];
                const row=el('div','ml-row'),left=el('div','ml-left'),right=el('div','ml-right');
                left.append(el('div','ml-move',entry.name));
                if(move?.technique)left.append(el('div','ml-note',move.technique+(move.cooldown?' Cooldown '+(move.cooldown/60).toFixed(1)+'s.':'')));
                right.append(inputIcons(entry.input,entry.where));
                const caption=[motionName(entry.input),entry.keys].filter(Boolean).join(' · ');
                if(caption)right.append(el('div','ml-caption',caption));
                row.append(left,right);block.append(row);
            }
            parts.push(block);
        }
        if(moveList.routes.length){
            const block=el('section','ml-section');
            block.append(el('h4','ml-banner','Combos'));
            moveList.routes.forEach((route,index)=>{
                const row=el('div','ml-combo'),top=el('div','ml-combo-top');
                top.append(el('span','ml-combo-no',String(index+1)),el('span','ml-move',route.name));
                if(route.meter)top.append(el('span','ml-meter',route.meter+' meter'));
                row.append(top);
                const steps=el('div','ml-steps');
                route.input.split(' › ').forEach((step,i)=>{
                    if(i)steps.append(el('span','ml-next','›'));
                    const air=/^Air /.test(step);
                    steps.append(inputIcons(step.replace(/^Air /,''),air?'Air':''));
                });
                row.append(steps);
                if(route.keys)row.append(el('div','ml-caption',route.keys));
                block.append(row);
            });
            parts.push(block);
        }
        body.replaceChildren(...parts);
    }
    function paintControls(){
        viewTitle.textContent='';
        const [p1,p2]=context.bindings??[{},{}];
        const pad=gamepadList(context.pad);
        body.replaceChildren(
            el('h4','','Keyboard'),
            table(['Action','Player 1','Player 2'],controlsTable(p1,p2).map(entry=>[entry.label,entry.p1.join(' / ')||'—',entry.p2.join(' / ')||'—']),false,'pause-keys'),
            el('p','pause-note','Esc pauses. Tap a direction twice to dash; ↓ then ↑ super jumps. Hold away from the opponent to guard. Change any button in Options › Buttons.'),
            el('h4','','Gamepad'),
            table(['Action','Button'],pad.map(entry=>[entry.label,entry.keys.join(' / ')]),false,'pause-keys'),
            el('p','pause-note','The first two connected controllers play as Player 1 and Player 2 (standard layout). Menu / Start pauses; in this menu use the D-pad, A to choose and B to go back.'));
    }
    function paintView(){
        paintTabs();
        if(screen==='moves')paintMoves();else paintControls();
        hint.textContent=screen==='moves'&&context.fighters.length>1?'A / D switch fighter · W / S scroll · Esc back':'W / S scroll · Esc back';
    }
    function showView(next){
        screen=next;title.textContent=next==='moves'?'Move List':'Controls';
        list.hidden=true;view.hidden=false;body.scrollTop=0;paintView();
    }
    async function toggleFullscreen(){
        try{
            if(fullscreenOn())await doc.exitFullscreen();
            else{
                await doc.documentElement.requestFullscreen({navigationUI:'hide'});
                // Keep Esc for the pause menu; holding Esc still leaves fullscreen.
                await win.navigator?.keyboard?.lock?.(['Escape']).catch?.(()=>{});
            }
        }catch{}
        if(isOpen&&screen==='main')showMain();
    }
    doc.addEventListener('fullscreenchange',()=>{
        if(!fullscreenOn())win.navigator?.keyboard?.unlock?.();
        if(isOpen&&screen==='main')showMain();
    });
    function choose(){
        const item=items[index];
        if(!item)return;
        if(item.id==='resume')close();
        else if(item.id==='moves'||item.id==='controls')showView(item.id);
        else if(item.id==='fullscreen')void toggleFullscreen();
        else if(item.id==='training'){close();onTrainingSettings?.();}
        else if(item.id==='skip'){close();onSkipLesson?.();}
        else if(item.id==='share'){close();onShare();}
        else if(item.id==='select'){close(false);onSelect?.();}
        else if(item.id==='quit'){close(false);onQuit?.();}
    }
    function handle(action){
        if(!isOpen)return;
        if(screen==='main'){
            if(action==='up'||action==='down'){
                index=(index+(action==='up'?items.length-1:1))%items.length;paintMain();
            }else if(action==='ok')choose();
            else if(action==='back')close();
            return;
        }
        if(action==='back'){showMain();return;}
        if(action==='up'||action==='down')body.scrollBy?.({top:action==='up'?-80:80});
        if(screen==='moves'&&(action==='left'||action==='right')&&context.fighters.length>1){
            const count=context.fighters.length;
            tab=(tab+(action==='left'?count-1:1))%count;body.scrollTop=0;paintView();
        }
    }
    function open(){
        if(isOpen||!canOpen())return;
        context=getContext?.()??{fighters:[]};
        isOpen=true;index=0;tab=0;
        doc.activeElement?.blur?.();
        root.hidden=false;showMain();
        onOpen?.();
    }
    function close(resume=true){
        if(!isOpen)return;
        isOpen=false;root.hidden=true;screen='main';
        onClose?.(resume);
    }
    // Capture phase, so while the menu is open no key reaches fighter input.
    win.addEventListener('keydown',event=>{
        if(!isOpen){
            if(event.code!=='Escape'||event.repeat)return;
            if(event.target?.matches?.('select,textarea,input:not([type="checkbox"])'))return;
            if(onEscape?.()){event.preventDefault();event.stopPropagation();return;}
            if(!canOpen())return;
            event.preventDefault();event.stopPropagation();open();
            return;
        }
        if(event.ctrlKey||event.metaKey||event.altKey)return;
        event.stopPropagation();
        const action=NAV[event.code];
        if(!action)return;
        event.preventDefault();
        if(event.repeat&&(action==='ok'||action==='back'))return;
        handle(action);
    },true);
    win.addEventListener('keyup',event=>{if(isOpen)event.stopPropagation();},true);
    // Gamepads: Menu/Start toggles; while open the D-pad/stick, A and B navigate.
    const padState=new Map();
    function poll(pads){
        for(const pad of pads??[]){
            if(!pad)continue;
            const pressed=button=>!!pad.buttons?.[button]?.pressed;
            const now={start:pressed(9),up:pressed(12)||pad.axes?.[1]<-.6,down:pressed(13)||pad.axes?.[1]>.6,
                left:pressed(14)||pad.axes?.[0]<-.6,right:pressed(15)||pad.axes?.[0]>.6,ok:pressed(0),back:pressed(1)};
            const previous=padState.get(pad.index)??now;
            padState.set(pad.index,now);
            const edge=name=>now[name]&&!previous[name];
            if(edge('start')){if(isOpen)close();else open();continue;}
            if(isOpen)for(const action of ['up','down','left','right','ok','back'])if(edge(action))handle(action);
        }
    }
    return {
        open,close,poll,
        toggle(){if(isOpen)close();else open();},
        get isOpen(){return isOpen;},
        get screen(){return screen;},
        element:root,
    };
}
