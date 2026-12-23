// Choose Your Buttons (Options › Buttons): each player's keys and controller
// buttons. The rules at the top are pure so tests can check them; the screen
// below lists the actions, waits for a press and saves through `store`.
import {keyName,PAD_NAMES} from './pause.mjs';

// What can be set, in the order it is listed. Player 1's heavy punch key also
// carries Guy's separate arcade heavy, so either name counts as heavy punch.
export const SETUP_ACTIONS=[
    ['left','Move left'],['right','Move right'],['jump','Jump'],['down','Crouch'],
    ['lp','Light punch'],['mp','Medium punch'],['hp','Heavy punch'],
    ['lk','Light kick'],['mk','Medium kick'],['hk','Heavy kick'],
    ['special','Special'],['signature','Signature'],['throw','Throw'],['dash','Dash'],
    ['pushblock','Pushblock'],['tag','Tag partner'],['assist','Call assist'],
];
const ACTIONS=new Set([...SETUP_ACTIONS.map(([id])=>id),'arcade-heavy']);
export const DEVICES=[
    {id:'keys0',label:'Player 1 keys'},{id:'keys1',label:'Player 2 keys'},
    {id:'pad0',label:'Controller 1'},{id:'pad1',label:'Controller 2'},
];
const same=(bound,action)=>bound===action||action==='hp'&&bound==='arcade-heavy';
// Esc always pauses; the browser owns the F keys and the Windows key.
export const keyAllowed=code=>!!code&&code!=='Escape'&&!/^(F\d+|Meta(Left|Right)|OS(Left|Right)|ContextMenu|PrintScreen|Unidentified)$/.test(code);
// Menu / Start always pauses.
export const padAllowed=button=>Number.isInteger(button)&&button>=0&&button!==9;

export const boundTo=(map,action)=>Object.entries(map).filter(([,bound])=>same(bound,action)).map(([code])=>code);
// Puts `action` on `code` in maps[index]. The action's old buttons are let go;
// whatever `code` did before takes over the first of them if it would be left
// with no button at all. The two keyboards share one set of keys, so `maps`
// holds both; each controller stands alone.
export function assign(maps,index,action,code){
    const next=maps.map(map=>({...map}));
    const mine=boundTo(next[index],action),freed=mine[0];
    const name=mine.length?next[index][freed]:action;
    if(mine.includes(String(code))&&mine.length===1)return next;
    for(const old of mine)delete next[index][old];
    next.forEach((map,i)=>{
        const lost=map[code];
        if(lost===undefined)return;
        delete map[code];
        if(freed!==undefined&&freed!==String(code)&&!boundTo(map,lost==='arcade-heavy'?'hp':lost).length)map[freed]=lost;
    });
    next[index][code]=name;
    return next;
}
// A saved map, or null when it isn't one (so the defaults apply).
export function readMap(saved,kind){
    if(!saved||typeof saved!=='object'||Array.isArray(saved))return null;
    const ok=Object.entries(saved).filter(([code,action])=>ACTIONS.has(action)&&(kind==='pad'?padAllowed(Number(code)):keyAllowed(code)));
    return ok.length?Object.fromEntries(ok):null;
}
export const buttonName=(kind,code)=>kind==='pad'?PAD_NAMES[code]??'Button '+code:keyName(code);

