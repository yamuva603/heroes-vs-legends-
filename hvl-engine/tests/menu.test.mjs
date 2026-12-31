import {crackLevel} from '../core/stone.mjs';
import {sceneOf} from '../core/plains-scene.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {hexLayout,MENU_MODES} from '../menu.mjs';
import {HUD_FONT,UI} from '../core/hud-style.mjs';
import {STAGE_PAINTERS} from '../core/stage-painters.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const hidden=['pulseforge','velastrike'];
const roster=project.characters.filter(character=>!hidden.includes(character.id));

test('character select has one hexagon per fighter plus Random, and none left empty',()=>{
    const rows=cells=>[...new Set(cells.map(cell=>cell.y))].sort((a,b)=>a-b).map(y=>cells.filter(cell=>cell.y===y).length);
    for(let count=5;count<=24;count++){
        const cells=hexLayout(count);
        assert.equal(cells.length,count,'no spare cells for '+count);
        assert.equal(new Set(cells.map(cell=>cell.x+','+cell.y)).size,count,'no two share a spot');
        const [top,middle,bottom]=rows(cells);
        assert.equal(top,bottom,'the outer rows match');
        assert.equal(Math.abs(middle-top)%2,1,'neighbouring rows interlock');
        // Random takes the first cell, which is the one nearest the centre.
        assert.ok(cells.every(cell=>Math.hypot(cell.x,cell.y)>=Math.hypot(cells[0].x,cells[0].y)));
    }
    assert.deepEqual(rows(hexLayout(7)),[2,3,2]);
    assert.deepEqual(rows(hexLayout(9)),[2,5,2]);
});

test('the menus, the fight HUD and the stylesheet share one palette, one font and flat shapes',()=>{
    const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
    for(const [name,colour] of Object.entries(UI))assert.ok(css.includes('--'+name+':'+colour),name+' is the same in both');
    for(const file of ['plains-pixel.ttf','plains-pixel-bold.ttf']){
        assert.ok(css.includes('url(assets/fonts/'+file+')'));
        assert.ok(existsSync(new URL('../assets/fonts/'+file,import.meta.url)),file);
    }
    assert.ok(HUD_FONT.startsWith('"Plains Pixel"'));
    assert.ok(!/Arial|Segoe|Consolas|Impact|ui-monospace/.test(css),'no other lettering');
    assert.ok(!/drop-shadow|backdrop-filter/.test(css),'no glow or frosted glass');
    // Every colour is one of the named ones, solid or let through a little.
    const named=new Set(Object.values(UI));
    for(const [colour] of css.matchAll(/#[0-9a-f]{3,8}\b/gi))assert.ok(named.has(colour.slice(0,7).toLowerCase()),colour);
});

test('every selectable fighter has a head portrait and an idle animation',()=>{
    for(const fighter of roster){
        assert.ok(existsSync(new URL('../assets/portraits/'+fighter.id+'.png',import.meta.url)),fighter.id+' portrait');
        assert.ok(fighter.animations?.idle?.frames?.length,fighter.id+' idle');
    }
});

test('the menu offers every mode and eight stages: Tokyo Station, the six painted maps and the Fractured Plains',()=>{
    assert.deepEqual(MENU_MODES.map(mode=>mode.id),['arcade','versus','versus-cpu','team','team-cpu','trio','trio-cpu','survival','tournament','boss','challenge','online','training','team-training','replay','tutorial','help','options','studio']);
    const stages=['tokyo-station','night-rooftop','underground-arena','sunset-ruins','frozen-lake','tidal-utopia','fractured-plains','ember-gate'];
    assert.match(app,new RegExp(`const PLAYABLE_STAGES=\\[${stages.map(id=>`'${id}'`).join(',')}\\];`));
    assert.deepEqual([project.stage,...(project.stages??[])].map(stage=>stage.id),stages);
    assert.equal(project.defaultTrainingStage,'tokyo-station');
    // The old Skyline Dock and Guy Training Yard are gone and leave saved projects.
    assert.match(app,/const RETIRED_STAGES=\['skyline-dock','guy-dojo'\];/);
    for(const stage of project.stages)assert.ok(STAGE_PAINTERS[stage.backdrop.painter]??sceneOf(stage),stage.id+' painter');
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

test('life bar stone cracks in steps as life falls and mends when it is refilled',()=>{
    assert.deepEqual([1,.76,.75,.51,.5,.3,.29,0].map(crackLevel),[0,0,1,1,2,2,3,3]);
    // The last step is the same moment the bar itself turns red.
    assert.match(readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8'),/const danger=ratio<\.3,/);
});
