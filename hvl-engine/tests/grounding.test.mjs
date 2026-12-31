import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GROUNDS,STAND_IN,createMarks,groundOf,localLight,shadowFall} from '../core/grounding.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stages=[project.stage,...project.stages];

test('every map has its own ground, and its lights are on the map',()=>{
    for(const stage of stages){
        const ground=GROUNDS[stage.id];
        assert(ground,stage.id);
        assert.match(ground.dust,/^#[0-9a-f]{6}$/);
        for(const [x,color,reach,strength,flicker] of ground.lights){
            assert(x>=0&&x<=stage.width,stage.id+' light at '+x);
            assert.match(color,/^#[0-9a-f]{6}$/);
            assert(reach>0&&strength>0&&strength<=.5&&flicker>=0&&flicker<=1);
        }
    }
    assert.deepEqual(groundOf({id:'my-own-map'}).lights,[]);
});

test('fighters stand in the floor with room in front of them',()=>{
    for(const stage of stages)assert(STAND_IN>=20&&STAND_IN<(540-stage.ground)*.5,stage.id);
    const render=readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8');
    assert(render.includes('const horizon=stage.backdrop?floor-STAND_IN*zoom:floor;'));
    assert(render.includes('const floorLine=Math.round(horizon);'));
    assert(render.indexOf('fx.marks(c,fxView);')<render.indexOf('fx.shadow(c,a,x,floor,zoom,stage);'),'marks lie under the fighters');
});

test('the burning lodge lights the side facing it and fades with distance',()=>{
    const lake=stages.find(stage=>stage.id==='frozen-lake'),[fire]=GROUNDS['frozen-lake'].lights;
    const left=localLight(lake,fire[0]-120,0),right=localLight(lake,fire[0]+120,0);
    assert(left.side>0&&right.side<0);
    assert(localLight(lake,fire[0]+250,0).alpha<right.alpha);
    assert.equal(localLight(lake,fire[0]+fire[2]+1,0),null);
    // Shadows fall away from the moon, and from the fire.
    const moon={keySide:1};
    assert(shadowFall(moon).lean<0);
    assert(shadowFall(moon,right).lean>shadowFall(moon).lean);
});

test('landings mark the ground without piling up',()=>{
    const marks=createMarks();
    marks.add(null,100,30,1);assert.equal(marks.list.length,0);
    marks.add('crack',100,30,1);marks.add('crack',110,30,9);
    assert.equal(marks.list.length,1,'a second landing on the spot widens the crack');
    assert(marks.list[0].size>30);
    for(let i=0;i<60;i++)marks.add('crack',i*50,30,i);
    assert(marks.list.length<=16);
    marks.clear();assert.equal(marks.list.length,0);
    assert.equal(groundOf({id:'tokyo-station'}).mark,null,'the station floor stays clean');
});
