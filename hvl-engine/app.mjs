import {shareMatch,stopSharing} from './spectator.mjs';
import {recordOnline} from './leaderboard.mjs';
import {score,say} from './core/showtime.mjs';
import {FLOOR,blockLayers,createFightSound,eventLayers,hitLayers,swingLayers} from './core/fight-sound.mjs';
import {strengthOf} from './core/hit-feel.mjs';
import {createPauseMenu} from './pause.mjs';
import {comboRecipes} from './combo-recipes.mjs';
import {createMatch, validate, fixedClock, animationFrame,allBoxes,targetRecovery,HZ} from './core/engine.mjs';
import {assetCache, drawVisual, renderGame, visualPose,preloadFighter,signatureReadout} from './core/render.mjs';
import {presentArena} from './core/arena-display.mjs';
import {startSession, recordTick, replaySession, simulationChecksum, SESSION_LIMIT} from './core/diagnostics.mjs';
import {makeDemo} from './demo.mjs';
import {assetReferences,auditAssets,mergePackageAssets,portablePackage,renameAsset,resolveAsset} from './core/assets.mjs';
import {animationChecklist,animationRequirements,createFighterTemplate,qualityReport} from './core/content-tools.mjs';
import {labLessons,makeCombatLab} from './combat-lab.mjs';
import {circuit,stories,challenge} from './core/circuits.mjs';
import {createMenu} from './menu.mjs';
import {TIME_OPTIONS} from './menu.mjs';
import {restoreStageLighting} from './core/stage-painters.mjs';
import {createMatchFlow,createMatchReplay,createArcadeRun,introCall} from './core/match-flow.mjs';
import {createMatchScreens} from './match-screens.mjs';
import {createOnlineLobby} from './online.mjs';
import {createPartyLockstep,mergeInputs,ownersOf} from './core/party.mjs';
import {previewFight} from './core/prediction.mjs';
import {openRanked,rankedLink} from './ranked.mjs';
import {createTouchControls,isTouchScreen} from './touch.mjs';
import {createLockstep,fightFingerprint} from './core/lockstep.mjs';
import {replayRecord,replayFileName,packReplay,unpackReplay,REPLAY_EXTENSION} from './replay-file.mjs';
import {createMatchStats} from './core/match-stats.mjs';
import {cpuNote} from './core/cpu-mind.mjs';
import {withMediumNormals} from './core/medium-normals.mjs';
import {withPulseTuning} from './pulse-tuning.mjs';
import {watchVersion} from './game-version.mjs';
import {boundTo,buttonName,readMap} from './button-setup.mjs';
import {defaultRoute,deviceFor} from './side-select.mjs';
import {TUTORIAL,createTutorial,createTutorialPanel,tutorialView} from './tutorial.mjs';
const $=id=>document.getElementById(id);
const offlineData=$('hvl-data');
const offline=offlineData?JSON.parse(offlineData.textContent):null;
const defaults=validate(offline?.config??await (await fetch('./project.json')).json());
// Stages taken out of the game; saved projects drop them on load.
const RETIRED_STAGES=['skyline-dock','guy-dojo'];
const retiredCharacterIds=new Set(['pulseforge','velastrike','volt']);
defaults.characters=defaults.characters.filter(character=>!retiredCharacterIds.has(character.id));
if(defaults.teamMode)defaults.teamMode.rosters=defaults.teamMode.rosters.map(team=>
    team.filter(id=>!retiredCharacterIds.has(id)));
for(const fighterId of [...new Set(comboRecipes.map(route=>route.fighter))]){
    const title=document.createElement('h3');
    title.textContent=defaults.characters.find(character=>character.id===fighterId).name;
    const list=document.createElement('ul');
    for(const route of comboRecipes.filter(recipe=>recipe.fighter===fighterId)){
        const row=document.createElement('li');
        row.textContent=route.name+' · '+route.steps.map(step=>step.keys).join(' → ')+
            (route.meter?' · '+route.meter+' meter':'');
        list.append(row);
    }
    $('comboRecipes').append(title,list);
}
const storageKey='hvl-engine-003-foundation';
function load(){
    try{
        const saved=JSON.parse(localStorage.getItem(storageKey)??localStorage.getItem('hvl-engine-002-extensibility')??
            localStorage.getItem('hvl-engine-001'))??structuredClone(defaults);
        saved.characters=saved.characters.filter(character=>!retiredCharacterIds.has(character.id));
        // A project saved by an older build can point a built-in fighter at
        // sprite files this build no longer ships (e.g. Astrid's original
        // .svg cels). The renderer skips fighters whose cels never load, so
        // the fighter turns invisible. Restore the bundled definition when a
        // built-in fighter names a plain file path this build doesn't know;
        // Studio imports (asset: ids and data: URLs) never trigger this.
        const shippedArt=new Set([...assetReferences(defaults).map(ref=>ref.source),
            ...Object.values(defaults.assets??{}).map(asset=>asset.source)]);
        const staleArt=fighter=>assetReferences(fighter).some(({source})=>
            !source.startsWith('data:')&&!source.startsWith('asset:')&&!shippedArt.has(source));
        saved.characters=saved.characters.map(fighter=>{
            const bundled=defaults.characters.find(character=>character.id===fighter.id);
            if(bundled&&staleArt(fighter))return structuredClone(bundled);
            if(fighter.id==='lion-blade'&&bundled?.kitVersion===2&&(fighter.kitVersion??0)<2){
                // Replace the previous specials and their bindings without
                // discarding Studio edits to the rest of the character.
                const retired=new Set(['lion-rush','sunbreaker','royal-charge','golden-guard']);
                const kit=new Set(['special','sky-hunt','shoulder-barge','kings-fall']);
                for(const key of ['moves','animations','animationRequirements']){
                    fighter[key]??={};
                    for(const id of retired)delete fighter[key][id];
                    for(const id of kit)fighter[key][id]=structuredClone(bundled[key][id]);
                }
                fighter.commands=(fighter.commands??[]).filter(c=>!retired.has(c.action)&&!kit.has(c.action));
                fighter.commands.push(...structuredClone(bundled.commands.filter(c=>kit.has(c.action))));
                for(const [id,move] of Object.entries(fighter.moves)){
                    if(!move.cancelRules)continue;
                    move.cancelRules=move.cancelRules.filter(r=>!retired.has(r.to)&&!kit.has(r.to));
                    for(const rule of bundled.moves[id]?.cancelRules??[])
                        if(kit.has(rule.to))move.cancelRules.push(structuredClone(rule));
                }
                const {airAcceleration,landingDuration,abilities}=bundled.mobility;
                Object.assign(fighter.mobility,{airAcceleration,landingDuration});
                fighter.mobility.abilities['air-boost']=structuredClone(abilities['air-boost']);
                fighter.classification=bundled.classification;
                fighter.bio=bundled.bio;
                fighter.kitVersion=bundled.kitVersion;
            }
            if(bundled?.abilityVersion===1&&!fighter.abilityVersion){
                // Preserve Studio's normals, sprites and tuning. Replace only the
                // retired reactor commands and the links that pointed at them.
                if(fighter.id==='overload'&&fighter.signature==='pulse-beam'){
                    const old=new Set(['special','reactor-charge','piston-rush','pulse-beam','reactor-stomp','pulse-blast']);
                    for(const field of ['moves','animations','animationRequirements'])
                        for(const id of old)if(fighter[field])delete fighter[field][id];
                    fighter.commands=(fighter.commands??[]).filter(command=>!old.has(command.action));
                    for(const move of Object.values(fighter.moves))
                        if(move.cancelRules)move.cancelRules=move.cancelRules.filter(rule=>!old.has(rule.to));
                    for(const id of ['throw','reverse-throw'])if(fighter.moves[id])fighter.moves[id].name=bundled.moves[id].name;
                    fighter.signature=bundled.signature;
                }
                // The missing-move import below handles the new clips and commands.
                if(fighter.alterForm&&bundled.alterForm){
                    fighter.alterForm.moves??={};
                    for(const [id,override] of Object.entries(bundled.alterForm.moves))
                        if(bundled.moves[id].technique)fighter.alterForm.moves[id]??=structuredClone(override);
                }
                if(fighter.id==='lion-blade'&&fighter.moves.hk?.cancelRules&&!fighter.moves.hk.cancelRules.some(r=>r.to==='shoulder-barge'))
                    fighter.moves.hk.cancelRules.push({on:'hit',to:'shoulder-barge'});
                fighter.abilityVersion=1;
            }
            if(fighter.id==='lion-blade'&&bundled?.rangeVersion===2&&(fighter.rangeVersion??0)<2){
                // Bring existing saves forward without replacing palette, damage,
                // Studio art, bindings or any user-added attacks.
                fighter.mediumGeometry??=structuredClone(bundled.mediumGeometry);
                for(const [id,source] of Object.entries(bundled.moves)){
                    const move=fighter.moves[id];
                    if(!move||move.name!==source.name)continue;
                    if(id==='sky-hunt'&&move.projectile?.pursuit)
                        move.projectile.hitboxes=structuredClone(source.projectile.hitboxes);
                    if(id==='special'&&move.projectile?.pursuit){
                        const {offsetX,speed,box}=source.projectile;
                        Object.assign(move.projectile,{offsetX,speed,box:structuredClone(box)});
                    }
                    if(['lp','lk','hp','hk','crouch-lp','crouch-lk','crouch-hp','crouch-hk',
                        'air-lp','air-lk','air-hp','air-hk','crown-break','anvil-drop','gatebreaker'].includes(id)){
                        move.box=structuredClone(source.box);
                        if(source.hitboxes)move.hitboxes=structuredClone(source.hitboxes);
                    }
                    if(id==='hp'||id==='lk')move.movement??=structuredClone(source.movement);
                    if(id==='gatebreaker'){
                        move.windows=structuredClone(source.windows);
                        move.swingTrail=structuredClone(source.swingTrail);
                    }
                    if(id==='gatebreaker'||id==='kings-fall'){
                        for(const frame of fighter.animations[id]?.frames??[]){
                            const updated=bundled.animations[id].frames.find(f=>f.pose===frame.pose&&f.phase===frame.phase);
                            if(updated?.hitboxes)frame.hitboxes=structuredClone(updated.hitboxes);
                        }
                    }
                }
                fighter.rangeVersion=bundled.rangeVersion;
            }
            if(bundled?.arcVersion===1&&!fighter.arcVersion){
                // Higher jumps. Only numbers nobody changed in the Studio move.
                const stock={guy:12.4,'pulseforge-reactor':13.8,'vera-strike':14.5,astrid:13.6,'synth-dual-saber':14.2,'arcane-katana-mage':14,overload:13.8,'lion-blade':12.9};
                if(fighter.jump===stock[fighter.id])fighter.jump=bundled.jump;
                const high=fighter.mobility?.abilities?.['super-jump'];
                if(high?.vy===-16.2)high.vy=bundled.mobility.abilities['super-jump'].vy;
                fighter.arcVersion=1;
            }
            if(bundled?.wings&&!fighter.wings)fighter.wings=structuredClone(bundled.wings);
            if(bundled?.normalArt&&!fighter.normalArt){
                fighter.normalArt=structuredClone(bundled.normalArt);
                if(fighter.alterForm&&bundled.alterForm){
                    fighter.alterForm.poses??={};
                    for(const {pose} of Object.values(fighter.normalArt))
                        fighter.alterForm.poses[pose]=structuredClone(bundled.alterForm.poses[pose]);
                }
            }
            if(bundled?.techniqueArtVersion===1&&!fighter.techniqueArtVersion){
                // Update only provisional animations assembled from the stock
                // sprites. Preserve user-imported sheets and per-frame tuning.
                const stock=new Set(Object.entries(bundled.animations)
                    .filter(([id])=>!bundled.moves[id]?.technique)
                    .flatMap(([,clip])=>clip.frames.map(f=>f.image)));
                for(const [id,move] of Object.entries(bundled.moves)){
                    if(!move.technique)continue;
                    const next=bundled.animations[id].frames;
                    const prior=fighter.animations[id]?.frames;
                    if(prior&&prior.length===next.length&&prior.every(f=>stock.has(f.image))){
                        prior.forEach((f,i)=>{
                            const {image,pose,crop,anchor,offset,scaleX,scaleY}=next[i];
                            Object.assign(f,structuredClone({image,pose,crop,anchor,offset,scaleX,scaleY}));
                        });
                    }
                    for(const {pose} of next){
                        if(fighter.wings&&bundled.wings?.mounts[pose]){
                            fighter.wings.mounts??={};
                            fighter.wings.mounts[pose]??=structuredClone(bundled.wings.mounts[pose]);
                        }
                        if(fighter.alterForm&&bundled.alterForm?.poses[pose]){
                            fighter.alterForm.poses??={};
                            fighter.alterForm.poses[pose]??=structuredClone(bundled.alterForm.poses[pose]);
                        }
                    }
                }
                fighter.techniqueArtVersion=1;
            }
            return fighter;
        });
        if(!saved.characters.some(character=>character.id==='guy')){
            saved.characters.push(structuredClone(defaults.characters.find(character=>character.id==='guy')));
        }
        // Fighters added after a project was saved (e.g. Ronin-7) join its roster.
        for(const bundled of defaults.characters)
            if(!retiredCharacterIds.has(bundled.id)&&!saved.characters.some(character=>character.id===bundled.id))
                saved.characters.push(structuredClone(bundled));
        const reactor=defaults.characters.find(character=>character.id==='pulseforge-reactor');
        if(reactor&&!saved.characters.some(character=>character.id===reactor.id)){
            saved.characters.push(structuredClone(reactor));
        }
        const savedReactor=saved.characters.find(character=>character.id==='pulseforge-reactor');
        if(reactor&&savedReactor&&!savedReactor.moves['reverse-throw']&&
            savedReactor.animations?.throw?.frames?.[1]?.image==='assets/pulseforge-reactor/grab.png'){
            for(const id of ['reverse-throw','air-throw','reverse-air-throw']){
                savedReactor.moves[id]??=structuredClone(reactor.moves[id]);
                savedReactor.animations[id]??=structuredClone(reactor.animations[id]);
                savedReactor.animationRequirements??={};
                savedReactor.animationRequirements[id]??=structuredClone(reactor.animationRequirements[id]);
            }
            savedReactor.commands??=[];
            for(const command of reactor.commands.filter(c=>c.buttons.includes('throw'))){
                if(!savedReactor.commands.some(c=>c.buttons.includes('throw')&&c.direction===command.direction&&c.posture===command.posture))
                    savedReactor.commands.push(structuredClone(command));
            }
        }
        saved.teamMode??=structuredClone(defaults.teamMode);
        const validIds=new Set(saved.characters.map(character=>character.id));
        const savedRosters=saved.teamMode.rosters?.map(team=>team.filter(id=>validIds.has(id))).filter(team=>team.length);
        saved.teamMode.rosters=savedRosters?.length===2?savedRosters:structuredClone(defaults.teamMode.rosters);
        for(const fighter of saved.characters){
            const template=defaults.characters.find(character=>character.id===fighter.id);
            const id=template?.signature;
            if(!id||fighter.signature||fighter.moves[id])continue;
            fighter.signature=id;
            fighter.moves[id]=structuredClone(template.moves[id]);
            fighter.animations[id]=structuredClone(template.animations[id]);
            fighter.animationRequirements??={};
            fighter.animationRequirements[id]=structuredClone(template.animationRequirements[id]);
            fighter.commands??=[];
            if(!fighter.commands.some(command=>command.buttons.includes('signature')))
                fighter.commands.push(structuredClone(template.commands.find(command=>command.action===id)));
            for(const [key,move] of Object.entries(template.moves)){
                const rule=move.cancelRules?.find(rule=>rule.to===id);
                const savedMove=fighter.moves[key];
                if(rule&&savedMove?.cancelRules&&!savedMove.cancelRules.some(rule=>rule.to===id))
                    savedMove.cancelRules.push(structuredClone(rule));
            }
        }
        // Bring built-in fighters in older saves up to date: specials no
        // longer spend meter, and moves added since (such as Astrid's Wing
        // Shot) arrive with their animation, commands and cancel links.
        for(const fighter of saved.characters){
            const template=defaults.characters.find(character=>character.id===fighter.id);
            if(!template)continue;
            const signature=template.signature;
            if(signature&&fighter.moves[signature]&&template.moves[signature])
                fighter.moves[signature].cost=template.moves[signature].cost;
            for(const [id,move] of Object.entries(template.moves)){
                if(fighter.moves[id])continue;
                fighter.moves[id]=structuredClone(move);
                if(template.animations?.[id])fighter.animations[id]??=structuredClone(template.animations[id]);
                if(template.animationRequirements?.[id]){
                    fighter.animationRequirements??={};
                    fighter.animationRequirements[id]??=structuredClone(template.animationRequirements[id]);
                }
                fighter.commands??=[];
                for(const command of (template.commands??[]).filter(command=>command.action===id))
                    fighter.commands.push(structuredClone(command));
                for(const [key,source] of Object.entries(template.moves))for(const rule of source.cancelRules??[]){
                    const target=fighter.moves[key];
                    if(rule.to===id&&target?.cancelRules&&!target.cancelRules.some(existing=>existing.to===id))
                        target.cancelRules.push(structuredClone(rule));
                }
            }
        }
        // Retired stages leave saved projects and every default stage joins them.
        const defaultStages=[defaults.stage,...(defaults.stages??[])];
        const kept=[saved.stage,...(saved.stages??[])].filter(item=>item&&!RETIRED_STAGES.includes(item.id));
        restoreStageLighting(kept,defaultStages);
        // The closer view, unless this map's camera was changed in the Studio.
        for(const item of kept){
            const made=defaultStages.find(other=>other.id===item.id);
            if(made?.camera&&[1.16,1.26,1.5].includes(item.camera?.maxZoom))item.camera.maxZoom=made.camera.maxZoom;
        }
        for(const item of defaultStages)if(!kept.some(other=>other.id===item.id))kept.push(structuredClone(item));
        saved.stage=kept.includes(saved.stage)?saved.stage:kept.find(item=>item.id===defaults.stage.id)??kept[0];
        saved.stages=kept.filter(item=>item!==saved.stage);
        const tokyo=defaultStages.find(item=>item.id==='tokyo-station');
        const savedTokyo=[saved.stage,...(saved.stages??[])].find(item=>item.id===tokyo?.id);
        if(tokyo?.audience&&savedTokyo&&!savedTokyo.audience&&savedTokyo.backdrop?.image==='assets/stages/tokyo-station.jpg'){
            savedTokyo.backdrop=structuredClone(tokyo.backdrop);
            savedTokyo.audience=structuredClone(tokyo.audience);
        }
        if(savedTokyo?.audience?.image===tokyo?.audience?.image&&savedTokyo?.audience)savedTokyo.audience.species??=tokyo.audience.species;
        // New ruleset keys (such as the damage system) reach projects saved
        // before they existed; rules the player already set are kept.
        saved.rules={...structuredClone(defaults.rules??{}),...(saved.rules??{})};
        saved.effects={...structuredClone(defaults.effects??{}),...(saved.effects??{})};
        if(!saved.defaultFighters?.every(id=>validIds.has(id)))saved.defaultFighters=structuredClone(defaults.defaultFighters);
        if(!saved.defaultTrainingStage||RETIRED_STAGES.includes(saved.defaultTrainingStage))saved.defaultTrainingStage=defaults.defaultTrainingStage;
        return validate(saved);
    }
    catch{return structuredClone(defaults);}
}
let project=load(), match, matchProject, paused=false, editing=false, previewPlaying=false, previewAge=0;
let matchStarted=false, teamRosterSelections=null;
// The live online match (online.mjs, core/lockstep.mjs), or null.
let netplay=null;
const embeddedAssets=offline?.art??{};
const menuAsset=url=>resolveAsset(project,url,embeddedAssets);
const loadTexture=assetCache();
const assetSource=url=>resolveAsset(replay?(replay.project??session.project):editing?project:matchProject??project,url,embeddedAssets);
const cache=url=>{const source=assetSource(url);return source?loadTexture(source):null;};
cache.status=url=>{const source=assetSource(url);return source?loadTexture.status(source):'missing';};
// Drawn into the 960x540 arena, shown crisply at screen size (arena-display.mjs).
const draw=presentArena(renderGame($('arena'),cache),$('arena'));
const held=new Set(),edges=[[],[]],deviceHeld=[new Set(),new Set()];
const releaseEdges=[[],[]];
const directionTaps=[{},{}];
const renderEvents=[];
let lessonProgress=0;
const defaultKeys=[
    // Six buttons: punches U I O (light, medium, heavy), kicks H J K. O is HP and also Guy's arcade heavy.
    {KeyA:'left',KeyD:'right',KeyS:'down',KeyW:'jump',KeyU:'lp',KeyI:'mp',KeyO:'arcade-heavy',
        KeyH:'lk',KeyJ:'mk',KeyK:'hk',KeyY:'special',KeyG:'throw',KeyB:'signature',ShiftLeft:'dash',
        KeyM:'pushblock',KeyP:'tag',KeyL:'assist',KeyF:'assist',Semicolon:'tag'},
    {ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'jump',Numpad4:'lp',Numpad5:'mp',Numpad6:'hp',Numpad1:'lk',Numpad2:'mk',Numpad3:'hk',NumpadAdd:'special',NumpadSubtract:'dash',Numpad0:'throw',Numpad7:'tag',Numpad8:'assist',Numpad9:'pushblock',NumpadDecimal:'signature'},
];
const defaultPad={2:'lp',3:'mp',5:'hp',0:'lk',1:'mk',7:'hk',4:'special',6:'throw',8:'signature',10:'dash',11:'pushblock',12:'jump',13:'down',14:'left',15:'right'};
const playInput=()=>$('mode').value==='practice'?{}:project.input??{};
// Buttons the player chose (Options › Buttons) come first, then the project's own.
const chosenKeys=[null,null],chosenPads=[null,null];
const keyBindings=side=>chosenKeys[side]??playInput().keyboard?.[side]??defaultKeys[side];
const padBindings=side=>chosenPads[side]??playInput().controller?.[side]??defaultPad;
const directions=['left','right','down'];
const history=[[],[]];
// Which side each half of the keyboard and each controller plays. Two people
// on this computer choose it (side-select.mjs); everything else is as usual.
let sideRoute=defaultRoute();
const usualRoute=defaultRoute();
const inputRoute=()=>!netplay&&!spectate&&matchStarted&&['versus','team','trio'].includes(lastChoice?.menu)?sideRoute:usualRoute;
// A side's move list names the keys of whoever plays it.
const sideKeys=side=>keyBindings(deviceFor(inputRoute().keys,side));
const sidePad=()=>padBindings(deviceFor(inputRoute().pads,0));
// What Player 1 last used, so the tutorial names the right buttons.
let lastDevice='keys';
let latestAudio;
// Thin Ice has 240 ms of guard audio and the same LAME delay as Afterglow.
const lakeStart=.24+1105/48000,lakeDuration=20;
let lakeBuffer,lakeTrack,lakeLoading=false,lakeOffset=0,lakeRetryAt=0;
function syncLakeMusic(){
    const ctx=latestAudio;
    const inLake=!editing&&!$('game').hidden&&(replay?.match??match)?.state.stage.id==='frozen-lake';
    const level=(project.audio?.master??1)*(playerOptions.stageMusic??1)*.55;
    if(!inLake||paused||document.hidden||!level||ctx?.state!=='running'){
        if(lakeTrack){
            const t=ctx.currentTime;
            lakeOffset=(lakeOffset+t-lakeTrack.started)%lakeDuration;
            lakeTrack.gain.gain.setTargetAtTime(0,t,.03);
            lakeTrack.source.stop(t+.16);
            lakeTrack=null;
        }
        if(!inLake)lakeOffset=0;
        return;
    }
    if(lakeTrack){
        if(lakeTrack.level!==level){
            lakeTrack.level=level;
            lakeTrack.gain.gain.setTargetAtTime(level,ctx.currentTime,.03);
        }
        return;
    }
    if(!lakeBuffer){
        if(lakeLoading||ctx.currentTime<lakeRetryAt)return;
        lakeLoading=true;
        fetch(menuAsset('assets/thin-ice.mp3')).then(response=>{
            if(!response.ok)throw Error('Missing Frozen Lake theme');
            return response.arrayBuffer();
        }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
            lakeBuffer=buffer;
        }).catch(error=>{
            lakeRetryAt=ctx.currentTime+30;
            reportRuntime('audio',error.message);
        }).finally(()=>{lakeLoading=false;});
        return;
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),started=ctx.currentTime;
    source.buffer=lakeBuffer;source.loop=true;
    source.loopStart=lakeStart;source.loopEnd=lakeStart+lakeDuration;
    gain.gain.value=0;gain.gain.setTargetAtTime(level,started,.045);
    source.connect(gain);gain.connect(ctx.destination);
    source.start(started,lakeStart+lakeOffset);
    lakeTrack={source,gain,started,level};
}
document.addEventListener('visibilitychange',syncLakeMusic);
const soundVoices=new Set();
let crowdVoice,lastCrowdTick=-Infinity;
function playSoundCue(source,volume,maxVoices){
    if(volume===0||soundVoices.size>=maxVoices)return null;
    const voice=new Audio(source);
    voice.volume=volume;
    const free=()=>soundVoices.delete(voice);
    soundVoices.add(voice);
    voice.addEventListener('ended',free,{once:true});
    voice.addEventListener('error',free,{once:true});
    void voice.play().catch(error=>{free();reportRuntime('audio',error.message);});
    return voice;
}
function clearCrowd(){
    if(crowdVoice){crowdVoice.pause();soundVoices.delete(crowdVoice);crowdVoice=null;}
    lastCrowdTick=-Infinity;
}
// A hit's thump and crack: a light one is a short tap, a heavy one lower,
// longer and with more noise in it.
const HIT_SOUND={light:[150,80,.07,.02,.012,3200],medium:[115,52,.11,.03,.03,2100],heavy:[82,34,.19,.045,.055,1300],super:[66,26,.32,.055,.07,950],
    // Bodies meeting the floor: a slam, and feet coming down from a jump.
    slam:[70,28,.26,.055,.06,620],step:[92,46,.08,.022,.022,520]};
