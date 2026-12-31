import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {DEPTH,EYE,PLAINS_ART,PLAZA,REST_ZOOM,SCENES,depthOf,gustAt,horizonOf,planeAt,runeAt,sceneOf,surge} from '../core/plains-scene.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stage=project.stages.find(item=>item.id==='fractured-plains');

test('the Fractured Plains is a stage made from the title painting',()=>{
    assert(sceneOf(stage)===SCENES['fractured-plains']);
    assert.equal(stage.backdrop.image,PLAINS_ART);
    for(const other of project.stages)if(other!==stage)assert.equal(sceneOf(other),null,other.id);
    assert.equal(sceneOf({backdrop:{scene:'toString'}}),null);
    const match=createMatch(project,{ids:['guy','astrid'],stageId:stage.id});
    assert.equal(match.state.stage.id,stage.id);
    // Same width and starting places as every other map, so it plays the same.
    for(const key of ['width','spawn'])assert.deepEqual(stage[key],project.stages[0][key]);
});

test('nearer planes slide and grow more than far ones',()=>{
    const at=near=>planeAt(near,REST_ZOOM,200);
    let last=0;
    for(const near of [.05,.15,.36,1,1.5]){assert(at(near).slide<last,String(near));last=at(near).slide;assert.equal(at(near).scale,1);}
    // The fighters' own line moves exactly as the fighters do.
    for(const zoom of [.8,1.2,1.5])assert(Math.abs(planeAt(1,zoom,200).slide+200*zoom)<1e-9);
    assert(planeAt(.05,.8,0).scale>.97&&planeAt(1,.75,0).scale===.5);
});

test('a jump lifts the camera: the floor sinks further than the horizon',()=>{
    const still=horizonOf(stage.ground,stage.ground,REST_ZOOM),jumping=horizonOf(stage.ground+80,stage.ground,REST_ZOOM);
    assert.equal(still,stage.ground-EYE);
    assert(jumping>still&&jumping-still<40);
    assert(horizonOf(stage.ground,stage.ground,1)>still,'further back, the floor is seen flatter');
});

test('the plaza runs from behind the fighters to the front of the screen',()=>{
    assert(PLAZA[0]<1&&PLAZA[1]>1);
    assert.equal(depthOf(1),0);assert(depthOf(PLAZA[0])>0&&depthOf(PLAZA[1])<0&&depthOf(.5)===DEPTH);
    // The last row of the screen is on it even at rest.
    assert((540-stage.ground)/EYE+1<PLAZA[1]);
    assert(runeAt(0,40)<0&&runeAt(100,0)>20&&Math.abs(runeAt(150,0))<1e-9);
});

test('the wind and the broken planet follow the match clock',()=>{
    for(let tick=0;tick<1200;tick+=7){const pulse=surge(tick);assert(pulse>=0&&pulse<=1);}
    assert.equal(surge(300),surge(300));
    assert(surge(560)>surge(300),'it surges now and then');
    assert(gustAt(500,40,1)>gustAt(500,40)+1,'a heavy blow shakes the banners');
});
