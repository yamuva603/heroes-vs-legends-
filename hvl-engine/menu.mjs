// Arcade front end: title menu -> hexagon character select -> stage select.
// DOM-only wiring kept apart from app.mjs; it hands the finished choice back
// through onStart and never touches the match itself.
import {paintedThumbnail,paintedBackdrop,drawPetals,TITLE_SCENE} from './core/stage-painters.mjs';

// Stage cards per row on the stage screen (style.css .menu-stages matches).
export const STAGE_COLUMNS=3;
// Round time choices on the stage screen; null is no time limit.
export const TIME_OPTIONS=[30,60,99,null];
export const timeLabel=seconds=>seconds===null?'∞':String(seconds);

export const MENU_MODES=[
    {id:'arcade',label:'Battle Tower',hint:'Climb the tower against the CPU',mode:'versus',cpu:true},
    {id:'versus',label:'Versus',header:'Scrap Box',hint:'One fighter each',mode:'versus'},
    {id:'versus-cpu',label:'Versus CPU',header:'Scrap Box · vs CPU',hint:'One fighter each, against the CPU',mode:'versus',cpu:true},
    {id:'team',label:'Team Versus',header:'Scrap Box · Team',hint:'2 v 2 with tags and assists',mode:'team',team:true},
    {id:'team-cpu',label:'Team vs CPU',header:'Scrap Box · Team vs CPU',hint:'Your pair against a CPU pair',mode:'team',team:true,cpu:true},
    {id:'training',label:'Training',header:'The Lab',hint:'One fighter against a dummy',mode:'training'},
    {id:'team-training',label:'Team Training',header:'The Lab · Team',hint:'Practice tags and assists',mode:'team-training',team:true},
    {id:'studio',label:'Studio',hint:'Edit fighters, moves and stages'},
];
// The title screen's tiles. A group with more than one mode opens a list of
// them; Versus also lets Player 2 be a person or the CPU.
export const MENU_GROUPS=[
    {id:'arcade',label:'Battle Tower',icon:'♜',hint:'Climb it floor by floor',modes:['arcade']},
    {id:'versus',label:'Scrap Box',icon:'VS',hint:'Fight a friend or the CPU',modes:['versus','team'],opponent:true},
    {id:'training',label:'The Lab',icon:'⚗',hint:'Practice solo or as a team',modes:['training','team-training']},
    {id:'studio',label:'Studio',icon:'✎',hint:'Edit the game',modes:['studio']},
];

// Pointy-top hexagon cells laid out ring by ring around a centre emblem, so
// the roster always fills out a hexagon. Cells past the roster stay locked.
export function hexLayout(count){
    const cells=[];
    for(let ring=1;cells.length<count;ring++){
        // Every axial cell at this distance from the centre, clockwise from the top left.
        const around=[];
        for(let q=-ring;q<=ring;q++)for(let r=-ring;r<=ring;r++)
            if(Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===ring)around.push({q,r,x:q+r/2,y:r*.75});
        const angle=cell=>(Math.atan2(cell.y,cell.x)+Math.PI*2.5+.01)%(Math.PI*2);
        cells.push(...around.sort((a,b)=>angle(a)-angle(b)));
    }
    return cells;
}