let wasAirborne=[false,false];
// The recorded sounds, loaded on the first press; until then the tones above play.
let fightSound=null;const swung=[null,null];
const loadSound=async path=>(await fetch(assetSource(path))).arrayBuffer();
let hitNoise=null;
function hitSound(strength,volume){
    if(volume<=0)return;
    const ctx=latestAudio,now=ctx.currentTime,[from,to,length,thump,crack,tone]=HIT_SOUND[strength]??HIT_SOUND.light;
    const fade=(level,time)=>{
        const g=ctx.createGain();g.gain.setValueAtTime(level*volume,now);
        g.gain.exponentialRampToValueAtTime(.0004*volume,now+time);g.connect(ctx.destination);return g;
    };
    const o=ctx.createOscillator();o.type='square';
    o.frequency.setValueAtTime(from,now);o.frequency.exponentialRampToValueAtTime(to,now+length*.7);
    o.connect(fade(thump,length));o.start();o.stop(now+length);
    if(hitNoise?.sampleRate!==ctx.sampleRate){
        hitNoise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.35),ctx.sampleRate);
        const data=hitNoise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    n.buffer=hitNoise;filter.type='lowpass';filter.frequency.value=tone;
    n.connect(filter);filter.connect(fade(crack,length*.8));n.start();n.stop(now+length);
}
function sound(events){
    const audio=(replay?(replay.project??session.project):matchProject).audio??{};
    const stageState=(replay?.match??match).state;
    const crowd=stageState.stage.id==='tokyo-station'?null:stageState.stage.crowd;
    const activeCrowd=crowdVoice&&!crowdVoice.paused&&!crowdVoice.ended;
    if(crowd&&latestAudio?.state==='running'&&!activeCrowd&&stageState.tick-lastCrowdTick>=crowd.cooldown&&
        events.some(event=>['ground-impact','tag','tag-entry','replacement'].includes(event.kind)||event.kind==='hit'&&
            stageState.fighters.some(fighter=>fighter.combo>=3&&fighter.comboUntil>=stageState.tick))){
        const source=assetSource(crowd.src);
        if(source){
            crowdVoice=playSoundCue(source,crowd.volume*(audio.master??1)*(audio.effects??1),audio.maxVoices??8);
            if(crowdVoice)lastCrowdTick=stageState.tick;
        }
    }
    stageState.fighters.forEach((fighter,side)=>{
        const airborne=fighter.y<0,move=fighter.spec.moves[fighter.state],effects=(audio.master??1)*(audio.effects??1);
        const pan=(fighter.x/stageState.stage.width-.5)*.8;
        // An attack cuts the air just before it reaches out.
        if(!move||fighter.age<Math.max(1,move.startup-2))swung[side]=null;
        else if(swung[side]!==fighter.state&&latestAudio?.state==='running'){
            swung[side]=fighter.state;
            if(!move.noContact&&(move.damage??0)>0)fightSound?.play(swingLayers(fighter.spec,fighter.state,strengthOf(fighter.state,move)),effects,pan);
        }
        if(wasAirborne[side]&&!airborne&&fighter.state!=='knockdown'&&latestAudio?.state==='running'&&!fightSound?.play(FLOOR.step,effects,pan))
            hitSound('step',effects);
        wasAirborne[side]=airborne;
    });
    for(const e of events){
        const cue=Object.hasOwn(audio.events??{},e.kind)?audio.events[e.kind]:null;
        const source=cue?.src?assetSource(cue.src):null;
        if(source){
            playSoundCue(source,(audio.master??1)*(audio[cue.channel??'effects']??1)*(cue.volume??1),audio.maxVoices??8);
            continue;
        }
        if(!latestAudio||latestAudio.state!=='running')continue;
        const attacker=stageState.fighters[1-e.target],blow=attacker?.spec.moves[attacker.state]?attacker.state:'special';
        const layers=e.kind==='hit'?hitLayers(attacker?.spec,blow,e.strength):e.kind==='block'?blockLayers(attacker?.spec,blow,e.strength):eventLayers(e.kind);
        if(fightSound?.play(layers,(audio.master??1)*(audio.effects??1),(e.x/stageState.stage.width-.5)*.8))continue;
        if(e.kind==='hit'&&e.strength){hitSound(e.strength,(audio.master??1)*(audio.effects??1));continue;}
        if(e.kind==='super'||e.kind==='cinema'){hitSound('super',(audio.master??1)*(audio.effects??1));continue;}
        if(['ground-impact','bounce','wall'].includes(e.kind)){hitSound('slam',(audio.master??1)*(audio.effects??1));continue;}
        const ctx=latestAudio,o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
        o.type=e.kind==='block'?'triangle':'square';
        o.frequency.setValueAtTime(e.kind==='launch'?360:e.kind==='block'?220:95,now);
        o.frequency.exponentialRampToValueAtTime(e.kind==='launch'?620:45,now+.075);
        const volume=(audio.master??1)*(audio.effects??1);
        if(volume===0)continue;
        g.gain.setValueAtTime(.028*volume,now);g.gain.exponentialRampToValueAtTime(.001*volume,now+.12);
        o.connect(g);g.connect(ctx.destination);o.start();o.stop(now+.13);
    }
}
// A beep on each count of the round intro and a rising one on FIGHT!.
let lastCall='';
function countdownCue(view){
    const call=view?.intro&&introCall(view.intro,view.label),key=call?view.round+call.text:'';
    if(!call||key===lastCall)return;
    lastCall=key;
    if(call.kind==='label'||!latestAudio||latestAudio.state!=='running')return;
    if(playerOptions.voices)say(call.text,project.audio?.master??1);
    const audio=project.audio??{},volume=(audio.master??1)*(audio.effects??1);if(!volume)return;
    const ctx=latestAudio,o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime,fight=call.kind==='fight';
    o.type='square';o.frequency.setValueAtTime(fight?520:440,now);if(fight)o.frequency.exponentialRampToValueAtTime(1040,now+.25);
    g.gain.setValueAtTime(.05*volume,now);g.gain.exponentialRampToValueAtTime(.0005,now+(fight?.4:.14));
    o.connect(g);g.connect(ctx.destination);o.start();o.stop(now+(fight?.42:.16));
}
// Capture the initial gesture before the title menu consumes navigation keys.
function unlockFightAudio(){
    try{
        latestAudio??=new AudioContext();
        fightSound??=createFightSound(latestAudio,loadSound);
        if(latestAudio.state==='suspended')void latestAudio.resume().catch(()=>{});
    }catch{/* Sound is optional. */}
}
window.addEventListener('pointerdown',unlockFightAudio,true);
window.addEventListener('keydown',unlockFightAudio,true);
// `set`: which half of the keyboard; `side`: who it plays for.
function setCommand(code,set,side){
    const keys=keyBindings(set),action=Object.hasOwn(keys,code)?keys[code]:null;
    // Online, this keyboard's Player 1 keys drive whichever side this player fights on.
    const fighter=match?.state.fighters[netplay&&side===0?netplay.side:side];
    if(action==='arcade-heavy'&&fighter?.spec.id!=='guy')return 'hp';
    return action;
}
function keyCommand(code,side){
    for(const [set,plays] of inputRoute().keys.entries()){const command=plays===side&&setCommand(code,set,side);if(command)return command;}
    return null;
}
function keyboardSide(code){return keyCommand(code,0)?0:keyCommand(code,1)?1:-1;}
function push(i,name){edges[i].push(name);}
window.addEventListener('keydown',event=>{
    if(editing||event.target?.matches?.('select,textarea,input:not([type="checkbox"]),[contenteditable="true"]'))return;
    // Esc opens the pause menu (pause.mjs), which swallows keys while open.
    if(event.code==='Escape'||pauseMenu?.isOpen)return;
    if(replay)return;
    const side=keyboardSide(event.code);
    if(side<0||side===1&&['training','practice','team-training'].includes($('mode').value))return;
    event.preventDefault();
    if(side===0)lastDevice=event.isTrusted||!touchControls?'keys':'touch';
    const action=keyCommand(event.code,side);
    if(!held.has(event.code)){
        if(directions.includes(action))directionTaps[side][action==='down'?'vertical':'horizontal']=action;
        else push(side,action);
    }
    held.add(event.code);
});
window.addEventListener('keyup',event=>{
    const side=keyboardSide(event.code);
    if(held.delete(event.code)&&side>=0)releaseEdges[side].push(keyCommand(event.code,side));
});
function clearInput(){
    held.clear();[...edges,...releaseEdges].forEach(queue=>queue.length=0);deviceHeld.forEach(set=>set.clear());
    directionTaps[0]={};directionTaps[1]={};
}
window.addEventListener('blur',clearInput);
// prime: adopt what is held now without sending presses (after the pause menu).
function scanControllers(prime=false){
    const pads=[...(navigator.getGamepads?.()??[])].filter(Boolean);
    for(let i=0;i<2;i++){
        const pad=pads[i],previous=deviceHeld[i],next=new Set(),side=inputRoute().pads[i];
        if(pad){
            const x=playInput().deadZoneX??.28,y=playInput().deadZoneY??.48;
            if(pad.axes[0]<-x)next.add('left');
            if(pad.axes[0]>x)next.add('right');
            if(pad.axes[1]>y)next.add('down');
            if(pad.axes[1]<-y)next.add('jump');
            for(const [button,name] of Object.entries(padBindings(i)))
                if(pad.buttons[button]?.pressed)next.add(name);
        }
        for(const name of next)if(!prime&&!previous.has(name)){
            if(side<0)continue;
            if(directions.includes(name))directionTaps[side][name==='down'?'vertical':'horizontal']=name;
            else push(side,name);
        }
        for(const name of previous)if(!prime&&side>=0&&!next.has(name))releaseEdges[side].push(name);
        if(side===0&&next.size)lastDevice='pad';
        deviceHeld[i]=next;
    }
}
function readInput(i){
    const buttons=new Set([...deviceHeld.filter((_,pad)=>inputRoute().pads[pad]===i).flatMap(set=>[...set]),...[...held].map(key=>keyCommand(key,i)).filter(Boolean)]);
    const release=releaseEdges[i].splice(0).filter(button=>!buttons.has(button));
    const out={press:edges[i].splice(0),held:[...buttons],release};
    for(const name of directions)if(buttons.has(name))out[name]=true;
    if(!out.left&&!out.right&&directionTaps[i].horizontal)out[directionTaps[i].horizontal]=true;
    if(directionTaps[i].vertical)out.down=true;
    directionTaps[i]={};
    if(buttons.has('jump')||buttons.has('up')||out.press.includes('jump'))out.up=true;
    return out;
}
function fill(id,options,value){
    const list=$(id);list.replaceChildren(...options.map(([key,label])=>new Option(label,key)));
    if(options.some(([key])=>key===value))list.value=value;
}
function setFighters(){
    const entries=project.characters.map(c=>[c.id,c.name]);
    fill('p1',entries,$('p1').value||project.defaultFighters?.[0]||entries[0][0]);
    fill('p2',entries,$('p2').value||project.defaultFighters?.[1]||entries[1][0]);
    fill('editFighter',entries,$('editFighter').value||project.defaultFighters?.[0]||entries[0][0]);
    for(const id of ['p1','p2','editFighter']){
        const select=$(id);
        for(const option of select.options)option.hidden=['pulseforge','velastrike'].includes(option.value);
        if(select.selectedOptions[0]?.hidden)
            select.value=[...select.options].find(option=>!option.hidden)?.value??'';
    }
    fill('playStage',playableStages().map(stage=>[stage.id,stage.name]),$('playStage').value||playableStages()[0]?.id);
    for(const value of ['team','team-training'])$('mode').querySelector('[value="'+value+'"]').disabled=!project.teamMode;
    if(!project.teamMode&&['team','team-training'].includes($('mode').value))$('mode').value='training';
    applyPlayerOptions();
    // The fight HUD draws with these on the canvas, which doesn't wait for a font.
    for(const weight of [400,700])void document.fonts?.load(weight+' 10px "Plains Pixel"').catch(()=>{});
    menu??=createMenu({root:$('intro'),project,roster:playableRoster(),stages:playableStages(),asset:menuAsset,onStart:startFromMenu,onWarm:warmMatch,onOnline:openOnline,onHelp:openHelp,onReplayFile:openReplayFile,onTutorial:startTutorial,buttons:buttonStore,sides:{get:()=>sideRoute,set:route=>{sideRoute=route;}},loaded:warmProgress,onStudio:()=>tab(true),
        options:{get:key=>key==='cpuLevel'?$('cpuLevel').value:key in playerOptions?playerOptions[key]:['voices','music','alt','unlocked'].includes(key)?false:project.audio?.[key]??1,set:setPlayerOption}});
    document.getElementById('boot')?.remove();
    openInviteLink();
    versionWatch??=watchVersion();
}
let versionWatch=null;
// An invite link (...#join=K7Q2M) opens the game straight into joining that
// room, once; the code then leaves the address bar.
let inviteOpened=false;
function openInviteLink(){
    const invite=/^#join=([A-Za-z0-9]{5})$/.exec(location.hash);
    if(!invite||inviteOpened)return;
    inviteOpened=true;
    window.history.replaceState(null,'',location.pathname+location.search);
    openOnline();lobby.openJoin(invite[1].toUpperCase());
}
// Players pick from Tokyo Station, the painted stages and the Fractured Plains. Legacy
// fighters stay hidden from every roster.
const PLAYABLE_STAGES=['tokyo-station','night-rooftop','underground-arena','sunset-ruins','frozen-lake','tidal-utopia','fractured-plains','ember-gate'];
const HIDDEN_FIGHTERS=['pulseforge','velastrike'];
let menu;
function playableStages(){
    const all=[project.stage,...(project.stages??[])];
    const chosen=all.filter(stage=>PLAYABLE_STAGES.includes(stage?.id));
    return chosen.length?chosen:all.slice(0,1);
}
function playableRoster(){
    return project.characters.map(character=>character.id).filter(id=>!HIDDEN_FIGHTERS.includes(id));
}
// Match flow: best-of-3 rounds (core/match-flow.mjs) and the screens around
// a match (VS card, victory, continue, champion) in their own section.
let flow,lastChoice,arcade=null,cpuOverride=null,matchStats=createMatchStats();
// Round time picked on the stage screen (menu.mjs TIME_OPTIONS); null is no limit.
let matchSeconds=99;
const UNTIMED_SECONDS=9999;
const screenRoot=Object.assign(document.createElement('section'),{className:'menu result-root',hidden:true});
$('intro').after(screenRoot);
const screens=createMatchScreens({root:screenRoot,project:()=>project,asset:menuAsset});

