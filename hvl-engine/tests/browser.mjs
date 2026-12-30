import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, readFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';

import {comboRecipes} from '../combo-recipes.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const browser=process.argv[2];
assert(browser,'Pass the Edge or Chrome executable as the first argument');
const profile=await mkdtemp(path.join(os.tmpdir(),'hvl-browser-'));
const server=spawn(process.execPath,['preview.mjs'],{cwd:root,env:{...process.env,HVL_PORT:'0'},windowsHide:true});
const port=await new Promise((resolve,reject)=>{
    const deadline=setTimeout(()=>reject(Error('Web server failed to start')),6000);
    server.stdout.on('data',d=>{const m=/:(\d+)/.exec(d.toString());if(m){clearTimeout(deadline);resolve(Number(m[1]));}});
    server.once('error',reject);
});
const edge=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--window-size=1440,960','--remote-debugging-port=0','--disable-background-networking','--user-data-dir='+profile,'about:blank'],{windowsHide:true});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try{
    let debug;
    for(let i=0;i<100&&!debug;i++){
        try {debug=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{await sleep(100);}
    }
    assert(debug,'Browser did not expose DevTools');
    const targets=await fetch('http://127.0.0.1:'+debug+'/json/list').then(r=>r.json());
    ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
    let sequence=0;const pending=new Map(),pageErrors=[];
    ws.addEventListener('message',event=>{
        const data=JSON.parse(event.data);
        if(data.method==='Runtime.exceptionThrown')pageErrors.push((data.params.exceptionDetails.exception?.description??data.params.exceptionDetails.text).slice(0,300));
        if(data.id&&pending.has(data.id)){pending.get(data.id)(data);pending.delete(data.id);}
    });
    const command=async(method,params={})=>{
        const id=++sequence;
        const r=await new Promise(resolve=>{pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
        assert.ok(!r.error,JSON.stringify(r.error));return r.result;
    };
    const js=async expression=>{
        const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
        assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);return r.result.value;
    };
    const when=async (expression,timeout=process.env.HVL_OFFLINE?16000:7000)=>{
        const deadline=Date.now()+timeout;
        while(Date.now()<deadline)if(await js(expression))return;
        else await sleep(25);
        const state=await js("window.hvl && [hvl.flow?.phase,hvl.match?.state.tick,hvl.match?.state.fighters.map(f=>[f.spec.id,f.state])]");
        assert.fail('Browser condition failed '+expression+' '+JSON.stringify(state)+' '+pageErrors.join(' '));
    };
    await command('Runtime.enable');await command('Page.enable');
    const origin='http://127.0.0.1:'+port;
    if(process.env.HVL_WEB_TESTS){
        await command('Page.navigate',{url:origin+'/tests/web/'});
        await when('!!document.getElementById("summary")');
        for(let i=0;i<900&&!await js('!!window.testResults?.done');i++)await sleep(100);
        const result=await js('window.testResults');
        assert(result?.done&&result.passed>0,'Browser test runner timed out or loaded no tests');
        assert.deepEqual(result.failed,[]);
        console.log('Browser unit tests:',await js('document.getElementById("summary").textContent'));
    }
    await command('Page.addScriptToEvaluateOnNewDocument',{source:`
        window.themeStarts=0;
        window.selectStarts=0;window.selectStops=0;
        window.lakeStarts=0;window.lakeStops=0;
        const startSource=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
            if(this.loop&&Math.abs(this.loopEnd-this.loopStart-16)<.0001){
                window.selectStarts++;window.selectSource=this;
                this.addEventListener('ended',()=>window.selectStops++);
            }
            if(this.loop&&this.loopEnd-this.loopStart===20){
                window.lakeStarts++;window.lakeSource=this;window.lakeOffset=args[1]-this.loopStart;
                this.addEventListener('ended',()=>window.lakeStops++);
            }
            if(this.loop&&this.buffer?.duration>89){
                window.themeStarts++;window.titleSource=this;
                this.addEventListener('ended',()=>window.themeEnded=true);
            }
            return startSource.apply(this,args);
        };
    `});
    await command('Page.navigate',{url:process.env.HVL_OFFLINE?pathToFileURL(path.resolve(process.env.HVL_OFFLINE)).href:origin});
    await when("!!window.hvl && !!document.querySelector('.menu-press')");
    const pressStart=async()=>{
        for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    };
    await pressStart();
    await when("window.titleSource?.context.state==='running'",20000);
    assert.equal(await js('themeStarts'),1);
    assert.equal(await js('titleSource.loopEnd-titleSource.loopStart'),90);
    assert(await js(`titleSource.loopEnd<titleSource.buffer.duration&&[0,1].every(channel=>{
        const samples=titleSource.buffer.getChannelData(channel),rate=titleSource.buffer.sampleRate;
        return Math.abs(samples[Math.round(titleSource.loopStart*rate)]-samples[Math.round(titleSource.loopEnd*rate)-1])<.02;
    })`),'title loop joins cleanly in both channels');
    const enter=async(mode='Training',names=['Guy','Guy'])=>{
        await when("!!window.hvl && !document.getElementById('intro').hidden");
        if(await js("!!document.querySelector('.menu-title.awaiting')"))await pressStart();
        await js(`[...document.querySelectorAll('.menu-title .menu-item')].find(b=>b.querySelector('b').textContent===${JSON.stringify(mode)}).click()`);
        // Studio's development examples have no shipping portraits.
        await when(`[...document.querySelectorAll('.menu-cell img')].filter(img=>img.naturalWidth>0).length>=6`);
        await when("selectStarts===selectStops+1&&window.selectSource?.context.state==='running'",15000);
        await js(`for(const name of ${JSON.stringify(names)})document.querySelector('.menu-cell[aria-label="'+name+'"]').click()`);
        await when('selectStops===selectStarts');
        await js("document.querySelector('.menu-fight').click()");
        await when('hvl.match.state.tick>0');
    };
    await enter('Training',['Vera Strike','Guy']);
    await when('window.themeEnded===true');
    assert.equal(await js('selectStarts'),1);
    assert(await js(`selectSource.buffer.duration>selectSource.loopEnd&&[0,1].every(channel=>{
        const samples=selectSource.buffer.getChannelData(channel),rate=selectSource.buffer.sampleRate;
        return samples.some(v=>Math.abs(v)>.05)&&Math.abs(samples[Math.round(selectSource.loopStart*rate)]-samples[Math.round(selectSource.loopEnd*rate)-1])<.02;
    })`),'character selection music is audible and loops cleanly');
    assert.equal(await js('themeStarts'),1);
    await when("hvl.match.state.fighters[0].spec.id==='vera-strike'");
    assert.equal(await js('lakeStarts'),0);
    await js("const lakePicker=document.getElementById('playStage');lakePicker.value='frozen-lake';lakePicker.dispatchEvent(new Event('change'))");
    assert.equal(await js('hvl.match.state.stage.id'),'frozen-lake');
    await when("lakeStarts===1&&lakeSource.context.state==='running'&&hvl.match.state.tick>18",15000);
    assert(await js('lakeSource.buffer.duration>lakeSource.loopEnd&&lakeSource.buffer.getChannelData(0).some(v=>Math.abs(v)>.05)'));
    await js("document.getElementById('step').click()");
    await when('lakeStops===1');
    await js("document.getElementById('pause').click()");
    await when('lakeStarts===2&&lakeOffset>0');
    await js("lakePicker.value='tokyo-station';lakePicker.dispatchEvent(new Event('change'))");
    await when('lakeStops===2');
    assert.equal(await js('lakeStarts'),2);
    assert(await js("!hvl.match.state.fighters[0].spec.animations['violet-crescent'].frames.some(f=>f.rotation)"));
    assert(await js("!document.querySelector('#p1 option[value=volt]')"));
    if(process.env.HVL_VERA_SCREENSHOT){
        await when('hvl.match.state.tick>45');
        const shot=await command('Page.captureScreenshot',{format:'png'});
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.env.HVL_VERA_SCREENSHOT,Buffer.from(shot.data,'base64'));
    }
    await js("document.getElementById('mainMenu').click()");
    await enter();
    await when("hvl.match.state.tick>0 && document.getElementById('game').hidden===false");
    assert(await js("hvl.match.state.fighters.every(actor=>actor.spec.id==='guy')"));
    assert.equal(await js('hvl.match.state.stage.id'),'tokyo-station');
    assert(await js("['p1','p2','editFighter'].every(id=>['pulseforge','velastrike'].every(value=>!document.getElementById(id).querySelector('option[value='+value+']')))"));
    await js("document.getElementById('mainMenu').click()");
    await enter('Team Training',['Astrid','Guy','Pulseforge','Guy']);
    await when("hvl.match.state.training&&hvl.match.state.teams[0].rosterIds[0]==='astrid'&&hvl.match.state.teams[0].rosterIds[1]==='guy'");
    await when("!document.getElementById('teamHud').hidden && hvl.match.state.teams[1].rosterIds[0]==='pulseforge-reactor'");
    await js("document.getElementById('mainMenu').click()");
    await enter();
    await when("hvl.match.state.fighters.every(actor=>actor.spec.id==='guy')");
    await command('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:18,y:14});
    await command('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:18,y:14});
    await js("window.tokyoCheerPlayed=false;const NativeAudio=window.Audio;window.Audio=class extends NativeAudio{constructor(src){super(src);if(src.startsWith('data:audio/ogg'))window.tokyoCheerPlayed=true;}};const stagePicker=document.getElementById('playStage');stagePicker.value='tokyo-station';stagePicker.dispatchEvent(new Event('change'));const tokyoFighter=document.getElementById('p2');tokyoFighter.value='pulseforge-reactor';tokyoFighter.dispatchEvent(new Event('change'));");
    // The current platform has a blue floor. Check that the actual Tokyo
    // backdrop is painted, independent of palette, zoom or camera position.
    const tokyo=await readFile(new URL('../assets/stages/tokyo-empty.jpg',import.meta.url));
    await js(`window.drewTokyo=false;window.restoreTokyoProbe=[];
        for(const proto of [CanvasRenderingContext2D.prototype,OffscreenCanvasRenderingContext2D.prototype]){
            const draw=proto.drawImage;
            restoreTokyoProbe.push(()=>{proto.drawImage=draw});
            proto.drawImage=function(image,...args){
                const result=draw.call(this,image,...args);
                if(image instanceof HTMLImageElement&&image.naturalWidth>0&&
                    (image.src.endsWith('/assets/stages/tokyo-empty.jpg')||
                     image.src.endsWith('${tokyo.toString('base64').slice(-100)}')))window.drewTokyo=true;
                return result;
            };
        }`);
    await when("hvl.match.state.stage.id==='tokyo-station' && drewTokyo");
    await js('restoreTokyoProbe.forEach(restore=>restore())');
    await js("document.getElementById('step').click();window.audienceBand=()=>Array.from(document.getElementById('arena').getContext('2d').getImageData(55,181,300,145).data);window.tokyoBandBefore=audienceBand();");
    await js("for(let tick=0;tick<19;tick++)document.getElementById('step').click();");
    await when("audienceBand().reduce((count,value,index)=>count+Number(Math.abs(value-tokyoBandBefore[index])>12),0)>250");
    await js("document.getElementById('pause').click();");
    if(process.env.HVL_TOKYO_SCREENSHOT){
        const image=await js("document.getElementById('arena').toDataURL('image/png')");
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.env.HVL_TOKYO_SCREENSHOT,Buffer.from(image.split(',')[1],'base64'));
    }
    await js("hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+55;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyG'}));");
    await when("hvl.match.state.fighters[1].state==='knockdown'&&!hvl.match.state.fighters[1].throwMotion");
    assert.equal(await js("window.tokyoCheerPlayed"),false);
    if(process.env.HVL_TOKYO_VIDEO){
        const data=await js(`(async()=>{
            const arena=document.getElementById('arena'),stream=arena.captureStream(30);
            const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1800000});
            const parts=[];
            recorder.ondataavailable=event=>parts.push(event.data);
            const complete=new Promise(resolve=>recorder.onstop=resolve);
            document.getElementById('bot1').click();document.getElementById('bot2').click();
            recorder.start();
            await new Promise(resolve=>setTimeout(resolve,4300));
            recorder.stop();await complete;
            document.getElementById('bot1').click();document.getElementById('bot2').click();
            stream.getTracks().forEach(track=>track.stop());
            return await new Promise(resolve=>{
                const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob(parts,{type:'video/webm'}));
            });
        })()`);
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.env.HVL_TOKYO_VIDEO,Buffer.from(data.split(',')[1],'base64'));
    }
    await js("window.Audio=NativeAudio;tokyoFighter.value='guy';tokyoFighter.dispatchEvent(new Event('change'));stagePicker.value='tokyo-station';stagePicker.dispatchEvent(new Event('change'));");

    await js("const stockMode=document.getElementById('mode');stockMode.value='team-training';stockMode.dispatchEvent(new Event('change'));");
    assert.equal(await js("hvl.match.state.fighters[1].spec.id"),'pulseforge-reactor');
    assert.equal(await js("hvl.match.state.training"),true);
    assert.equal(await js("hvl.match.state.teams[0].rosterIds.length"),2);
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyP'}));");
    await when("hvl.match.state.teams[0].activeIndex===1");
    await when("hvl.match.state.fighters[0].state==='idle'&&!hvl.match.state.fighters[0].tagMotion");
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyL'}));");
    await when("hvl.match.state.assists[0]?.id==='guy'");
    await js("stockMode.value='team';stockMode.dispatchEvent(new Event('change'));");
    assert.equal(await js("hvl.match.state.training"),false);
    assert.equal(await js("hvl.match.state.fighters[0].spec.id"),'guy');
    await when("hvl.flow.phase==='fight'");
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}));");
    await when("hvl.match.state.assists[0]?.id==='pulseforge-reactor'");
    await when("!hvl.match.state.assists.length");
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Semicolon'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'Semicolon'}));");
    await when("hvl.match.state.fighters[0].spec.id==='pulseforge-reactor'");
    await when("hvl.match.state.fighters[0].state==='idle'&&!hvl.match.state.fighters[0].tagMotion");
    await js("hvl.match.state.fighters[1].x+=120;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyY'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyY'}));");
    await when("hvl.match.state.projectiles.some(p=>p.move.name==='Reactor Burst')");
    await js("document.getElementById('restart').click()");
    await when("hvl.flow.phase==='fight'");
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Semicolon'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'Semicolon'}));");
    await when("hvl.match.state.fighters[0].spec.id==='pulseforge-reactor'");
    await when("hvl.match.state.fighters[0].state==='idle'&&!hvl.match.state.fighters[0].tagMotion");
    await js("hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+55;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyG'}));");
    await when("hvl.match.state.fighters[1].throwMotion?.releaseSide===-1");
    await js("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA'}));");
    await js("stockMode.value='training';stockMode.dispatchEvent(new Event('change'));");
    await js("const sparSlot=document.getElementById('p2');sparSlot.value='pulseforge-reactor';sparSlot.dispatchEvent(new Event('change'));const sparMode=document.getElementById('dummy');sparMode.value='smart-spar';sparMode.dispatchEvent(new Event('change'));");
    // The faster approach changes CPU spacing. Allow a full combo route on slow headless runs.
    await when("hvl.match.state.fighters[1].combo>=2",25000);
    await js("sparMode.value='idle';sparMode.dispatchEvent(new Event('change'));sparSlot.value='guy';sparSlot.dispatchEvent(new Event('change'));");
    await js("sparSlot.value='pulseforge-reactor';sparSlot.dispatchEvent(new Event('change'));hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+67;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ'}));");
    await when("hvl.match.state.fighters[1].reaction?.clip==='reaction-low-hit'");
    assert.equal(await js("hvl.match.state.fighters[1].state"),'hit');
    await js("document.getElementById('restart').click();hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+67;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyK'}));");
    await when("hvl.match.state.fighters[1].state==='knockdown'");
    await js("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyS'}));sparSlot.value='guy';sparSlot.dispatchEvent(new Event('change'));");
    await js("stockMode.value='versus';stockMode.dispatchEvent(new Event('change'));sparSlot.value='pulseforge-reactor';sparSlot.dispatchEvent(new Event('change'));document.getElementById('bot1').click();document.getElementById('bot2').click();");
    await when("document.getElementById('matchStatus').textContent==='CPU vs CPU'");
    // Count combat ticks after the round intro. CPU openings vary with the matchup.
    await js(`for(let frame=0;frame<900;frame++){
        if(hvl.match.state.fighters.every(a=>a.life<a.spec.life))break;
        document.getElementById('step').click();
    }`);
    assert(await js("hvl.match.state.fighters.every(a=>a.life<a.spec.life)"));
    assert.match(await js("document.getElementById('telemetry').textContent"),/P2 CPU Input/);
    await js("document.getElementById('bot1').click();document.getElementById('bot2').click();stockMode.value='training';stockMode.dispatchEvent(new Event('change'));sparSlot.value='guy';sparSlot.dispatchEvent(new Event('change'));");
    if(process.env.HVL_GUY_SCREENSHOT){
        await when("hvl.match.state.tick>12");
        const screenshot=await command('Page.captureScreenshot',{format:'png'});
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.env.HVL_GUY_SCREENSHOT,Buffer.from(screenshot.data,'base64'));
    }
    await js("hvl.match.state.fighters[1].x=680;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyI'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyI'}));");
    await when('hvl.match.state.fighters[0].combo>=1');
    await js("document.getElementById('restart').click();window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyO'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyO'}));");
    await when("hvl.match.state.fighters[0].state==='overhead'");
    await js("document.getElementById('restart').click();hvl.match.state.fighters[1].x=665;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyG'}));");
    await when("!!hvl.match.state.fighters[1].throwMotion");
    await js("document.getElementById('restart').click();const [a,b]=hvl.match.state.fighters;b.x=a.x+55;a.y=b.y=-100;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyG'}));");
    await when("hvl.match.state.fighters[1].throwMotion?.fromY<0");
    await js("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));");
    await js("document.getElementById('restart').click();document.getElementById('step').click();const rollDummy=hvl.match.state.fighters[0];rollDummy.state='knockdown';rollDummy.stun=24;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyG'}));");
    await js("document.getElementById('step').click();");
    await when("hvl.match.state.fighters[0].state==='recovery-roll'");
    await js("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));");
    await js("const practice=document.getElementById('mode');practice.value='practice';practice.dispatchEvent(new Event('change'));");
    await when('hvl.match.state.tick>0');
    assert.equal(await js('hvl.match.state.fighters[0].spec.id'),'lab-bolt');
    assert(await js(`(()=>{const ctx=document.getElementById('arena').getContext('2d');
        const pixels=ctx.getImageData(0,0,960,540).data;let blue=0,orange=0;
        for(let y=235;y<450;y++)for(let x=330;x<630;x++){
            const i=(y*960+x)*4;
            if(pixels[i]===71&&pixels[i+1]===224&&pixels[i+2]===255)blue++;
            if(pixels[i]===255&&pixels[i+1]===173&&pixels[i+2]===88)orange++;
        }
        return blue>50&&orange>50;
    })()`));
    await js(`window.tapHVL=(code,target=window)=>{
        target.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
        target.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
    };
    window.stepHVL=(count=1)=>{for(let i=0;i<count;i++)document.getElementById('step').click();};
    document.getElementById('step').click();
    const debug=document.getElementById('debug');
    debug.focus();debug.checked=true;
    tapHVL('KeyU',debug);stepHVL();tapHVL('KeyH');stepHVL(13);tapHVL('KeyO');stepHVL(12);`);
    assert.match(await js("document.getElementById('lessonProgress').textContent"),/Complete/);
    await js(`const lesson=document.getElementById('lesson');lesson.value='air';lesson.dispatchEvent(new Event('change'));
        document.getElementById('step').click();
        tapHVL('KeyS');tapHVL('KeyO');stepHVL();tapHVL('KeyW');stepHVL(12);
        tapHVL('KeyU');stepHVL();tapHVL('KeyH');stepHVL(20);`);
    assert.match(await js("document.getElementById('lessonProgress').textContent"),/Complete/);
    await js("stockMode.value='training';stockMode.dispatchEvent(new Event('change'));sparSlot.value='pulseforge-reactor';sparSlot.dispatchEvent(new Event('change'));document.getElementById('step').click();hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+64;const confirmHit=n=>{for(let i=0;i<43&&hvl.match.state.fighters[0].combo<n;i++)stepHVL();};tapHVL('KeyU');confirmHit(1);tapHVL('KeyH');confirmHit(2);window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));tapHVL('KeyO');stepHVL();window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));confirmHit(3);tapHVL('KeyY');confirmHit(4);");
    assert.equal(await js("hvl.match.state.fighters[0].combo"),4);
    assert.equal(await js("hvl.match.state.fighters[0].comboDamage"),93); // Same route as arcade-polish.test.mjs.
    await js("document.getElementById('restart').click();document.getElementById('step').click();hvl.match.state.fighters[0].meter=80;window.signatureStart=hvl.match.state.fighters[0].x;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA'}));tapHVL('KeyB');stepHVL();window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA'}));stepHVL(8);");
    assert(await js("hvl.match.state.fighters[0].state==='smoke-veil'&&hvl.match.state.fighters[0].x<signatureStart&&hvl.match.state.fighters[0].meter===80"));
    await js("sparSlot.value='guy';sparSlot.dispatchEvent(new Event('change'));document.getElementById('debug').checked=false;const signatureSlot=document.getElementById('p1');signatureSlot.value='pulseforge-reactor';signatureSlot.dispatchEvent(new Event('change'));document.getElementById('step').click();hvl.match.state.fighters[0].meter=80;hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+220;tapHVL('KeyB');stepHVL(17);");
    await when("(()=>{const ctx=document.getElementById('arena').getContext('2d');const data=ctx.getImageData(0,240,960,165).data;let cyan=0;for(let k=0;k<data.length;k+=4)if(data[k]<130&&data[k+1]>195&&data[k+2]>205)cyan++;return cyan>700;})()");
    if(process.env.HVL_BEAM_SCREENSHOT){
        const picture=await js("document.getElementById('arena').toDataURL('image/png')");
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.env.HVL_BEAM_SCREENSHOT,Buffer.from(picture.split(',')[1],'base64'));
    }
    await js("stepHVL(23);");
    assert(await js("hvl.match.state.fighters[0].state==='pulse-beam'&&hvl.match.state.fighters[0].combo===3&&hvl.match.state.fighters[0].meter===80"));
    assert.match(await js("document.getElementById('signatures').textContent"),/Pulse Beam/);
    await js("const spacingPicker=document.getElementById('spacing');spacingPicker.value='320';spacingPicker.dispatchEvent(new Event('change'));document.getElementById('step').click();tapHVL('KeyU');stepHVL(20);");
    assert.equal(await js("hvl.match.state.fighters[1].x-hvl.match.state.fighters[0].x"),320);
    await when("document.getElementById('targetStatus').textContent.includes('Reactor Jab')&&document.getElementById('targetStatus').textContent.includes('px short')");
    await js("spacingPicker.value='64';spacingPicker.dispatchEvent(new Event('change'));");
    assert.equal(await js("hvl.match.state.fighters[1].x-hvl.match.state.fighters[0].x"),64);
    await js("spacingPicker.value='';spacingPicker.dispatchEvent(new Event('change'));");
    assert.equal(await js("document.querySelectorAll('#comboRecipes li').length"),comboRecipes.length);
    await js("document.getElementById('restart').click();document.getElementById('step').click();hvl.match.state.fighters[0].meter=80;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS'}));stepHVL();window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));stepHVL();window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyS'}));tapHVL('KeyO');stepHVL();window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));");
    assert(await js("hvl.match.state.fighters[0].state==='pulse-beam'&&hvl.match.state.fighters[0].meter===80"));
    await js("signatureSlot.value='vera-strike';signatureSlot.dispatchEvent(new Event('change'));document.getElementById('step').click();hvl.match.state.fighters[0].meter=60;tapHVL('KeyB');stepHVL(10);");
    assert(await js("hvl.match.state.fighters[0].state==='violet-rush'&&hvl.match.state.fighters[0].meter===60"));
    await when("document.getElementById('signatures').textContent.includes('Violet Rush')");
    await js("document.getElementById('restart').click();document.getElementById('step').click();hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+230;tapHVL('KeyY');stepHVL(11);");
    assert(await js("hvl.match.state.projectiles.some(p=>p.spec.appearance==='violet-spark')"));
    await js("document.getElementById('restart').click();document.getElementById('step').click();hvl.match.state.fighters[0].y=-86;hvl.match.state.fighters[1].x=hvl.match.state.fighters[0].x+90;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS'}));tapHVL('KeyK');stepHVL(7);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyS'}));");
    assert(await js("hvl.match.state.fighters[0].state==='violet-dive'&&hvl.match.state.fighters[0].vy>0"));

    await js(`const legacyMode=document.getElementById('mode');legacyMode.value='training';legacyMode.dispatchEvent(new Event('change'));
        for(const [id,value] of [['p1','pulseforge-reactor'],['p2','vera-strike'],['playStage','tokyo-station']]){
            const input=document.getElementById(id);input.value=value;input.dispatchEvent(new Event('change'));
        }`);
    await js("document.getElementById('health').click();hvl.match.state.fighters[0].x=600;hvl.match.state.fighters[1].x=657;");
    await js(`document.querySelector('#game details').open=true;
        document.getElementById('recordVideo').checked=!document.getElementById('recordVideo').disabled;
        window.downloads=[];const createURL=URL.createObjectURL;
        URL.createObjectURL=blob=>{downloads.push(blob);return createURL.call(URL,blob);};
        HTMLAnchorElement.prototype.click=function(){};
        document.getElementById('recordStart').click();
        window.dispatchEvent(new ErrorEvent('error',{message:'diagnostic test error'}));`);
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ'}));");
    await when('hvl.match.state.fighters[1].life < hvl.match.state.fighters[1].spec.life');
    // Give MediaRecorder a full timeslice even when the kick connects immediately.
    if(await js("document.getElementById('recordVideo').checked"))await sleep(1200);
    await js(`document.getElementById('bugNote').value='Kick connects';
        document.getElementById('markBug').click();document.getElementById('recordStop').click();
        document.getElementById('sessionExport').click();`);
    assert.equal(await js("(async()=>JSON.parse(await downloads[0].text()).engineVersion)()"),'004-combat-refinement');
    assert.equal(await js('hvl.session.markers[0].note'),'Kick connects');
    assert.equal(await js('hvl.session.runtime[0].message'),'diagnostic test error');
    assert(await js('hvl.session.frameRate.length>0'));
    const videoEnabled=await js("document.getElementById('recordVideo').checked");
    if(process.env.HVL_REQUIRE_VIDEO)assert(videoEnabled,'Canvas video APIs are unavailable');
    if(videoEnabled){
        await when("!document.getElementById('videoExport').disabled");
        await js("document.getElementById('videoExport').click()");
        assert(await js("downloads[1].size>0 && downloads[1].type.startsWith('video/')"));
    }
    await js(`(async()=>{
        const imported=new DataTransfer();
        imported.items.add(new File([await downloads[0].text()],'session.json',{type:'application/json'}));
        const input=document.getElementById('sessionImport');input.files=imported.files;
        input.dispatchEvent(new Event('change'));
    })()`);
    await when("document.getElementById('diagnosticStatus').textContent.startsWith('Imported')");
    await js("document.getElementById('sessionReplay').click()");
    await when("document.getElementById('diagnosticStatus').textContent.includes('Replay verified')");
    await js("document.getElementById('replayExit').click()");
    const screenshot=await command('Page.captureScreenshot',{format:'png'});
    if(process.argv[3]){
        const {writeFile}=await import('node:fs/promises');
        await writeFile(process.argv[3],Buffer.from(screenshot.data,'base64'));
    }
    await js("document.getElementById('studioTab').click();const fighter=document.getElementById('editFighter');fighter.value='pulseforge-reactor';fighter.dispatchEvent(new Event('change'));");
    await when("!document.getElementById('studio').hidden");
    const sample=await readFile(new URL('../assets/pulseforge-reactor/air-jab.png',import.meta.url));
    await js(`(()=>{const t=new DataTransfer(), p=Uint8Array.from(atob('${sample.toString('base64')}'),x=>x.charCodeAt(0));t.items.add(new File([p],'added.png',{type:'image/png'}));const input=document.getElementById('png');input.files=t.files;input.dispatchEvent(new Event('change'));return true;})()`);
    await when("document.getElementById('editorStatus').textContent.includes('1 PNG')");
    await js("document.getElementById('anchorX').value=17;document.getElementById('applyFrame').click();document.getElementById('stageWidth').value=1500;document.getElementById('applyStage').click();document.getElementById('save').click();");
    await when("document.getElementById('editorStatus').textContent.includes('saved')");
    await command('Page.reload');
    await when('window.hvl?.project.stage.width===1500 && !document.getElementById("intro").hidden');
    assert.equal(await js("hvl.project.characters.find(character=>character.id==='pulseforge-reactor').animations.idle.frames.at(-1).anchor[0]"),17);
    await enter();
    assert.equal(await js('hvl.project.stage.width'),1500);
    assert.equal(await js('hvl.match.state.stage.id'),'tokyo-station');
    await js(`document.getElementById('studioTab').click();document.getElementById('loadDemo').click();
        const editorFighter=document.getElementById('editFighter');editorFighter.value='pulseforge-reactor';editorFighter.dispatchEvent(new Event('change'));
        const editor=document.getElementById('configJson'), config=JSON.parse(editor.value);
        config.name='Edited Pulseforge';editor.value=JSON.stringify(config);
        document.getElementById('applyConfig').click();`);
    assert.equal(await js("hvl.project.characters.find(character=>character.id==='pulseforge-reactor').name"),'Edited Pulseforge');
    await js("document.getElementById('undoConfig').click()");
    assert.notEqual(await js("hvl.project.characters.find(character=>character.id==='pulseforge-reactor').name"),'Edited Pulseforge');
    await js(`window.downloads=[];const captureURL=URL.createObjectURL;
        URL.createObjectURL=blob=>{downloads.push(blob);return captureURL.call(URL,blob);};
        HTMLAnchorElement.prototype.click=function(){};
        document.getElementById('redoConfig').click();document.getElementById('export').click();`);
    assert.equal(await js("(async()=>JSON.parse(await downloads.at(-1).text()).characters.find(character=>character.id==='pulseforge-reactor').name)()"),'Edited Pulseforge');
    await js("document.getElementById('save').click();document.getElementById('gameTab').click()");
    await js(`const stage=document.getElementById('playStage');stage.value='tokyo-station';stage.dispatchEvent(new Event('change'));
        const p1=document.getElementById('p1');p1.value='pulseforge-heavy';p1.dispatchEvent(new Event('change'));`);
    assert(await js("hvl.project.stages.some(stage=>stage.id==='hangar')"));
    assert.equal(await js('hvl.match.state.stage.id'),'tokyo-station');
    assert.equal(await js('hvl.match.state.fighters[0].spec.id'),'pulseforge-heavy');
    await js(`const mode=document.getElementById('mode');mode.value='team-training';mode.dispatchEvent(new Event('change'));
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}));
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}));`);
    await when("hvl.match.state.assists[0]?.id==='pulseforge-heavy'");
    await when("!hvl.match.state.assists.length");
    await js(`
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'Semicolon'}));
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'Semicolon'}));`);
    await when('hvl.match.state.teams[0].activeIndex===1');
    await command('Page.reload');
    await when("window.hvl?.project.characters.find(character=>character.id==='pulseforge-reactor').name==='Edited Pulseforge' && hvl.project.stages.some(stage=>stage.id==='hangar')");
    await js(`document.getElementById('studioTab').click();
        document.getElementById('revisionName').value='Approved snapshot';
        document.getElementById('saveRevision').click();
        document.getElementById('archetype').value='flight';document.getElementById('createFighter').click();
        window.downloads=[];const originalURL=URL.createObjectURL;
        URL.createObjectURL=blob=>{downloads.push(blob);return originalURL.call(URL,blob);};
        HTMLAnchorElement.prototype.click=function(){};
        document.getElementById('artJson').click();
        document.getElementById('portableProject').click();`);
    // Portable export reads and encodes the entire roster and every stage.
    await when('downloads.length===2',60000);
    assert.equal(await js("(async()=>JSON.parse(await downloads[0].text()).some(row=>row.animation==='idle'))()"),true);
    await js("document.getElementById('restoreRevision').click()");
    assert.equal(await js("hvl.project.characters.some(actor=>actor.id==='dev-flight')"),false);
    await js(`(async()=>{
        const files=new DataTransfer();
        files.items.add(new File([await downloads[1].text()],'portable.json',{type:'application/json'}));
        const input=document.getElementById('import');input.files=files.files;input.dispatchEvent(new Event('change'));
    })()`);
    await when("hvl.project.characters.some(actor=>actor.id==='dev-flight')");
    await js("document.getElementById('gameTab').click()");
    await enter();
    await when("document.getElementById('game').hidden===false");
    await js(`document.getElementById('gameTab').click();const setupMode=document.getElementById('mode');
        setupMode.value='training';setupMode.dispatchEvent(new Event('change'));const fighter=document.getElementById('p1');
        fighter.value='dev-flight';fighter.dispatchEvent(new Event('change'));
        document.getElementById('performanceToggle').click();`);
    await when("document.getElementById('performanceStatus').textContent.includes('textures')");
    assert.equal(await js("hvl.match.state.fighters[0].spec.id"),'dev-flight');
    assert.deepEqual(pageErrors,[]);
    console.log('Browser checks passed: both combat lessons, quick taps with focused toggles, legacy gameplay, replay, Studio, portable project import, tag and assist. Canvas video: '+(videoEnabled?'verified':'unavailable')+'.');
}finally{
    ws?.close();edge.kill();server.kill();
}
