import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stageAhead} from '../core/stage-ready.mjs';
import {paintAhead,paintedBackdrop} from '../core/stage-painters.mjs';
import {heightsOf,roofAhead} from '../core/stage-heights.mjs';
import {crowdAhead,samePicture} from '../core/audience-looks.mjs';
import {brush,brushSteps} from '../core/paint-finish.mjs';
import {createMatch} from '../core/live-engine.mjs';
import {renderGame} from '../core/live-render.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));
const stages=[project.stage,...project.stages].filter(Boolean);
const none=()=>null;

test('a map is painted a few rows at a time and then stays finished',()=>{
    if(typeof document==='undefined')return;
    // A copy under its own name, so no other test has painted it already.
    const stage={...stages.find(s=>s.id==='tidal-utopia'),id:'tidal-utopia-ahead'};
    let steps=0;while(paintAhead(stage)){steps++;assert(steps<2000);}
    assert(steps>20,`${steps} steps`);
    assert.equal(paintAhead(stage),false);
    const art=paintedBackdrop(stage);
    assert(art.canvas.width>=stage.width);
    assert.equal(paintedBackdrop(stage),art);
});

test('getting a map ready ends, with its heights done as well',()=>{
    if(typeof document==='undefined')return;
    const stage=stages.find(s=>s.id==='tidal-utopia');
    let steps=0;while(stageAhead(stage,none)){steps++;assert(steps<3000);}
    assert.equal(roofAhead(stage,paintedBackdrop(stage).canvas),false);
    // Nothing to do, and nothing breaks, without a map or its pictures.
    assert.equal(stageAhead(undefined,none),false);
    assert.equal(stageAhead({id:'plain',width:900},none),false);
    assert.equal(crowdAhead(stage,null),false);
    assert.equal(samePicture(null),null);
});

test('every map with heights can paint them in steps',()=>{
    for(const stage of stages){
        const entry=heightsOf(stage);if(!entry)continue;
        assert.equal(typeof entry.steps,'function',stage.id);assert.equal(typeof entry.paint,'function',stage.id);
    }
});

test('brushing a picture in steps gives the same paint as doing it at once',()=>{
    const picture=()=>{
        const width=96,height=90,data=new Uint8ClampedArray(width*height*4);
        for(let i=0;i<data.length;i++)data[i]=i%4===3?255:(i*37+(i>>5)*11)%256;
        return {width,height,data};
    };
    const a=picture(),b=picture();
    brush(a,{});let steps=0;for(const _ of brushSteps(b,{}))steps++;
    assert(steps>2);assert.deepEqual([...a.data],[...b.data]);
});

test('stage select draws with the fight\'s own renderer, without the life bars',()=>{
    const code=readFileSync(new URL('../showpiece.mjs',import.meta.url),'utf8');
    assert(code.includes('renderGame(canvas,image,{hud:false})'));
    const page=readFileSync(new URL('../index.html',import.meta.url),'utf8');
    const {scopes}=JSON.parse(page.match(/id="game-modules">([\s\S]*?)<\/script>/)[1]);
    assert.deepEqual(scopes['./showpiece.mjs'],scopes['./app.mjs']);
    if(typeof document==='undefined')return;
    const make=()=>Object.assign(document.createElement('canvas'),{width:960,height:540}),look=hud=>{
        const canvas=make(),{state}=createMatch(project,{ids:['guy','overload'],stageId:'tidal-utopia'});
        renderGame(canvas,none,{hud})(state,false,project,[]);
        return canvas.getContext('2d').getImageData(480,30,1,1).data.join();
    };
    assert.notEqual(look(true),look(false));
});
