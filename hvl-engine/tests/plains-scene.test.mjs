import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {DEPTH,EYE,PLAINS_ART,PLAZA,REST_ZOOM,SCENES,depthOf,gustAt,horizonOf,planeAt,preparePlains,runeAt,sceneOf,sealAt,surge} from '../core/plains-scene.mjs';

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

test('a high jump slides the whole view down in one piece',()=>{
    const still=horizonOf(stage.ground,stage.ground,REST_ZOOM),jumping=horizonOf(stage.ground+80,stage.ground,REST_ZOOM);
    assert.equal(still,stage.ground-EYE);
    assert.equal(jumping-still,80);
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

test('a super jump finds torn land and the broken seal over the plains',async()=>{
    assert.deepEqual(sealAt(900),sealAt(900));
    assert(sealAt(901).outer>sealAt(900).outer&&sealAt(901).inner<sealAt(900).inner,'the two rings turn against each other');
    if(typeof document==='undefined')return;
    const image=new Image();image.src=new URL('../'+PLAINS_ART,import.meta.url).href;await image.decode();
    let steps=0;while(preparePlains(image))assert(++steps<60,'the painting work ends');
    const scene=SCENES['fractured-plains'],W=960,H=540;
    const shot=(floor,tick=300,pan=0)=>{
        const canvas=Object.assign(document.createElement('canvas'),{width:W,height:H}),c=canvas.getContext('2d',{willReadFrequently:true});
        const view={W,H,stage,floor,zoom:1.34,camera:stage.width/2+pan,state:{tick,fighters:[],events:[]},cache:()=>image};
        scene.back(c,view);scene.front(c,view);
        assert.equal(c.globalAlpha,1);assert.equal(c.globalCompositeOperation,'source-over');
        return c.getImageData(0,0,W,H).data;
    };
    for(const floor of [440,700,1000,1080])for(const pan of [-400,0,400]){
        const d=shot(floor,300,pan),lights=[];
        for(let i=3;i<d.length;i+=4)if(d[i]!==255)assert.fail(`a hole at floor ${floor}, row ${Math.floor((i>>2)/W)}`);
        for(let y=110;y<440;y+=5)for(let x=0;x<W;x+=5){const i=(y*W+x)*4;lights.push(d[i]+d[i+1]+d[i+2]);}
        lights.sort((a,b)=>a-b);
        assert(lights[Math.floor(lights.length*.96)]-lights[Math.floor(lights.length*.1)]>150,`something to see at floor ${floor}, ${pan}`);
    }
    assert.deepEqual(shot(900,300),shot(900,300));
    const a=shot(900,300),b=shot(900,360);assert(a.some((v,i)=>v!==b[i]),'it moves');
});
