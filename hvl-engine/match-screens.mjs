// Screens around a match: the Arcade "STAGE n/4" VS card, the victory
// screen (Rematch / Character Select / Main Menu), Continue / Quit after an
// Arcade loss and the Champion screen. DOM-only; app.mjs decides the flow.

export function createMatchScreens({root,project,asset=url=>url}){
    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const spec=id=>project().characters.find(character=>character.id===id);
    const name=id=>spec(id)?.name??id;
    let options=[],index=0,onPick=null,timer=0;
    const portrait=(id,className='')=>{
        const frame=el('div','result-portrait '+className);
        frame.style.setProperty('--tint',spec(id)?.color??'#66e8e3');
        const img=el('img');img.src=asset('assets/portraits/'+id+'.png');img.alt=name(id);
        frame.append(img);return frame;
    };
    function open(screen,{choices=[],pick,auto=0}){
        clearTimeout(timer);
        root.replaceChildren(screen);root.hidden=false;
        options=choices.map((choice,i)=>{
            const button=el('button','menu-item result-option');
            button.append(el('b','',choice.label));
            button.onmouseenter=()=>{index=i;paint();};
            button.onclick=()=>{index=i;choose();};
            return {...choice,button};
        });
        if(options.length){
            const list=el('div','menu-list result-options');list.setAttribute('role','menu');
            list.append(...options.map(option=>option.button));screen.append(list);
        }
        index=0;onPick=pick;paint();
        if(auto)timer=setTimeout(()=>choose(),auto);
    }
    function paint(){options.forEach((option,i)=>option.button.classList.toggle('active',i===index));}
    function choose(){
        clearTimeout(timer);
        const done=onPick;onPick=null;
        if(!done)return;
        done(options[index]?.id??'go');
    }
    function hide(){clearTimeout(timer);onPick=null;root.hidden=true;root.replaceChildren();}
    const nav={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',Enter:'ok',Space:'ok',KeyU:'ok',KeyJ:'ok',Numpad4:'ok'};
    window.addEventListener('keydown',event=>{
        if(root.hidden||!onPick)return;
        const action=nav[event.code];if(!action)return;
        // Immediate: the menu listens on window too and would take the same Enter.
        event.preventDefault();event.stopImmediatePropagation();
        if(action==='ok'){if(!event.repeat)choose();return;}
        if(!options.length)return;
        index=(index+(action==='up'?options.length-1:1))%options.length;paint();
        options[index].button.focus({preventScroll:true});
    },true);

    const levelName=level=>({easy:'Easy',normal:'Normal',hard:'Hard'})[level]??level;
    return {
        hide,
        get open(){return !root.hidden;},
        // Arcade: "STAGE n/4", both portraits; goes on by itself or on Enter.
        versus({stage,total,player,rival,cpuLevel},go){
            const screen=el('div','menu-screen result-screen result-versus');
            screen.append(el('span','menu-mode','ARCADE'),el('h2','result-stage','STAGE '+stage+'/'+total));
            const row=el('div','result-row');
            const side=(id,label,className)=>{
                const box=el('div','result-fighter '+className);
                box.append(portrait(id),el('b','',name(id)),el('small','',label));return box;
            };
            row.append(side(player,'P1','result-p1'),el('span','result-vs','VS'),side(rival,'CPU · '+levelName(cpuLevel),'result-p2'));
            screen.append(row,el('p','menu-help','Enter or U to fight'));
            open(screen,{pick:()=>go(),auto:2600});
        },
        // Match over: the winner's portrait(s) large and the next step.
        victory({winners,draw=false},pick){
            const screen=el('div','menu-screen result-screen result-victory');
            screen.append(el('span','menu-mode','MATCH OVER'));
            if(!draw){
                const row=el('div','result-row result-winners');
                row.append(...winners.map(id=>portrait(id,'result-large')));
                screen.append(row);
            }
            screen.append(el('h2','result-title',draw?'DRAW GAME':winners.map(name).join(' & ').toUpperCase()+' WIN'+(winners.length>1?'':'S')));
            open(screen,{pick,choices:[{id:'rematch',label:'Rematch'},{id:'select',label:'Character Select'},{id:'menu',label:'Main Menu'}]});
        },
        // Arcade loss: retry the same opponent or give up.
        continue({player,rival,stage,total},pick){
            const screen=el('div','menu-screen result-screen result-continue');
            screen.append(el('span','menu-mode','ARCADE · STAGE '+stage+'/'+total),el('h2','result-title','CONTINUE?'));
            const row=el('div','result-row');
            const lost=portrait(player,'result-large result-defeated');
            row.append(lost,el('span','result-vs','VS'),portrait(rival));
            screen.append(row,el('p','menu-help','Defeated by '+name(rival)));
            open(screen,{pick,choices:[{id:'continue',label:'Continue'},{id:'quit',label:'Quit'}]});
        },
        // Arcade cleared.
        champion({player,continues=0},done){
            const screen=el('div','menu-screen result-screen result-champion');
            screen.append(el('span','menu-mode','ARCADE CLEAR'),portrait(player,'result-large result-gold'),
                el('h2','result-title',name(player).toUpperCase()),el('p','result-crown','CHAMPION'),
                el('p','menu-help',continues?continues+(continues===1?' continue':' continues')+' used':'Flawless run — no continues'));
            open(screen,{pick:()=>done(),choices:[{id:'title',label:'Back to Title'}]});
        },
    };
}
