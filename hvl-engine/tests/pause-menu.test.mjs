import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMoveList,controlsList,controlsTable,gamepadList,inputNotation,stepNotation,routeNotation,
    directionSymbol,keyName,SECTION_ORDER} from '../pause.mjs';
import {comboRecipes} from '../combo-recipes.mjs';
import {withMediumNormals} from '../core/medium-normals.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const hidden=['pulseforge','velastrike'];
const roster=project.characters.filter(character=>!hidden.includes(character.id));
const p1Keys={KeyA:'left',KeyD:'right',KeyS:'down',KeyW:'jump',KeyU:'lp',KeyI:'mp',KeyO:'arcade-heavy',
    KeyH:'lk',KeyJ:'mk',KeyK:'hk',KeyY:'special',KeyG:'throw',KeyB:'signature',ShiftLeft:'dash',KeyP:'tag',KeyL:'assist'};
const p2Keys={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'jump',Numpad4:'lp',Numpad5:'mp',Numpad6:'hp',
    Numpad1:'lk',Numpad2:'mk',Numpad3:'hk',NumpadAdd:'special',NumpadDecimal:'signature'};

test('input notation reads motions, directions and buttons',()=>{
    assert.equal(inputNotation({direction:'6',motion:['2','3'],buttons:['lp']}),'↓↘→ + LP');
    assert.equal(inputNotation({direction:'4',motion:['2','1'],buttons:['hp']}),'↓↙← + HP');
    assert.equal(inputNotation({direction:'4',buttons:['special']}),'← + SP');
    assert.equal(inputNotation({direction:'6',motion:['6','5','6'],buttons:[],trigger:'direction'}),'→→');
    assert.equal(inputNotation({direction:'8',motion:['2'],buttons:['jump']}),'↓↑');
    assert.equal(inputNotation({buttons:['signature']}),'SIG');
    assert.equal(inputNotation({direction:'5',buttons:['arcade-heavy']}),'HP');
    assert.equal(directionSymbol(['1','2','3']),'↓');
    assert.equal(directionSymbol(['3','6','9']),'→');
    assert.equal(directionSymbol(['1','4','7']),'←');
    assert.equal(keyName('KeyU'),'U');assert.equal(keyName('Numpad4'),'Num 4');assert.equal(keyName('ShiftLeft'),'Left Shift');
});

test('every playable fighter move list covers all its commands, specials and signature',()=>{
    for(const fighter of roster){
        const list=buildMoveList(fighter,{recipes:comboRecipes,bindings:p1Keys});
        const entries=list.sections.flatMap(section=>section.entries);
        assert.ok(list.sections.every(section=>SECTION_ORDER.includes(section.title)),fighter.id+' section names');
        for(const command of fighter.commands??[]){
            const id=command.move??command.action;
            assert.ok(entries.some(entry=>entry.id===id),fighter.id+' lists '+id);
        }
        if(fighter.signature){
            const signature=list.sections.find(section=>section.title==='Signature');
            assert.ok(signature?.entries.some(entry=>entry.id===fighter.signature),fighter.id+' signature');
            assert.ok(signature.entries.every(entry=>entry.name===fighter.moves[fighter.signature].name));
        }
        if(fighter.moves.special){
            const specials=list.sections.find(section=>section.title==='Specials');
            assert.ok(specials.entries.some(entry=>entry.id==='special'&&entry.input.startsWith('↓↘→ + ')),fighter.id+' neutral special');
        }
        for(const id of Object.keys(fighter.moves).filter(id=>fighter.moves[id].projectile))
            assert.ok(entries.some(entry=>entry.id===id),fighter.id+' lists projectile '+id);
        for(const entry of entries){
            assert.ok(entry.name&&!/undefined/.test(entry.name+entry.input),fighter.id+' readable '+entry.id);
            assert.ok(entry.input&&!/\d/.test(entry.input),fighter.id+' arrow notation for '+entry.id+': '+entry.input);
        }
        // Every special and signature is listed with a motion or direction, except dedicated airborne specials.
        for(const section of list.sections.filter(section=>['Specials','Signature'].includes(section.title)))
            for(const entry of section.entries)if(entry.where!=='Air'||entry.input!=='SP')assert.match(entry.input,/^[↓↙←↘→↖↑↗]/,fighter.id+' input for '+entry.id+': '+entry.input);
        // No row is listed twice in a section.
        for(const section of list.sections){
            const keys=section.entries.map(entry=>entry.name+'|'+entry.input+'|'+entry.where);
            assert.equal(new Set(keys).size,keys.length,fighter.id+' '+section.title+' duplicates');
        }
    }
});

