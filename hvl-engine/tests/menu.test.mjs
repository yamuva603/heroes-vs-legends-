import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {hexLayout,MENU_MODES} from '../menu.mjs';
import {STAGE_PAINTERS} from '../core/stage-painters.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const hidden=['pulseforge','velastrike'];
const roster=project.characters.filter(character=>!hidden.includes(character.id));

test('character select cells fill out a hexagon around the centre emblem',()=>{
    const distance=cell=>Math.max(Math.abs(cell.q),Math.abs(cell.r),Math.abs(cell.q+cell.r));
    const six=hexLayout(6);
    assert.equal(six.length,6);
    assert.ok(six.every(cell=>distance(cell)===1),'the first six cells ring the centre');
    assert.equal(new Set(six.map(cell=>cell.q+','+cell.r)).size,6);
    // Roster plus Random fills ring one exactly; a bigger roster opens a full second ring.
    const cells=hexLayout(roster.length+1).length;
    assert.ok(cells>=roster.length+1&&[6,18,36].includes(cells),'whole rings only: '+cells);
    const grown=hexLayout(7);
    assert.equal(grown.length,18);
    assert.equal(grown.filter(cell=>distance(cell)===2).length,12);
});

test('every selectable fighter has a head portrait and an idle animation',()=>{
    for(const fighter of roster){
        assert.ok(existsSync(new URL('../assets/portraits/'+fighter.id+'.png',import.meta.url)),fighter.id+' portrait');
        assert.ok(fighter.animations?.idle?.frames?.length,fighter.id+' idle');
    }
});

test('the menu offers every mode and six stages: Tokyo Station and the five painted maps',()=>{
    assert.deepEqual(MENU_MODES.map(mode=>mode.id),['arcade','versus','versus-cpu','team','team-cpu','trio','trio-cpu','survival','tournament','boss','challenge','online','training','team-training','replay','tutorial','help','options','studio']);
    const stages=['tokyo-station','night-rooftop','underground-arena','sunset-ruins','frozen-lake','tidal-utopia'];
    assert.match(app,new RegExp(`const PLAYABLE_STAGES=\\[${stages.map(id=>`'${id}'`).join(',')}\\];`));
    assert.deepEqual([project.stage,...(project.stages??[])].map(stage=>stage.id),stages);
    assert.equal(project.defaultTrainingStage,'tokyo-station');
    // The old Skyline Dock and Guy Training Yard are gone and leave saved projects.
    assert.match(app,/const RETIRED_STAGES=\['skyline-dock','guy-dojo'\];/);
    for(const stage of project.stages)assert.ok(STAGE_PAINTERS[stage.backdrop.painter],stage.id+' painter');
    assert.match(html,/<section id="intro" class="menu"/);
    assert.match(app,/import \{createMenu\} from '\.\/menu\.mjs';/);
});

test('team modes draw stacked life bars on the canvas instead of DOM cards',()=>{
    const render=readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8');
    assert.match(render,/drawLifeBar\(c,a,i,trail\[i\]\?\?a\.life,W,state\.tick,cache\);\n\s+if\(teamHud\)drawReserves\(/);
    assert.ok(!html.includes('teamP1LifeFill'),'old team cards are gone');
});

test('controllers drive the menus: d-pad or stick moves, A or Start picks, B or Back returns',()=>{
    const menu=readFileSync(new URL('../menu.mjs',import.meta.url),'utf8');
    assert.match(menu,/navigator\.getGamepads/);
    assert.match(menu,/const PAD_BUTTONS=\{12:'up',13:'down',14:'left',15:'right',0:'ok',9:'ok',1:'back',8:'back'\};/);
    // Keys and pads share one action handler.
    assert.match(menu,/function onKey\(event\)\{[^]*?\n        act\(action\);\n[^]*?\n    function act\(action\)\{/);
    // A held direction repeats on a fixed delay and rate, for keys and pads alike.
    assert.match(menu,/const REPEAT_DELAY=\d+,REPEAT_RATE=\d+,STEPS=/);
    assert.match(menu,/STEPS\.has\(action\)&&now-since>REPEAT_DELAY/);
});

test('Training shows the input log and attack frame data over the fight',()=>{
    assert.match(html,/<div id="trainingHud" class="training-hud" hidden[^>]*><ol id="inputLog"[^>]*><\/ol><div id="frameCard"/);
    assert.match(app,/function trainingReadout\(actor,move\)\{/);
    assert.match(app,/\n        trainingReadout\(a,m\);\n/);
});
