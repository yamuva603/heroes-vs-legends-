import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AUDIENCE_LOOKS,recolorPixel,pixelPart,toHsl,toRgb,personLook} from '../core/audience-looks.mjs';
import {STAGE_PAINTERS,restoreStageLighting,lakeDepth} from '../core/stage-painters.mjs';
import {emberGate,gateOffsets} from '../core/ember-gate.mjs';

test('Ember Gate keeps the valley behind the temple and foreground leaves ahead of the bridge',()=>{
    assert.equal(STAGE_PAINTERS['ember-gate'],emberGate);
    for(const k of [.7,1,1.2])for(const pan of [-470,0,470]){
        const view={W:960,k,at:x=>[480+(x-908-pan)*k,0]};
        const offsets=gateOffsets(view,1816);
        [.16,.5,1.44].forEach((rate,i)=>assert(Math.abs(pan-offsets[i]-pan*rate)<=.5));
        assert(Math.abs(offsets[0])<1816*.34,'camera stays in the painted sky');
    }
});

test('Frozen Lake keeps the moon distant and banks close at every zoom and pan direction',()=>{
    for(const k of [.75,1,1.25])for(const pan of [-320,0,320]){
        const view={W:960,k,at:x=>[480+(x-908-pan)*k,0]};
        const {sky,peaks,bank}=lakeDepth(view,1816);
        for(const [offset,rate] of [[sky,.12],[peaks,.42],[bank,1.38]])
            assert(Math.abs((pan-offset)-pan*rate)<=.5);
    }
});
import {withPulseTuning,tunePulseforge} from '../pulse-tuning.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const project=JSON.parse(read('../project.json'));
const app=read('../app.mjs'),menu=read('../menu.mjs'),css=read('../style.css'),render=read('../core/render.mjs');

test('Pulseforge plays in Fast tuning with no tuning panel on screen',()=>{
    assert(!/pulsePanel|pulseTune|pfApply/.test(app+read('../pulse-tuning.mjs')),'the panel is gone');
    assert.match(app,/withPulseTuning\(project\)/);
    const tuned=withPulseTuning(project).characters.find(c=>c.id==='pulseforge-reactor');
    const fast=tunePulseforge(project.characters.find(c=>c.id==='pulseforge-reactor'));
    assert.equal(tuned.speed,fast.speed);
    assert.equal(tuned.moves.lp.startup,fast.moves.lp.startup);
    assert.equal(project.characters.find(c=>c.id==='pulseforge-reactor').speed,5,'the project itself is untouched');
});