// store: {get(kind,index) -> map, set(kind,maps), reset(kind,index)}
export function createButtonSetup({store,sfx=()=>{},onBack,doc=document}){
    const el=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const root=el('div','menu-screen menu-buttons');
    const head=el('div','menu-head');head.append(el('span','menu-mode','BUTTONS'),el('h2','menu-prompt','Choose your buttons'));
    const tabs=el('div','setup-tabs'),list=el('div','setup-list'),foot=el('div','setup-foot'),help=el('p','menu-help');
    root.append(head,tabs,list,foot,help);
    // The cursor runs over the tabs (row -1), the actions in two columns, then Reset and Back.
    let device=0,at=0,waiting=false,padWas=new Map();
    const COUNT=SETUP_ACTIONS.length,RESET=COUNT,BACK=COUNT+1,ROWS=Math.ceil(COUNT/2);
    const kind=()=>device<2?'keys':'pad',player=()=>device%2;
    const tabButtons=DEVICES.map((item,i)=>{
        const button=el('button','setup-tab',item.label);button.type='button';
        button.onclick=()=>{cancel();device=i;at=-1;sfx('move');paint();};
        tabs.append(button);return button;
    });
    const rows=SETUP_ACTIONS.map(([,label],i)=>{
        const button=el('button','setup-row'),value=el('span','setup-value');button.type='button';
        button.append(el('b','',label),value);
        button.style.gridColumn=String(Math.floor(i/ROWS)+1);button.style.gridRow=String(i%ROWS+1);
        button.onmouseenter=()=>{if(!waiting){at=i;paint();}};
        button.onclick=()=>{at=i;listen();};
        list.append(button);return {button,value};
    });
    const reset=el('button','menu-back','Reset to normal'),back=el('button','menu-back','Back');
    reset.onclick=()=>{at=RESET;restore();};back.onclick=()=>{cancel();onBack();};
    foot.append(reset,back);
    function restore(){cancel();store.reset(kind(),player());sfx('back');paint();}
    function paint(){
        tabButtons.forEach((button,i)=>{button.classList.toggle('chosen',i===device);button.classList.toggle('active',at===-1&&i===device);});
        const map=store.get(kind(),player());
        rows.forEach(({button,value},i)=>{
            const active=i===at,names=boundTo(map,SETUP_ACTIONS[i][0]).map(code=>buttonName(kind(),code));
            button.classList.toggle('active',active);button.classList.toggle('waiting',active&&waiting);
            button.classList.toggle('empty',!names.length&&!(active&&waiting));
            value.textContent=active&&waiting?(kind()==='pad'?'Press a button…':'Press a key…'):names.join(' / ')||'Not set';
        });
        reset.classList.toggle('active',at===RESET);back.classList.toggle('active',at===BACK);
        help.textContent=waiting?(kind()==='pad'?'Press the controller button to use · Esc or Menu cancels':'Press the key to use · Esc cancels'):
            at===-1?'Left / right to pick who to set up · Down for the list · Esc to go back':'Arrows to move · Enter to change · Esc to go back';
        rows[at]?.button.scrollIntoView?.({block:'nearest'});
    }
    function listen(){
        waiting=true;padWas=new Map();sfx('ok');paint();
    }
    function cancel(){if(waiting){waiting=false;paint();}}
    function take(code){
        const k=kind(),i=player(),action=SETUP_ACTIONS[at][0];
        waiting=false;
        if(k==='pad')store.set(k,[0,1].map(side=>side===i?assign([store.get(k,i)],0,action,code)[0]:null));
        else store.set(k,assign([store.get(k,0),store.get(k,1)],i,action,code));
        sfx('pick');paint();
    }
    return {
        element:root,
        open(){device=0;at=0;waiting=false;paint();},
        get waiting(){return waiting;},
        // Every key while waiting; returns true when it was used.
        key(code){
            if(!waiting)return false;
            if(code==='Escape'){sfx('back');cancel();return true;}
            if(kind()==='keys'&&keyAllowed(code))take(code);
            return true;
        },
        // Controllers while waiting: the first fresh press on any of them.
        scan(pads){
            if(!waiting)return;
            for(const pad of pads){
                const down=new Set(pad.buttons.flatMap((button,i)=>button?.pressed?[i]:[])),was=padWas.get(pad.index)??down;
                padWas.set(pad.index,down);
                for(const button of down)if(!was.has(button)){
                    if(button===9){sfx('back');cancel();return;}
                    if(kind()==='pad'){take(button);return;}
                }
            }
        },
        act(action){
            if(waiting)return;
            if(action==='back'){onBack();return;}
            const before=at;
            if(at===-1){
                if(action==='left'||action==='right'){device=(device+(action==='left'?DEVICES.length-1:1))%DEVICES.length;sfx('move');paint();return;}
                if(action==='down'||action==='ok')at=0;
                if(action==='up')at=BACK;
            }else if(at<COUNT){
                const column=Math.floor(at/ROWS),row=at%ROWS;
                if(action==='ok'){listen();return;}
                if(action==='up')at=row?at-1:-1;
                if(action==='down')at=row<ROWS-1&&at+1<COUNT?at+1:column?BACK:RESET;
                if(action==='left'&&column)at-=ROWS;
                if(action==='right'&&!column)at=Math.min(COUNT-1,at+ROWS);
            }else{
                if(action==='ok'){if(at===RESET)restore();else onBack();return;}
                if(action==='left')at=RESET;
                if(action==='right')at=BACK;
                if(action==='up')at=at===RESET?ROWS-1:COUNT-1;
                if(action==='down')at=-1;
            }
            if(at!==before)sfx('move');
            paint();
        },
    };
}
