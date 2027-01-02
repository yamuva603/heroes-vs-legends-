// Arcade front end: title menu -> hexagon character select -> stage select.
// DOM-only wiring kept apart from app.mjs; it hands the finished choice back
// through onStart and never touches the match itself.
import {personaOf} from './core/cpu-mind.mjs';
import {PAINTING,createPlainsWind} from './plains-wind.mjs';
import {paintAhead,paintedThumbnail} from './core/stage-painters.mjs';
import {stageAhead} from './core/stage-ready.mjs';
import {sceneOf,sceneThumbnail} from './core/plains-scene.mjs';
import {carve,drawBanner,drawPennant,keptStone} from './core/stone.mjs';
import {CAST,SCENE,SPLIT,castHeroes,clipLength,orbPair,drawFigure,drawLedge,drawScene,drawStage,drawVersus,shatter} from './showpiece.mjs';
import {UI} from './core/hud-style.mjs';
import {createButtonSetup} from './button-setup.mjs';
import {createSideSelect,defaultRoute} from './side-select.mjs';

// Stage cards per row on the stage screen (style.css .menu-stages matches).
export const STAGE_COLUMNS=8;
// Round time choices on the stage screen; null is no time limit.
export const TIME_OPTIONS=[30,60,99,null];
export const timeLabel=seconds=>seconds===null?'∞':String(seconds);

export const MENU_MODES=[
    {id:'arcade',label:'Battle Tower',hint:'Climb the tower against the CPU',mode:'versus',cpu:true},
    {id:'versus',label:'Versus',header:'Scrap Box',hint:'One fighter each',mode:'versus'},
    {id:'versus-cpu',label:'Versus CPU',header:'Scrap Box · vs CPU',hint:'One fighter each, against the CPU',mode:'versus',cpu:true},
    {id:'team',label:'Team Versus',header:'Scrap Box · Team',hint:'2 v 2 with tags and assists',mode:'team',team:true},
    {id:'team-cpu',label:'Team vs CPU',header:'Scrap Box · Team vs CPU',hint:'Your pair against a CPU pair',mode:'team',team:true,cpu:true},
    {id:'trio',label:'Triple Tag',header:'Three vs three',hint:'Three fighters per team',mode:'team',team:true,size:3},
    {id:'trio-cpu',label:'Triple Tag CPU',header:'Three vs CPU',hint:'Three fighters per team',mode:'team',team:true,size:3,cpu:true},
    {id:'survival',label:'Survival',hint:'Carry your health into the next fight',mode:'versus',solo:true},
    {id:'tournament',label:'Tournament',hint:'Eight fighters · single elimination',mode:'versus',solo:true},
    {id:'boss',label:'Crown duel',hint:'Take down a Nightmare boss',mode:'versus',solo:true},
    {id:'challenge',label:'Combo Training',hint:'Complete your fighter’s routes',mode:'training',solo:true},
    {id:'online',label:'Online Versus',hint:'Fight a friend on another computer'},
    {id:'training',label:'Training',header:'The Lab',hint:'One fighter against a dummy',mode:'training'},
    {id:'team-training',label:'Team Training',header:'The Lab · Team',hint:'Practice tags and assists',mode:'team-training',team:true},
    {id:'replay',label:'Watch a Replay',hint:'Play back a saved replay file'},
    {id:'tutorial',label:'Tutorial',hint:'Learn to fight, one step at a time'},
    {id:'help',label:'How to Play',hint:'Every fighter\'s moves and the buttons'},
    {id:'options',label:'Options',hint:'Sound, CPU and display'},
    {id:'studio',label:'Studio',hint:'Edit fighters, moves and stages'},
];
// The title screen's tiles. A group with more than one mode opens a list of
// them; Versus also lets Player 2 be a person or the CPU.

// Two people on this computer: these ask who sits on which side first.
const LOCAL_MODES=['versus','team','trio'];
export const MENU_GROUPS=[
    {id:'arcade',label:'Battle Tower',hint:'Climb it floor by floor',modes:['arcade','survival','tournament','boss']},
    {id:'versus',label:'Scrap Box',hint:'Fight a friend or the CPU',modes:['versus','team','trio'],opponent:true},
    {id:'online',label:'Online',hint:'Fight a friend on another computer',modes:['online']},
    {id:'training',label:'The Lab',hint:'Learn, practice and watch replays',modes:['training','team-training','challenge','tutorial','help','replay']},
    {id:'options',label:'Options',hint:'Sound, CPU and display',modes:['options']},
    {id:'studio',label:'Studio',hint:'Edit the game',modes:['studio']},
];

// Pointy-top hexagons in three rows, the outer two equally long, with exactly
// one per entry so none is ever empty. Rows that touch differ by an odd count
// (that is what makes them interlock) and as little as the total allows. The
// middle cell comes first, then the rest in reading order.
export function hexLayout(count){
    let rows=[count],best=Infinity;
    for(let outer=1;count-outer*2>0;outer++){
        const middle=count-outer*2,score=Math.abs(middle-outer)*2+(middle<outer?1:0);
        if((middle-outer)%2&&score<best){best=score;rows=[outer,middle,outer];}
    }
    const cells=rows.flatMap((length,row)=>Array.from({length},(_,i)=>({x:i-(length-1)/2,y:(row-(rows.length-1)/2)*.75})));
    const centre=cells.reduce((a,b)=>Math.hypot(b.x,b.y)<Math.hypot(a.x,a.y)?b:a);
    return [centre,...cells.filter(cell=>cell!==centre)];
}