test('the menus fill the screen: press start, illustrated backdrop, VS splash',()=>{
    assert.match(css,/body:has\(#intro:not\(\[hidden\]\)\) header[^{]*\{display:none\}/);
    assert.match(css,/\.menu\{position:fixed;inset:0;/);
    assert.match(menu,/'PRESS START'/);
    assert.match(menu,/el\('img','menu-backdrop'\)/);
    assert.match(menu,/const splash=el\('div','menu-screen menu-splash'\)/);
    // Arcade keeps its own VS card and training goes straight in.
    assert.match(menu,/if\(choice\.id==='arcade'\|\|choice\.mode\.includes\('training'\)\)\{sfx\('start'\);onStart\(picked\);return;\}/);
    // Any key or pad button skips the splash.
    assert.match(menu,/if\(screen==='splash'\)\{if\(action==='ok'\|\|action==='back'\)launch\(\);return;\}/);
});

test('audience outfits recolour clothes and keep outlines and shading',()=>{
    assert(AUDIENCE_LOOKS.length>=6);
    assert.deepEqual(AUDIENCE_LOOKS[0],{},'look 0 is the original art');
    const navy=[40,44,92],outline=[18,18,22];
    assert.equal(pixelPart(...toHsl(...navy),0),'suit');
    const red=recolorPixel(...navy,0,AUDIENCE_LOOKS[4]);
    const [h,,l]=toHsl(...red);
    assert(h>330||h<10,'suit turned burgundy');
    assert(Math.abs(l-toHsl(...navy)[2])<.08,'lightness (shading) kept');
    assert.equal(recolorPixel(...outline,0,AUDIENCE_LOOKS[6]),null,'outlines below the head stay');
    assert.deepEqual(toRgb(...toHsl(200,120,40)),[200,120,40]);
    // Neighbours in the crowd wear different looks, the same on every load.
    for(const stage of [project.stage,...project.stages].filter(s=>s.audience)){
        const looks=stage.audience.people.map(personLook);
        assert.deepEqual(looks,stage.audience.people.map(personLook));
        assert(new Set(looks).size>=5,stage.id+' crowd has variety');
        assert(looks.slice(1).filter((look,i)=>look===looks[i]).length<looks.length/4,stage.id+' neighbours differ');
    }
    assert.match(render,/const sheet=speciesSheet\(peopleImage,personLook\(person,index\),audience\.species\);/);
});

test('painted maps carry their moving details',()=>{
    const source=read('../core/stage-painters.mjs');
    for(const detail of ['Searchlights','airship','billboard','Steam','lightning','lattice tower','elevated railway','vending machines','helipad'])assert(source.toLowerCase().includes(detail.toLowerCase()),'rooftop '+detail);
    for(const detail of ['Camera flashes','spotlight roams','Sparks drip','Odds and purse boards','Burning oil drums','cash rains','Colored bulbs'])assert(source.includes(detail),'arena '+detail);
    for(const detail of ['Banners hang','Brazier fire','Lit clouds','waterfall','Ivy climbing','fallen statue head','Sky lanterns','Butterflies'])assert(source.includes(detail),'ruins '+detail);
    assert.equal(typeof STAGE_PAINTERS['underground-arena'].behind,'function','the far crowd sits behind the audience');
    assert.match(render,/if\(art\.painter\.behind\)animateStage\(art,stageView,'behind'\);/);
    assert(render.indexOf("animateStage(art,stageView,'behind')")<render.indexOf('audience.people.forEach'),'drawn before the audience');
});

import {introCall,ROUND_INTRO_TICKS,ROUND_CALL_TICKS,COUNT_BEAT_TICKS,createMatchFlow} from '../core/match-flow.mjs';
import {TIME_OPTIONS,timeLabel} from '../menu.mjs';

test('rounds open with ROUND n, a 3-2-1 count and FIGHT!',()=>{
    const flow=createMatchFlow(project,{ids:['guy','pulseforge-reactor']});
    const calls=[];
    for(let i=0;i<ROUND_INTRO_TICKS;i++){
        const call=introCall(flow.view().intro,flow.view().label);
        if(calls.at(-1)!==call.text)calls.push(call.text);
        flow.step({},{});
    }
    assert.deepEqual(calls,['ROUND 1','3','2','1','FIGHT!']);
    assert.equal(flow.phase,'fight');
    assert.equal(ROUND_INTRO_TICKS,ROUND_CALL_TICKS+3*COUNT_BEAT_TICKS+Math.round(60*.6));
    // A shortened intro skips the count.
    const quick=createMatchFlow(project,{},{introTicks:10});
    assert.notEqual(introCall(quick.view().intro,'ROUND 1').kind,'count');
    assert.match(app,/if\(flow\.phase==='intro'\)countdownCue\(flow\.view\(\)\);/);
});

test('the stage screen picks the round time, with no limit as an option',()=>{
    assert.deepEqual(TIME_OPTIONS,[30,60,99,null]);
    assert.equal(timeLabel(null),'∞');
    assert.match(menu,/seconds:TIME_OPTIONS\[timeIndex\]/);
    assert.match(app,/if\(!practice&&!trainingMode\)matchSettings\.seconds=matchSeconds\?\?UNTIMED_SECONDS;/);
    assert.match(render,/state\.training\|\|state\.roundTime>999\*HZ\?'∞'/);
});

test('Random takes the centre of character select',()=>{
    assert.match(menu,/const entries=\[RANDOM,\.\.\.fighters\];\n    const layout=hexLayout\(entries\.length\);/);
    assert(!menu.includes("'VS'));\n    center"),'the VS emblem is gone');
});

import {createMatchStats} from '../core/match-stats.mjs';
import {mirrorPixel,isSkin,isMirror} from '../core/mirror-palette.mjs';

test('match stats count damage, best combo and perfect rounds per side',()=>{
    const spec={life:100};
    const a={spec,life:100,combo:0},b={spec,life:100,combo:0};
    const stats=createMatchStats(),state={fighters:[a,b],winner:null};
    stats.observe(state);
    b.life=70;a.combo=3;stats.observe(state);
    b.life=50;stats.observe(state);
    // A tag swap brings in a fresh actor at full life: not damage.
    const c={spec,life:100,combo:0};state.fighters=[a,c];stats.observe(state);
    assert.deepEqual(stats.damage,[50,0]);
    assert.deepEqual(stats.bestCombo,[3,0]);
    state.winner=0;stats.endRound(state);
    assert.deepEqual(stats.perfects,[1,0]);
    a.life=90;stats.endRound(state);
    assert.deepEqual(stats.perfects,[1,0],'a round won with damage taken is not perfect');
    assert.match(app,/matchStats\.observe\(match\.state\);\n    if\(match\.state\.phase!=='fight'\)matchStats\.endRound\(match\.state\);/);
});

test('mirror matches recolour Player 2 but keep skin, blacks and whites',()=>{
    const [r,g,b]=mirrorPixel(200,30,30);   // Guy's red sash
    assert.notDeepEqual([r,g,b],[200,30,30]);
    assert(g>r,'red turns toward green');
    for(const kept of [[150,100,70],[20,20,24],[240,240,240],[128,128,128]])assert.deepEqual(mirrorPixel(...kept),kept);
    assert(isSkin(...toHsl(150,100,70)));
    const guy={id:'guy'},astrid={id:'astrid'};
    const state={fighters:[{spec:guy},{spec:guy}]};
    assert(isMirror(state,1,state.fighters[1]));
    assert(!isMirror(state,0,state.fighters[0]),'Player 1 keeps the original colours');
    assert(!isMirror({fighters:[{spec:guy},{spec:astrid}]},1,{spec:astrid}));
    assert(isMirror({fighters:[{spec:guy},{spec:{id:'b-alter',alterOf:'guy'}}]},1,{spec:{id:'b-alter',alterOf:'guy'}}),'an alter form counts as its base fighter');
    assert(isMirror({teams:[{rosterIds:['astrid','guy']}],fighters:[{spec:astrid},{spec:guy}]},1,{spec:guy}),'team play checks the whole roster');
    assert.match(render,/const look=\(alternate\?side===0:isMirror\(state,side,a\)\)\?mirrorCache\(cache\):cache;/);
});

test('the results screen shows the pose, the round score and both sides\' numbers',()=>{
    const screens=read('../match-screens.mjs');
    for(const part of ['result-bg','result-pose','result-quote','result-score','result-rounds','result-stats','DAMAGE','BEST COMBO','PERFECT ROUNDS','Swap Fighters','Watch Replay'])
        assert(screens.includes(part),part);
    assert.match(app,/const result=\{winners,draw:winner===null,winnerSide:side,score:\[\.\.\.flow\.wins\],rounds:flow\.results\.map\(entry=>\(\{\.\.\.entry\}\)\),stats:matchStats,backdrop,/);
    assert.match(app,/screens\.victory\(result,choose\);/);
    assert.match(css,/\.result-pose\{[^}]*background:none!important/);
    // Round markers: bigger gems under the timer box.
    assert.match(render,/const size=26,gap=6,y=78,inner=W\/2-6;/);
});

import {TITLE_SCENE} from '../core/stage-painters.mjs';

test('the illustrated title layers ship with the standalone game',()=>{
    const pack=read('../pack-offline.mjs');
    for(const file of ['assets/fractured-plains.png','assets/plains-logo.png','assets/plains-cloth.png']){
        assert(menu.includes("asset('"+file+"')"));
        assert(pack.includes("source:'"+file+"'"));
    }
    assert(menu.includes("logo.alt='Fractured Plains'"));
});

test('Tidal Utopia retains its animated sea creatures',()=>{
    assert.equal(TITLE_SCENE.backdrop.painter,'tidal-utopia');
    assert.equal(typeof STAGE_PAINTERS['tidal-utopia'].animate,'function');
    // Creatures rise out of the water: they are clipped at the waterline.
    assert(read('../core/stage-painters.mjs').includes('const aboveWater=(waterY,draw)=>'));
});

import {MENU_GROUPS,MENU_MODES} from '../menu.mjs';

test('the title shows six mode bars down the left; Scrap Box and The Lab open their choices',()=>{
    assert.deepEqual(MENU_GROUPS.map(group=>group.label),['Battle Tower','Scrap Box','Online','The Lab','Options','Studio']);
    // Arcade is called the Battle Tower on screen; its stages are floors.
    const screens=read('../match-screens.mjs');
    for(const text of ["'BATTLE TOWER'","'FLOOR '","'BATTLE TOWER · FLOOR '","'TOWER CLEARED'"])assert(screens.includes(text),text);
    assert(!/'ARCADE/.test(screens),'no ARCADE labels left on screen');
    assert(menu.includes('selectMode.textContent=(choice.header??choice.label).toUpperCase();'),'the select screen shows the group name');
    const byId=id=>MENU_GROUPS.find(group=>group.id===id);
    assert.deepEqual(byId('versus').modes,['versus','team','trio']);
    assert.equal(byId('versus').opponent,true,'Versus can be against a person or the CPU');
    assert.deepEqual(byId('training').modes,['training','team-training','challenge','tutorial','help','replay']);
    // Every mode is reachable, and the CPU versions match their person versions.
    const reachable=new Set(MENU_GROUPS.flatMap(group=>group.modes));
    for(const mode of MENU_MODES)assert(reachable.has(mode.id)||['versus-cpu','team-cpu','trio-cpu'].includes(mode.id),mode.id);
    const mode=id=>MENU_MODES.find(item=>item.id===id);
    assert.equal(mode('versus-cpu').mode,'versus');assert(mode('versus-cpu').cpu);
    assert.equal(mode('team-cpu').mode,'team');assert(mode('team-cpu').cpu&&mode('team-cpu').team);
    assert.match(menu,/const modeFor=\(group,id\)=>group\.opponent&&opponentCpu\?id\+'-cpu':id;/);
    // Long bars run in from the left edge; the choices open beside them.
    assert(menu.includes("const tiles=el('div','menu-bars');"));
    assert(css.includes('.menu-title:not(.awaiting) .menu-title-middle{grid-column:1;justify-items:start;'));
    assert(css.includes('clip-path:polygon(0 0,100% 0,calc(100% - 30px) 100%,0 100%)'));
    assert(css.includes('.menu-title-nav{display:flex;'));
    assert(menu.includes("if(action==='ok'||action==='right')"),'right opens a bar');
    // The restyle on top of those rules keeps the bars against the left edge
    // with a slanted end, and the highlighted bar is the longer one.
    const plains=css.slice(css.indexOf('/* Fractured Plains.'));
    assert(plains.includes('--cut:polygon(0 0,100% 0,calc(100% - 30px) 100%,0 100%)'));
    assert(plains.includes('.menu-title-middle{padding:22vh 0 0;'));
    assert.match(plains,/\.active\{\s*width:min\(460px,44vw\)/);
    // Opening a mode swaps the bars for its choices, so only one list shows.
    assert(css.includes('.menu-bars.has-sub{display:none}'));
    assert(menu.includes("button.append(el('b','',label),...detail);button.prepend(flag());return button;"),'choices are drawn as bars');
    // One line under the bars describes the highlighted one; the bars carry only their names.
    assert(menu.includes('titleHint.textContent=sub?sub.rows[subIndex].hint'));
    assert(MENU_GROUPS.every(group=>group.hint&&!group.icon));
    assert.match(css,/\.menu-sub\[hidden\]\{display:none\}/);
});

test('the pause menu offers Character Select in Training and Versus, not Arcade',()=>{
    const pause=read('../pause.mjs');
    assert.match(pause,/\.\.\.\(context\?\.select\?\[\{id:'select',label:'Character Select'\}\]:\[\]\),\n            \{id:'quit',label:'Quit to Main Menu'\}\];/);
    assert.match(pause,/else if\(item\.id==='select'\)\{close\(false\);onSelect\?\.\(\);\}/);
    assert.match(app,/onSelect:\(\)=>\{showMenu\(\);menu\.select\(lastChoice\.menu\);\},/);
    assert.match(app,/select:!tutorial&&!arcade&&!netplay&&!spectate&&!!lastChoice\?\.menu&&lastChoice\.menu!=='arcade',/);
});

import {lakePanic} from '../core/lake-lodge.mjs';
test('Frozen Lake fire and fleeing crowd animate together, without screams',()=>{
    assert(!/createOscillator/.test(read('../core/lake-lodge.mjs')));
    const frame=tick=>{
        let depth=0;
        const marks=[];
        const c={save(){depth++},restore(){depth--},translate(){},scale(){},beginPath(){},arc(){},
            moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},
            createRadialGradient:()=>({addColorStop(){}}),
            fillRect(...r){assert.ok(r.every(Number.isFinite));marks.push(r);}};
        lakePanic(c,{state:{tick},k:1,at:(x,y)=>[x,y]},{hut:[745,466],F:504});
        assert.equal(depth,0);return marks;
    };
    assert.deepEqual(frame(90),frame(90));
    assert.ok(JSON.stringify(frame(90))!==JSON.stringify(frame(210)));
});

test('Frozen Lake and Tidal Utopia are painted stages in blues and whites',()=>{
    for(const id of ['frozen-lake','tidal-utopia']){
        const stage=project.stages.find(item=>item.id===id);
        assert(stage,id);assert.equal(stage.backdrop.painter,id);
        assert.equal(typeof STAGE_PAINTERS[id].paint,'function');assert.equal(typeof STAGE_PAINTERS[id].animate,'function');
    }
    const painters=read('../core/stage-painters.mjs');
    for(const part of ['Aurora','shooting star','Glints across the ice','Cracks in the ice','Near snow drifts','frozen wooden pier'])assert(painters.includes(part),part);
    for(const part of ['Sea creatures leap','dolphin','manta','fish','humpback breaches','Fountain jets','Gulls wheel','Floating isles with waterfalls'])assert(painters.includes(part),part);
});

test('old map saves inherit lighting while custom backdrops and edits survive',()=>{
    const saved=structuredClone(project.stages);
    for(const stage of saved)delete stage.ambience;
    saved[0].ambience={rim:'#aa3311',reflection:0};
    const changed={...saved[1],backdrop:{painter:'custom'}};
    restoreStageLighting([...saved,changed],project.stages);
    assert.equal(changed.ambience,undefined);
    assert.equal(saved[0].ambience.rim,'#aa3311');
    assert.equal(saved[0].ambience.reflection,0);
    for(const [i,stage] of saved.entries()){
        assert.equal(stage.ambience.foreground,project.stages[i].ambience.foreground);
        assert.notEqual(stage.ambience.rimFrom,project.stages[i].ambience.rimFrom);
    }
});

test('every painted map lights its fighters and has haze and a front layer',()=>{
    const fx=read('../core/fx.mjs');
    for(const part of ['function haze(c,view)','function foreground(c,view)','const FG_SHAPES={','light.keyAlpha>0','light.bounceAlpha>0','rimFrom'])assert(fx.includes(part),part);
    for(const shape of ['grass','snow','marble','vent','crowd'])assert(fx.includes('    '+shape+'(g,dark,edge,i,t){'),shape);
    assert(render.includes('fx.haze(c,fxView);'));
    assert(render.includes('fx.foreground(c,fxView);'));
    assert(render.includes('fx.shadow(c,a,x,floor,zoom,stage);'));
    for(const id of ['night-rooftop','underground-arena','sunset-ruins','frozen-lake','tidal-utopia']){
        const amb=project.stages.find(stage=>stage.id===id).ambience;
        assert(amb,id+' ambience');
        for(const key of ['rim','key','keyAlpha','bounce','shadow','haze','foreground'])assert(key in amb,id+' '+key);
    }
    // Heavy attacks leave a short smear; standing still breathes.
    assert(fx.includes('(move.damage??0)>=80'));
    assert(fx.includes("a.state==='idle'&&a.y>=0&&!a.reaction"));
});
