import {createMatch, validate, fixedClock, animationFrame, HZ} from './core/engine.mjs';
import {assetCache, sprite, renderGame} from './core/render.mjs';
const $=id=>document.getElementById(id);
const defaults=validate(await (await fetch('./project.json')).json());
const storageKey='hvl-engine-001';
function load(){
    try{return validate(JSON.parse(localStorage.getItem(storageKey))??structuredClone(defaults));}
    catch{return structuredClone(defaults);}
}
let project=load(), match, paused=false, editing=false, previewPlaying=false, previewAge=0;
const cache=assetCache(),draw=renderGame($('arena'),cache);
const held=new Set(),edges=[[],[]],deviceHeld=[new Set(),new Set()];
const bindings=[
    {KeyA:'left',KeyD:'right',KeyS:'down',KeyW:'jump',KeyU:'lp',KeyY:'hp',KeyJ:'lk',KeyK:'hk',ShiftLeft:'dash',KeyH:'special',KeyG:'throw'},
    {ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'jump',Numpad4:'lp',Numpad5:'hp',Numpad1:'lk',Numpad2:'hk',Numpad3:'dash',Numpad6:'special',Numpad0:'throw'},
];
const directions=['left','right','down'];
const history=[];
let latestAudio;
function sound(events){
    if(!latestAudio||latestAudio.state!=='running')return;
    for(const e of events){
        const ctx=latestAudio,o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
        o.type=e.kind==='block'?'triangle':'square';
        o.frequency.setValueAtTime(e.kind==='launch'?360:e.kind==='block'?220:95,now);
        o.frequency.exponentialRampToValueAtTime(e.kind==='launch'?620:45,now+.075);
        g.gain.setValueAtTime(.028,now);g.gain.exponentialRampToValueAtTime(.001,now+.12);
        o.connect(g);g.connect(ctx.destination);o.start();o.stop(now+.13);
    }
}
window.addEventListener('pointerdown',()=>{try{latestAudio??=new AudioContext();void latestAudio.resume();}catch{}},{once:true});
function keyboardSide(code){return bindings[0][code]?0:bindings[1][code]?1:-1;}
function keyCommand(code,side){return bindings[side][code];}
function push(i,name){edges[i].push(name);}
window.addEventListener('keydown',event=>{
    if(editing||event.target?.matches?.('input,select,textarea,button'))return;
    if(event.code==='Escape'&&!event.repeat){togglePause();return;}
    const side=keyboardSide(event.code);
    if(side<0||side===1&&$('mode').value==='training')return;
    event.preventDefault();
    if(!held.has(event.code)&&!directions.includes(keyCommand(event.code,side)))push(side,keyCommand(event.code,side));
    held.add(event.code);
});
window.addEventListener('keyup',event=>held.delete(event.code));
window.addEventListener('blur',()=>{held.clear();edges.forEach(e=>e.length=0);deviceHeld.forEach(s=>s.clear());});
function scanControllers(){
    const pads=[...(navigator.getGamepads?.()??[])].filter(Boolean);
    for(let i=0;i<2;i++){
        const pad=pads[i],previous=deviceHeld[i],next=new Set();
        if(pad){
            const down=idx=>pad.buttons[idx]?.pressed;
            if(pad.axes[0]<-.28||down(14))next.add('left');
            if(pad.axes[0]>.28||down(15))next.add('right');
            if(pad.axes[1]>.48||down(13))next.add('down');
            if(pad.axes[1]<-.48||down(12))next.add('jump');
            for(const [button,name] of [[2,'lp'],[3,'hp'],[0,'lk'],[1,'hk'],[7,'dash'],[5,'special'],[4,'throw']])
                if(down(button))next.add(name);
        }
        for(const name of next)if(!previous.has(name)&&!directions.includes(name))push(i,name);
        deviceHeld[i]=next;
    }
}
function readInput(i){
    const out={press:edges[i].splice(0)};
    for(const [key,name] of Object.entries(bindings[i]))if(held.has(key)&&directions.includes(name))out[name]=true;
    for(const name of directions)if(deviceHeld[i].has(name))out[name]=true;
    return out;
}
function fill(id,options,value){
    const list=$(id);list.replaceChildren(...options.map(([key,label])=>new Option(label,key)));
    if(options.some(([key])=>key===value))list.value=value;
}
function setFighters(){
    const entries=project.characters.map(c=>[c.id,c.name]);
    fill('p1',entries,$('p1').value||entries[0][0]);
    fill('p2',entries,$('p2').value||entries[1][0]);
    fill('editFighter',entries,$('editFighter').value||entries[0][0]);
}
function reset(){
    match=createMatch(project,{ids:[$('p1').value,$('p2').value],
        training:{enabled:$('mode').value==='training',dummy:$('dummy').value,
            infiniteHealth:$('health').checked,infiniteMeter:$('meter').checked}});
    document.querySelectorAll('#game button').forEach(b=>b.blur());
    history.length=0;held.clear();edges.forEach(e=>e.length=0);paused=false;$('pause').textContent='Pause';
}
function togglePause(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause';}
function advance(){
    const inputs=[readInput(0),readInput(1)];
    const symbols=[inputs[0].left?'L':'',inputs[0].right?'R':'',inputs[0].down?'D':'',...inputs[0].press].filter(Boolean).join('+');
    if(symbols&&history.at(-1)!==symbols){history.push(symbols);if(history.length>7)history.shift();}
    match.step(...inputs);sound(match.state.events);
}
const clock=fixedClock(advance);
$('pause').onclick=()=>{togglePause();$('pause').blur();};
$('step').onclick=()=>{if(!paused)togglePause();advance();$('step').blur();};
$('restart').onclick=reset;
for(const id of ['mode','p1','p2','dummy','health','meter'])$(id).onchange=reset;

const char=()=>project.characters.find(c=>c.id===$('editFighter').value);
const clip=()=>char().animations[$('animation').value];
const selected=()=>Number($('frame').value);
function setFrames(index=0){
    fill('frame',clip().frames.map((f,i)=>[String(i),String(i+1)+' · '+f.ticks+' ticks']),String(index));
    setAnchor();
}
function setAnchor(){
    const f=clip().frames[selected()];
    $('anchorX').value=f.anchor[0];$('anchorY').value=f.anchor[1];$('duration').value=f.ticks;
    previewAge=clip().frames.slice(0,selected()).reduce((s,f)=>s+f.ticks,0);
}
function setEditor(){
    fill('animation',Object.keys(char().animations).map(id=>[id,id]),$('animation').value||'idle');
    setFrames();
    for(const [id,value] of [['stageName',project.stage.name],['stageWidth',project.stage.width],['stageGround',project.stage.ground],['spawn1',project.stage.spawn[0]],['spawn2',project.stage.spawn[1]]])$(id).value=value;
}
const status=message=>$('editorStatus').textContent=message;
function tab(studio){
    editing=studio;held.clear();edges.forEach(e=>e.length=0);
    $('game').hidden=studio;$('studio').hidden=!studio;
    $('studioTab').classList.toggle('active',studio);$('gameTab').classList.toggle('active',!studio);
    if(!studio)reset();
}
$('gameTab').onclick=()=>tab(false);$('studioTab').onclick=()=>tab(true);
$('editFighter').onchange=setEditor;$('animation').onchange=()=>setFrames();$('frame').onchange=setAnchor;
$('previewPlay').onclick=()=>{previewPlaying=!previewPlaying;$('previewPlay').textContent=previewPlaying?'Pause':'Play';};
$('previewNext').onclick=()=>{const i=(selected()+1)%clip().frames.length;$('frame').value=String(i);setAnchor();};
$('applyFrame').onclick=()=>{
    const f=clip().frames[selected()],old={...f};
    f.anchor=[Number($('anchorX').value),Number($('anchorY').value)];f.ticks=Number($('duration').value);
    try{validate(project);setFrames(selected());status('Frame updated in the shared project.');}
    catch(e){Object.assign(f,old);status(e.message);}
};
$('earlier').onclick=()=>{
    const i=selected();if(i<1)return;
    const frames=clip().frames;[frames[i-1],frames[i]]=[frames[i],frames[i-1]];setFrames(i-1);
};
const readData=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
$('png').onchange=async event=>{
    try{
        const target=clip(),files=[...event.target.files],frames=[];
        for(const f of files){
            if(f.size>1_200_000)throw Error('PNG exceeds 1.2 MB');
            const sig=new Uint8Array(await f.slice(0,8).arrayBuffer());
            if(sig.join(',')!=='137,80,78,71,13,10,26,10')throw Error(f.name+' is not PNG');
            const image=await readData(f),bitmap=new Image();bitmap.src=image;await bitmap.decode();
            if(bitmap.naturalWidth>2048||bitmap.naturalHeight>2048)throw Error('PNG exceeds 2048 pixels per side');
            frames.push({image,anchor:[Math.round(bitmap.naturalWidth/2),bitmap.naturalHeight],ticks:6});
        }
        const index=target.frames.length;target.frames.push(...frames);
        if(target===clip()&&frames.length)setFrames(index);
        status(frames.length+' PNG frames imported. Set their anchors before saving.');
    }catch(e){status(e.message);}
};
$('applyStage').onclick=()=>{
    const old=project.stage;
    project.stage={...old,name:$('stageName').value,width:Number($('stageWidth').value),ground:Number($('stageGround').value),
        spawn:[Number($('spawn1').value),Number($('spawn2').value)]};
    try{validate(project);status('Stage updated. Select Play to test it.');}
    catch(e){project.stage=old;status(e.message);}
};
$('save').onclick=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(validate(project)));status('Project saved in this browser.');}
    catch(e){status(e.message+' · Export JSON to keep a copy.');}
};
$('export').onclick=()=>{
    const href=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=href;a.download='hvl-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
};
$('import').onchange=async event=>{
    const file=event.target.files[0];if(!file)return;
    try{project=validate(JSON.parse(await file.text()));setFighters();setEditor();status('Project loaded.');}
    catch(e){status(e.message);}
};
function renderPreview(dt){
    const canvas=$('preview'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const c=char(),animation=clip();
    if(previewPlaying)previewAge+=dt*HZ*Number($('previewSpeed').value);
    const sample=previewPlaying?animationFrame(animation,Math.floor(previewAge)):{frame:animation.frames[selected()],index:selected()};
    ctx.imageSmoothingEnabled=false;ctx.fillStyle='#10182c';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#263d58';ctx.beginPath();
    for(let x=0;x<w;x+=24){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=0;y<h;y+=24){ctx.moveTo(0,y);ctx.lineTo(w,y);}ctx.stroke();
    const x=w/2,y=h-56,face=$('mirror').checked?-1:1;
    if($('onion').checked&&sample.index>0){ctx.globalAlpha=.25;sprite(ctx,animation.frames[sample.index-1],x,y,face,c.scale*1.5,cache,c.color);ctx.globalAlpha=1;}
    sprite(ctx,sample.frame,x,y,face,c.scale*1.5,cache,c.color);
    ctx.strokeStyle='#74ffcf';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();
}
setFighters();setEditor();reset();
let previous=performance.now();
function render(now){
    const dt=Math.min(.12,(now-previous)/1000);previous=now;
    if(editing)renderPreview(dt);
    else{
        scanControllers();
        if(!paused)clock(dt*Number($('speed').value));
        draw(match.state,$('debug').checked);
        const a=match.state.fighters[0],m=a.spec.moves[a.state];
        $('matchStatus').textContent=paused?'Paused':match.state.phase==='finish'?'Round complete · Restart to rematch':$('mode').value==='training'?'Training':'Local versus';
        $('combo').textContent=a.combo>1&&match.state.tick<a.comboUntil?a.combo+' hits':'';
        $('telemetry').textContent=a.state+' · '+a.age+'f'+(m?'\n'+m.startup+' / '+m.active+' / '+m.recovery+' S/A/R':'')+
            '\nInput '+(history.slice(-5).join(' › ')||'—');
    }
    requestAnimationFrame(render);
}
requestAnimationFrame(render);
window.hvl={get match(){return match;},get project(){return project;}};