test('move lists are generated from data, so a new command appears without code changes',()=>{
    const fighter=structuredClone(roster.find(character=>character.id==='guy')??roster[0]);
    fighter.moves['test-rising-storm']={name:'Test Rising Storm',startup:5,active:3,recovery:12};
    fighter.commands.push({buttons:['hk'],direction:'6',motion:['6','2','3'],action:'test-rising-storm'});
    const entry=buildMoveList(fighter).sections.find(section=>section.title==='Specials')
        .entries.find(item=>item.id==='test-rising-storm');
    assert.equal(entry?.input,'→↓↘→ + HK');
    assert.equal(entry.name,'Test Rising Storm');
});

test('combo routes come from combo-recipes in readable notation',()=>{
    for(const fighter of roster){
        const routes=buildMoveList(fighter,{recipes:comboRecipes}).routes;
        const expected=comboRecipes.filter(route=>route.fighter===fighter.id);
        assert.equal(routes.length,expected.length,fighter.id+' route count');
        routes.forEach((route,i)=>{
            assert.equal(route.name,expected[i].name);
            assert.equal(route.input.split(' › ').length,expected[i].steps.length);
            assert.ok(!/\d|undefined/.test(route.input),fighter.id+' '+route.name+': '+route.input);
        });
    }
    assert.equal(stepNotation({button:'lp',keys:'236+LP',motion:'236'}),'↓↘→ + LP');
    assert.equal(stepNotation({button:'arcade-heavy',keys:'Air Down+HP',down:true}),'Air ↓ + HP');
    assert.equal(stepNotation({button:'jump',keys:'W',jump:true}),'↑');
    assert.equal(routeNotation({steps:[{button:'lp',keys:'LP'},{button:'hk',keys:'Toward+HK',direction:'toward'}]}),'LP › → + HK');
});

test('keys column shows the bound keys; O sends HP for fighters without the arcade heavy button',()=>{
    const reactor=roster.find(character=>!character.commands?.some(command=>command.buttons?.includes('arcade-heavy')));
    const hp=buildMoveList(reactor,{bindings:p1Keys}).sections.find(section=>section.title==='Normals').entries.find(entry=>entry.id==='hp');
    assert.equal(hp.keys,'O');
    const lp=buildMoveList(reactor,{bindings:p1Keys}).sections.find(section=>section.title==='Normals').entries.find(entry=>entry.id==='lp');
    assert.equal(lp.keys,'U');
    // The fight's roster (withMediumNormals) gives every fighter medium punch and kick.
    const sixButton=withMediumNormals(project).characters.find(character=>character.id===reactor.id);
    const normals=buildMoveList(sixButton,{bindings:p1Keys}).sections.find(section=>section.title==='Normals').entries;
    for(const [id,keys] of [['mp','I'],['mk','J'],['lk','H'],['hk','K'],['crouch-mp','S + I'],['crouch-mk','S + J']])
        assert.equal(normals.find(entry=>entry.id===id)?.keys,keys,id);
});

test('controls list reads both sides\' key bindings and the gamepad map',()=>{
    const p1=controlsList(p1Keys);
    assert.deepEqual(p1.find(row=>row.action==='lp').keys,['U']);
    assert.deepEqual(p1.slice(4,10).map(row=>row.action),['lp','mp','arcade-heavy','lk','mk','hk']);
    assert.equal(p1[0].action,'left');
    assert.ok(p1.find(row=>row.action==='dash').keys.includes('Left Shift'));
    const table=controlsTable(p1Keys,p2Keys);
    const signature=table.find(row=>row.action==='signature');
    assert.deepEqual([signature.p1,signature.p2],[['B'],['Num .']]);
    assert.deepEqual(table.find(row=>row.action==='throw').p2,[]);
    // P1's arcade heavy key and P2's HP are one "Heavy punch" row, not two.
    const heavy=table.filter(row=>row.label==='Heavy punch (HP)');
    assert.equal(heavy.length,1);
    assert.deepEqual([heavy[0].p1,heavy[0].p2],[['O'],['Num 6']]);
    const pad=gamepadList({2:'lp',3:'mp',5:'hp',0:'lk',1:'mk',7:'hk',4:'special',6:'throw',8:'signature',10:'dash'});
    assert.deepEqual(pad.find(row=>row.action==='lp').keys,['X']);
    assert.ok(pad.some(row=>row.action==='pause'&&row.keys[0].includes('Start')));
});