export function createMenu({root,project,roster,stages,onStart,onStudio,asset=url=>url}){
    const fighters=roster.map(id=>project.characters.find(character=>character.id===id)).filter(Boolean);
    const RANDOM={id:'random',name:'Random',color:'#d6b25a'};
    // Random sits in the centre cell; the fighters ring around it.
    const entries=[RANDOM,...fighters];
    const layout=[{q:0,r:0,x:0,y:0},...hexLayout(fighters.length)];
    let screen='title',choice=MENU_MODES[0],titleIndex=0,picks=[[],[]],cursor=0,stageIndex=0,animation=0,timeIndex=2,timeFocus=false;

    const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const portrait=id=>asset('assets/portraits/'+id+'.png');
    root.replaceChildren();

    // ---- Sound --------------------------------------------------------
    // Short synth blips for moving, choosing and going back, at the
    // project's effects volume. The context starts on the first key or click.
    let audio=null;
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

    // ---- Moving backdrop ----------------------------------------------
    // The stages drift past behind every menu screen, one after another,
    // with embers rising through them.
    const backdrop=el('canvas','menu-backdrop');backdrop.width=480;backdrop.height=270;
    const scenes=stages.map(item=>{
        if(item.backdrop?.painter)return ()=>paintedBackdrop(item)?.canvas??null;
        const src=item.backdrop?.image;if(!src)return null;
        const img=new Image();img.src=asset(src);
        return ()=>img.complete&&img.naturalWidth?img:null;
    }).filter(Boolean);
    const SCENE_MS=9000,FADE_MS=1400;
    const embers=Array.from({length:46},(_,i)=>({x:(i*97)%480,speed:.18+(i*37%17)/40,size:1+i%2,hue:i%3}));
    function drawScene(c,source,progress,alpha){
        const w=source.naturalWidth??source.width,h=source.naturalHeight??source.height;
        const sh=h*.92,sw=Math.min(w,sh*16/9),sx=(w-sw)*(.08+.84*progress);
        c.globalAlpha=alpha;c.drawImage(source,sx,(h-sh)*.4,sw,sh,0,0,backdrop.width,backdrop.height);c.globalAlpha=1;
    }
    function drawBackdrop(now){
        const c=backdrop.getContext('2d'),W=backdrop.width,H=backdrop.height;
        c.imageSmoothingEnabled=false;c.fillStyle='#05070f';c.fillRect(0,0,W,H);
        // The title screen has its own scene: a cherry blossom garden that pans
        // slowly back and forth while petals fall. Other screens show the stages.
        const garden=screen==='title'&&paintedBackdrop(TITLE_SCENE)?.canvas;
        if(garden)drawScene(c,garden,.5-.5*Math.cos(now/24000),1);
        else if(scenes.length){
            const index=Math.floor(now/SCENE_MS),into=now%SCENE_MS;
            const current=scenes[index%scenes.length](),previous=scenes[(index+scenes.length-1)%scenes.length]();
            if(previous&&into<FADE_MS)drawScene(c,previous,1,1);
            if(current)drawScene(c,current,into/SCENE_MS,into<FADE_MS&&previous?into/FADE_MS:1);
        }
        // Darken toward the edges so the menus read over any stage.
        const shade=c.createRadialGradient(W/2,H*.45,H*.2,W/2,H*.45,W*.62);
        shade.addColorStop(0,garden?'rgba(20,8,30,.12)':'rgba(6,8,20,.5)');shade.addColorStop(1,garden?'rgba(14,6,22,.78)':'rgba(4,5,12,.94)');
        c.fillStyle=shade;c.fillRect(0,0,W,H);
        if(garden){drawPetals(c,W,H,now,.7,60);return;}
        for(const [i,e] of embers.entries()){
            const y=H-((now*e.speed*.06+i*53)%(H+20)),x=e.x+Math.sin(now/900+i)*6;
            c.globalAlpha=.35+.45*Math.abs(Math.sin(now/400+i));
            c.fillStyle=['#ffb02a','#ff6a3a','#ffe7a0'][e.hue];c.fillRect(Math.round(x),Math.round(y),e.size,e.size);
        }
        c.globalAlpha=1;
    }

    // ---- Title screen -------------------------------------------------
    // Opens on PRESS START; the first key, click or pad button brings in the
    // mode list. Two random fighters stand either side.
    const title=el('div','menu-screen menu-title awaiting');
    const logo=el('div','menu-logo');
    logo.append(el('span','menu-logo-top','MYTHS'),el('span','menu-logo-amp','&'),el('span','menu-logo-bottom','MAYHEM'));
    const press=el('p','menu-press','PRESS START');
    // The main modes sit as square tiles in a row under the logo. Versus and
    // Training open a short list underneath: 1 v 1 or teams, and for Versus
    // whether Player 2 is a person or the CPU.
    const tiles=el('div','menu-tiles');tiles.setAttribute('role','menu');
    const titleButtons=MENU_GROUPS.map((group,index)=>{
        const button=el('button','menu-tile');button.setAttribute('role','menuitem');
        button.style.setProperty('--i',String(index));
        button.append(el('span','menu-tile-icon',group.icon),el('b','',group.label),el('small','',group.hint));
        button.onmouseenter=()=>{if(sub)return;if(titleIndex!==index&&!title.classList.contains('awaiting'))sfx('move');titleIndex=index;paintTitle();};
        button.onclick=event=>{event.stopPropagation();title.classList.remove('awaiting');titleIndex=index;openGroup(group);};
        tiles.append(button);return button;
    });
    // One list per group that has choices. They stay in the page while closed,
    // so a click on a mode by name still starts it.
    let sub=null,subIndex=0,opponentCpu=false;
    const modeFor=(group,id)=>group.opponent&&opponentCpu?(id==='team'?'team-cpu':'versus-cpu'):id;
    const subs=new Map(MENU_GROUPS.filter(group=>group.modes.length>1).map(group=>{
        const panel=el('div','menu-sub');panel.hidden=true;panel.setAttribute('role','menu');
        const entry={group,panel,rows:[]};
        for(const id of group.modes){
            const mode=MENU_MODES.find(item=>item.id===id);
            const button=el('button','menu-item menu-sub-item');button.setAttribute('role','menuitem');
            button.append(el('b','',mode.label),el('small','',mode.hint));
            entry.rows.push({button,run:()=>pickMode(modeFor(group,id))});
        }
        if(group.opponent){
            const button=el('button','menu-item menu-sub-item menu-toggle'),value=el('span','menu-toggle-value');
            button.append(el('b','','Opponent'),value);
            entry.rows.push({button,toggle:true,value,run:()=>{opponentCpu=!opponentCpu;sfx('move');paintTitle();}});
        }
        const back=el('button','menu-item menu-sub-item menu-sub-back');back.append(el('b','','Back'));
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
    const heroes=[0,1].map(side=>{const canvas=el('canvas','menu-hero menu-hero-'+(side?'right':'left'));canvas.width=320;canvas.height=300;return {canvas,fighter:null};});
    const middle=el('div','menu-title-middle');
    middle.append(logo,press,tiles,...[...subs.values()].map(entry=>entry.panel),el('p','menu-help','Arrows or WASD to move · Enter or U to choose · Esc to go back'));
    title.append(heroes[0].canvas,middle,heroes[1].canvas);
    title.onclick=()=>wake();
    function wake(){
        if(!title.classList.contains('awaiting'))return false;
        title.classList.remove('awaiting');sfx('start');
        titleButtons[titleIndex].focus({preventScroll:true});
        return true;
    }
    function rollHeroes(){
        const pool=[...fighters];
        heroes.forEach(hero=>{hero.fighter=pool.splice(Math.floor(Math.random()*pool.length),1)[0]??fighters[0];});
        heroes.forEach(hero=>{hero.canvas.style.animation='none';void hero.canvas.offsetWidth;hero.canvas.style.animation='';});
    }

    // ---- Character select ---------------------------------------------
    const select=el('div','menu-screen menu-select');
    const selectHead=el('div','menu-head');
    const selectMode=el('span','menu-mode'),selectPrompt=el('h2','menu-prompt');
    selectHead.append(selectMode,selectPrompt);
    const sides=[0,1].map(side=>{
        const panel=el('section','menu-side menu-side-'+(side?'p2':'p1'));
        const tag=el('span','menu-side-tag');
        const canvas=el('canvas','menu-preview');canvas.width=320;canvas.height=300;
        const name=el('h3','menu-side-name'),role=el('span','menu-side-role'),bio=el('p','menu-side-bio');
        const slots=el('div','menu-slots');
        panel.append(tag,canvas,name,role,bio,slots);
        return {panel,tag,canvas,name,role,bio,slots};
    });
    const grid=el('div','menu-hex');
    const span=layout.reduce((m,c)=>({x:Math.max(m.x,Math.abs(c.x)),y:Math.max(m.y,Math.abs(c.y))}),{x:0,y:0});
    grid.style.setProperty('--cols',String(span.x*2+1));grid.style.setProperty('--rows',String(span.y*2+1.33));
    const cells=layout.map((spot,index)=>{
        const entry=entries[index],cell=el('button','menu-cell');
        cell.style.setProperty('--x',String(spot.x));cell.style.setProperty('--y',String(spot.y));
        if(!entry){cell.classList.add('locked');cell.disabled=true;grid.append(cell);return cell;}
        cell.style.setProperty('--tint',entry.color??'#66e8e3');
        if(entry===RANDOM){cell.classList.add('menu-cell-random');cell.append(el('span','menu-random','?'));}
        else{const img=el('img');img.src=portrait(entry.id);img.alt='';cell.append(img);}
        cell.append(el('span','menu-cell-name',entry.name));
        cell.setAttribute('aria-label',entry.name);
        cell.onmouseenter=()=>{cursor=index;paintSelect();};
        cell.onclick=()=>{cursor=index;confirmPick();};
        grid.append(cell);return cell;
    });
    const selectFoot=el('div','menu-foot');
    const back=el('button','menu-back','Back');back.onclick=goBack;
    selectFoot.append(back,el('span','menu-help','Arrows / WASD to move · Enter or U to pick · Esc to go back'));
    select.append(selectHead,sides[0].panel,grid,sides[1].panel,selectFoot);

    // ---- Stage select -------------------------------------------------
    const stage=el('div','menu-screen menu-stage');
    const stageHead=el('div','menu-head');stageHead.append(el('span','menu-mode','STAGE SELECT'),el('h2','menu-prompt','Choose the battleground'));
    const stageRow=el('div','menu-stages');
    const stageCards=stages.map((item,index)=>{
        const card=el('button','menu-stage-card');
        const art=el('div','menu-stage-art');
        const image=item.backdrop?.image??item.layers?.find(layer=>layer.image)?.image;
        const picture=image?asset(image):item.backdrop?.painter?paintedThumbnail(item):null;
        if(picture)art.style.backgroundImage='url("'+picture+'")';
        card.append(art,el('b','',item.name));
        card.onmouseenter=()=>{stageIndex=index;timeFocus=false;paintStage();};
        card.onclick=()=>{stageIndex=index;start();};
        stageRow.append(card);return card;
    });
    const versus=el('div','menu-versus');
    const stageFoot=el('div','menu-foot');
    const stageBack=el('button','menu-back','Back');stageBack.onclick=goBack;
    const fight=el('button','menu-fight primary','Fight!');fight.onclick=start;
    // Round time: arrows (or left / right on this row) step through TIME_OPTIONS.
    const time=el('div','menu-time'),timeValue=el('span','menu-time-value');
    const timeLess=el('button','menu-time-arrow','◀'),timeMore=el('button','menu-time-arrow','▶');
    timeLess.setAttribute('aria-label','Less time');timeMore.setAttribute('aria-label','More time');
    timeLess.onclick=()=>{stepTime(-1);};timeMore.onclick=()=>{stepTime(1);};
    time.onmouseenter=()=>{timeFocus=true;paintStage();};
    time.append(el('b','menu-time-label','TIME'),timeLess,timeValue,timeMore);
    stageFoot.append(stageBack,time,fight);
    stage.append(stageHead,versus,stageRow,stageFoot);

    // ---- Versus splash -------------------------------------------------
    // Versus and team modes slam both sides together before the fight.
    const splash=el('div','menu-screen menu-splash');
    let splashTimer=0,launching=null;

    root.append(backdrop,title,select,stage,splash);

    // ---- Flow ---------------------------------------------------------
    const perSide=()=>choice.team?2:1;
    const picking=()=>picks[0].length<perSide()?0:1;
    function show(name){
        const from=screen;screen=name;
        title.hidden=name!=='title';select.hidden=name!=='select';stage.hidden=name!=='stage';splash.hidden=name!=='splash';
        if(name==='title'){if(from!=='title'||!heroes[0].fighter)rollHeroes();paintTitle();}
        if(name==='select')paintSelect();
        if(name==='stage')paintStage();
        loop();
    }
    function pickMode(id){
        title.classList.remove('awaiting');
        choice=MENU_MODES.find(mode=>mode.id===id)??MENU_MODES[0];
        if(choice.id==='studio'){onStudio?.();return;}
        sfx('ok');
        picks=[[],[]];cursor=1;
        show('select');
    }
    function resolve(entry,side){
        if(entry!==RANDOM)return entry.id;
        const taken=picks[side];
        const pool=fighters.filter(fighter=>!taken.includes(fighter.id));
        return pool[(Date.now()+side*7)%pool.length].id;
    }
    function confirmPick(){
        const entry=entries[cursor];if(!entry)return;
        const side=picking();
        if(entry!==RANDOM&&picks[side].includes(entry.id))return; // a team needs two different fighters
        picks[side].push(resolve(entry,side));
        sfx('pick');
        cells[cursor].classList.remove('picked');void cells[cursor].offsetWidth;cells[cursor].classList.add('picked');
        // Arcade: the ladder picks the CPU opponents, on the only playable stage.
        if(choice.id==='arcade'){start();return;}
        if(picks[1].length===perSide()){show('stage');return;}
        paintSelect();
    }
    function goBack(){
        if(screen==='select'||screen==='stage')sfx('back');
        if(screen==='stage'){picks[1].pop();show('select');return;}
        if(screen==='select'){
            const side=picks[1].length?1:0;
            if(picks[side].length)picks[side].pop();else show('title');
            if(screen==='select')paintSelect();
        }
    }
    function start(){
        const [p1,p2]=picks;
        const picked={mode:choice.mode,menu:choice.id,cpu:!!choice.cpu,ids:[p1[0],p2[0]],
            teams:choice.team?[p1,p2]:null,stageId:stages[stageIndex]?.id,seconds:TIME_OPTIONS[timeIndex]};
        // Arcade has its own VS card and training goes straight in.
        if(choice.id==='arcade'||choice.mode.includes('training')){sfx('start');onStart(picked);return;}
        launching=picked;paintSplash();show('splash');sfx('start');
        clearTimeout(splashTimer);splashTimer=setTimeout(launch,1500);
    }
    function stepTime(direction){
        const next=Math.max(0,Math.min(TIME_OPTIONS.length-1,timeIndex+direction));
        if(next!==timeIndex){timeIndex=next;sfx('move');}
        paintStage();
    }
    function launch(){
        clearTimeout(splashTimer);
        const picked=launching;launching=null;
        if(picked)onStart(picked);
    }

    // ---- Painting -----------------------------------------------------
    function paintTitle(){
        titleButtons.forEach((button,index)=>button.classList.toggle('active',index===titleIndex));
        tiles.classList.toggle('has-sub',!!sub);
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
            picks[side].forEach((id,slot)=>{
                const card=el('div','menu-splash-portrait'+(slot?' partner':''));
                card.style.setProperty('--tint',spec(id)?.color??'#66e8e3');
                const img=el('img');img.src=portrait(id);img.alt='';card.append(img);team.append(card);
            });
            team.append(el('b','menu-splash-name',picks[side].map(id=>spec(id)?.name??id).join(' + ')),el('small','',sideLabel(side)));
            return team;
        });
        splash.replaceChildren(sidesView[0],el('span','menu-splash-vs','VS'),sidesView[1],el('p','menu-splash-stage',stageName),el('div','menu-splash-flash'));
    }
    const spec=id=>fighters.find(fighter=>fighter.id===id);
    function sideLabel(side){
        if(side===1&&choice.cpu)return 'CPU';
        if(side===1&&choice.mode.includes('training'))return 'DUMMY';
        return 'P'+(side+1);
    }
    function paintSelect(){
        const side=picking(),entry=entries[cursor];
        selectMode.textContent=(choice.header??choice.label).toUpperCase();
        const who=side===1&&choice.cpu?'the CPU':side===1&&choice.mode.includes('training')?'the training dummy':'Player '+(side+1);
        const which=perSide()===2?(picks[side].length?'the partner':'the lead fighter'):'a fighter';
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
            const shown=index===side&&entry&&entry!==RANDOM?entry:spec(picks[index].at(-1));
            view.shown=shown;
            view.name.textContent=index===side&&entry===RANDOM?'Random':shown?.name??'—';
            view.role.textContent=index===side&&entry===RANDOM?'Leave it to fate':[shown?.classification,shown?.faction].filter(Boolean).join(' · ');
            view.bio.textContent=index===side&&entry===RANDOM?'':shortBio(shown?.bio);
            view.slots.replaceChildren(...Array.from({length:perSide()},(_,slot)=>{
                const id=picks[index][slot],box=el('div','menu-slot'+(id?' filled':''));
                if(id){const img=el('img');img.src=portrait(id);img.alt=spec(id)?.name??id;box.append(img);}
                else box.append(el('span','',slot?'2':'1'));
                return box;
            }));
        });
    }
    function paintStage(){
        stageCards.forEach((card,index)=>card.classList.toggle('active',index===stageIndex));
        timeValue.textContent=timeLabel(TIME_OPTIONS[timeIndex]);time.classList.toggle('active',timeFocus);
        versus.replaceChildren(...[0,1].flatMap(side=>{
            const team=el('div','menu-versus-team menu-versus-p'+(side+1));
            for(const id of picks[side]){
                const img=el('img');img.src=portrait(id);img.alt=spec(id)?.name??id;img.title=spec(id)?.name??id;team.append(img);
            }
            team.append(el('b','',picks[side].map(id=>spec(id)?.name??id).join(' + ')));
            return side===0?[team,el('span','menu-versus-vs','VS')]:[team];
        }));
    }
    function shortBio(text){
        if(!text)return '';
        const sentence=String(text).split(/(?<=\.)\s/)[0];
        return sentence.length>150?sentence.slice(0,147)+'…':sentence;
    }
    // One animation loop while the menu shows: the moving backdrop, the title
    // fighters and the idle animation in each side panel, mirrored for P2.
    const images=new Map();
    const image=src=>{let img=images.get(src);if(!img){img=new Image();img.src=asset(src);images.set(src,img);}return img.complete&&img.naturalWidth?img:null;};
    function loop(){
        cancelAnimationFrame(animation);
        const started=performance.now();
        const frame=()=>{
            if(root.hidden)return;
            const now=performance.now(),tick=Math.floor((now-started)/1000*60);
            drawBackdrop(now);
            if(screen==='title')heroes.forEach((hero,side)=>drawIdle(hero.canvas,hero.fighter,tick,side,1.6));
            if(screen==='select')sides.forEach((view,side)=>drawIdle(view.canvas,view.shown,tick,side));
            animation=requestAnimationFrame(frame);
        };
        frame();
    }
    function drawIdle(canvas,fighter,tick,side,zoom=1.12){
        const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
        if(!fighter)return;
        const frames=fighter.animations?.idle?.frames??[];
        const total=frames.reduce((sum,f)=>sum+(f.ticks??6),0)||1;
        let t=tick%total,current=frames[0];
        for(const f of frames){if(t<(f.ticks??6)){current=f;break;}t-=f.ticks??6;}
        const img=current&&image(current.image);if(!img)return;
        const scale=(fighter.scale??1)*zoom,[ax,ay]=current.anchor??[img.width/2,img.height];
        c.save();c.imageSmoothingEnabled=!!fighter.smoothSprites;
        c.translate(canvas.width/2,canvas.height-8);if(side)c.scale(-1,1);
        c.drawImage(img,-ax*scale,-ay*scale,img.width*scale,img.height*scale);
        c.restore();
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
        if(best>=0){cursor=best;sfx('move');paintSelect();}
    }
    function onKey(event){
        if(root.hidden||event.repeat&&nav[event.code]==='ok')return;
        const action=nav[event.code];if(!action)return;
        if(event.target?.matches?.('input,select,textarea'))return;
        event.preventDefault();event.stopPropagation();
        act(action);
    }
    function act(action){
        if(screen==='splash'){if(action==='ok'||action==='back')launch();return;}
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
                else if(action==='back'){closeGroup();return;}
                if(sub&&screen==='title'){paintTitle();sub.rows[subIndex].button.focus({preventScroll:true});}
                return;
            }
            // The tiles sit in a row: left / right (or up / down) move along it.
            const before=titleIndex,count=MENU_GROUPS.length;
            if(action==='left'||action==='up')titleIndex=(titleIndex+count-1)%count;
            if(action==='right'||action==='down')titleIndex=(titleIndex+1)%count;
            if(titleIndex!==before)sfx('move');
            if(action==='ok')openGroup(MENU_GROUPS[titleIndex]);else paintTitle();
            if(!sub&&screen==='title')titleButtons[titleIndex].focus({preventScroll:true});
        }else if(screen==='select'){
            if(action==='ok')confirmPick();else if(action==='back')goBack();else moveCursor(action);
        }else if(screen==='stage'){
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
    const padHeld=new Map();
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
        for(const pad of pads){
            // Hidden menu: everything counts as held, so nothing fires on return.
            const on=root.hidden?new Set(Object.values(PAD_BUTTONS)):padActions(pad);
            const fresh=padHeld.has(pad.index),held=padHeld.get(pad.index)??new Map();
            for(const action of on){
                const since=held.get(action);
                if(since===undefined){
                    held.set(action,now);
                    if(fresh&&!root.hidden&&padActions(pad).has(action))act(action);
                }else if(!root.hidden&&action!=='ok'&&action!=='back'&&now-since>320){held.set(action,now-200);act(action);}
            }
            for(const action of [...held.keys()])if(!on.has(action))held.delete(action);
            padHeld.set(pad.index,held);
        }
    }
    requestAnimationFrame(pollPads);

    show('title');
    return {
        show:()=>show('title'),
        // Back to the hexagon select in a given mode (victory screen's Character Select).
        select(modeId){pickMode(modeId);},
        get screen(){return screen;},
        get picks(){return picks.map(side=>[...side]);},
    };
}
