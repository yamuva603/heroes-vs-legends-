// Screens around a match: the Battle Tower (Arcade) "FLOOR n/4" VS card, the victory
// screen (Rematch / Character Select / Main Menu), Continue / Quit after an
// Arcade loss and the Champion screen. DOM-only; app.mjs decides the flow.

import {mirrorTexture} from './core/mirror-palette.mjs';
import {drawWings} from './core/feather-wings.mjs';
import {UI} from './core/hud-style.mjs';
import {SPLIT,drawVersus,drawWinner,shatter} from './showpiece.mjs';
import {personaOf} from './core/cpu-mind.mjs';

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
    function open(screen,{choices=[],pick,auto=0,into=screen}){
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
            list.append(...options.map(option=>option.button));into.append(list);
        }
        index=0;onPick=pick;paint();
        if(auto)timer=setTimeout(()=>choose(),auto);
    }
    // The winner standing in their idle animation, drawn full body.
    const images=new Map();
    const image=src=>{let img=images.get(src);if(!img){img=new Image();img.src=asset(src);images.set(src,img);}return img.complete&&img.naturalWidth?img:null;};
    function poseCanvas(id,side=0,alternate=false){
        const canvas=el('canvas','result-pose');canvas.width=640;canvas.height=520;
        const fighter=spec(id),c=canvas.getContext('2d');
        const clip=fighter?.animations?.victory??fighter?.animations?.idle,frames=clip?.frames??[];
        const total=frames.reduce((sum,f)=>sum+(f.ticks??6),0)||1,start=performance.now();
        const salute=fighter?.animations?.[fighter.signature]?.frames?.[0];
        if(salute)image(salute.image);
        const draw=()=>{
            if(!canvas.isConnected||root.hidden)return;
            let t=Math.floor((performance.now()-start)/1000*60)%total,current=frames[0];
            for(const f of frames){if(t<(f.ticks??6)){current=f;break;}t-=f.ticks??6;}
            const elapsed=Math.floor((performance.now()-start)*.06);
            if(salute&&!fighter.animations.victory&&elapsed<36&&image(salute.image))current=salute;
            let img=current&&image(current.image);
            c.clearRect(0,0,canvas.width,canvas.height);
            if(img){
                const originalCrop=current.crop;
                if(alternate)img=mirrorTexture(img);
                const [ax,ay]=current.anchor??[img.width/2,img.height];
                const [sx,sy,w,h]=originalCrop??[0,0,img.naturalWidth??img.width,img.naturalHeight??img.height];
                // Fit the pose to the canvas height, feet on the bottom edge.
                const [ox,oy]=current.offset??[0,0];
                const kx=current.scaleX??1,ky=current.scaleY??1;
                const scale=Math.min(2.2,(canvas.height-24)/Math.max(1,(ay-oy)*ky));
                c.save();c.imageSmoothingEnabled=fighter.smoothSprites!==false;
                c.translate(canvas.width/2,canvas.height-8);if(side)c.scale(-1,1);
                if(fighter.wings){
                    c.save();c.scale(scale,scale);drawWings(c,fighter.wings,current,elapsed,image);c.restore();
                }
                c.drawImage(img,sx,sy,w,h,(ox-ax)*scale*kx,(oy-ay)*scale*ky,w*scale*kx,h*scale*ky);c.restore();
            }
            requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
        return canvas;
    }
    // A canvas that keeps drawing while its screen is up.
    function moving(className,width,height,paint){
        const canvas=el('canvas',className);canvas.width=width;canvas.height=height;canvas.setAttribute('aria-hidden','true');
        const c=canvas.getContext('2d'),start=performance.now();
        const draw=()=>{if(!canvas.isConnected||root.hidden)return;paint(c,Math.floor((performance.now()-start)*.06));requestAnimationFrame(draw);};
        requestAnimationFrame(draw);return canvas;
    }
    // A short win line, picked by fighter so each one keeps the same voice.
    const WIN_LINES=['Is that all you brought?','Come back when you have trained.','The crowd came for a show. I gave them one.',
        'Stay down. It is over.','You fought well. Not well enough.','Next!'];
    const winLine=id=>WIN_LINES[[...String(id)].reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%WIN_LINES.length];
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

    // The habit of yours the CPU was playing around.
    const cpuTip=note=>{const tip=el('p','result-tip');tip.append(el('b','','THE CPU NOTICED'),' '+note);return tip;};
    const levelName=level=>({easy:'Easy',normal:'Normal',hard:'Hard'})[level]??level;
    return {
        hide,
        get open(){return !root.hidden;},
        // Battle Tower: "FLOOR n/4", both portraits; goes on by itself or on Enter.
        card(title,detail,next,leave){
            const screen=el('div','menu-screen result-screen result-versus');
            screen.append(el('h2','result-title',title),el('p','circuit-detail',detail));
            open(screen,{choices:[{id:'next',label:leave?'Continue':'Main menu'},...(leave?[{id:'back',label:'Back'}]:[])],
                pick:id=>id==='back'?leave():next()});
        },
        // A heading, a line and any choices (the end of the tutorial).
        pick(title,detail,choices,pick){
            const screen=el('div','menu-screen result-screen result-versus');
            screen.append(el('h2','result-title',title),el('p','circuit-detail',detail));
            open(screen,{choices,pick});
        },
        versus({stage,total,player,rival,cpuLevel},go){
            const screen=el('div','menu-screen result-screen result-versus result-tower');
            const view=moving('menu-splash-view',SPLIT.width,SPLIT.height,(c,tick)=>drawVersus(c,tick,[[spec(player)],[spec(rival)]],image));
            const head=el('div','result-tower-head');head.append(el('span','menu-mode','BATTLE TOWER'),el('h2','result-stage','FLOOR '+stage+'/'+total));
            screen.append(view,head);
            const row=el('div','result-row');
            const side=(id,label,className)=>{
                const box=el('div','result-fighter '+className);
                box.append(el('b','',name(id)),el('small','',label));return box;
            };
            row.append(side(player,'P1','result-p1'),el('span','result-vs','VS'),side(rival,'CPU · '+levelName(cpuLevel)+' · '+personaOf(rival).title,'result-p2'));
            screen.append(row,el('p','menu-help','Enter or U to fight'));
            open(screen,{pick:()=>{shatter(view);go();},auto:2600});
        },
        // Match over: the winner's full-body pose over a still of the fight,
        // the round score, a win line and each side's numbers.
        victory({winners,draw=false,winnerSide=0,score=null,rounds=null,stats=null,backdrop=null,note=null,names=null,mirror=false,replay=false,online=false,spectator=false,ranked=false},pick){
            const screen=el('div','menu-screen result-screen result-victory');
            if(backdrop){const bg=el('div','result-bg');bg.append(backdrop);screen.append(bg);}
            const stageRow=el('div','result-layout');
            const poses=el('div','result-poses');
            // The fight breaks apart to show the result.
            if(backdrop)shatter(backdrop);
            if(!draw)poses.append(moving('result-banner',150,200,(c,tick)=>drawWinner(c,tick,spec(winners[0])?.color??UI.edge)));
            const shown=draw?(names??[[],[]]).map(team=>team[0]).filter(Boolean):winners;
            shown.forEach((id,i)=>poses.append(poseCanvas(id,draw?i:0,draw?i===1&&mirror:winnerSide===1&&mirror)));
            const panel=el('div','result-panel');
            panel.append(el('span','menu-mode','MATCH OVER'),
                el('h2','result-title',draw?'DRAW GAME':winners.map(name).join(' & ').toUpperCase()+' WIN'+(winners.length>1?'':'S')));
            if(!draw)panel.append(el('p','result-quote','“'+winLine(winners[0])+'”'));
            if(score){
                const row=el('div','result-score');
                const teamName=i=>(names?.[i]??[]).map(name).join(' & ')||'P'+(i+1);
                const side=i=>{const box=el('div','result-score-side'+(!draw&&i===winnerSide?' won':''));
                    box.append(el('small','','P'+(i+1)),el('b','',teamName(i)));return box;};
                row.append(side(0),el('span','result-score-num',score[0]+' – '+score[1]),side(1));
                panel.append(row);
            }
            // How each round went: who took it, and by K.O. or on time.
            if(rounds?.length){
                const list=el('div','result-rounds');
                for(const result of rounds){
                    const chip=el('div','result-round'+(result.winner===null?' draw':' p'+(result.winner+1)));
                    const how=result.finish==='ko'?'K.O.':result.finish==='time'?'TIME':'DRAW';
                    chip.append(el('small','','ROUND '+result.round),el('b','',result.winner===null?how:'P'+(result.winner+1)+' · '+how));
                    list.append(chip);
                }
                panel.append(list);
            }
            if(stats){
                const table=el('div','result-stats');
                // Three columns: P1 value, label, P2 value; the higher number glows.
                const line=(label,values,format=String)=>{
                    const lead=values[0]===values[1]?-1:values[0]>values[1]?0:1;
                    table.append(el('span','result-stat-value'+(lead===0?' lead':''),format(values[0])),el('span','result-stat-label',label),
                        el('span','result-stat-value'+(lead===1?' lead':''),format(values[1])));
                };
                line('DAMAGE',stats.damage.map(Math.round));
                line('BEST COMBO',stats.bestCombo,n=>n>1?n+' HITS':n?'1 HIT':'—');
                line('PERFECT ROUNDS',stats.perfects);
                panel.append(table);
            }
            if(note)panel.append(cpuTip(note));
            stageRow.append(poses,panel);screen.append(stageRow);
            const replayChoice=replay?[{id:'replay',label:'Watch Replay'},{id:'save',label:'Save Replay'}]:[];
            if(ranked){
                open(screen,{pick,into:panel,choices:[{id:'lobby',label:'Ranked arena'},...replayChoice,{id:'leave',label:'Main menu'}]});
                return;
            }
            open(screen,{pick,into:panel,choices:spectator?[{id:'leave',label:'Stop Watching'}]:online?[{id:'rematch',label:'Rematch'},{id:'lobby',label:'Back to Lobby'},...replayChoice,{id:'leave',label:'Leave Online'}]:[
                {id:'rematch',label:'Rematch'},{id:'swap',label:'Swap Fighters'},...replayChoice,
                {id:'select',label:'Character Select'},{id:'menu',label:'Main Menu'}]});
        },
        // A line under the result choices (online: "waiting for your friend").
        note(text){
            let line=root.querySelector('.result-note');
            if(!line){const list=root.querySelector('.result-options');if(!list)return;line=el('p','result-note');list.after(line);}
            line.textContent=text;
        },
        // Arcade loss: retry the same opponent or give up.
        continue({player,rival,stage,total,note=null},pick){
            const screen=el('div','menu-screen result-screen result-continue');
            screen.append(el('span','menu-mode','BATTLE TOWER · FLOOR '+stage+'/'+total),el('h2','result-title','CONTINUE?'));
            const row=el('div','result-row');
            const lost=portrait(player,'result-large result-defeated');
            row.append(lost,el('span','result-vs','VS'),portrait(rival));
            screen.append(row,el('p','menu-help','Defeated by '+name(rival)));
            if(note)screen.append(cpuTip(note));
            open(screen,{pick,choices:[{id:'continue',label:'Continue'},{id:'quit',label:'Quit'}]});
        },
        // Arcade cleared.
        champion({player,continues=0},done){
            const screen=el('div','menu-screen result-screen result-champion');
            screen.append(el('span','menu-mode','TOWER CLEARED'),portrait(player,'result-large result-gold'),
                el('h2','result-title',name(player).toUpperCase()),el('p','result-crown','CHAMPION'),
                el('p','menu-help',continues?continues+(continues===1?' continue':' continues')+' used':'Flawless run — no continues'));
            open(screen,{pick:()=>done(),choices:[{id:'title',label:'Back to Title'}]});
        },
    };
}