test('the fight view and pause menu are wired into the page',()=>{
    assert.match(html,/id="game" class="workspace fight-view"/);
    assert.match(app,/createPauseMenu\(/);
    assert.match(app,/bindings:\[keyBindings\(0\),keyBindings\(1\)\]/);
    assert.match(app,/onQuit:showMenu/);
    assert.match(app,/recipes:comboRecipes/);
    // P and L are the partner buttons in every mode; they never start a move.
    assert.match(app,/KeyP:'tag'/);assert.match(app,/KeyL:'assist'/);
    // Six buttons: punches U I O, kicks H J K.
    assert.match(app,/KeyU:'lp',KeyI:'mp',KeyO:'arcade-heavy',\s*KeyH:'lk',KeyJ:'mk',KeyK:'hk',KeyY:'special',KeyG:'throw'/);
    // Esc opens the menu, never a fight button such as P.
    assert.ok(!/KeyP[^\n]*pauseMenu/.test(app));
});

test('keys column spells out the whole input, directions included, and combo routes carry keys',()=>{
    const b=roster.find(character=>character.id==='arcane-katana-mage');
    const list=buildMoveList(b,{recipes:comboRecipes,bindings:p1Keys});
    const entry=id=>list.sections.flatMap(section=>section.entries).find(item=>item.id===id);
    assert.equal(entry('special').keys,'S, S+D, D + U');
    assert.equal(entry('violet-flurry').keys,'S, S+A, A + U');
    assert.equal(entry('dash').keys,'D, D');
    assert.equal(entry('super-jump').keys,'S, W');
    assert.equal(list.sections.find(section=>section.title==='Throws').entries[0].id,'throw');
    for(const route of list.routes)assert.equal(route.keys.split(' › ').length,route.input.split(' › ').length,route.name);
    // A move on two heavy buttons lists both keys as alternatives.
    const guy=roster.find(character=>character.id==='guy');
    for(const item of buildMoveList(guy,{bindings:p1Keys}).sections.flatMap(section=>section.entries))
        assert.ok(!/ \+ .* \+ /.test(item.keys),'guy '+item.name+': '+item.keys);
});

test('Overload displays the actual Redline Finish meter budget',()=>{
    const fighter=roster.find(c=>c.id==='overload');
    const list=buildMoveList(fighter,{recipes:comboRecipes,bindings:p1Keys});
    const finish=list.routes.find(route=>route.name==='Redline Finish');
    assert.equal(finish.meter,50);
    assert.equal(list.routes.find(route=>route.name==='Ash Trail').meter,0);
});

test('move list inputs become icons with the familiar motion name',async()=>{
    const {inputTokens,motionName,SECTION_NAMES}=await import('../pause.mjs');
    assert.deepEqual(inputTokens('↓↘→ + LP').map(token=>token.type),['direction','direction','direction','plus','button']);
    assert.equal(inputTokens('↓↘→ + LP').at(-1).style,'punch light');
    assert.equal(inputTokens('← + HK').at(-1).style,'kick heavy');
    assert.equal(inputTokens('THROW')[0].style,'other');
    assert.deepEqual(inputTokens('↓↘→ + any punch or kick').at(-1),{type:'text',value:'any punch or kick'});
    assert.deepEqual(inputTokens('↙/↘ + SP').map(token=>token.type),['direction','or','direction','plus','button']);
    assert.equal(motionName('↓↘→ + LP'),'Quarter-circle forward');
    assert.equal(motionName('→↓↘ + HP'),'Dragon punch motion');
    assert.equal(motionName('LP'),'');
    assert.equal(SECTION_NAMES.Specials,'Special Moves');
});