export function createMenu({root,project,roster,stages,onStart,onStudio,onWarm=()=>{},onOnline=null,onHelp=null,onReplayFile=null,onTutorial=null,buttons=null,sides:sideStore=null,loaded=()=>1,options=null,asset=url=>url}){
    const fighters=roster.map(id=>project.characters.find(character=>character.id===id)).filter(Boolean);
    const RANDOM={id:'random',name:'Random',color:'#d6b25a'};
    // Random sits in the centre cell, with the fighters around it.
    const entries=[RANDOM,...fighters];
    const layout=hexLayout(entries.length);
    let screen='title',choice=MENU_MODES[0],titleIndex=0,picks=[[],[]],cursor=0,stageIndex=0,animation=0,timeIndex=2,timeFocus=false;
    // Online versus (see online()): this player picks only their own side and
    // the friend's cursor and picks arrive as messages; the host (side 0)
    // chooses the stage and time. Null offline.
    let net=null,remoteCursor=1,lockTimer=0;
    const onlineChoice=size=>size===2?
        {id:'online',label:'Online Versus',header:'Online · 2 v 2',mode:'team',team:true}:
        {id:'online',label:'Online Versus',header:'Online · 1 v 1',mode:'versus'};

    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const portrait=id=>asset('assets/portraits/'+id+'.png');
    function setPortrait(img,id){img.src=portrait(id);}
    root.replaceChildren();

    // ---- Sound --------------------------------------------------------
    // Short synth blips for moving, choosing and going back, at the
    // project's effects volume. The context starts on the first key or click.
    let audio=null;
    // Both tracks include 240 ms of matching audio on either side of the
    // loop, plus the raw LAME encoder/decoder delay (no gapless tag).
    const loopStart=.24+1105/48000;
    const titleTrack={file:'assets/afterglow.mp3',seconds:90,volume:'titleMusic'};
    const selectTrack={file:'assets/pick-your-side.mp3',seconds:16,volume:'selectMusic'};
    let currentTrack,themeSource,themeGain;
    function syncTheme(){
        const track=screen==='select'?selectTrack:['title','options','buttons'].includes(screen)?titleTrack:null;
        const level=track?(options?.get(track.volume)??1)*(options?.get('master')??1)*.55:0;
        const audible=!root.hidden&&!document.hidden&&level>0;
        if(themeSource&&(!audible||currentTrack!==track)){
            const t=audio.currentTime;
            themeGain.gain.setTargetAtTime(0,t,.035);
            themeSource.stop(t+.2);themeSource=null;currentTrack=null;
        }
        if(!audible||typeof AudioContext==='undefined')return;
        try{
            audio??=new AudioContext();
            if(!track.buffer){
                if(track.loading)return;
                track.loading=true;
                fetch(asset(track.file)).then(response=>{
                    if(!response.ok)throw Error('Missing menu music');
                    return response.arrayBuffer();
                }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>{
                    // The player may have moved on while the track decoded.
                    track.buffer=buffer;syncTheme();
                }).catch(()=>{track.loading=false;});
                return;
            }
            if(!themeSource){
                themeGain=audio.createGain();themeGain.gain.value=0;
                themeSource=audio.createBufferSource();
                themeSource.buffer=track.buffer;themeSource.loop=true;
                themeSource.loopStart=loopStart;themeSource.loopEnd=loopStart+track.seconds;
                themeSource.connect(themeGain);themeGain.connect(audio.destination);
                themeSource.start(0,loopStart);
                currentTrack=track;
            }
            themeGain.gain.setTargetAtTime(level,audio.currentTime,.025);
        }catch{/* A missing audio device must not block menu navigation. */}
    }
    function unlockTheme(){
        if(!root.hidden&&audio?.state==='suspended')void audio.resume().catch(()=>{});
    }
    root.addEventListener('click',unlockTheme,true);
    window.addEventListener('keydown',unlockTheme,true);
    document.addEventListener('visibilitychange',syncTheme);
    new MutationObserver(syncTheme).observe(root,{attributes:true,attributeFilter:['hidden']});
    const BLIPS={move:['square',700,700,.045,.035],ok:['square',520,1040,.11,.05],back:['triangle',420,200,.1,.06],
        start:['sawtooth',180,900,.4,.045],pick:['square',330,990,.16,.05]};
    function sfx(kind){
        const volume=(project.audio?.master??1)*(project.audio?.effects??1);
        if(!volume||typeof AudioContext==='undefined')return;
        try{
            audio??=new AudioContext();if(audio.state==='suspended')void audio.resume();
            const [type,from,to,length,level]=BLIPS[kind],t=audio.currentTime;
            const osc=audio.createOscillator(),gain=audio.createGain();
            osc.type=type;osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+length);
            gain.gain.setValueAtTime(level*volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
            osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+length+.02);
        }catch{}
    }

    const backdrop=el('img','menu-backdrop');
    backdrop.alt='';backdrop.src=asset('assets/fractured-plains.png');
    // The painting's own cape, scarf, robe and banners blow in the wind on a
    // canvas with the same cover crop (plains-wind.mjs), under twinkling stars
    // and drifting sand.
    const wind=el('canvas','menu-backdrop plains-wind');
    wind.width=PAINTING.width;wind.height=PAINTING.height;wind.setAttribute('aria-hidden','true');
    const sky=wind.getContext('2d'),still=window.matchMedia('(prefers-reduced-motion: reduce)');
    let windFrame=-1,cloth=null;
    const clothSheet=el('img');
    clothSheet.onload=()=>{try{cloth=createPlainsWind(clothSheet);}catch{}};
    clothSheet.src=asset('assets/plains-cloth.png');
    function drawWind(tick){
        const frame=Math.floor(tick/3);
        if(frame===windFrame||still.matches)return;
        windFrame=frame;
        const t=frame/20;
        sky.setTransform(1,0,0,1,0,0);
        sky.clearRect(0,0,wind.width,wind.height);
        cloth?.draw(sky,t);
        sky.setTransform(2,0,0,2,0,0);
        for(let i=0;i<45;i++){
            const sx=160+(i*137)%670,sy=6+(i*i*37)%109;
            if(Math.hypot(sx-600,sy-150)<160)continue; // Not in front of the planet.
            const shine=Math.max(0,Math.sin(t*(1+i%4*.29)+i*11))**8;
            sky.globalAlpha=shine*.9;sky.fillStyle='#d5eaff';
            const r=Math.round(shine*(i%3===0?3:1));
            sky.fillRect(sx-r,sy,r*2+1,1);sky.fillRect(sx,sy-r,1,r*2+1);
        }
        sky.fillStyle='#fff1b0';
        for(let i=0;i<54;i++){
            const age=(t*(.12+i%5*.02)+i*.618)%1;
            sky.globalAlpha=.78*Math.sin(age*Math.PI);
            sky.fillRect(Math.floor((i*157)%960-145*age),Math.floor(293+i*71%170-35*age+5*Math.sin(t*2+i)),1+i%3,1);
        }
        sky.globalAlpha=1;
    }

    // ---- Title screen -------------------------------------------------
    // Opens on PRESS START; the first key, click or pad button brings in the
    // mode list. Two random fighters stand either side.
    const title=el('div','menu-screen menu-title awaiting');
    const logo=el('img','plains-logo');
    logo.alt='Fractured Plains';logo.src=asset('assets/plains-logo.png');
    const press=el('button','menu-press','PRESS START');
    const pointers=el('span','press-pointers');pointers.setAttribute('aria-hidden','true');press.append(pointers);
    // The main modes are long bars down the left edge under the logo. Scrap Box
    // and The Lab open a short list beside them: 1 v 1 or teams, and for Scrap
    // Box whether Player 2 is a person or the CPU.
    const flags=[];
    const flag=()=>{const canvas=el('canvas','menu-flag');canvas.setAttribute('aria-hidden','true');flags.push(canvas);return canvas;};
    const drawFlags=tick=>flags.forEach((canvas,i)=>{
        const button=canvas.parentElement;if(!button.offsetParent)return;
        const w=Math.ceil(canvas.clientWidth/3),h=Math.ceil(canvas.clientHeight/3),lit=button.classList.contains('active');
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const c=canvas.getContext('2d');c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
        drawPennant(c,w,h,still.matches?0:tick,lit?UI.gold:UI.dusk,lit,i*1.7);
    });
    const tiles=el('div','menu-bars');tiles.setAttribute('role','menu');
    const titleButtons=MENU_GROUPS.map((group,index)=>{
        const button=el('button','menu-bar');button.setAttribute('role','menuitem');
        button.style.setProperty('--i',String(index));
        button.append(flag(),el('b','',group.label));
        button.onmouseenter=()=>{if(sub)return;if(titleIndex!==index&&!title.classList.contains('awaiting'))sfx('move');titleIndex=index;paintTitle();};
        button.onclick=event=>{event.stopPropagation();title.classList.remove('awaiting');titleIndex=index;openGroup(group);};
        tiles.append(button);return button;
    });
    // One list per group that has choices. They stay in the page while closed,
    // so a click on a mode by name still starts it.
    let sub=null,subIndex=0,opponentCpu=false;
    const modeFor=(group,id)=>group.opponent&&opponentCpu?id+'-cpu':id;
    const subs=new Map(MENU_GROUPS.filter(group=>group.modes.length>1).map(group=>{
        const panel=el('div','menu-sub');panel.hidden=true;panel.setAttribute('role','menu');
        const entry={group,panel,rows:[]};
        // Each choice is drawn as a mode bar and takes the slot of the bar it
        // replaces: the first choice sits where Battle Tower was.
        const bar=(className,label,...detail)=>{
            const button=el('button','menu-item menu-sub-item '+className);
            button.setAttribute('role','menuitem');button.append(el('b','',label),...detail);button.prepend(flag());return button;
        };
        for(const id of group.modes){
            const mode=MENU_MODES.find(item=>item.id===id);
            const button=bar('',mode.label);
            entry.rows.push({button,hint:mode.hint,run:()=>pickMode(modeFor(group,id))});
        }
        if(group.opponent){
            const value=el('small','menu-toggle-value'),button=bar('menu-toggle','Opponent',value);
            entry.rows.push({button,hint:'Player 2 is a person or the CPU',toggle:true,value,run:()=>{opponentCpu=!opponentCpu;sfx('move');paintTitle();}});
        }
        const back=bar('menu-sub-back','Back');
        entry.rows.push({button:back,run:()=>closeGroup()});
        entry.rows.forEach((row,i)=>{
            row.button.onmouseenter=()=>{if(sub===entry){subIndex=i;paintTitle();}};
            row.button.onclick=event=>{event.stopPropagation();title.classList.remove('awaiting');sub=entry;subIndex=i;row.run();};
            panel.append(row.button);
        });
        return [group.id,entry];
    }));
    function openGroup(group){
        if(group.modes.length===1){pickMode(group.modes[0]);return;}
        sfx('ok');sub=subs.get(group.id);subIndex=0;paintTitle();
        sub.rows[0].button.focus({preventScroll:true});
    }
    function closeGroup(){
        if(!sub)return;
        sfx('back');sub=null;paintTitle();titleButtons[titleIndex].focus({preventScroll:true});
    }
    // Beside the bars, random fighters act out the highlighted mode. Every
    // mode, and every few seconds on one, brings different ones.
    let heroes=[],sceneKey='',sceneAt=0;
    const scene=el('canvas','menu-scene');scene.width=SCENE.width;scene.height=SCENE.height;scene.setAttribute('aria-hidden','true');
    function drawTitle(tick){
        const id=MENU_GROUPS[titleIndex].id,size=sub?.group.id==='versus'?subIndex+1:1;
        const team=id==='versus'&&size<4?size:1,key=id+team;
        if(key!==sceneKey||tick-sceneAt>=CAST){
            if(sceneKey)heroes=castHeroes(fighters,heroes);
            sceneKey=key;sceneAt=tick;
        }
        if(!scene.offsetParent)return;
        drawScene(scene.getContext('2d'),{id,size:team,pair:orbPair(fighters,heroes),left:[heroes[0],...heroes.slice(2,4)],right:[heroes[1],...heroes.slice(4,6)]},{tick,age:tick-sceneAt,heroes,image});
    }
    const middle=el('div','menu-title-middle');
    const titleNav=el('div','menu-title-nav');titleNav.append(tiles,...[...subs.values()].map(entry=>entry.panel));
    // One line under the bars says what the highlighted one is.
    const titleHint=el('p','menu-help');
    middle.append(logo,press,titleNav,titleHint);
    title.append(middle,scene);
    title.onclick=()=>wake();
    function wake(){
        if(!title.classList.contains('awaiting'))return false;
        shatter(backdrop,{focus:paintingFocus()});
        title.classList.remove('awaiting');sfx('start');sceneKey='';
        titleButtons[titleIndex].focus({preventScroll:true});
        return true;
    }
    function rollHeroes(){
        heroes=castHeroes(fighters,heroes);sceneKey='';
    }

    // ---- Character select ---------------------------------------------
    const select=el('div','menu-screen menu-select');
    const selectHead=el('div','menu-head');
    const selectMode=el('span','menu-mode'),selectPrompt=el('h2','menu-prompt');
    selectHead.append(selectMode,selectPrompt);
    const sides=[0,1].map(side=>{
        const panel=el('section','menu-side menu-side-'+(side?'p2':'p1'));
        const tag=el('span','menu-side-tag');
        // Behind everything, a torn banner in the fighter's colour and the
        // stone they stand on; their name hangs between it and them.
        const banner=el('canvas','menu-banner'),foot=el('div','menu-side-foot');
        const canvas=el('canvas','menu-preview');canvas.width=720;canvas.height=600;
        const name=el('h3','menu-side-name'),role=el('span','menu-side-role'),bio=el('p','menu-side-bio');
        const slots=el('div','menu-slots');
        foot.append(role,bio,slots);
        panel.append(banner,tag,name,canvas,foot);
        return {panel,tag,banner,foot,canvas,name,role,bio,slots,posed:0};
    });
    // One word a line, as big as the banner allows.
    function setName(view,text){
        if(view.name.textContent===text)return;
        view.name.textContent=text;
        view.name.style.setProperty('--letters',String(Math.max(3,...text.split(' ').map(word=>word.length))));
        view.name.style.setProperty('--lines',String(text.split(' ').length));
        view.name.style.animation='none';void view.name.offsetWidth;view.name.style.animation='';
    }
    function drawSide(view,tick,side){
        const c=view.banner.getContext('2d'),w=Math.ceil(view.panel.clientWidth/3),h=Math.ceil(view.panel.clientHeight/3);
        if(!w||!h)return;
        if(view.banner.width!==w||view.banner.height!==h){view.banner.width=w;view.banner.height=h;}
        c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
        const ledge=Math.min(h-12,Math.round(view.foot.offsetTop/3)-3);
        drawBanner(c,Math.max(20,w-14),Math.min(h,ledge+10),tick,view.shown?.color??UI.edge,side*2);
        const stone=keptStone('ledge '+[w,h-ledge,side],()=>carve(w,h-ledge,(x,y)=>x>0&&x<w-1&&x>y*.12&&x<w-y*.12?1:0,{seed:31+side,seam:0,dark:1.3}));
        if(stone)c.drawImage(stone,0,ledge);
        drawIdle(view.canvas,view.shown,tick,side,2.35,tick-view.posed);
    }
    const grid=el('div','menu-hex');
    const span=layout.reduce((m,c)=>({x:Math.max(m.x,Math.abs(c.x)),y:Math.max(m.y,Math.abs(c.y))}),{x:0,y:0});
    grid.style.setProperty('--cols',String(span.x*2+1));grid.style.setProperty('--rows',String(span.y*2+1.33));
    const cells=layout.map((spot,index)=>{
        const entry=entries[index],cell=el('button','menu-cell');
        cell.style.setProperty('--x',String(spot.x));cell.style.setProperty('--y',String(spot.y));
        cell.style.setProperty('--tint',entry.color??'#66e8e3');
        if(entry===RANDOM){cell.classList.add('menu-cell-random');cell.append(el('span','menu-random','?'));}
        else{const img=el('img');setPortrait(img,entry.id);img.alt='';cell.append(img);}
        cell.setAttribute('aria-label',entry.name);
        cell.onmouseenter=()=>{if(cursor===index)return;cursor=index;sendCursor();paintSelect();};
        cell.onclick=()=>{cursor=index;confirmPick();};
        grid.append(cell);return cell;
    });
    const selectFoot=el('div','menu-foot');
    const back=el('button','menu-back','Back');back.onclick=goBack;
    // Online, the host can change between 1 v 1 and 2 v 2 here (or with T).
    const format=el('button','menu-back menu-format');format.hidden=true;format.onclick=()=>switchFormat();
    selectFoot.append(back,format);
    select.append(selectHead,sides[0].panel,grid,sides[1].panel,selectFoot);

    // ---- Stage select -------------------------------------------------
    const stage=el('div','menu-screen menu-stage');
    const stageHead=el('div','menu-head'),stagePrompt=el('h2','menu-prompt','Choose the battleground');
    const stageName=el('h3','menu-stage-name');
    stageHead.append(stagePrompt,stageName);
    // The highlighted stage fills the screen, alive, with both teams on it.
    const stageView=el('canvas','menu-stage-view');stageView.width=960;stageView.height=540;stageView.setAttribute('aria-hidden','true');
    const strip=el('div','menu-stage-strip'),ledge=el('canvas','menu-stage-ledge');ledge.setAttribute('aria-hidden','true');
    const stageRow=el('div','menu-stages');
    // Painted stages take a while to draw, so their cards
    // are painted a few rows at a time while the title sits idle instead of before
    // it appears, and go on filling in on the stage screen if need be. This
    // also readies each stage's full backdrop for the fight.
    const unpainted=[];
    function paintCard(){
        const next=unpainted.shift();if(!next)return readyNext();
        const [art,item]=next,scene=sceneOf(item),source=scene&&image(scene.art);
        // A scene is prepared a step at a time, keeping its place in the line.
        if(source&&scene.prepare(source)){unpainted.unshift(next);return true;}
        // So is a painted map.
        if(paintAhead(item)){unpainted.unshift(next);return true;}
        const picture=paintedThumbnail(item)??sceneThumbnail(item,image);
        if(picture)art.style.backgroundImage='url("'+picture+'")';
        return true;
    }
    // With every card painted, get the crowds and the skies ready as well.
    const waiting=[...stages];
    function readyNext(){
        if(!waiting.length)return false;
        if(!stageAhead(waiting[0],image))waiting.shift();
        return true;
    }
    function paintCardsWhenIdle(){
        const later=typeof requestIdleCallback==='function'?callback=>requestIdleCallback(callback,{timeout:1500}):callback=>setTimeout(callback,120);
        const step=()=>{if(paintCard())later(step);};
        setTimeout(()=>later(step),400);
    }
    const stageCards=stages.map((item,index)=>{
        const card=el('button','menu-stage-card');
        const art=el('div','menu-stage-art');
        const image=item.backdrop?.image??item.layers?.find(layer=>layer.image)?.image;
        if(image)art.style.backgroundImage='url("'+asset(image)+'")';
        else if(item.backdrop?.painter)unpainted.push([art,item]);
        if(item.backdrop?.scene)unpainted.push([art,item]);
        card.append(art,el('b','',item.name));
        card.onmouseenter=()=>{if(guest())return;stageIndex=index;timeFocus=false;sendStage();paintStage();};
        card.onclick=()=>{if(guest())return;stageIndex=index;start();};
        stageRow.append(card);return card;
    });
    const stageFoot=el('div','menu-foot');
    const stageBack=el('button','menu-back','Back');stageBack.onclick=goBack;
    const fight=el('button','menu-fight primary','Fight!');fight.onclick=start;
    // Round time: arrows (or left / right on this row) step through TIME_OPTIONS.
    const time=el('div','menu-time'),timeValue=el('span','menu-time-value');
    const timeLess=el('button','menu-time-arrow','◀'),timeMore=el('button','menu-time-arrow','▶');
    timeLess.setAttribute('aria-label','Less time');timeMore.setAttribute('aria-label','More time');
    timeLess.onclick=()=>{stepTime(-1);};timeMore.onclick=()=>{stepTime(1);};
    time.onmouseenter=()=>{if(guest())return;timeFocus=true;paintStage();};
    time.append(el('b','menu-time-label','TIME'),timeLess,timeValue,timeMore);
    stageFoot.append(stageBack,time,fight);
    strip.append(ledge,stageRow,stageFoot);
    stage.append(stageView,stageHead,strip);

    // ---- Versus splash -------------------------------------------------
    // Versus and team modes slam both sides together before the fight.
    const splash=el('div','menu-screen menu-splash');
    const splashView=el('canvas','menu-splash-view');splashView.width=SPLIT.width;splashView.height=SPLIT.height;splashView.setAttribute('aria-hidden','true');
    const teamSpecs=()=>picks.map(side=>side.map(spec).filter(Boolean));
    let splashTimer=0,launching=null;

    // ---- Options ------------------------------------------------------
    // Settings a player changes from the title: left / right (or a click on
    // the arrows) step a value, Enter steps it on, Esc goes back. The app
    // owns and saves them through `options` (get / set).
    const percent=value=>Math.round(value*100)+'%';
    const VOLUMES=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1];
    const OPTION_ROWS=[
        {key:'buttons',label:'Buttons',hint:'Choose your keys and controller buttons',open:()=>show('buttons')},
        {key:'music',label:'Fighter themes',hint:'Player 1 music on stages without a soundtrack',values:[false,true],show:v=>v?'On':'Off'},
        {key:'stageMusic',label:'Stage music',hint:'Frozen Lake · Thin Ice',values:VOLUMES,show:percent},
        {key:'titleMusic',label:'Title music',hint:'Shattered Sky · Afterglow',values:VOLUMES,show:percent},
        {key:'selectMusic',label:'Character select music',hint:'Pick Your Side',values:VOLUMES,show:percent},
        {key:'voices',label:'Voice calls',hint:'Requires a local English speech voice',values:[false,true],show:v=>v?'On':'Off'},
        {key:'alt',label:'P1 colors',hint:'Win a local match to unlock',values:[false,true],show:v=>options?.get('unlocked')?(v?'Alternate':'Original'):'Locked'},
        {key:'master',label:'Master volume',hint:'Everything you hear',values:VOLUMES,show:percent},
        {key:'effects',label:'Effects volume',hint:'Hits, menus and the crowd',values:VOLUMES,show:percent},
        {key:'cpuLevel',label:'CPU difficulty',hint:'How well the CPU reads you and punishes mistakes',values:['easy','normal','hard','expert','nightmare'],show:value=>value[0].toUpperCase()+value.slice(1)},
        {key:'seconds',label:'Round time',hint:'Starting time on the stage screen',values:TIME_OPTIONS,show:timeLabel},
        {key:'fullscreen',label:'Fullscreen',hint:'Fill the whole screen',values:[false,true],show:value=>value?'On':'Off'},
        {key:'back',label:'Back',hint:'Return to the title'},
    ];
    let optionIndex=0;
    const optionsScreen=el('div','menu-screen menu-options');
    const optionsHead=el('div','menu-head');optionsHead.append(el('span','menu-mode','OPTIONS'),el('h2','menu-prompt','Set up the game'));
    const optionList=el('div','menu-list menu-option-list');optionList.setAttribute('role','menu');
    const optionButtons=OPTION_ROWS.map((row,index)=>{
        const button=el('button','menu-item menu-option'+(row.key==='back'?' menu-option-back':'')),text=el('span','menu-bar-text');
        button.setAttribute('role','menuitem');text.append(el('b','',row.label));button.append(text);
        if(row.values){
            const less=el('span','menu-option-arrow','◀'),value=el('span','menu-option-value'),more=el('span','menu-option-arrow','▶');
            less.onclick=event=>{event.stopPropagation();optionIndex=index;stepOption(-1);};
            more.onclick=event=>{event.stopPropagation();optionIndex=index;stepOption(1);};
            const control=el('span','menu-option-control');control.append(less,value,more);button.append(control);
            row.value=value;
        }else if(row.open)button.append(el('span','menu-option-control menu-option-go','▶'));
        button.onmouseenter=()=>{optionIndex=index;paintOptions();};
        button.onclick=()=>{optionIndex=index;if(row.values)stepOption(1);else if(row.open){sfx('ok');row.open();}else closeOptions();};
        optionList.append(button);return button;
    });
    const optionHint=el('p','menu-help');
    optionsScreen.append(optionsHead,optionList,optionHint);
    const optionValue=row=>row.key==='seconds'?TIME_OPTIONS[timeIndex]:row.key==='fullscreen'?!!document.fullscreenElement:options?.get(row.key);
    function stepOption(direction){
        const row=OPTION_ROWS[optionIndex];if(!row.values)return;
        if(row.key==='alt'&&!options?.get('unlocked'))return;
        const current=row.values.findIndex(value=>value===optionValue(row));
        // Volumes stop at the ends; the short lists wrap around.
        const wrap=row.values.length<=4,count=row.values.length;
        const next=wrap?((current<0?0:current)+direction+count)%count:Math.max(0,Math.min(count-1,(current<0?count-1:current)+direction));
        if(next===current)return;
        const value=row.values[next];
        if(row.key==='seconds'){timeIndex=next;options?.set('seconds',value);}
        else if(row.key==='fullscreen'){
            const done=()=>paintOptions();
            (value?document.documentElement.requestFullscreen?.():document.exitFullscreen?.())?.then?.(done,done);
        }
        else options?.set(row.key,value);
        if(row.key==='master'||row.key==='titleMusic')syncTheme();
        sfx('move');paintOptions();
    }
    function paintOptions(){
        optionButtons[optionIndex]?.scrollIntoView({block:'nearest'});
        optionButtons.forEach((button,index)=>button.classList.toggle('active',index===optionIndex));
        optionHint.textContent=OPTION_ROWS[optionIndex].hint;
        for(const row of OPTION_ROWS)if(row.value)row.value.textContent=row.show(optionValue(row));
    }
    function closeOptions(){sfx('back');show('title');titleButtons[titleIndex]?.focus({preventScroll:true});}
    // The saved round time is where the stage screen starts.
    {const saved=TIME_OPTIONS.indexOf(options?.get('seconds'));if(saved>=0)timeIndex=saved;}

    const setup=createButtonSetup({store:buttons??{get:()=>({}),set(){},reset(){}},sfx,onBack:()=>{sfx('back');show('options');}});

    const sidePick=createSideSelect({keys:set=>buttons?.get('keys',set)??{},sfx,onChange:route=>sideStore?.set(route),
        onBack:()=>{sfx('back');show('title');},onDone:()=>{sfx('ok');show('select');}});

    root.append(backdrop,wind,title,select,stage,splash,optionsScreen,setup.element,sidePick.element);

    // ---- Flow ---------------------------------------------------------
    const perSide=()=>choice.team?choice.size??2:1;
    const picking=()=>net?net.side??0:picks[0].length<perSide()?0:1;
    // Online, the friend's side (guest() = this player isn't the host).
    const guest=()=>!!net&&(net.party?net.player!==0:net.side!==0);
    const both=()=>picks[0].length===perSide()&&picks[1].length===perSide();
    function sendCursor(){if(net?.party){if(screen==='select')net.ask({k:'cursor',i:cursor});return;}if(net&&screen==='select'&&picks[net.side].length<perSide())net.send({k:'cursor',i:cursor});}
    function sendStage(){if(net?.party&&!guest()){net.ask({k:'stage',i:stageIndex,time:timeIndex});return;}if(net&&!guest())net.send({k:'stage',i:stageIndex,time:timeIndex});}
    // Where the painting is cropped on tall screens (style.css .menu-backdrop).
    const paintingFocus=()=>[innerWidth/innerHeight<=.75?.19:innerWidth/innerHeight<=1.2?.32:.5,.5];
    function show(name){
        const from=screen;screen=name;
        // Each screen breaks away to show the next.
        if(from!==name&&!root.hidden){
            if(from==='stage')shatter(stageView);
            else if(from!=='splash')shatter(backdrop,{dim:.57,focus:paintingFocus()});
        }
        syncTheme();
        title.hidden=name!=='title';select.hidden=name!=='select';stage.hidden=name!=='stage';splash.hidden=name!=='splash';
        optionsScreen.hidden=name!=='options';
        setup.element.hidden=name!=='buttons';
        if(name==='buttons')setup.open();
        sidePick.element.hidden=name!=='sides';
        if(name==='sides')sidePick.open(sideStore?.get()??defaultRoute());
        if(name==='options')paintOptions();
        if(name==='title'){if(from!=='title'||!heroes.length)rollHeroes();paintTitle();}
        if(name==='select')paintSelect();
        if(name==='stage'){paintStage();warm();sendStage();}
        loop();
    }
    // `again`: straight back to the characters, with the sides already picked.
    function pickMode(id,again=false){
        title.classList.remove('awaiting');
        if(id==='online'){sfx('ok');onOnline?.();return;}
        if(id==='help'){sfx('ok');onHelp?.();return;}
        if(id==='tutorial'){sfx('start');onTutorial?.();return;}
        if(id==='replay'){sfx('ok');onReplayFile?.();return;}
        net=null;
        choice=MENU_MODES.find(mode=>mode.id===id)??MENU_MODES[0];
        if(choice.id==='studio'){onStudio?.();return;}
        if(choice.id==='options'){sfx('ok');optionIndex=0;show('options');return;}
        sfx('ok');
        picks=[[],[]];cursor=1;
        show(LOCAL_MODES.includes(id)&&!again?'sides':'select');
    }
    function resolve(entry,side){
        if(entry!==RANDOM)return entry.id;
        const taken=picks[side];
        const pool=fighters.filter(fighter=>!taken.includes(fighter.id));
        return pool[(Date.now()+side*7)%pool.length].id;
    }
    function confirmPick(){
        const entry=entries[cursor];if(!entry||lockTimer)return;
        if(net?.party){partyPick(entry);return;}
        const side=picking();
        if(net&&picks[side].length===perSide())return; // waiting for the friend
        if(entry!==RANDOM&&picks[side].includes(entry.id))return; // a team needs two different fighters
        const id=resolve(entry,side);
        picks[side].push(id);
        net?.send({k:'pick',id,round:net.round});
        sfx('pick');
        cells[cursor].classList.remove('picked');void cells[cursor].offsetWidth;cells[cursor].classList.add('picked');
        // Arcade: the ladder picks the CPU opponents, on the only playable stage.
        if(choice.solo){onStart({menu:choice.id,ids:[id],stageId:stages[stageIndex].id});return;}
        if(choice.id==='arcade'){start();return;}
        if(net&&both()){show('stage');return;}
        paintSelect();
        // Hold a moment on the last pick so their pose is seen.
        if(!net&&picks[1].length===perSide())lockTimer=setTimeout(()=>{lockTimer=0;if(screen==='select'&&!net&&both())show('stage');},650);
    }
    function goBack(){
        clearTimeout(lockTimer);lockTimer=0;
        if(screen==='sides'){sfx('back');show('title');return;}
        if(screen==='select'||screen==='stage')sfx('back');
        if(net?.party){
            // Undo your own pick; with none, the host takes everyone back to
            // the room and anyone else leaves it.
            if(mySlots().some(slot=>net.state.picks[slot]))net.ask({k:'unpick'});
            else if(!guest())net.ask({k:'room'});else net.leave();
            return;
        }
        if(net){
            // Online: undo your own pick (both go back to the select), or leave.
            if(picks[net.side].length){picks[net.side].pop();net.send({k:'unpick',round:net.round});show('select');}
            else if(screen==='select')net.leave();
            return;
        }
        if(screen==='stage'){picks[1].pop();show('select');return;}
        if(screen==='select'){
            const side=picks[1].length?1:0;
            if(picks[side].length)picks[side].pop();else show(LOCAL_MODES.includes(choice.id)?'sides':'title');
            if(screen==='select')paintSelect();
        }
    }
    // Both sides are chosen: let the app start loading their sprites now.
    function warm(){onWarm({ids:[picks[0][0],picks[1][0]].filter(Boolean),teams:choice.team?picks.map(side=>[...side]):null,stageId:stages[stageIndex]?.id});}
    function start(){
        if(guest())return; // the host starts online matches
        if(net?.party){net.ask({k:'go'});return;}
        const [p1,p2]=picks;
        const picked={mode:choice.mode,menu:choice.id,cpu:!!choice.cpu,ids:[p1[0],p2[0]],
            teams:choice.team?[p1,p2]:null,stageId:stages[stageIndex]?.id,seconds:TIME_OPTIONS[timeIndex]};
        net?.send({k:'go',ids:picked.ids,teams:picked.teams,i:stageIndex,time:timeIndex});
        onWarm(picked);
        // Arcade has its own VS card and training goes straight in.
        if(choice.id==='arcade'||choice.mode.includes('training')){sfx('start');onStart(picked);return;}
        launching=picked;paintSplash();show('splash');sfx('start');
        clearTimeout(splashTimer);splashTimer=setTimeout(launch,1500);
    }
    function stepTime(direction){
        if(guest())return;
        const next=Math.max(0,Math.min(TIME_OPTIONS.length-1,timeIndex+direction));
        if(next!==timeIndex){timeIndex=next;sfx('move');if(!net)options?.set('seconds',TIME_OPTIONS[timeIndex]);sendStage();}
        paintStage();
    }
    // Online 1 v 1 or 2 v 2. The host decides; every change starts a new round
    // of picks, so one still on its way from before it is ignored.
    function setFormat(size,round){
        net.size=size;net.round=round;choice=onlineChoice(size);picks=[[],[]];
        clearTimeout(splashTimer);launching=null;
        show('select');
    }
    const sendFormat=()=>net.send({k:'format',size:net.size,round:net.round});
    function switchFormat(){
        if(!net||net.party||guest()||screen!=='select')return;
        sfx('ok');setFormat(net.size===2?1:2,net.round+1);sendFormat();
    }
    const known=ids=>Array.isArray(ids)&&ids.length<=perSide()&&ids.every(id=>fighters.some(fighter=>fighter.id===id));
    // Four players (party.mjs): the room's state says who has picked what, so
    // these screens only ask for changes and draw what comes back.
    const mySlots=()=>[0,1,2,3].filter(slot=>net.owners[slot]===net.player);
    function partyPick(entry){
        const slot=mySlots().find(at=>!net.state.picks[at]);if(slot===undefined)return;
        const partner=net.state.picks[slot^1];
        if(entry!==RANDOM&&entry.id===partner){sendCursor();paintSelect();return;}
        const pool=fighters.filter(fighter=>fighter.id!==partner);
        const id=entry===RANDOM?pool[Math.floor(Math.random()*pool.length)].id:entry.id;
        sfx('pick');net.ask({k:'pick',id});
        cells[cursor].classList.remove('picked');void cells[cursor].offsetWidth;cells[cursor].classList.add('picked');
    }
    function partyScreen({player,state,owners,ask,leave}){
        const fresh=!net?.party||!['select','stage'].includes(screen);
        const before=net?.party?net.state.picks.filter(Boolean).length:0;
        net={party:true,player,state,owners:owners.flat(),ask,leave};net.side=net.owners.slice(0,2).includes(player)?0:1;
        choice=onlineChoice(2);picks=[0,2].map(at=>state.picks.slice(at,at+2).filter(Boolean));
        if(fresh){cursor=1;clearTimeout(splashTimer);launching=null;}
        if(guest()||fresh){stageIndex=state.stage;timeIndex=state.time;}
        if(!fresh&&state.picks.filter(Boolean).length>before)sfx('pick');
        if(fresh||screen!==state.phase)show(state.phase);else if(screen==='select')paintSelect();else paintStage();
        if(fresh)sendCursor();
    }
    // Everyone sees the VS splash; onStart then begins the fight.
    function partyFight({state,teams}){
        stageIndex=state.stage;timeIndex=state.time;picks=teams.map(ids=>[...ids]);
        const picked={mode:'team',menu:'online',cpu:false,ids:teams.map(ids=>ids[0]),teams,stageId:stages[stageIndex]?.id,seconds:TIME_OPTIONS[timeIndex]};
        onWarm(picked);launching=picked;paintSplash();show('splash');sfx('start');
        clearTimeout(splashTimer);splashTimer=setTimeout(launch,1500);
    }
    // A message from the friend's menu (online only).
    function receive(message){
        if(!net||net.party)return;
        const other=1-net.side;
        if(message.k==='format'&&guest()&&[1,2].includes(message.size)){
            if(message.round!==net.round||message.size!==net.size)setFormat(message.size,message.round);
            return;
        }
        // The friend just got here: tell them what they missed.
        if(message.k==='sync'&&!root.hidden){
            if(!guest())sendFormat();
            net.send({k:'picks',ids:picks[net.side],round:net.round});return;
        }
        if(['pick','unpick','picks'].includes(message.k)&&message.round!==net.round)return;
        if(message.k==='picks'&&known(message.ids)&&['select','stage'].includes(screen)){
            picks[other]=[...message.ids];
            const next=both()?'stage':'select';
            if(screen!==next)show(next);else if(next==='select')paintSelect();else paintStage();
        }
        if(message.k==='cursor'&&entries[message.i]){remoteCursor=message.i;if(screen==='select')paintSelect();}
        if(message.k==='pick'&&fighters.some(fighter=>fighter.id===message.id)&&picks[other].length<perSide()){
            picks[other].push(message.id);sfx('pick');
            if(screen==='select'&&both())show('stage');else if(screen==='select')paintSelect();
        }
        if(message.k==='unpick'){picks[other].pop();if(screen==='stage')show('select');else if(screen==='select')paintSelect();}
        if(message.k==='stage'&&guest()){
            stageIndex=Math.max(0,Math.min(stages.length-1,message.i|0));timeIndex=Math.max(0,Math.min(TIME_OPTIONS.length-1,message.time|0));
            if(screen==='stage')paintStage();
        }
        if(message.k==='go'&&guest()){
            stageIndex=Math.max(0,Math.min(stages.length-1,message.i|0));timeIndex=Math.max(0,Math.min(TIME_OPTIONS.length-1,message.time|0));
            const chosen=choice.team?message.teams:Array.isArray(message.ids)?message.ids.map(id=>[id]):null;
            if(Array.isArray(chosen)&&chosen.length===2&&chosen.every(ids=>known(ids)&&ids.length===perSide()))picks=chosen.map(ids=>[...ids]);
            if(!both())return;
            const picked={mode:choice.mode,menu:choice.id,cpu:false,ids:[picks[0][0],picks[1][0]],teams:choice.team?picks.map(ids=>[...ids]):null,
                stageId:stages[stageIndex]?.id,seconds:TIME_OPTIONS[timeIndex]};
            onWarm(picked);
            launching=picked;paintSplash();show('splash');sfx('start');
            clearTimeout(splashTimer);splashTimer=setTimeout(launch,1500);
        }
    }
    // The VS splash holds until both fighters' pictures have arrived (up to
    // 20 s), with a bar once it runs past its usual moment.
    let launchWait=null;
    function launch(){
        clearTimeout(splashTimer);
        if(launching){
            const share=Math.max(0,Math.min(1,loaded()));
            launchWait??=performance.now();
            if(share<1&&performance.now()-launchWait<20000){
                const bar=splash.querySelector('.menu-splash-load');
                if(bar){bar.hidden=false;bar.style.setProperty('--done',share.toFixed(3));bar.querySelector('span').textContent='LOADING FIGHTERS '+Math.floor(share*100)+'%';}
                splashTimer=setTimeout(launch,100);return;
            }
        }
        launchWait=null;
        const picked=launching;launching=null;
        if(picked){shatter(splashView);onStart(picked);}
    }

    // ---- Painting -----------------------------------------------------
    function paintTitle(){
        titleButtons.forEach((button,index)=>button.classList.toggle('active',index===titleIndex));
        tiles.classList.toggle('has-sub',!!sub);
        titleHint.textContent=sub?sub.rows[subIndex].hint??'Return to the modes':MENU_GROUPS[titleIndex].hint;
        for(const entry of subs.values()){
            entry.panel.hidden=entry!==sub;
            entry.rows.forEach((row,i)=>{
                row.button.classList.toggle('active',entry===sub&&i===subIndex);
                if(row.toggle)row.value.textContent=opponentCpu?'◀ CPU ▶':'◀ Player 2 ▶';
            });
        }
    }
    function paintSplash(){
        const stageName=(stages[stageIndex]?.name??'')+'  ·  TIME '+timeLabel(TIME_OPTIONS[timeIndex]);
        const sidesView=[0,1].map(side=>{
            const team=el('div','menu-splash-side menu-splash-p'+(side+1));
            team.append(el('b','menu-splash-name',picks[side].map(id=>spec(id)?.name??id).join(' + ')),el('small','',sideLabel(side)+(side===1&&choice.cpu&&!net&&picks[1].length===1?' · '+personaOf(picks[1][0]).title.toUpperCase():'')));
            return team;
        });
        splash.replaceChildren(splashView,sidesView[0],el('span','menu-splash-vs','VS'),sidesView[1],el('p','menu-splash-stage',stageName),el('div','menu-splash-flash'),loadBar());
    }
    function loadBar(){const bar=el('div','menu-splash-load');bar.hidden=true;bar.append(el('span','','LOADING FIGHTERS'));return bar;}
    const spec=id=>fighters.find(fighter=>fighter.id===id);
    function sideLabel(side){
        if(net?.party)return 'TEAM '+(side+1)+(side===net.side?' · YOURS':'');
        if(net)return 'P'+(side+1)+(side===net.side?' · YOU':' · FRIEND');
        if(side===1&&choice.cpu)return 'CPU';
        if(side===1&&choice.mode.includes('training'))return 'DUMMY';
        return 'P'+(side+1);
    }
    function paintSelect(){
        const side=picking(),entry=entries[cursor];
        selectMode.textContent=(choice.header??choice.label).toUpperCase();
        format.hidden=!net||net.party||guest();
        if(net?.party){paintPartySelect();return;}
        if(net){paintOnlineSelect();return;}
        const who=side===1&&choice.cpu?'the CPU':side===1&&choice.mode.includes('training')?'the training dummy':'Player '+(side+1);
        const which=perSide()===3?'fighter '+(picks[side].length+1)+' of 3':perSide()===2?(picks[side].length?'the partner':'the lead fighter'):'a fighter';
        selectPrompt.textContent='Choose '+which+' for '+who;
        cells.forEach((cell,index)=>{
            const item=entries[index];
            cell.classList.toggle('cursor-p1',index===cursor&&side===0);
            cell.classList.toggle('cursor-p2',index===cursor&&side===1);
            cell.classList.toggle('taken',!!item&&item!==RANDOM&&picks[side].includes(item.id));
        });
        sides.forEach((view,index)=>{
            view.tag.textContent=sideLabel(index);
            view.panel.classList.toggle('picking',index===side);
            const shown=index===side&&entry?entry===RANDOM?null:entry:spec(picks[index].at(-1));
            view.shown=shown;
            setName(view,index===side&&entry===RANDOM?'Random':shown?.name??'—');
            view.role.textContent=index===side&&entry===RANDOM?'Leave it to fate':[shown?.classification,shown?.faction].filter(Boolean).join(' · ');
            view.bio.textContent=index===side&&entry===RANDOM?'':shortBio(shown?.bio);
            view.slots.replaceChildren(...Array.from({length:perSide()},(_,slot)=>{
                const id=picks[index][slot],box=el('div','menu-slot'+(id?' filled':''));
                if(id){const img=el('img');setPortrait(img,id);img.alt=spec(id)?.name??id;box.append(img);}
                else box.append(el('span','',String(slot+1)));
                return box;
            }));
        });
    }
    // Four players: everyone picks at once. Your cursor is bright, the others'
    // dimmer in their team's colour, and each slot says whose fighter it is.
    function paintPartySelect(){
        const {state,owners,player}=net,mine=mySlots(),next=mine.find(slot=>!state.picks[slot]);
        const waiting=new Set(owners.filter((_,slot)=>!state.picks[slot])).size;
        selectMode.textContent='ONLINE · 2 V 2 · '+new Set(owners).size+' PLAYERS';
        selectPrompt.textContent=next!==undefined?(mine.length===1?'Choose your fighter':next%2?'Choose the partner':'Choose the lead fighter'):
            waiting?'Waiting for '+waiting+(waiting===1?' player…':' players…'):'Everyone has chosen';
        const cursorOf=id=>id===player?cursor:state.cursors[id];
        const choosing=side=>[side*2,side*2+1].filter(slot=>!state.picks[slot]&&owners[slot]!==player).map(slot=>cursorOf(owners[slot]));
        const far=[0,1].map(side=>new Set(choosing(side)));
        cells.forEach((cell,index)=>{
            const here=index===cursor&&next!==undefined,item=entries[index];
            for(const side of [0,1]){
                cell.classList.toggle('cursor-p'+(side+1),here&&side===net.side);
                cell.classList.toggle('far-p'+(side+1),!here&&far[side].has(index));
            }
            cell.classList.toggle('taken',!!item&&item!==RANDOM&&(next===undefined?mine.some(slot=>state.picks[slot]===item.id):state.picks[next^1]===item.id));
        });
        sides.forEach((view,side)=>{
            const team=[side*2,side*2+1];
            const slot=side===net.side&&next!==undefined?next:team.find(at=>!state.picks[at])??team[0];
            const hover=state.picks[slot]?spec(state.picks[slot]):entries[cursorOf(owners[slot])];
            const random=hover===RANDOM,shown=random?null:hover;
            view.tag.textContent=sideLabel(side);
            view.panel.classList.toggle('picking',team.some(at=>!state.picks[at]));
            view.shown=shown;
            setName(view,random?'Random':shown?.name??'—');
            view.role.textContent=random?'Leave it to fate':[shown?.classification,shown?.faction].filter(Boolean).join(' · ');
            view.bio.textContent=random?'':shortBio(shown?.bio);
            view.slots.replaceChildren(...team.map(at=>{
                const id=state.picks[at],box=el('div','menu-slot'+(id?' filled':'')),holder=el('div','party-slot');
                if(id){const img=el('img');setPortrait(img,id);img.alt=spec(id)?.name??id;box.append(img);}else box.append(el('span','','?'));
                holder.append(box,el('small','',owners[at]===player?'You':'Player '+(owners[at]+1)));
                return holder;
            }));
        });
    }
    // Online: both players pick at once, each with their own cursor. A side
    // shows its pick once made, until then whatever its cursor is on.
    function paintOnlineSelect(){
        const own=net.side,other=1-own,hover=[0,0];hover[own]=cursor;hover[other]=remoteCursor;
        const done=side=>picks[side].length===perSide();
        format.textContent=net.size===2?'Switch to 1 v 1':'Switch to 2 v 2';
        selectPrompt.textContent=!done(own)?(net.size!==2?'Choose your fighter':picks[own].length?'Choose your partner':'Choose your lead fighter'):!done(other)?'Waiting for your friend to choose…':'Both fighters chosen';
        cells.forEach((cell,index)=>{
            const item=entries[index];
            cell.classList.toggle('cursor-p1',index===hover[0]&&!done(0));
            cell.classList.toggle('cursor-p2',index===hover[1]&&!done(1));
            cell.classList.toggle('taken',!!item&&item!==RANDOM&&picks[own].includes(item.id));
        });
        sides.forEach((view,index)=>{
            const entry=entries[hover[index]],random=!done(index)&&entry===RANDOM;
            const shown=done(index)?spec(picks[index].at(-1)):random?null:entry;
            view.tag.textContent=sideLabel(index);
            view.panel.classList.toggle('picking',!done(index));
            view.shown=shown;
            setName(view,random?'Random':shown?.name??'—');
            view.role.textContent=random?'Leave it to fate':[shown?.classification,shown?.faction].filter(Boolean).join(' · ');
            view.bio.textContent=random?'':shortBio(shown?.bio);
            view.slots.replaceChildren(...Array.from({length:perSide()},(_,slot)=>{
                const id=picks[index][slot],box=el('div','menu-slot'+(id?' filled':''));
                if(id){const img=el('img');setPortrait(img,id);img.alt=spec(id)?.name??id;box.append(img);}
                else box.append(el('span','',String(slot+1)));
                return box;
            }));
        });
    }
    function paintStage(){
        stagePrompt.textContent=guest()?'The host is choosing the battleground':'Choose the battleground';
        stage.classList.toggle('menu-stage-guest',guest());
        stageCards.forEach((card,index)=>card.classList.toggle('active',index===stageIndex));
        stageName.textContent=stages[stageIndex]?.name??'';
        const w=Math.ceil(strip.clientWidth/3),h=Math.ceil(strip.clientHeight/3);
        if(w&&h&&(ledge.width!==w||ledge.height!==h)){ledge.width=w;ledge.height=h;drawLedge(ledge.getContext('2d'),w,h);}
        timeValue.textContent=timeLabel(TIME_OPTIONS[timeIndex]);time.classList.toggle('active',timeFocus);
    }
    function shortBio(text){
        if(!text)return '';
        const sentence=String(text).split(/(?<=\.)\s/)[0];
        return sentence.length>150?sentence.slice(0,147)+'…':sentence;
    }
    // One animation loop while the menu shows: the title
    // fighters and the idle animation in each side panel, mirrored for P2.
    const images=new Map();
    const image=src=>{let img=images.get(src);if(!img){img=new Image();img.src=asset(src);images.set(src,img);}return img.complete&&img.naturalWidth?img:null;};
    function loop(){
        cancelAnimationFrame(animation);
        const started=performance.now();
        const frame=()=>{
            if(root.hidden)return;
            const now=performance.now(),tick=Math.floor((now-started)/1000*60);
            if(screen==='title')drawWind(tick);
            if(screen==='title'&&!title.classList.contains('awaiting')){drawFlags(tick);drawTitle(tick);}
            if(screen==='stage')drawStage(stageView.getContext('2d'),stages[stageIndex],tick,teamSpecs(),image,project);
            if(screen==='splash')drawVersus(splashView.getContext('2d'),tick,teamSpecs(),image);
            if(screen==='select')sides.forEach((view,side)=>{
                // A new pick strikes a pose: their heavy punch, once.
                const count=[picks,net?.party?[0,1].map(at=>net.state.picks.slice(at*2,at*2+2).filter(Boolean)):null].filter(Boolean).at(-1)[side].length;
                if(count>(view.count??0)){view.posed=tick;view.posing=count;}
                view.count=count;drawSide(view,tick,side);
            });
            animation=requestAnimationFrame(frame);
        };
        frame();
    }
    function drawIdle(canvas,fighter,tick,side,zoom=1.12,poseAge=Infinity){
        const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
        if(!fighter)return;
        const posing=poseAge>=0&&poseAge<clipLength(fighter,'hp');
        drawFigure(c,fighter,canvas.width/2,canvas.height-8,{tick:posing?poseAge:tick,clip:posing?'hp':'idle',side,zoom,image});
    }

    // ---- Keyboard -----------------------------------------------------
    const nav={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
        Enter:'ok',Space:'ok',KeyU:'ok',Numpad4:'ok',KeyJ:'ok',Escape:'back',Backspace:'back'};
    function moveCursor(direction){
        const [dx,dy]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[direction];
        const here=layout[cursor];let best=-1,bestScore=Infinity;
        layout.forEach((spot,index)=>{
            if(index===cursor||!entries[index])return;
            const vx=spot.x-here.x,vy=spot.y-here.y,len=Math.hypot(vx,vy);
            const along=(vx*dx+vy*dy)/len;
            if(along<.45)return;
            const score=len*(2-along);
            if(score<bestScore){bestScore=score;best=index;}
        });
        if(best>=0){cursor=best;sfx('move');sendCursor();paintSelect();}
    }
    // A held direction moves once, waits REPEAT_DELAY, then steps every
    // REPEAT_RATE: steadier than the keyboard's own repeat, which differs per
    // machine. Choose and back never repeat.
    const REPEAT_DELAY=260,REPEAT_RATE=85,STEPS=new Set(['up','down','left','right']);
    let repeat=null;
    function stopRepeat(){if(repeat){clearTimeout(repeat.timer);repeat=null;}}
    function onKey(event){
        if(root.hidden)return;
        // Choosing a button: this key is the answer, whatever it is.
        if(screen==='buttons'&&setup.waiting){
            event.preventDefault();event.stopPropagation();
            if(!event.repeat)setup.key(event.code);
            return;
        }
        if(event.target?.matches?.('input,select,textarea'))return;
        // Each half of the keyboard moves itself.
        if(screen==='sides'&&!event.repeat&&sidePick.key(event.code)){event.preventDefault();event.stopPropagation();return;}
        if(net&&event.code==='KeyT'&&!event.repeat)switchFormat();
        const action=nav[event.code];if(!action)return;
        event.preventDefault();event.stopPropagation();
        if(event.repeat)return;
        stopRepeat();
        act(action);
        if(!STEPS.has(action))return;
        const step=()=>{
            if(root.hidden||screen==='splash'){stopRepeat();return;}
            act(action);repeat.timer=setTimeout(step,REPEAT_RATE);
        };
        repeat={code:event.code,timer:setTimeout(step,REPEAT_DELAY)};
    }
    window.addEventListener('keyup',event=>{if(repeat?.code===event.code)stopRepeat();},true);
    window.addEventListener('blur',stopRepeat);
    function act(action){
        if(screen==='splash'){if(action==='ok'||action==='back')launch();return;}
        if(screen==='buttons'){setup.act(action);return;}
        if(screen==='sides'){if(action==='ok')sidePick.finish();if(action==='back')goBack();return;}
        if(screen==='options'){
            const count=OPTION_ROWS.length,before=optionIndex,row=OPTION_ROWS[optionIndex];
            if(action==='up')optionIndex=(optionIndex+count-1)%count;
            if(action==='down')optionIndex=(optionIndex+1)%count;
            if(optionIndex!==before){sfx('move');paintOptions();return;}
            if(row.open&&(action==='ok'||action==='right')){sfx('ok');row.open();return;}
            if(action==='back'||action==='ok'&&!row.values){closeOptions();return;}
            if(action==='left')stepOption(-1);
            if(action==='right'||action==='ok')stepOption(1);
            return;
        }
        if(screen==='title'){
            if(wake())return;
            if(sub){
                // The open list: up / down move, left / right flip the opponent.
                const rows=sub.rows,before=subIndex,row=rows[subIndex];
                if(action==='up')subIndex=(subIndex+rows.length-1)%rows.length;
                if(action==='down')subIndex=(subIndex+1)%rows.length;
                if(subIndex!==before)sfx('move');
                if(row.toggle&&(action==='left'||action==='right'))row.run();
                else if(action==='ok')row.run();
                else if(action==='back'||action==='left'){closeGroup();return;}
                if(sub&&screen==='title'){paintTitle();sub.rows[subIndex].button.focus({preventScroll:true});}
                return;
            }
            // The bars run down the left edge: up / down move along them, right
            // (or Enter) opens one, and left closes its list again.
            const before=titleIndex,count=MENU_GROUPS.length;
            if(action==='up')titleIndex=(titleIndex+count-1)%count;
            if(action==='down')titleIndex=(titleIndex+1)%count;
            if(titleIndex!==before)sfx('move');
            if(action==='ok'||action==='right')openGroup(MENU_GROUPS[titleIndex]);else paintTitle();
            if(!sub&&screen==='title')titleButtons[titleIndex].focus({preventScroll:true});
        }else if(screen==='select'){
            if(action==='ok')confirmPick();else if(action==='back')goBack();else moveCursor(action);
        }else if(screen==='stage'){
            if(guest()){if(action==='back')goBack();return;}
            const before=stageIndex,wasTime=timeFocus;
            if(timeFocus){
                // The time row under the cards: left / right change it, up goes back.
                if(action==='left')stepTime(-1);
                if(action==='right')stepTime(1);
                if(action==='up')timeFocus=false;
            }else{
                if(action==='left')stageIndex=Math.max(0,stageIndex-1);
                if(action==='right')stageIndex=Math.min(stages.length-1,stageIndex+1);
                // The cards sit STAGE_COLUMNS to a row; down from the last row reaches the time row.
                if(action==='up'&&stageIndex>=STAGE_COLUMNS)stageIndex-=STAGE_COLUMNS;
                if(action==='down'){if(stageIndex+STAGE_COLUMNS<stages.length)stageIndex+=STAGE_COLUMNS;else timeFocus=true;}
            }
            if(stageIndex!==before||timeFocus!==wasTime)sfx('move');
            if(stageIndex!==before)sendStage();
            if(action==='ok')start();else if(action==='back')goBack();else paintStage();
        }
    }
    window.addEventListener('keydown',onKey,true);

    // ---- Controllers --------------------------------------------------
    // Any connected pad drives the menus: d-pad or left stick to move (held
    // directions repeat), A or Start to choose, B or Back to go back. Only
    // fresh presses count, so a button still held from the fight or the
    // previous screen does nothing until it is let go.
    const PAD_BUTTONS={12:'up',13:'down',14:'left',15:'right',0:'ok',9:'ok',1:'back',8:'back'};
    const padHeld=new Map(),menuAct=act;
    function padActions(pad){
        const on=new Set();
        for(const [button,action] of Object.entries(PAD_BUTTONS))if(pad.buttons[button]?.pressed)on.add(action);
        const [x=0,y=0]=pad.axes;
        if(x<-.5)on.add('left');if(x>.5)on.add('right');if(y<-.5)on.add('up');if(y>.5)on.add('down');
        return on;
    }
    function pollPads(now){
        requestAnimationFrame(pollPads);
        const pads=[...(navigator.getGamepads?.()??[])].filter(Boolean);
        const choosing=!root.hidden&&screen==='buttons'&&setup.waiting;
        if(choosing)setup.scan(pads);
        sidePick.plugged(pads.length);
        pads.forEach((pad,seat)=>{
            // On Pick a side each controller moves itself, one step a press.
            const act=action=>screen==='sides'&&['left','right'].includes(action)?sidePick.pad(seat,action):menuAct(action);
            // Hidden menu (or a panel such as How to Play over it): everything
            // counts as held, so nothing fires on return.
            const covered=root.hidden||choosing||!!document.querySelector('body>.pause:not([hidden])');
            const on=covered?new Set(Object.values(PAD_BUTTONS)):padActions(pad);
            const fresh=padHeld.has(pad.index),held=padHeld.get(pad.index)??new Map();
            for(const action of on){
                const since=held.get(action);
                if(since===undefined){
                    held.set(action,now);
                    if(fresh&&!root.hidden&&padActions(pad).has(action))act(action);
                }else if(!root.hidden&&screen!=='sides'&&STEPS.has(action)&&now-since>REPEAT_DELAY){held.set(action,now-REPEAT_DELAY+REPEAT_RATE);act(action);}
            }
            for(const action of [...held.keys()])if(!on.has(action))held.delete(action);
            padHeld.set(pad.index,held);
        });
    }
    requestAnimationFrame(pollPads);

    show('title');
    paintCardsWhenIdle();
    return {
        show:()=>show('title'),
        // Back to the hexagon select in a given mode (victory screen's Character Select).
        select(modeId){pickMode(modeId,true);},
        // Online versus: open the character select for a connected pair. `send`
        // carries menu messages to the friend, whose replies come in through
        // receive(); `leave` is Back with nothing picked.
        // `size` is fighters per side and `round` counts the host's changes of it.
        online({side,send,leave,size=1,round=0}){
            net={side,send,leave,size,round};choice=onlineChoice(size);picks=[[],[]];
            cursor=1;remoteCursor=1;stageIndex=0;timeIndex=Math.max(0,TIME_OPTIONS.indexOf(99));
            clearTimeout(splashTimer);launching=null;
            show('select');
            if(side===0)sendFormat();
            send({k:'sync'});
        },
        receive,
        partyScreen,partyFight,
        offline(){if(net?.party){clearTimeout(splashTimer);launching=null;}net=null;},
        get screen(){return screen;},
        get picks(){return picks.map(side=>[...side]);},
    };
}
