// On-screen controls for phones and tablets. They press Player 1's keys, so
// fights (online too) read them exactly like the keyboard: a thumb stick on
// the left for moving, jumping and crouching, attack buttons on the right and
// a pause button. Shown only on touch screens; a phone held upright gets a
// note to turn it sideways.

// The buttons, in the rows they're drawn in.
export const TOUCH_BUTTONS=[
    [{action:'lp',label:'LP'},{action:'mp',label:'MP'},{action:'hp',label:'HP'}],
    [{action:'lk',label:'LK'},{action:'mk',label:'MK'},{action:'hk',label:'HK'}],
    [{action:'throw',label:'THROW'},{action:'special',label:'SP'},{action:'signature',label:'SIG'}],
];
// Team fights only: above the attack buttons (style.css shows them by mode).
export const TEAM_BUTTONS=[{action:'tag',label:'TAG'},{action:'assist',label:'ASSIST'}];
// Which directions a thumb this far from the stick's centre is pressing.
export function stickDirections(dx,dy,dead=16){
    const pressed=new Set();
    if(Math.hypot(dx,dy)<dead)return pressed;
    const angle=Math.atan2(dy,dx)*180/Math.PI; // 0 = right, 90 = down
    if(angle>-67.5&&angle<67.5)pressed.add('right');
    if(angle>112.5||angle<-112.5)pressed.add('left');
    if(angle>22.5&&angle<157.5)pressed.add('down');
    if(angle<-22.5&&angle>-157.5)pressed.add('jump');
    return pressed;
}
export const isTouchScreen=(win=window)=>!!win.matchMedia?.('(pointer: coarse)').matches||(win.navigator?.maxTouchPoints??0)>0&&!win.matchMedia?.('(pointer: fine)').matches;

export function createTouchControls({host,bindings,win=window,doc=document}){
    const el=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const codeFor=action=>Object.entries(bindings()).find(([,bound])=>bound===action)?.[0]
        ??(action==='hp'?Object.entries(bindings()).find(([,bound])=>bound==='arcade-heavy')?.[0]:undefined);
    const send=(type,code)=>{if(code)win.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}));};
    const root=el('div','touch-controls');root.setAttribute('aria-hidden','true');

    // Stick: the knob follows the thumb; directions change as it moves.
    const stick=el('div','touch-stick'),knob=el('div','touch-knob');stick.append(knob);
    let stickPointer=null,held=new Set();
    function setDirections(next){
        for(const action of held)if(!next.has(action))send('keyup',codeFor(action));
        for(const action of next)if(!held.has(action))send('keydown',codeFor(action));
        held=next;
    }
    function moveStick(event){
        const box=stick.getBoundingClientRect(),radius=box.width/2;
        let dx=event.clientX-(box.left+radius),dy=event.clientY-(box.top+radius);
        const distance=Math.hypot(dx,dy),limit=radius*.55;
        if(distance>limit){dx*=limit/distance;dy*=limit/distance;}
        knob.style.transform=`translate(${dx}px,${dy}px)`;
        setDirections(stickDirections(dx,dy,radius*.18));
    }
    function releaseStick(){stickPointer=null;knob.style.transform='';setDirections(new Set());}
    stick.addEventListener('pointerdown',event=>{event.preventDefault();stickPointer=event.pointerId;try{stick.setPointerCapture(event.pointerId);}catch{}moveStick(event);});
    stick.addEventListener('pointermove',event=>{if(event.pointerId===stickPointer)moveStick(event);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,event=>{if(event.pointerId===stickPointer)releaseStick();});

    // Buttons: held while the finger is down.
    const pad=el('div','touch-buttons'),letGo=[];
    for(const row of [TEAM_BUTTONS,...TOUCH_BUTTONS])for(const {action,label} of row){
        const button=el('button','touch-button touch-'+action,label);button.type='button';
        let pointer=null;
        const up=()=>{if(pointer===null)return;pointer=null;button.classList.remove('down');send('keyup',codeFor(action));};
        letGo.push(up);
        button.addEventListener('pointerdown',event=>{
            event.preventDefault();if(pointer!==null)return;
            pointer=event.pointerId;try{button.setPointerCapture(event.pointerId);}catch{}button.classList.add('down');
            send('keydown',codeFor(action));
        });
        for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{if(event.pointerId===pointer)up();});
        pad.append(button);
    }
    const pause=el('button','touch-pause','❚❚');pause.type='button';pause.title='Pause';
    pause.addEventListener('click',()=>{send('keydown','Escape');send('keyup','Escape');});
    root.append(stick,pad,pause);
    host.append(root);
    // A long press would open the browser's menu or select text: not here.
    root.addEventListener('contextmenu',event=>event.preventDefault());

    return {
        element:root,
        // Lets go of everything (e.g. when the fight is covered by a menu).
        release(){releaseStick();for(const up of letGo)up();},
    };
}