// ---- Online versus ----------------------------------------------------
// The connect screen (online.mjs) links two browsers; then both get the usual
// character and stage select (menu.mjs online()), and the match runs in
// lockstep: each tick waits for both players' inputs (core/lockstep.mjs), so
// both browsers step the same deterministic fight. Every second both sides
// compare a checksum of the fight and stop if they ever differ.
const onlineRoot=Object.assign(document.createElement('section'),{className:'menu result-root online-root',hidden:true});
screenRoot.after(onlineRoot);
const netBadge=Object.assign(document.createElement('div'),{className:'replay-badge net-badge',hidden:true});
$('game').append(netBadge);
// The round trip to the friend, in the corner of an online fight.
const pingBadge=Object.assign(document.createElement('div'),{className:'ping-badge',hidden:true});
$('game').append(pingBadge);
function paintPing(){
    const rtt=online?.rtt;
    pingBadge.hidden=!netplay||rtt===undefined;
    if(pingBadge.hidden)return;
    pingBadge.textContent=Math.round(rtt)+' ms';
    pingBadge.className='ping-badge '+(rtt<80?'good':rtt<160?'ok':'bad');
    pingBadge.title=rtt<80?'Connection: great':rtt<160?'Connection: fine':'Connection: slow';
}
// Ends the live link's own timers; the link itself is closed by the caller.
function dropOnline(){
    if(online?.link.ranked)online.link.close();
    if(online){clearInterval(online.pinger);for(const watcher of online.watchers)watcher.close();}
    online=null;
}
// Spectators (the host's side): each gets the match's settings, then both
// players' inputs in small batches as the host's lockstep confirms them; a
// late arrival gets every frame so far and catches up.
function sendToWatchers(message){for(const watcher of online?.watchers??[])watcher.send(message);}
const fighterNames=ids=>ids.map(id=>project.characters.find(character=>character.id===id)?.name??id).join(' + ');
function watchStart(){return {t:'w-start',n:netplay.number,...online.last};}
function addWatcher(live){
    if(!online){live.close();return;}
    online.watchers.push(live);
    live.onClose=()=>{if(online)online.watchers=online.watchers.filter(watcher=>watcher!==live);};
    if(netplay&&matchStarted){live.send(watchStart());live.send({t:'w-in',n:netplay.number,from:0,frames:netplay.log});}
    else live.send({t:'w-wait'});
}
function flushWatchers(){
    if(!netplay||netplay.sent===netplay.log.length)return;
    const from=netplay.sent;netplay.sent=netplay.log.length;
    if(online?.watchers.length)sendToWatchers({t:'w-in',n:netplay.number,from,frames:netplay.log.slice(from)});
}
// Spectators (the watcher's side): the host's inputs drive this browser's own
// copy of the fight, a few frames behind, faster while catching up.
let spectate=null;
const specBadge=Object.assign(document.createElement('div'),{className:'replay-badge spec-badge',hidden:true});
$('game').append(specBadge);
function startWatching({link}){
    spectate={link,number:null,queue:[],have:0,waiting:null};
    link.on['w-start']=beginSpectate;
    link.on['w-in']=message=>{
        if(!spectate||message.n!==spectate.number||message.from>spectate.have)return;
        const fresh=message.frames.slice(spectate.have-message.from);
        spectate.queue.push(...fresh);spectate.have+=fresh.length;
    };
    link.on['w-wait']=()=>{if(spectate&&!matchStarted)lobby.watching();};
    lobby.watching();
}
function beginSpectate({n,ids,teams=null,stageId,seconds}){
    if(!spectate)return;
    Object.assign(spectate,{number:n,queue:[],have:0,waiting:null});
    stopWatchingQuietly();screens.hide();onlineRoot.hidden=true;
    lastChoice={menu:'online'};arcade=null;cpuOverride=null;
    matchSeconds=seconds;$('speed').value='1';
    if(paused)togglePause();
    clearInput();
    launchMatch({mode:teams?'team':'versus',cpu:false,ids,teams,stageId});
    specBadge.textContent='WATCHING · '+(teams??ids.map(id=>[id])).map(fighterNames).join(' VS ');
    specBadge.hidden=false;
}
function spectateInputs(){
    readInput(0);readInput(1); // This keyboard doesn't play.
    if(!spectate.queue.length){
        spectate.waiting??=performance.now();
        if(performance.now()-spectate.waiting>500){netBadge.textContent='WAITING FOR THE PLAYERS…';netBadge.hidden=false;}
        return null;
    }
    spectate.waiting=null;netBadge.hidden=true;
    return spectate.queue.shift();
}
function endSpectate(){
    if(!spectate)return;
    const {link}=spectate;spectate=null;specBadge.hidden=true;netBadge.hidden=true;
    link.onClose=null;link.close();
}
const SUM_EVERY=60;
// lobby: the connect screen. online: the live link {link,side,matches,delay,early}.
let lobby=null,online=null;
function openOnline(){
    lobby??=createOnlineLobby({root:onlineRoot,project:()=>project,onConnected,onLeave:onlineLeft,onWatcher:addWatcher,onWatching:startWatching,
        onRanked:()=>openRanked(defaults,startRanked),
        partyRules:()=>({roster:playableRoster(),stages:playableStages().length,times:TIME_OPTIONS.length,time:TIME_OPTIONS.indexOf(99)}),
        onParty:followParty,onPartyEnd:leaveParty});
    $('intro').hidden=true;
    lobby.open();
}
function startRanked(url,token,joined){
    const link=rankedLink(url,token,joined,{
        receive:(frame,input)=>netplay?.lockstep.receive(frame,input),
        ping:ms=>{if(online?.link===link){online.rtt=ms;paintPing();}},
        end:text=>{if(online?.link===link){showMenu();$('intro').hidden=true;screens.card('Ranked arena',text,showMenu);}}
    });
    online={link,side:joined.side,matches:0,early:[],watchers:[]};
    onlineRoot.hidden=true;
    startNetplay(joined.settings);
}
function onConnected({link,side}){
    online={link,side,size:lobby.size,round:side===0?1:0,matches:0,delay:3,early:[],last:null,after:null,rtt:undefined,watchers:[]};
    // A ping every two seconds keeps the corner badge current.
    const lobbyPong=link.on.pong;
    link.on.pong=message=>{lobbyPong?.(message);if(online){online.rtt=performance.now()-message.at;paintPing();}};
    online.pinger=setInterval(()=>link.send({t:'ping',at:performance.now()}),2000);
    link.on.again=message=>{if(online?.after&&message.n===online.after.n){online.after.theirs=message.want;settleAgain();}};
    link.on.sel=message=>{
        if(message.k==='format'&&online&&side!==0)noteFormat(message);
        if(message.k==='go'&&message.d)online.delay=message.d;menu.receive(message);};
    // Inputs and checksums carry the match number; ones for the next match
    // can arrive before this browser has started it, so they wait in `early`.
    link.on.in=message=>{
        if(netplay&&message.n===netplay.number)netplay.lockstep.receive(message.f,message.i);
        else if(online&&message.n>(netplay?.number??online.matches))online.early.push(message);
    };
    link.on.sum=message=>{if(netplay&&message.n===netplay.number)compareSums(message.f,message.s,1);};
    showOnlineSelect();
}
// Four players (party.mjs, core/party.mjs): the room's state arrives after
// every change and this follows it, to the room screen, the character select
// or a fight. `online` is set up as for two players, over the room's links.
function followParty(party,state){
    if(online?.party!==party){
        dropOnline();
        online={party,link:{send:message=>party.send(message)},side:0,matches:0,early:[],watchers:[],last:null,after:null,rtt:undefined};
        party.on.in=message=>{
            if(netplay&&message.n===netplay.number)netplay.lockstep.receive(message.p,message.f,message.i);
            else if(online&&message.n>(netplay?.number??online.matches))online.early.push(message);
        };
        // Players check their fight against the host's.
        party.on.sum=message=>{if(netplay&&message.n===netplay.number)compareSums(message.f,message.s,1);};
        party.on.ping=()=>{if(online){online.rtt=party.rtt;paintPing();}};
    }
    if(state.phase==='fight'){
        if(online.matches>=state.match||online.starting===state.match){settleAgain();return;}
        const rematch=online.starting===state.match-1&&!!online.last&&matchStarted;
        online.starting=state.match;online.matches=state.match-1;
        online.owners=ownersOf(state.seats);online.players=state.seats.filter(id=>id!==null);
        if(rematch)startNetplay(online.last);
        else menu.partyFight({state,teams:[state.picks.slice(0,2),state.picks.slice(2)]});
        return;
    }
    if(netplay||matchStarted||state.phase==='room'){
        endNetplay();stopWatchingQuietly();sendToWatchers({t:'w-wait'});
        screens.hide();matchStarted=false;paused=false;menu.offline();
        $('game').hidden=true;$('studio').hidden=true;
    }
    $('intro').hidden=state.phase==='room';
    if(state.phase==='room')return;
    menu.partyScreen({player:party.player,state,owners:ownersOf(state.seats),ask:message=>party.ask(message),leave:()=>showMenu()});
}
function leaveParty(){
    dropOnline();endNetplay();menu?.offline();stopWatchingQuietly();
    screens.hide();$('game').hidden=true;$('intro').hidden=true;matchStarted=false;paused=false;
}
// The fighters this player controls, as [side,slot] pairs.
const partySlots=()=>online?.owners?.flatMap((team,side)=>team.flatMap((id,slot)=>id===online.party.player?[[side,slot]]:[]))??[];
// Whose turn it is, for a player who shares a team.
const roleBadge=Object.assign(document.createElement('div'),{className:'role-badge',hidden:true});
$('game').append(roleBadge);
function paintRole(){
    const mine=netplay?.party?partySlots():[];
    roleBadge.hidden=mine.length!==1||flow.phase==='over';
    if(roleBadge.hidden)return;
    const [side,slot]=mine[0],team=flow.match.state.teams[side],active=team.activeIndex===slot;
    const out=!active&&!(team.reserves?.[slot]?.life>0);
    const pad=lastDevice==='pad',name=action=>{const code=boundTo(pad?padBindings(0):keyBindings(0),action)[0];return code===undefined?null:buttonName(pad?'pad':'keys',code);};
    const text=active?'YOU’RE IN':out?'YOUR FIGHTER IS OUT':lastDevice==='touch'?'ON THE BENCH · TAG to jump in · ASSIST to help':
        'ON THE BENCH · '+(name('tag')??name('throw')??'Tag')+' to jump in · '+(name('assist')??name('special')??'Assist')+' to help';
    if(roleBadge.textContent!==text)roleBadge.textContent=text;
    roleBadge.classList.toggle('in',active);
}
// 1 v 1 or 2 v 2 (menu.mjs), kept for the next match and for a reconnect.
function noteFormat({size,round}){if(size===1||size===2){online.size=lobby.size=size;online.round=round;}}
function showOnlineSelect(){
    endNetplay();stopWatchingQuietly();
    sendToWatchers({t:'w-wait'});
    screens.hide();matchStarted=false;paused=false;
    $('game').hidden=true;$('studio').hidden=true;onlineRoot.hidden=true;$('intro').hidden=false;
    const {link,side}=online;
    menu.online({side,size:online.size,round:online.round,
        send:message=>{
            if(message.k==='format')noteFormat(message);
            if(message.k==='go'){online.delay=lobby.delay();message={...message,d:online.delay};}
            link.send({...message,t:'sel'});
        },
        leave:()=>showMenu()});
}
function startNetplay({ids,teams=null,stageId,seconds}){
    const {link,party=null}=online,number=++online.matches,side=party?partySlots()[0][0]:online.side;
    stopWatchingQuietly();
    online.last={ids,teams,stageId,seconds};online.after={n:number,mine:null,theirs:null};
    netplay={side,link,number,party,host:party?party.host:side===0,
        lockstep:party?createPartyLockstep({player:party.player,players:online.players}):createLockstep({side,rollback:10}),sums:[new Map(),new Map()],waiting:null,log:[],sent:0};
    sendToWatchers(watchStart());
    for(const message of online.early.splice(0))if(message.n===number)netplay.lockstep.receive(...(party?[message.p]:[]),message.f,message.i);
    lastChoice={menu:'online'};arcade=null;cpuOverride=null;
    matchSeconds=seconds;$('speed').value='1';
    if(paused)togglePause();
    clearInput();
    launchMatch({mode:teams?'team':'versus',cpu:false,ids,teams,stageId});
    paintPing();
    keepTickingWhileHidden();
}
// The link closed: the friend left, the connection failed, or this player
// left the connect screen (no reason).
function onlineLeft(reason,here,why){
    if(spectate){
        endSpectate();
        if(reason!=='closed'){showMenu();return;}
        stopWatchingQuietly();
        screens.hide();$('game').hidden=true;$('intro').hidden=true;matchStarted=false;paused=false;
        if(!here)lobby.dropped('The match you were watching ended.');
        return;
    }
    if(reason!=='closed'){showMenu();return;}
    const wasOnline=!!online;
    dropOnline();endNetplay();menu?.offline();
    if(!wasOnline)return;
    stopWatchingQuietly();
    screens.hide();$('game').hidden=true;$('intro').hidden=true;matchStarted=false;paused=false;
    // A drop (not a goodbye) reconnects through the same room code.
    lobby.dropped('Your friend left or the connection dropped.',why);
}
// After an online match: both pick Rematch to go again at once with the same
// fighters and stage; Back to Lobby on either side sends both to the select.
function wantAgain(want){
    const after=online?.after;if(!after)return;
    if(online.party){online.party.ask({k:'again',n:after.n,want});return;}
    after.mine=want;online.link.send({t:'again',n:after.n,want});
    if(want==='lobby'){online.after=null;showOnlineSelect();return;}
    settleAgain();
}
function settleAgain(){
    if(online?.party){
        const {state,player}=online.party,voted=Object.keys(state.votes).length,all=online.players?.length;
        if(voted)screens.note((state.votes[player]?'Waiting for the others · ':'')+voted+' of '+all+' want a rematch');
        return;
    }
    const after=online?.after;if(!after)return;
    if(after.mine==='rematch'&&after.theirs==='rematch'){online.after=null;startNetplay(online.last);return;}
    if(after.theirs==='lobby'){
        if(after.mine==='rematch'){online.after=null;showOnlineSelect();}
        else screens.note('Your friend went back to the lobby.');
        return;
    }
    if(after.mine==='rematch')screens.note('Waiting for your friend to pick Rematch…');
    else if(after.theirs==='rematch')screens.note('Your friend wants a rematch!');
}
function endNetplay(){stopSharing();netplay=null;netBadge.hidden=true;roleBadge.hidden=true;pingBadge.hidden=true;keepTickingWhileHidden();}
// What both browsers must agree on: the round, the tick and each fighter.
function fightSum(){
    const state=flow.match.state;
    return simulationChecksum([flow.round,state.tick,state.fighters.map(a=>[a.x,a.y,a.life,a.meter,a.state,a.age,a.stun]),
        state.teams.map(team=>[team.activeIndex,team.reserves?.map(reserve=>reserve&&[reserve.life,reserve.meter])??null])]);
}
function compareSums(frame,sum,from){
    if(!netplay)return;
    const own=netplay.sums[0],theirs=netplay.sums[1];
    (from===0?own:theirs).set(frame,sum);
    if(!own.has(frame)||!theirs.has(frame))return;
    const same=own.get(frame)===theirs.get(frame);
    own.delete(frame);theirs.delete(frame);
    if(same)return;
    // Something differs between the two browsers: carrying on would show
    // each player a different fight, so the link closes.
    dropOnline();endNetplay();menu?.offline();
    screens.hide();$('game').hidden=true;$('intro').hidden=true;matchStarted=false;
    lobby.dropped('The two games went out of sync, so the match stopped. Both reload the page, then connect again.');
}
// One lockstep tick: the inputs for this frame from both players, or null
// while the friend's input hasn't arrived yet.
function netplayInputs(){
    readInput(1); // Player 2's keys aren't used online.
    const lock=netplay.lockstep;
    if(!catchingUp&&lock.needsLocal()){
        const out=lock.local(readInput(0));
        if(out)netplay.link.send({t:'in',n:netplay.number,f:out.frame,i:out.input});
    }
    if(!lock.ready()){
        netplay.waiting??=performance.now();
        if(performance.now()-netplay.waiting>300){netBadge.textContent=netplay.party?'WAITING FOR '+lock.missing().map(id=>id===0?'THE HOST':'PLAYER '+(id+1)).join(' AND ')+'…':'WAITING FOR YOUR FRIEND…';netBadge.hidden=false;}
        return null;
    }
    netplay.waiting=null;netBadge.hidden=true;
    const taken=lock.take(),inputs=netplay.party?mergeInputs(taken,online.owners,flow.match.state.teams):taken;
    // Kept for spectators (the host sends them on); see addWatcher.
    if(netplay.host){netplay.log.push(structuredClone(inputs));if(netplay.log.length-netplay.sent>=4)flushWatchers();}
    return inputs;
}
// The frames past the confirmed fight, for the display (core/prediction.mjs).
function aheadInputs(){
    const ahead=netplay.lockstep.preview();
    return netplay.party?ahead.map(inputs=>state=>mergeInputs(inputs,online.owners,state.teams)):ahead;
}
let run=null,trial=null;
function startCircuit(){
    const {menu,ids}=lastChoice;
    const names=run.draw.map(id=>project.characters.find(c=>c.id===id).name);
    const detail=menu==='boss'?'Double health · Full meter · Nightmare':
        menu==='survival'?Math.round(run.remaining*100)+'% health · Recover 12% per win':
        names.reduce((pairs,name,i)=>{if(i%2===0)pairs.push(name+' vs '+names[i+1]);return pairs;},[]).join('  /  ');
    const pair=[ids[0],run.rival],stageId=playableStages()[run.wins%playableStages().length].id;
    warmMatch({ids:pair,stageId});
    $('intro').hidden=true;
    screens.card(run.label,detail,()=>{
        cpuOverride=run.level;
        launchMatch({mode:'versus',cpu:true,ids:pair,stageId});
    },showMenu);
}
function startTrial(){
    const player=lastChoice.ids[0],rival=playableRoster().find(id=>id!==player);
    launchMatch({mode:'training',cpu:false,ids:[player,rival],stageId:lastChoice.stageId});
}
// The tutorial (tutorial.mjs): a training fight whose dummy and meter follow
// the lesson, with the lesson drawn over it.
let tutorial=null;
const tutorialPanel=createTutorialPanel({host:$('game'),onSkip:skipLesson});
function startTutorial(){
    lastChoice={menu:'tutorial'};arcade=null;cpuOverride='easy';
    tutorial=createTutorial();
    if(touchControls)lastDevice='touch';
    $('speed').value='1';
    const stageId=playableStages().find(stage=>stage.id==='sunset-ruins')?.id??playableStages()[0].id;
    launchMatch({mode:'training',cpu:false,ids:[TUTORIAL.player,TUTORIAL.rival],teams:null,stageId});
}
function applyLesson(){
    const lesson=tutorial.lesson,training=matchSettings.training;
    if(!lesson)return;
    training.dummy=lesson.dummy??'idle';training.infiniteMeter=!!lesson.meter;
}
function nextLesson(){
    if(!tutorial.finished){applyLesson();return;}
    setPlayerOption('tutorial',true);
    tutorial=null;tutorialPanel.hide();$('game').hidden=true;
    screens.pick('You’re ready!','You know how to move, block, throw, combo and use your special moves. Every fighter has their own: find them in The Lab under How to Play.',
        [{id:'fight',label:'Fight an easy CPU'},{id:'again',label:'Play it again'},{id:'menu',label:'Main menu'}],
        pick=>{
            if(pick==='again'){startTutorial();return;}
            if(pick==='menu'){showMenu();return;}
            lastChoice={menu:'versus-cpu'};cpuOverride='easy';
            launchMatch({mode:'versus',cpu:true,ids:[TUTORIAL.player,TUTORIAL.rival],teams:null,stageId:playableStages()[0].id});
        });
}
function skipLesson(){if(tutorial&&!paused){tutorial.skip();nextLesson();}}
function startFromMenu(choice){
    if(choice.menu==='online'&&online){startNetplay(choice);return;}
    lastChoice=choice;arcade=null;cpuOverride=null;
    if(choice.seconds!==undefined)matchSeconds=choice.seconds;
    if(['boss','tournament','survival'].includes(choice.menu)){
        run=circuit(choice.menu,choice.ids[0],playableRoster());
        matchSeconds=99;startCircuit();return;
    }
    if(choice.menu==='challenge'){
        trial=challenge(comboRecipes.filter(r=>r.fighter===choice.ids[0]&&r.technique));
        startTrial();return;
    }
    if(choice.menu==='arcade'){
        arcade=createArcadeRun(choice.ids[0],playableRoster(),Date.now()>>>0);
        arcade.stageId=choice.stageId;
        $('intro').hidden=true;
        screens.card('Battle Tower',stories[arcade.player]?.[0]??'Reach the summit.',showArcadeCard,showMenu);return;
    }
    launchMatch(choice);
}
// The title's Options screen: volumes, CPU difficulty and the starting round
// time, saved in this browser apart from the project so Studio edits and
// project saves never carry them.
const OPTIONS_KEY='hvl-player-options';
const playerOptions=(()=>{try{return JSON.parse(localStorage.getItem(OPTIONS_KEY))??{};}catch{return {};}})();
// Chosen buttons live with the options: playerOptions.keys and .pads, one map
// per player, null for the normal ones.
function applyButtons(){
    for(const side of [0,1]){
        chosenKeys[side]=readMap(playerOptions.keys?.[side],'keys');
        chosenPads[side]=readMap(playerOptions.pads?.[side],'pad');
    }
}
const buttonStore={
    get:(kind,side)=>kind==='pad'?padBindings(side):keyBindings(side),
    set(kind,maps){
        const name=kind==='pad'?'pads':'keys',saved=[...(playerOptions[name]??[null,null])];
        maps.forEach((map,side)=>{if(map)saved[side]=map;});
        setPlayerOption(name,saved);
    },
    reset(kind,side){
        const name=kind==='pad'?'pads':'keys',saved=[...(playerOptions[name]??[null,null])];
        saved[side]=null;
        // The keyboards share their keys: a normal key the other player took comes back.
        if(kind==='keys'&&saved[1-side]&&Object.keys(playInput().keyboard?.[side]??defaultKeys[side]).some(code=>code in saved[1-side]))saved[1-side]=null;
        setPlayerOption(name,saved);
    },
};
function applyPlayerOptions(){
    const audio={};
    for(const key of ['master','effects'])if(typeof playerOptions[key]==='number')audio[key]=playerOptions[key];
    if(Object.keys(audio).length)project.audio={...project.audio,...audio};
    if(['easy','normal','hard','expert','nightmare'].includes(playerOptions.cpuLevel))$('cpuLevel').value=playerOptions.cpuLevel;
    if('seconds' in playerOptions)matchSeconds=playerOptions.seconds;
    applyButtons();
}
function setPlayerOption(key,value){
    playerOptions[key]=value;
    try{localStorage.setItem(OPTIONS_KEY,JSON.stringify(playerOptions));}catch{}
    applyPlayerOptions();
}
// Start loading and decoding both sides' sprites and the stage picture while
// the player is still on the stage screen or a VS card, so the fight opens
// on its first frame without a stall.
// `warming` keeps the pictures asked for, so the VS splash can wait on them.
let warming=[];
function warmMatch({ids=[],teams=null,stageId}={}){
    warming=[];
    for(const id of new Set([...(teams?.flat()??[]),...ids])){
        const spec=withMediumNormals(project).characters.find(character=>character.id===id);
        if(spec)warming.push(...preloadFighter(spec,cache)??[]);
    }
    const stage=playableStages().find(item=>item.id===stageId);
    for(const url of [stage?.backdrop?.image,...(stage?.layers??[]).map(layer=>layer.image)])if(url){cache(url);warming.push(url);}
}
// How much of the warmed match has arrived (a missing picture counts as done).
function warmProgress(){
    if(!warming.length)return 1;
    let done=0;for(const url of warming)if(cache.status(url)!=='loading')done++;
    return done/warming.length;
}
function showArcadeCard(){
    const rival=arcade.current();
    arcade.stageId=playableStages()[arcade.index%playableStages().length].id;
    warmMatch({ids:[arcade.player,rival.id],stageId:arcade.stageId});
    $('intro').hidden=true;$('game').hidden=true;
    screens.versus({stage:rival.stage,total:arcade.ladder.length,player:arcade.player,rival:rival.id,cpuLevel:rival.cpuLevel},()=>{
        cpuOverride=rival.cpuLevel;
        launchMatch({mode:'versus',cpu:true,ids:[arcade.player,rival.id],teams:null,stageId:arcade.stageId});
    });
}
function beginRound(){
    stopRecording('Round ended.');
    match=flow.match;
    renderEvents.length=0;attackAttempt=null;trainingHint=null;
    configureObserver();
}
function finishMatch(){
    const winner=flow.winner;
    flushWatchers();
    stopSharing();
    if(netplay)recordOnline(netplay.party?matchSettings.teams[netplay.side][partySlots()[0][1]]:matchSettings.ids[netplay.side],winner===null?'draw':winner===netplay.side?'win':'loss');
    else if(!spectate&&winner===0&&!playerOptions.unlocked&&!$('bot1').checked)setPlayerOption('unlocked',true);
    // What the CPU read about the player on the left, if that was a person.
    const note=isBotSide(1)&&!isBotSide(0)?cpuNote(match.state.minds?.[1]):null;
    if(playerOptions.voices)say(winner===null?'Draw':'Knockout!',project.audio?.master??1);
    stopRecording('Match over.');
    $('game').hidden=true;
    if(run){
        const hero=match.state.fighters[0];
        const outcome=run.result(winner,hero.life/hero.spec.life);
        if(outcome==='next'){startCircuit();return;}
        const detail=hero.spec.name+' · '+run.wins+' wins';
        screens.card(outcome==='won'?'Champion':'Run over',detail,showMenu);return;
    }
    if(arcade){
        const outcome=arcade.result(winner);
        if(outcome==='next'){showArcadeCard();return;}
        if(outcome==='champion'){screens.champion({player:arcade.player,continues:arcade.continues},()=>screens.card('Epilogue',stories[arcade.player]?.[1]??'Tower cleared.',showMenu));return;}
        const rival=arcade.current();
        screens.continue({player:arcade.player,rival:rival.id,stage:rival.stage,total:arcade.ladder.length,note},pick=>{
            if(pick==='continue'){arcade.retry();showArcadeCard();}else showMenu();
        });
        return;
    }
    const winners=winner===null?[]:matchSettings.teams?.[winner]??[matchSettings.ids[winner]];
    // A still of the last frame of the fight sits behind the results.
    const arena=$('arena'),backdrop=document.createElement('canvas');
    backdrop.width=arena.width;backdrop.height=arena.height;backdrop.getContext('2d').drawImage(arena,0,0);
    const side=winner===null?0:winner;
    const result={winners,draw:winner===null,winnerSide:side,score:[...flow.wins],rounds:flow.results.map(entry=>({...entry})),stats:matchStats,backdrop,note,
        names:[0,1].map(i=>matchSettings.teams?.[i]??[matchSettings.ids[i]]),mirror:matchSettings.ids[0]===matchSettings.ids[1],
        replay:!spectate&&matchTapes.some(tape=>tape?.length),online:!!netplay,ranked:!!netplay?.link.ranked,spectator:!!spectate};
    const league=netplay?.link.result;
    const tapes=matchTapes,tapeProject=matchProject,settings=structuredClone(matchSettings);
    const choose=pick=>{
        if(league&&['rematch','lobby'].includes(pick)){
            showMenu();openOnline();openRanked(defaults,startRanked);return;
        }
        // Online: rematch or back to the lobby (both agree), or leave the link.
        if(result.online&&online&&(pick==='rematch'||pick==='lobby')){wantAgain(pick);return;}
        if(pick==='lobby'){if(online)showOnlineSelect();else showMenu();return;}
        if(pick==='leave'){showMenu();return;}
        if(pick==='save'){void saveReplay(tapes,settings);return;}
        if(pick==='rematch'){screens.hide();reset();$('game').hidden=false;}
        else if(pick==='swap'){
            // Each side takes the other's fighter (or pair); who is the CPU stays the same.
            const [p1,p2]=[$('p1').value,$('p2').value];$('p1').value=p2;$('p2').value=p1;
            if(teamRosterSelections)teamRosterSelections=[teamRosterSelections[1],teamRosterSelections[0]];
            screens.hide();reset();$('game').hidden=false;
        }
        else if(pick==='replay'){screens.hide();watchReplay(tapes,tapeProject,settings,()=>{screens.victory(result,choose);settleAgain();});}
        else{showMenu();if(pick==='select')menu.select(lastChoice?.menu??'versus');}
    };
    screens.victory(result,choose);if(result.online)settleAgain();
    if(league)screens.note(league.profile.name+' · Rating '+league.profile.rating+' · '+league.profile.wins+' wins');
    if(result.spectator)screens.note('The next fight starts here when the players are ready.');
}
// Watch Replay: every round of the finished match again from its recorded
// inputs. Rounds are fresh, deterministic matches, so feeding the same
// inputs to the same settings plays the same fight, CPU included. Each round
// holds on its last frame for a second; any attack key or Esc ends it.
let matchTapes=[],watching=null;
const replayBadge=Object.assign(document.createElement('div'),{className:'replay-badge',textContent:'REPLAY · ESC TO SKIP',hidden:true});
$('game').append(replayBadge);
function watchReplay(tapes,project,settings,onDone){
    clearCrowd();clearInput();
    replay=createMatchReplay(tapes,project,settings);
    for(const actor of replay.match.state.fighters)preloadFighter(actor.spec,cache);
    livePaused=paused;if(paused)togglePause();
    watching={onDone};replayBadge.hidden=false;
    $('game').hidden=false;
}
// Save Replay: the match's inputs as a small file a friend can watch too
// (replay-file.mjs). Watch a Replay in The Lab opens one.
// The fight data plus the CPU's rules of thought: a replay runs both again.
const replayPrint=()=>fightFingerprint(project)+'-mind';
async function saveReplay(tapes,settings){
    try{
        const blob=await packReplay(replayRecord({tapes,settings,print:replayPrint()}));
        downloadSessionFile(blob,replayFileName(settings));
        screens.note('Replay saved to your downloads.');
    }catch(error){screens.note('Could not save the replay: '+error.message);}
}
function openReplayFile(){
    const input=Object.assign(document.createElement('input'),{type:'file',accept:REPLAY_EXTENSION});
    input.onchange=()=>{const file=input.files?.[0];if(file)void playReplayFile(file);};
    input.click();
}
async function playReplayFile(file){
    let record;
    try{record=await unpackReplay(file);}catch(error){alert(error.message);return;}
    const lab=record.settings.stageId==='combat-lab';
    let tapeProject=withMediumNormals(lab?makeCombatLab(project):withPulseTuning(project));
    if(!lab)tapeProject={...tapeProject,rules:{...tapeProject.rules,arcadeImpact:true}};
    if(record.settings.ids.some(id=>!tapeProject.characters.some(character=>character.id===id))){alert('This replay uses a fighter this version of the game doesn\'t have.');return;}
    // The fight view's overlays follow the mode: training panels only for a training replay.
    $('mode').value=lab?'practice':record.settings.training?.enabled?'training':record.settings.teamPlay?'team':'versus';$('game').dataset.mode=$('mode').value;
    $('intro').hidden=true;screens.hide();
    replayBadge.textContent=record.print===replayPrint()?'REPLAY · ESC TO SKIP':'REPLAY FROM ANOTHER VERSION · MAY PLAY DIFFERENTLY · ESC TO SKIP';
    watchReplay(record.tapes,tapeProject,record.settings,()=>{replayBadge.textContent='REPLAY · ESC TO SKIP';showMenu();});
}
function stopWatchingQuietly(){if(watching){watching=null;replayBadge.hidden=true;leaveReplay();}}
function stopWatching(){
    if(!watching)return;
    const {onDone}=watching;watching=null;replayBadge.hidden=true;
    leaveReplay();
    $('game').hidden=true;onDone();
}
window.addEventListener('keydown',event=>{
    if(!watching||event.repeat)return;
    const command=keyCommand(event.code,0)??keyCommand(event.code,1);
    if(event.code!=='Escape'&&event.code!=='Enter'&&!['lp','mp','hp','lk','mk','hk','arcade-heavy','special','signature'].includes(command))return;
    event.preventDefault();event.stopImmediatePropagation();stopWatching();
},true);
function launchMatch({mode,cpu,ids,teams,stageId}){
    screens.hide();
    $('mode').value=project.teamMode||!teams?mode:'versus';
    $('p1').value=ids[0];
    $('p2').value=ids[1];
    $('playStage').value=stageId;
    $('bot1').checked=false;
    $('bot2').checked=!!cpu;
    teamRosterSelections=teams&&project.teamMode?teams:null;
    matchStarted=true;
    reset();
    $('intro').hidden=true;$('game').hidden=false;
    window.scrollTo(0,0);
    document.querySelectorAll('#game button').forEach(button=>button.blur());
}
function showMenu(){
    run=null;trial=null;tutorial=null;tutorialPanel.hide();
    // Leaving to the title ends any online link.
    if(spectate){endSpectate();lobby?.leave(true);}
    if(online){dropOnline();lobby?.leave(true);}
    endNetplay();menu?.offline();
    onlineRoot.hidden=true;
    stopRecording('Returned to the main menu.');
    leaveReplay();
    clearInput();
    matchStarted=false;
    paused=false;
    screens.hide();arcade=null;cpuOverride=null;
    $('game').hidden=true;$('studio').hidden=true;$('intro').hidden=false;
    menu?.show();
    $('gameTab').classList.add('active');$('studioTab').classList.remove('active');
}
function reset(){
    clearCrowd();
    stopRecording('Match setup changed.');
    leaveReplay();
    const mode=$('mode').value;
    const practice=mode==='practice';
    const teamTraining=mode==='team-training';
    const trainingMode=mode==='training'||teamTraining;
    const teamMode=mode==='team'||teamTraining;
    matchProject=withMediumNormals(practice?makeCombatLab(project):withPulseTuning(netplay?.link.ranked?defaults:project));
    if(!practice)matchProject={...matchProject,rules:{...matchProject.rules,arcadeImpact:true}};
    const trainingSpacing=trainingMode?Number($('spacing').value)||undefined:undefined;
    matchSettings={ids:practice?['lab-bolt','lab-cinder']:[$('p1').value,$('p2').value],
        stageId:practice?'combat-lab':$('playStage').value,
        bots:[!practice&&$('bot1').checked,!practice&&$('bot2').checked],
        cpuLevel:cpuOverride??$('cpuLevel').value,
        training:{enabled:practice||trainingMode,dummy:practice?'idle':$('dummy').value,
            infiniteHealth:$('health').checked,infiniteBoth:!practice&&$('bot1').checked&&$('bot2').checked,infiniteMeter:$('meter').checked,
            quickWake:$('quickWake').checked,...(trainingSpacing===undefined?{}:{spacing:trainingSpacing})}};
    if(!practice&&!trainingMode)matchSettings.seconds=matchSeconds??UNTIMED_SECONDS;
    // Online both browsers must build the same fight, so this browser's
    // training switches (infinite meter applies everywhere) stay out of it.
    if(netplay||spectate)matchSettings.training={enabled:false};
    if(teamMode&&project.teamMode)Object.assign(matchSettings,{
        teamPlay:true,
        teams:teamRosterSelections??project.teamMode.rosters,
    });
    if(trial)matchSettings.training={enabled:true,dummy:'idle',infiniteMeter:true,infiniteHealth:true,spacing:trial.recipe?.gap??70};
    if(tutorial){
        matchSettings.training={enabled:true,infiniteHealth:true,infiniteBoth:true,spacing:TUTORIAL.spacing};
        applyLesson();
    }
    if(run){
        matchSettings.training={enabled:false};
        if(lastChoice.menu==='boss'){
            const foe=matchSettings.ids[1];
            matchProject={...matchProject,characters:matchProject.characters.map(c=>c.id===foe?{...c,life:c.life*2}:c)};
        }
    }
    if(run)matchProject={...matchProject,rules:{...matchProject.rules,roundsToWin:1}};
    flow=createMatchFlow(matchProject,matchSettings);
    match=flow.match;
    if(netplay)netplay.preview=previewFight(matchProject,matchSettings);
    if(run){
        const [hero,enemy]=flow.match.state.fighters;
        hero.life=Math.ceil(hero.life*run.remaining);
        if(lastChoice.menu==='boss')enemy.meter=enemy.spec.meter;
    }
    matchTapes=[];
    matchStats=createMatchStats();
    const fighters=matchSettings.teams?.flat()??matchSettings.ids;
    for(const id of new Set(fighters))preloadFighter(matchProject.characters.find(character=>character.id===id),cache);
    for(const id of ['p1','p2'])$(id).disabled=practice||matchSettings.teamPlay===true;
    for(const id of ['playStage','bot1','bot2','cpuLevel'])$(id).disabled=practice;
    $('dummy').disabled=!matchSettings.training.enabled||practice||matchSettings.bots[1];
    for(const id of ['spacing','whiffFeedback'])$(id).disabled=!trainingMode;
    $('quickWake').disabled=!matchSettings.training.enabled;
    $('practice').hidden=!practice;
    lessonProgress=0;refreshLesson();
    document.querySelectorAll('#game button').forEach(b=>b.blur());
    history.forEach(entries=>entries.length=0);renderEvents.length=0;teamCallout.text='';teamCallout.until=0;clearInput();commandLog.length=0;configureObserver();paused=false;$('pause').textContent='Pause';
    $('guardReadout').textContent='';
    attackAttempt=null;trainingHint=null;
    $('game').dataset.mode=tutorial?'tutorial':mode;
}
function refreshLesson(){
    const lesson=labLessons[$('lesson').value];
    $('lessonGuide').textContent=lesson.guide;
    $('lessonProgress').textContent=lessonProgress===lesson.steps.length?
        'Complete · Restart to practice again':lessonProgress+' / '+lesson.steps.length+' steps';
}
function observeLesson(event){
    if($('mode').value!=='practice'||event.side!==0)return;
    const {steps}=labLessons[$('lesson').value];
    if(lessonProgress===steps.length)return;
    const value=event.kind==='contact'&&event.outcome==='hit'?event.move:
        event.kind==='action'&&event.action==='jump'?'jump':null;
    if(!value)return;
    const expectedHits=steps.slice(0,lessonProgress+1).filter(step=>step!=='jump').length;
    if(value===steps[lessonProgress]&&(value==='jump'||event.combo>=expectedHits))lessonProgress++;
    else if(value===steps[0])lessonProgress=1;
    else lessonProgress=0;
    refreshLesson();
}
$('lesson').onchange=reset;
function togglePause(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause';}
// Full-screen fight view and pause menu (pause.mjs). The setup panel is a
// drawer in Training modes; the move list is built from the fighters' data.
const trainingModes=['training','team-training','practice'];
const pauseMenu=createPauseMenu({
    host:$('game'),
    canOpen:()=>matchStarted&&!editing&&!watching&&!$('game').hidden,
    // Online the fight can't stop for the other player, so the menu opens over it.
    onOpen:()=>{touchControls?.release();if(!paused&&!netplay&&!spectate)togglePause();clearInput();},
    onClose:resume=>{if(resume&&paused)togglePause();clearInput();scanControllers(true);},
    onQuit:showMenu,
    onShare:()=>shareMatch($('arena')),
    onSelect:()=>{showMenu();menu.select(lastChoice.menu);},
    onTrainingSettings:()=>setupDrawer(true),
    onSkipLesson:skipLesson,
    onEscape:()=>{if(!$('game').classList.contains('setup-open'))return false;setupDrawer(false);return true;},
    getContext:()=>{
        const sides=matchSettings.teams??matchSettings.ids.map(id=>[id]);
        const fighters=sides.flatMap((ids,side)=>ids.map(id=>{
            const active=match?.state.fighters[side]?.spec;
            const spec=active?.id===id?active:matchProject.characters.find(character=>character.id===id);
            return {side,id,spec,label:(isBotSide(side)?'CPU':'P'+(side+1))+' · '+(spec?.name??id)};
        })).filter(fighter=>fighter.spec);
        return {training:!tutorial&&trainingModes.includes($('mode').value),lesson:!!tutorial,select:!tutorial&&!arcade&&!netplay&&!spectate&&!!lastChoice?.menu&&lastChoice.menu!=='arcade',fighters,recipes:comboRecipes,
            bindings:[sideKeys(0),sideKeys(1)],pad:sidePad()};
    },
});
// How to Play on the title: the pause panel's Move List (a tab per fighter)
// and Controls, opened over the menu.
let helpAsked=false;
const helpMenu=createPauseMenu({
    host:document.body,heading:'How to Play',
    canOpen:()=>helpAsked,
    itemsFor:()=>[{id:'moves',label:'Move List'},{id:'controls',label:'Controls'},{id:'resume',label:'Back'}],
    onClose:()=>clearInput(),
    getContext:()=>{
        const tuned=withMediumNormals(withPulseTuning(project));
        const fighters=playableRoster().map(id=>tuned.characters.find(character=>character.id===id)).filter(Boolean)
            .map(spec=>({side:0,id:spec.id,spec,label:spec.name??spec.id}));
        return {fighters,recipes:comboRecipes,bindings:[keyBindings(0),keyBindings(1)],pad:padBindings(0)};
    },
});
function openHelp(){helpAsked=true;helpMenu.open();helpAsked=false;}
// Phones and tablets: on-screen stick and buttons over the fight (touch.mjs);
// ?touch=1 shows them anywhere, for testing.
const touchControls=isTouchScreen()||new URLSearchParams(location.search).get('touch')==='1'
    ?createTouchControls({host:$('game'),bindings:()=>keyBindings(0)}):null;
if(touchControls){
    document.body.classList.add('touch');
    const note=document.createElement('div');note.className='rotate-note';
    note.innerHTML='<b>↻</b><span>Turn your device sideways to play</span>';
    document.body.append(note);
}
function setupDrawer(open){
    $('game').classList.toggle('setup-open',open);
    document.activeElement?.blur?.();
}
$('closeSetup').onclick=()=>setupDrawer(false);
$('setupToggle').onclick=()=>setupDrawer(!$('game').classList.contains('setup-open'));
// Smooth motion: the simulation stays a fixed 60 Hz, but the renderer draws
// positions interpolated between the last two ticks so motion is even on
// 120/144 Hz displays, at 110% Arcade speed and when frames arrive unevenly.
// Purely presentational; open with ?smooth=0 to draw raw ticks.
const smoothMotion=new URLSearchParams(location.search).get('smooth')!=='0';
const MOTION_SNAP=160;
let motionFrom=new WeakMap();
function snapshotMotion(state){
    motionFrom=new WeakMap();
    for(const entity of [...state.fighters,...state.projectiles,...(state.assists??[])])
        motionFrom.set(entity,{x:entity.x,y:entity.y});
}
function drawInterpolated(state,alpha,drawFrame){
    const moved=[];
    if(smoothMotion&&alpha<1){
        for(const entity of [...state.fighters,...state.projectiles,...(state.assists??[])]){
            const from=motionFrom.get(entity);
            if(!from||Math.abs(entity.x-from.x)+Math.abs(entity.y-from.y)>MOTION_SNAP)continue;
            moved.push([entity,entity.x,entity.y]);
            entity.x=from.x+(entity.x-from.x)*alpha;entity.y=from.y+(entity.y-from.y)*alpha;
        }
    }
    try{return drawFrame();}
    finally{for(const [entity,x,y] of moved){entity.x=x;entity.y=y;}}
}
const shownText=new Map();
function setText(id,text){
    if(shownText.get(id)===text)return;
    shownText.set(id,text);$(id).textContent=text;
}
function advance(){
    if(watching&&replay?.done){stopWatching();return;}
    snapshotMotion((replay?.match??match).state);
    if(replay){
        if(replay.done)return;
        try{
            replay.step();
            renderEvents.push(...replay.match.state.events);
            sound(replay.match.state.events);
            if(replay.done)diagnosticMessage('Replay verified through tick '+replay.match.state.tick+'.');
        }catch(error){
            if(!paused)togglePause();
            diagnosticMessage(error.message);
        }
        return;
    }
    const inputs=netplay?netplayInputs():spectate?spectateInputs():[readInput(0),readInput(1)];
    if(!inputs)return;
    if(!isBotSide(0))rememberDisplayInput(inputs[0],0);
    if(recording)trace=[];
    // Round intro/outro ticks don't step the engine; inputs are ignored,
    // except that a player's button press cuts the K.O. / TIME banner short.
    if(flow.phase==='outro'&&inputs.some((input,side)=>!isBotSide(side)&&input.press.some(button=>!directions.includes(button)&&button!=='up')))flow.skip();
    // Each round's inputs are kept for the victory screen's Watch Replay.
    const taped=flow.rounds&&flow.phase==='fight'?structuredClone(inputs):null,tapedRound=flow.round;
    const netFrame=netplay?netplay.lockstep.frame-1:-1;
    const stepped=flow.step(...inputs);
    if(netplay&&netFrame%SUM_EVERY===0){const sum=fightSum();netplay.link.send({t:'sum',n:netplay.number,f:netFrame,s:sum});compareSums(netFrame,sum,0);}
    if(!stepped){
        trace=null;
        if(flow.phase==='intro')countdownCue(flow.view());
        if(flow.match!==match)beginRound();
        else if(flow.phase==='over'&&!flow.reported){flow.reported=true;finishMatch();}
        return;
    }
    if(taped)(matchTapes[tapedRound-1]??=[]).push(taped);
    if(attackAttempt&&match.state.fighters[0].state!==attackAttempt.id)finishAttackAttempt();
    renderEvents.push(...match.state.events);
    if(tutorial?.tick(tutorialView(match,inputs[0])))nextLesson();
    matchStats.observe(match.state);
    if(match.state.phase!=='fight')matchStats.endRound(match.state);
    if(recording){
        recordTick(session,match,inputs,trace);
        if(session.ticks.length>=SESSION_LIMIT)stopRecording('Recording limit reached.');
    }
    trace=null;
    sound(match.state.events);
}
// A spectator who has fallen behind runs up to four frames a tick to catch up.
let catchingUp=false;
const clock=fixedClock(()=>{
    advance();
    // Drain late confirmations without sampling the keyboard twice or
    // increasing the local input rate when packets arrive in a burst.
    catchingUp=true;
    try{
        for(let extra=0;extra<9&&netplay?.lockstep.ready()&&flow.phase!=='over';extra++)advance();
    }finally{catchingUp=false;}
    for(let extra=0;extra<3&&spectate?.queue.length>20&&flow?.phase!=='over'&&!$('game').hidden;extra++)advance();
});
$('mainMenu').onclick=showMenu;
$('pause').onclick=()=>{$('pause').blur();if(paused)togglePause();else pauseMenu.open();};
$('step').onclick=()=>{if(!paused)togglePause();advance();$('step').blur();};
$('restart').onclick=reset;
for(const id of ['mode','p1','p2','bot1','bot2','cpuLevel','dummy','health','meter','quickWake','spacing','playStage'])$(id).onchange=reset;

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
    refreshConfig();
}
const status=message=>$('editorStatus').textContent=message;
function tab(studio){
    if(studio){stopRecording('Opened Studio.');leaveReplay();screens.hide();}
    editing=studio;clearInput();
    $('intro').hidden=studio||matchStarted;
    $('game').hidden=studio||!matchStarted;
    $('studio').hidden=!studio;
    $('studioTab').classList.toggle('active',studio);$('gameTab').classList.toggle('active',!studio);
    if(!studio&&matchStarted)reset();
}
$('gameTab').onclick=()=>tab(false);$('studioTab').onclick=()=>tab(true);
$('editFighter').onchange=setEditor;$('animation').onchange=()=>setFrames();$('frame').onchange=setAnchor;
$('previewPlay').onclick=()=>{previewPlaying=!previewPlaying;$('previewPlay').textContent=previewPlaying?'Pause':'Play';};
$('previewNext').onclick=()=>{const i=(selected()+1)%clip().frames.length;$('frame').value=String(i);setAnchor();};
$('applyFrame').onclick=()=>{
    const before=structuredClone(project),index=selected(),f=clip().frames[index],old={...f};
    f.anchor=[Number($('anchorX').value),Number($('anchorY').value)];f.ticks=Number($('duration').value);
    try{validate(project);rememberProject(before);setFrames(index);refreshConfig();status('Frame updated in the shared project.');}
    catch(e){Object.assign(f,old);status(e.message);}
};
$('earlier').onclick=()=>{
    const i=selected();if(i<1)return;
    rememberProject(structuredClone(project));
    const frames=clip().frames;[frames[i-1],frames[i]]=[frames[i],frames[i-1]];setFrames(i-1);refreshConfig();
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
        if(!editing||!project.characters.some(c=>Object.values(c.animations).includes(target)))throw Error('The project changed during image import');
        const index=target.frames.length;
        if(frames.length){
            rememberProject(structuredClone(project));target.frames.push(...frames);
            if(target===clip())setFrames(index);
            refreshConfig();
        }
        status(frames.length+' PNG frames imported. Set their anchors before saving.');
    }catch(e){status(e.message);}
};
$('applyStage').onclick=()=>{
    const before=structuredClone(project);
    const old=project.stage;
    project.stage={...old,name:$('stageName').value,width:Number($('stageWidth').value),ground:Number($('stageGround').value),
        spawn:[Number($('spawn1').value),Number($('spawn2').value)]};
    try{validate(project);rememberProject(before);setFighters();refreshConfig();status('Stage updated. Select Play to test it.');}
    catch(e){project.stage=old;status(e.message);}
};
$('save').onclick=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(validate({...project,schemaVersion:1})));status('Project saved in this browser.');}
    catch(e){status(e.message+' · Export JSON to keep a copy.');}
};
$('export').onclick=()=>{
    exportConfig({...project,schemaVersion:1},'hvl-project.json');
};
$('import').onchange=async event=>{
    const file=event.target.files[0];if(!file)return;
    try{
        const imported=JSON.parse(await file.text());
        if(!imported.type||!Object.hasOwn(imported,'data')){
            applyProject(imported,'Project loaded.');return;
        }
        if(imported.schemaVersion!==1)throw Error('Unsupported section version');
        if(imported.type==='project'){
            const carry={assets:imported.data.assets},data=mergePackageAssets(carry,imported);
            if(imported.assets)data.assets=carry.assets;
            applyProject(data,'Project loaded.');return;
        }
        const next=structuredClone(project);
        const data=imported.assets?mergePackageAssets(next,imported):imported.data;
        if(imported.type==='character')next.characters.push(data);
        else if(imported.type==='stage')next.stages=[...(next.stages??[]),data];
        else if(imported.type==='rules')next.rules=data;
        else throw Error('Unknown section type');
        applyProject(next,'Section imported.');
    }
    catch(e){status(e.message);}
};
const configUndo=[],configRedo=[];
function selectedStage(){
    return [project.stage,...(project.stages??[])].find(stage=>stage.id===$('playStage').value)??project.stage;
}
function sectionValue(){
    switch($('configSection').value){
        case 'character':return char();
        case 'stage':return selectedStage();
        case 'rules':return project.rules??{};
        default:return project;
    }
}
function refreshConfig(){
    $('configJson').value=JSON.stringify(sectionValue(),null,2);
    $('undoConfig').disabled=!configUndo.length;
    $('redoConfig').disabled=!configRedo.length;
}
function showProject(next,message){
    project=next;setFighters();setEditor();status(message);
}
function applyProject(next,message){
    validate(next);
    rememberProject(structuredClone(project));
    showProject(next,message);
}
function rememberProject(previous){
    configUndo.push(previous);
    if(configUndo.length>20)configUndo.shift();
    configRedo.length=0;
}
function exportConfig(data,name){
    downloadSessionFile(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),name);
}
$('configSection').onchange=$('reloadConfig').onclick=refreshConfig;
$('resetProperty').onclick=()=>{
    try{
        const parts=$('propertyPath').value.trim().split('.');
        if(parts.some(key=>!key||['__proto__','prototype','constructor'].includes(key)))throw Error('Enter a valid dotted property path.');
        const section=$('configSection').value;
        const base=section==='character'?defaults.characters.find(actor=>actor.id===char().id):
            section==='stage'?(selectedStage().id===defaults.stage.id?defaults.stage:undefined):
            section==='rules'?defaults.rules:defaults;
        const value=JSON.parse($('configJson').value),last=parts.pop();
        const parent=parts.reduce((item,key)=>item&&Object.hasOwn(item,key)?item[key]:null,value);
        const source=parts.reduce((item,key)=>item&&Object.hasOwn(item,key)?item[key]:null,base);
        if(!parent||typeof parent!=='object'||Array.isArray(parent))throw Error('Choose a property on a JSON object.');
        if(source&&Object.hasOwn(source,last))parent[last]=structuredClone(source[last]);
        else delete parent[last];
        $('configJson').value=JSON.stringify(value,null,2);
        status('Property reset in the draft. Validate and apply to test it.');
    }catch(error){status(error.message);}
};
$('applyConfig').onclick=()=>{
    try{
        const value=JSON.parse($('configJson').value),next=structuredClone(project);
        switch($('configSection').value){
            case 'character':next.characters[next.characters.findIndex(c=>c.id===char().id)]=value;break;
            case 'stage':{
                const id=selectedStage().id;
                if(id===next.stage.id)next.stage=value;
                else next.stages[next.stages.findIndex(stage=>stage.id===id)]=value;
                break;
            }
            case 'rules':next.rules=value;break;
            default:applyProject(value,'Project applied.');return;
        }
        applyProject(next,'Configuration applied. Select Play to test it.');
    }catch(error){status(error.message);}
};
$('undoConfig').onclick=()=>{if(configUndo.length){configRedo.push(structuredClone(project));showProject(configUndo.pop(),'Configuration restored.');}};
$('redoConfig').onclick=()=>{if(configRedo.length){configUndo.push(structuredClone(project));showProject(configRedo.pop(),'Configuration reapplied.');}};
$('cloneCharacter').onclick=()=>{
    const next=structuredClone(project),copy=structuredClone(char());
    let suffix=1;
    while(next.characters.some(c=>c.id===copy.id+'-copy-'+suffix))suffix++;
    copy.id+='-copy-'+suffix;copy.name+=' Copy '+suffix;
    next.characters.push(copy);
    applyProject(next,'Fighter duplicated.');$('editFighter').value=copy.id;setEditor();
};
$('exportPackage').onclick=()=>exportConfig({schemaVersion:1,type:$('configSection').value,data:sectionValue()},'hvl-config-section.json');
async function savePortable(type,data){
    try{
        const bundle=await portablePackage(project,type,data,async source=>{
            const response=await fetch(Object.hasOwn(embeddedAssets,source)?embeddedAssets[source]:source);
            if(!response.ok)throw Error('Could not read '+source+' ('+response.status+')');
            return readData(await response.blob());
        });
        exportConfig(bundle,'hvl-'+type+'-portable.json');
        status('Portable '+type+' exported with '+Object.keys(bundle.assets).length+' embedded assets.');
    }catch(error){status(error.message);}
}
$('portableProject').onclick=()=>savePortable('project',{...project,schemaVersion:1});
$('portableCharacter').onclick=()=>savePortable('character',char());
$('artJson').onclick=()=>exportConfig(animationRequirements(project,char()),char().id+'-artwork.json');
$('artText').onclick=()=>{
    const character=char(),report=animationChecklist(character,animationRequirements(project,character));
    downloadSessionFile(new Blob([report],{type:'text/plain'}),character.id+'-artwork.txt');
};
async function assetAuditWithProbe(current){
    const report=auditAssets(current),sources=new Map();
    for(const {source,path} of report.references){
        const resolved=resolveAsset(current,source,embeddedAssets);
        if(resolved&&!sources.has(resolved))sources.set(resolved,{source,path});
    }
    report.failedImages=[];
    for(const [source,reference] of sources){
        if(!/^data:image\//i.test(source)&&!(/\.(?:png|jpe?g|webp|gif)(?:$|[?#])/i.test(source)))continue;
        const image=new Image();image.src=source;
        try{await image.decode();}catch{report.failedImages.push(reference);}
    }
    return report;
}
$('assetAudit').onclick=async()=>{
    status('Checking image references…');
    const report=await assetAuditWithProbe(project);
    exportConfig(report,'hvl-asset-audit.json');
    status('Asset audit exported.');
};
$('qualityReport').onclick=()=>exportConfig(qualityReport(project),'hvl-validation-report.json');
$('renameAsset').onclick=()=>{
    try{applyProject(renameAsset(project,$('assetId').value.trim(),$('assetNewId').value.trim()),'Asset and references renamed.');}
    catch(error){status(error.message);}
};
$('assetFile').onchange=async event=>{
    const file=event.target.files[0],id=$('assetId').value.trim(),original=project;
    event.target.value='';
    if(!file)return;
    try{
        if(file.size>5_000_000||!(/^(image\/(png|jpeg|webp)|audio\/|font\/)/.test(file.type)))
            throw Error('Choose a PNG, JPEG, WebP, audio or font file under 5 MB.');
        const source=await readData(file);
        if(file.type.startsWith('image/')){
            const image=new Image();image.src=source;await image.decode();
            if(image.naturalWidth>4096||image.naturalHeight>4096)throw Error('Image exceeds 4096 pixels per side.');
        }
        if(project!==original)throw Error('The project changed during asset import.');
        const next={...project,assets:{...project.assets,[id]:{source,name:file.name,mediaType:file.type}}};
        applyProject(next,'Asset saved as asset:'+id+'.');
    }catch(error){status(error.message);}
};
$('assetPreview').onclick=()=>{
    const source=resolveAsset(project,'asset:'+$('assetId').value.trim(),embeddedAssets);
    const preview=$('assetPreviewImage');
    if(!source){preview.hidden=true;status('Asset ID could not be resolved.');return;}
    preview.hidden=false;preview.src=source;
};
const revisionKey=storageKey+'-revisions';
const revisions=()=>{
    try{return JSON.parse(localStorage.getItem(revisionKey))??[];}catch{return [];}
};
function refreshRevisions(){
    fill('projectRevision',revisions().map((revision,index)=>[String(index),revision.name]),$('projectRevision').value);
}
$('saveRevision').onclick=()=>{
    try{
        const name=$('revisionName').value.trim(),items=revisions();
        if(!name||items.some(revision=>revision.name===name))throw Error('Use a unique snapshot name.');
        if(items.length>=10)throw Error('Ten-snapshot limit reached. Export the project as a backup.');
        localStorage.setItem(revisionKey,JSON.stringify([...items,{name,project}]));
        refreshRevisions();$('projectRevision').value=String(items.length);status('Snapshot saved.');
    }catch(error){status(error.message);}
};
$('restoreRevision').onclick=()=>{
    try{
        const item=revisions()[$('projectRevision').value];
        if(!item)throw Error('Choose a snapshot.');
        applyProject(item.project,'Snapshot restored. Select Play to start a fresh match.');
    }catch(error){status(error.message);}
};
$('compareRevision').onclick=()=>{
    const item=revisions()[$('projectRevision').value];
    if(!item){status('Choose a snapshot.');return;}
    const changed=[...new Set([...Object.keys(item.project),...Object.keys(project)])]
        .filter(key=>JSON.stringify(item.project[key])!==JSON.stringify(project[key]));
    status(changed.length?'Changed since '+item.name+': '+changed.join(', '):'Project matches '+item.name+'.');
};
$('loadDemo').onclick=()=>applyProject(makeDemo(defaults),'Examples loaded into the working project. Use Undo to restore.');
$('createFighter').onclick=()=>{
    try{
        const next=structuredClone(project),fighter=createFighterTemplate({...next,characters:[defaults.characters[0],...next.characters]},$('archetype').value);
        next.characters.push(fighter);
        applyProject(next,'Template added. Select Play to test the fighter.');
        $('editFighter').value=fighter.id;setEditor();
    }catch(error){status(error.message);}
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
    const show=frame=>drawVisual(ctx,c,null,previewAge,face,x,y,1.5,cache,
        {sample:{frame},facing:face,offset:[0,0],scale:[c.scale,c.scale]});
    if($('onion').checked&&sample.index>0){ctx.globalAlpha=.25;show(animation.frames[sample.index-1]);ctx.globalAlpha=1;}
    show(sample.frame);
    ctx.strokeStyle='#74ffcf';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();
}
let matchSettings, session, recording=false, trace, replay, livePaused;
const commandLog=[];
let attackAttempt,trainingHint;
const teamCallout={text:'',until:0};
const whiffFeedback=()=>$('mode').value==='training'&&$('whiffFeedback').checked;
function teamSpec(id,display){
    return display.fighters.find(actor=>actor.spec.id===id)?.spec||
        matchProject?.characters?.find(character=>character.id===id)||
        project.characters.find(character=>character.id===id);
}
function renderTeamHud(display,presentation=[]){
    const hud=$('teamHud'),teams=display.teams;
    if(!hud||!teams?.[0]?.reserves){if(hud)hud.hidden=true;return;}
    hud.hidden=false;
    for(const event of presentation){
        if(!['tag','replacement','assist','tag-entry'].includes(event.kind))continue;
        const side=event.target??event.side??0, player='P'+(side+1);
        if(event.kind==='assist')teamCallout.text=player+' ASSIST';
        else if(event.kind==='replacement')teamCallout.text=player+' FORCED TAG';
        else if(event.kind==='tag')teamCallout.text=player+' TAG IN';
        else teamCallout.text=player+' READY';
        teamCallout.until=display.tick+30;
    }
    $('teamCallout').textContent=teamCallout.until>=display.tick?teamCallout.text:'';
}
function finishAttackAttempt(){
    const attempt=attackAttempt;
    attackAttempt=null;
    if(!attempt?.sawContact||attempt.connected)return;
    const reason=attempt.protected&&!attempt.eligible?'target protected':attempt.gap>0&&Number.isFinite(attempt.gap)?
        Math.ceil(attempt.gap)+' px short':'missed at this height or angle';
    trainingHint={text:attempt.name+' · '+reason,until:match.state.tick+75};
}
function observePracticeAttack(event){
    if(event.side!==0)return;
    if(event.kind==='action'){
        finishAttackAttempt();
        const move=match.state.fighters[0].spec.moves[event.move];
        if(move&&!move.projectile&&!move.noContact)attackAttempt={id:event.move,name:move.name??event.move,gap:Infinity};
        return;
    }
    if(event.kind!=='contact'||event.source!=='fighter'||event.move!==attackAttempt?.id)return;
    attackAttempt.sawContact=true;
    if(event.outcome==='hit'||event.outcome==='blocked'){attackAttempt.connected=true;trainingHint=null;return;}
    if(!event.eligible){attackAttempt.protected=true;return;}
    attackAttempt.eligible=true;
    for(const h of event.hitboxes)for(const b of event.hurtboxes)
        attackAttempt.gap=Math.min(attackAttempt.gap,Math.max(0,h.x-b.x-b.w,b.x-h.x-h.w));
}
// Training readout over the fight: P1's recent inputs as arrows and buttons,
// and the current (or last) attack's startup, active and recovery frames.
const ARROWS={'':'',L:'←',R:'→',D:'↓','L+D':'↙','R+D':'↘','L+R':'','L+R+D':'↓'};
let lastAttack=null,readoutKey='';
function trainingReadout(actor,move){
    const hud=$('trainingHud'),on=$('game').dataset.mode==='training'&&$('showInputs').checked;
    hud.hidden=!on;if(!on)return;
    if(move)lastAttack={name:move.name,startup:move.startup,active:move.active,recovery:move.recovery,age:actor.age,live:true};
    else if(lastAttack)lastAttack.live=false;
    const log=history[0].slice().reverse().map(entry=>{
        const parts=entry.split('+'),dirs=parts.filter(p=>/^[LRD]$/.test(p)).join('+');
        return [ARROWS[dirs]??'',parts.filter(p=>!/^[LRD]$/.test(p)).map(p=>p.toUpperCase())];
    });
    const key=JSON.stringify([log,lastAttack]);if(key===readoutKey)return;readoutKey=key;
    $('inputLog').replaceChildren(...log.map(([arrow,buttons])=>{
        const li=document.createElement('li'),dir=document.createElement('span');dir.className='dir';dir.textContent=arrow||'·';li.append(dir);
        for(const b of buttons){const s=document.createElement('span');s.className='btn';s.textContent=b;li.append(s);}
        return li;
    }));
    const card=$('frameCard');card.replaceChildren();if(!lastAttack)return;
    const {name,startup,active,recovery,age,live}=lastAttack,total=startup+active+recovery;
    const line=(cls,text)=>{const s=document.createElement('span');s.className=cls;s.textContent=text;return s;};
    const title=document.createElement('b');title.textContent=name;
    card.append(title,'\n',line('startup','Startup  '+startup+'f'),'\n',line('active','Active   '+active+'f'),'\n',
        line('recovery','Recovery '+recovery+'f'),'\n',line(live?'':'last',live?'Frame '+Math.min(age,total)+' / '+total:'Total '+total+'f (last attack)'));
}
const isBotSide=side=>matchSettings.bots?.[side]||side===1&&matchSettings.training.enabled&&matchSettings.training.dummy==='smart-spar';
function rememberDisplayInput(input,side){
    const symbols=[input.left?'L':'',input.right?'R':'',input.down?'D':'',...input.press??[]].filter(Boolean).join('+');
    const entries=history[side];
    if(symbols&&entries.at(-1)!==symbols){entries.push(symbols);if(entries.length>7)entries.shift();}
}
function configureObserver(){
    match.setObserver(trial||tutorial||recording||$('commandDebug').checked||$('mode').value==='practice'||whiffFeedback()||isBotSide(0)||isBotSide(1)?event=>{
        if(event.kind==='effective-input')event.inputs.forEach((input,side)=>{if(isBotSide(side))rememberDisplayInput(input,side);});
        tutorial?.observe({...event,signature:match.state.fighters[0].spec.signature});
        if(trial?.observe(event)&&trial.recipe){
            const current=trial;
            setTimeout(()=>{if(current===trial)reset();},700);
        }
        if(whiffFeedback()&&!tutorial)observePracticeAttack(event);
        observeLesson(event);
        if(recording)trace?.push(event);
        if($('commandDebug').checked&&event.side===0&&['command','buffer','action','cancel'].includes(event.kind)){
            commandLog.push(event.kind+' '+event.action+(event.reason?' · '+event.reason:'')+
                (event.accepted===false?' · rejected':''));
            if(commandLog.length>8)commandLog.shift();
            $('commandLog').textContent=commandLog.join('\n');
        }
    }:null);
}
$('commandDebug').onchange=configureObserver;
$('whiffFeedback').onchange=()=>{attackAttempt=null;trainingHint=null;configureObserver();};
let video, videoBlob, spriteSeen, frameSample;
const diagnosticMessage=message=>$('diagnosticStatus').textContent=message;
function diagnosticControls(){
    $('recordStart').disabled=recording||!!replay||!!video;
    $('recordStop').disabled=$('markBug').disabled=!recording;
    $('sessionExport').disabled=!session;
    $('sessionReplay').disabled=recording||!!replay||!session?.ticks.length;
    $('replayExit').disabled=!replay;
    $('sessionImport').disabled=recording||!!replay;
    $('videoExport').disabled=!videoBlob;
}
function downloadSessionFile(blob,name){
    const href=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=href;link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function reportRuntime(kind,message,details={}){
    if(recording&&session.runtime.length<500)session.runtime.push({
        tick:match.state.tick,kind,message:String(message).slice(0,1000),...details,
    });
}
window.addEventListener('error',event=>reportRuntime('error',event.message||'Resource error',
    {file:event.filename??'',line:event.lineno??0,column:event.colno??0}),true);
window.addEventListener('unhandledrejection',event=>reportRuntime('rejection',event.reason?.message??event.reason));
function startVideo(){
    let stream;
    try{
        stream=$('arena').captureStream(HZ);
        const recorder=new MediaRecorder(stream),chunks=[];
        recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
        recorder.onerror=event=>reportRuntime('video',event.error?.message??'Video capture failed');
        recorder.onstop=()=>{
            stream.getTracks().forEach(track=>track.stop());
            if(chunks.length)videoBlob=new Blob(chunks,{type:recorder.mimeType});
            video=null;diagnosticControls();
        };
        recorder.start(1000);
        video=recorder;
    }catch(error){
        stream?.getTracks().forEach(track=>track.stop());
        reportRuntime('video',error.message);
        diagnosticMessage('Recording gameplay. Video unavailable: '+error.message);
    }
}
function stopRecording(reason=''){
    if(!recording)return;
    flushFrameSample();
    recording=false;
    configureObserver();
    session.endedAt=new Date().toISOString();
    session.stopReason=reason||'Stopped manually';
    if(video?.state==='recording')video.stop();
    diagnosticControls();
    diagnosticMessage([reason,session.ticks.length+' simulation ticks recorded.'].filter(Boolean).join(' '));
}
function leaveReplay(){
    if(!replay)return;
    clearCrowd();
    replay=null;
    if(paused!==livePaused)togglePause();
    clearInput();
    diagnosticControls();
    diagnosticMessage('Returned to the live match.');
}
function flushFrameSample(){
    if(!frameSample?.count)return;
    const {count,ms,maxMs}=frameSample;
    if(session.frameRate.length<18000)session.frameRate.push({
        tick:match.state.tick,frames:count,elapsedMs:ms,fps:count*1000/ms,maxFrameMs:maxMs,
    });
    frameSample={count:0,ms:0,maxMs:0};
}
function recordPresentation(elapsedMs){
    if(elapsedMs>0){
        frameSample.count++;frameSample.ms+=elapsedMs;
        frameSample.maxMs=Math.max(frameSample.maxMs,elapsedMs);
        if(frameSample.ms>=1000)flushFrameSample();
    }
    for(const [side,actor] of match.state.fighters.entries()){
        if(actor.spec.trainingRig)continue;
        const sample=visualPose(actor.spec,actor.reaction?.clip??actor.state,actor.reaction?.age??actor.age,actor.facing).sample,
            image=sample?.frame.image;
        const reason=!image?'missing-animation':cache.status(image)==='ready'?null:
            cache.status(image)==='missing'?'missing-sprite':'loading-sprite';
        if(!reason)continue;
        const key=JSON.stringify([side,actor.state,sample?.index,reason]);
        if(spriteSeen.has(key)||session.sprites.length>=1000)continue;
        spriteSeen.add(key);
        session.sprites.push({tick:match.state.tick,side,fighter:actor.spec.id,
            animation:actor.state,frame:sample?.index??null,reason,placeholder:true});
    }
}
$('recordVideo').disabled=typeof MediaRecorder!=='function'||typeof $('arena').captureStream!=='function';
$('recordStart').onclick=()=>{
    session=startSession(matchProject,matchSettings,match.state);
    session.presentation={speedAtStart:Number($('speed').value),videoRequested:$('recordVideo').checked};
    spriteSeen=new Set();frameSample={count:0,ms:0,maxMs:0};
    recording=true;videoBlob=null;
    configureObserver();
    diagnosticMessage('Recording gameplay.');
    if($('recordVideo').checked)startVideo();
    diagnosticControls();$('recordStart').blur();
};
$('recordStop').onclick=()=>{stopRecording();$('recordStop').blur();};
$('markBug').onclick=()=>{
    if(session.markers.length<1000)session.markers.push({tick:match.state.tick,note:$('bugNote').value.trim()});
    $('bugNote').value='';$('markBug').blur();
    diagnosticMessage('Bug marker added at tick '+match.state.tick+'.');
};
$('sessionExport').onclick=()=>{
    downloadSessionFile(new Blob([JSON.stringify(session)],{type:'application/json'}),'hvl-engine-003-session.json');
    $('sessionExport').blur();
};
$('videoExport').onclick=()=>{
    const extension=videoBlob.type.startsWith('video/mp4')?'mp4':'webm';
    downloadSessionFile(videoBlob,'hvl-engine-003-gameplay.'+extension);
    $('videoExport').blur();
};
$('sessionReplay').onclick=()=>{
    try{
        clearCrowd();
        replay=replaySession(session);
        for(const actor of replay.match.state.fighters)preloadFighter(actor.spec,cache);
        livePaused=paused;
        if(paused)togglePause();
        diagnosticControls();
        diagnosticMessage('Replaying '+session.ticks.length+' simulation ticks.');
    }catch(error){diagnosticMessage(error.message);}
    $('sessionReplay').blur();
};
$('replayExit').onclick=leaveReplay;
$('sessionImport').onchange=async event=>{
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
    try{
        if(file.size>80_000_000)throw Error('Session exceeds 80 MB.');
        const imported=JSON.parse(await file.text());
        replaySession(imported);
        if(recording||replay)return;
        session=imported;videoBlob=null;diagnosticControls();
        diagnosticMessage('Imported '+session.ticks.length+' simulation ticks.');
    }catch(error){diagnosticMessage(error.message);}
};
setFighters();setEditor();refreshRevisions();reset();
let previous=performance.now();
let perfStart=previous,perfFrames=0,perfTicks=0;
function render(now){
    syncLakeMusic();
    lastFrame=performance.now();
    const elapsed=now-previous,dt=Math.min(.12,elapsed/1000);previous=now;
    if(helpMenu.isOpen)helpMenu.poll(navigator.getGamepads?.());
    if(editing)renderPreview(dt);
    // While a menu or result screen covers the fight, the hidden match
    // neither runs nor draws: the menus get the whole frame to themselves.
    else if(!$('game').hidden){
        pauseMenu.poll(navigator.getGamepads?.());
        if(!replay&&!pauseMenu.isOpen)scanControllers();
        const speed=Number($('speed').value);
        // A 60 Hz display's frame times wobble around 16.7 ms; snapping
        // near-whole tick counts stops the clock from alternating 0 and 2
        // steps per frame, which reads as a stutter.
        let seconds=dt*speed;
        const ticks=seconds*HZ,whole=Math.round(ticks);
        if(whole>=1&&Math.abs(ticks-whole)<.06)seconds=whole/HZ;
        const advanced=!paused?clock(seconds):0;
        const display=replay?.match.state??(netplay?.preview&&flow.phase==='fight'?
            netplay.preview(match.state,aheadInputs()):match.state);
        paintRole();
        const presentation=renderEvents.splice(0);
        if(!paused&&!document.hidden&&!$('game').hidden){
            const volume=project.audio?.master??1;
            if(playerOptions.music&&display.stage.id!=='frozen-lake')score(latestAudio,volume,display.fighters[0].spec.id);
            if(playerOptions.voices&&advanced)for(const a of match.state.fighters)
                if(a.state===a.spec.signature&&a.age===1&&!match.state.freeze)say('Strike!',volume,a.spec.id);
        }
        renderTeamHud(display,presentation);
        if(tutorial)tutorialPanel.paint(tutorial,{device:lastDevice,keys:keyBindings(0),pad:padBindings(0),facing:match.state.fighters[0].facing});
        const effects=drawInterpolated(display,paused?1:clock.alpha,()=>
            draw(display,$('debug').checked,replay?(replay.project??session.project):matchProject,presentation,
                trial?trial.label:!replay&&trainingHint?.until>=display.tick?trainingHint.text:'',replay?null:flow?.view(),
                !netplay&&playerOptions.alt&&playerOptions.unlocked));
        const result=presentation.findLast(event=>event.attackLevel);
        if(result)$('guardReadout').textContent=result.attackLevel.toUpperCase()+' · '+
            (result.kind==='block'?'BLOCKED':'HIT')+' · '+(result.holdingBack?result.guardMode+' guard':'No guard');
        if($('performanceToggle').checked){
            perfFrames++;perfTicks+=advanced;
            if(now-perfStart>=500){
                const seconds=(now-perfStart)/1000;
                const boxes=display.fighters.reduce((sum,actor)=>sum+Object.values(allBoxes(actor)).flat().length,0);
                setText('performanceStatus',(perfFrames/seconds).toFixed(1)+' FPS · '+
                    (perfTicks/seconds).toFixed(1)+' scheduled steps/s · '+(elapsed).toFixed(1)+' ms\n'+
                    (2+display.projectiles.length+(display.assists?.length??0))+' entities · '+boxes+' fighter boxes · '+
                    effects+' effects · '+loadTexture.count()+' textures');
                perfStart=now;perfTicks=0;perfFrames=0;
            }
        }else{
            perfStart=now;perfTicks=0;perfFrames=0;setText('performanceStatus','');
        }
        if(recording)recordPresentation(elapsed);
        const a=display.fighters[0],m=a.spec.moves[a.state];
        const botSides=[0,1].filter(isBotSide).map(side=>'P'+(side+1));
        const botStatus=botSides.length===2?'CPU vs CPU':botSides.length?botSides[0]+' CPU':null;
        const teamStatus=display.teams[0].reserves?display.teams.map(team=>
            (1+team.reserves.filter(reserve=>reserve?.life>0).length)+' alive · '+team.tagCooldown+'f tag · '+
            team.assistCooldown+'f assist').join(' / '):null;
        setText('matchStatus',replay?'Replay · Tick '+display.tick:paused?'Paused':display.phase==='finish'?'Round complete · Restart to rematch':(botStatus&&teamStatus?[botStatus,teamStatus].join(' · '):botStatus??teamStatus)??($('mode').value==='practice'?'Combo practice':$('mode').value==='training'?'Training':'Local versus'));
        setText('signatures',display.fighters.flatMap((actor,side)=>{
            const info=signatureReadout(actor,display.tick);
            return info?['P'+(side+1)+' '+info.text]:[];
        }).join(' / '));
        const counters=display.fighters.flatMap((actor,side)=>actor.lastDamage!==undefined&&display.tick<=actor.comboUntil?
            ['P'+(side+1)+' · Hit '+actor.lastDamage+' · Combo '+actor.comboDamage+
                ' ('+actor.combo+' '+(actor.combo===1?'hit':'hits')+')']:[]);
        setText('combo',counters.length?counters.join(' / '):
            a.combo>1&&display.tick<a.comboUntil?a.combo+' hits':'');
        const dummy=display.fighters[1],recovery=targetRecovery(dummy);
        const recoveryText=recovery==='thrown'?'In throw animation':
            recovery==='knockdown'?'Down · '+dummy.stun+'f until getting up':
            recovery==='rise'?'Getting up · '+dummy.stun+'f remaining':
            recovery==='rolling'?'Recovery roll':null;
        setText('targetStatus',!replay&&trainingHint?.until>=display.tick?trainingHint.text:recoveryText?
            'P2 · '+recoveryText+' · protected':
            dummy.reaction?.clip==='reaction-fall'?'P2 · Falling · can be hit':
            'P2 · Can be hit · '+Math.round(Math.abs(dummy.x-a.x))+' px away');
        setText('telemetry',(m?.name??a.state)+' · '+a.age+'f'+(m?'\n'+m.startup+' / '+m.active+' / '+m.recovery+' S/A/R':'')+
            ($('showInputs').checked?'\n'+(isBotSide(0)?'P1 CPU ':'')+'Input '+(history[0].slice(-5).join(' › ')||'—')+
            (isBotSide(1)?'\nP2 CPU Input '+(history[1].slice(-5).join(' › ')||'—'):'')+
            '\nDirections '+(a.history.slice(-6).map(entry=>entry.relative).join(' › ')||'—')+
            '\nPending '+(a.pending.slice(-4).map(entry=>entry.action).join(' › ')||'—'):''));
        trainingReadout(a,m);
    }
    requestAnimationFrame(render);
}
requestAnimationFrame(render);
// A tab that gets no animation frames (hidden, minimised, or behind another
// tab) would freeze an online match for both players. During one, a worker
// timer (which browsers don't pause) steps the fight, without drawing,
// whenever animation frames have stopped for a moment.
let netTimer=null,lastFrame=0;
function keepTickingWhileHidden(){
    if(!netplay){netTimer?.terminate();netTimer=null;return;}
    if(netTimer)return;
    try{netTimer=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'],{type:'text/javascript'})));}catch{return;}
    netTimer.onmessage=()=>{
        if(!netplay){keepTickingWhileHidden();return;}
        const now=performance.now();
        if(now-lastFrame<100)return;
        const dt=Math.min(.12,(now-previous)/1000);previous=now;
        if(!paused&&!$('game').hidden)clock(dt);
    };
}
window.hvl={playReplayFile,get netplay(){return netplay;},get match(){return match;},get flow(){return flow;},get arcade(){return arcade;},get project(){return project;},get session(){return session;}};
