import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LOOK,createLook,gradePixel} from '../core/retro-look.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const spread=p=>Math.max(...p)-Math.min(...p);

test('Retro+ Stable mutes the scenery and keeps the fighters bright',()=>{
    const red=[200,80,60],wall=gradePixel(red),cloth=gradePixel(red,1);
    assert(spread(wall)<spread(red)&&spread(cloth)>spread(wall)+20);
    assert(gradePixel([120,120,120],0,1)[0]<gradePixel([120,120,120])[0]-20,'planted feet deepen the ground');
    const [r,,b]=gradePixel([20,20,20]);assert(b>r,'shadows lean blue');
    // One palette for everything.
    const levels=new Set(Array.from({length:LOOK.steps+1},(_,i)=>Math.round(i*255/LOOK.steps)));
    for(let v=0;v<256;v+=5)for(const body of [0,1])for(const p of gradePixel([v,255-v,(v*7)%256],body))assert(levels.has(p));
});

test('the look finishes the scene before the HUD, at the arena\'s own size',()=>{
    const code=read('core/render.mjs');
    const order=['fx.marks(c,fxView);','look.begin(c,fxView);','fx.shadow(c,a,x,floor,zoom,stage);','fx.post(c,fxView);','look.finish(c);','fx.hud(c,fxView'].map(s=>code.indexOf(s));
    assert(order.every((at,i)=>at>=0&&(!i||at>order[i-1])),order.join());
    // Every fighter is filtered the same way, whatever size their art is.
    assert(!code.includes('smoothSprites'));
});

test('without a page there is nothing to grade and nothing breaks',()=>{
    const look=createLook(null);
    look.begin({},{W:960,H:540,floor:428});look.body(null,{});look.feet(null,1);look.finish({});
    assert.equal(look.ready,false);
});

test('the graphics card gives the same colours as the formula',()=>{
    if(typeof document==='undefined')return;
    const W=64,H=48,make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
    const scene=make(W,H),c=scene.getContext('2d',{willReadFrequently:true}),data=c.createImageData(W,H);
    for(let i=0;i<W*H;i++)data.data.set([(i*37)%256,(i*91+40)%256,(i*13+90)%256,255],i*4);
    c.putImageData(data,0,0);
    const body=make(W,H),b=body.getContext('2d');b.fillStyle='#fff';b.fillRect(10,5,20,20);
    const strip=make(W,8),s=strip.getContext('2d');s.fillStyle='#000';s.fillRect(40,0,10,8);
    const look=createLook();look.begin(c,{W,H,floor:36});
    if(!look.ready)return;
    look.body(body,{x:0,y:0,w:W,h:H});look.feet(strip,1);look.finish(c);
    const out=c.getImageData(0,0,W,H).data;let far=0,feet=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=(y*W+x)*4,inside=x>=10&&x<30&&y>=5&&y<25;
        // Skip the soft ends of the strip.
        const foot=y>=35&&y<40&&x>=45&&x<46;if(!foot&&y>=32&&y<44&&x>=34&&x<56)continue;
        if(foot)feet++;
        const want=gradePixel([...data.data.slice(i,i+3)],inside?1:0,foot?1:0);
        for(let k=0;k<3;k++)if(Math.abs(want[k]-out[i+k])>1)far++;
    }
    assert(feet>0);assert(far<=W*H*3*.004,far+' colours differ');
});
