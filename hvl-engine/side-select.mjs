// Pick a side before a local match: both halves of the keyboard and up to two
// controllers each choose Player 1, Player 2 or sitting out. A side can have
// more than one device. The choice is a route: for each device, the side it
// plays (0 or 1) or -1 for none. app.mjs reads inputs through it.
import {boundTo,buttonName} from './button-setup.mjs';

export const defaultRoute=()=>({keys:[0,1],pads:[0,1]});
// Left to right on screen: Player 1, not playing, Player 2.
const COLUMNS=[0,-1,1];
const ARROWS={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→'};
export function moveSide(side,direction){
    const at=COLUMNS.indexOf(side)+(direction==='left'?-1:1);
    return COLUMNS[Math.max(0,Math.min(COLUMNS.length-1,at))];
}
// The sides nobody is on, counting only controllers that are plugged in.
export function emptySides(route,pads=0){
    const taken=[...route.keys,...route.pads.slice(0,pads)];
    return [0,1].filter(side=>!taken.includes(side));
}
// The device to name for a side in move lists, or the usual one.
export function deviceFor(list,side){const at=list.indexOf(side);return at<0?side:at;}

// `keys(set)` is that half of the keyboard's {code:action} map.
export function createSideSelect({keys,sfx,onChange,onBack,onDone}){
    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const root=el('div','menu-screen menu-sides');
    const head=el('div','menu-head');head.append(el('span','menu-mode','LOCAL MATCH'),el('h2','menu-prompt','Pick a side'));
    const board=el('div','side-board'),note=el('p','side-note');
    const foot=el('div','menu-foot'),back=el('button','menu-back','Back'),go=el('button','menu-fight primary','Continue');
    back.onclick=()=>onBack();go.onclick=()=>finish();
    foot.append(back,el('span','menu-help','Move left or right on your own keys or controller · Enter to continue · Esc to go back'),go);
    root.append(head,board,note,foot);
    let route=defaultRoute(),pads=0;

    const keyNames=set=>['jump','left','down','right'].map(action=>boundTo(keys(set),action)[0]).filter(Boolean).map(code=>ARROWS[code]??buttonName('keys',code)).join(' ');
    function paint(){
        const top=el('div','side-row side-top');
        top.append(el('b','side-p1','Player 1'),el('b','','Not playing'),el('b','side-p2','Player 2'));
        const devices=[
            {kind:'keys',index:0,icon:'⌨',label:'Keyboard left',detail:keyNames(0)},
            {kind:'keys',index:1,icon:'⌨',label:'Keyboard right',detail:keyNames(1)},
            ...Array.from({length:pads},(_,index)=>({kind:'pads',index,icon:'🎮',label:'Controller '+(index+1),detail:'D-pad or stick'})),
        ];
        board.replaceChildren(top,...devices.map(device=>{
            const side=route[device.kind][device.index],row=el('div','side-row');
            const card=el('div','side-card side-at-'+(side<0?'off':'p'+(side+1)));
            card.style.gridColumn=String(COLUMNS.indexOf(side)+1);
            const text=el('span','side-text');text.append(el('b','',device.icon+' '+device.label),el('small','',device.detail));
            const arrow=(sign,direction)=>{
                const button=el('button','side-arrow',sign);
                button.setAttribute('aria-label','Move '+device.label+' '+direction);
                button.disabled=moveSide(side,direction)===side;
                button.onclick=()=>move(device.kind,device.index,direction);
                return button;
            };
            card.append(arrow('◀','left'),text,arrow('▶','right'));row.append(card);
            return row;
        }));
        const empty=emptySides(route,pads);
        go.disabled=empty.length>0;
        note.className='side-note'+(empty.length?' warn':'');
        note.textContent=empty.length?'Player '+empty.map(side=>side+1).join(' and Player ')+' needs a keyboard side or a controller':
            pads?'Ready':'To use a controller, plug it in and press any button';
    }
    function move(kind,index,direction){
        const next=moveSide(route[kind][index],direction);
        if(next===route[kind][index])return;
        route[kind][index]=next;sfx('move');onChange(structuredClone(route));paint();
    }
    function finish(){if(!emptySides(route,pads).length)onDone();}
    return {
        element:root,
        open(current){route=structuredClone(current);paint();},
        // True when the key moved a half of the keyboard (its own left / right,
        // or A / D and the arrows whatever they were changed to).
        key(code){
            const usual={KeyA:[0,'left'],KeyD:[0,'right'],ArrowLeft:[1,'left'],ArrowRight:[1,'right']};
            const set=[0,1].find(i=>['left','right'].includes(keys(i)[code]));
            const hit=set!==undefined?[set,keys(set)[code]]:usual[code];
            if(!hit)return false;
            move('keys',...hit);return true;
        },
        pad(index,direction){if(index<pads)move('pads',index,direction);},
        // Controllers appear as they are plugged in.
        plugged(count){count=Math.min(2,count);if(count!==pads){pads=count;if(!root.hidden)paint();}},
        finish,
    };
}
