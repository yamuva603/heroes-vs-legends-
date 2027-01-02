import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LOOK,PIXEL,createLook,gradePixel} from '../core/retro-look.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('scenery keeps its tones, fighters get a few flat ones in stronger colour, and all land on one palette',()=>{
    const light=([r,g,b])=>(54*r+183*g+19*b)/256,span=([r,g,b])=>Math.max(r,g,b)-Math.min(r,g,b);
    // Along an even ramp of skin, a fighter's shading stands still for a stretch
    // and then steps; scenery keeps climbing the whole way.
    const climbs=body=>{
        const ramp=Array.from({length:120},(_,i)=>light(gradePixel([90+i,55+i*.65,38+i*.5],body)));
        return ramp.slice(16).map((v,i)=>v-ramp[i]);
    };
    const figure=climbs(1),scenery=climbs(0);
    assert(Math.min(...figure)<1&&Math.min(...scenery)>4,'flat tones on a fighter only');
    assert(Math.max(...figure)>Math.max(...scenery)*1.5,'a clear step between them');
    for(const p of [[200,90,60],[60,90,190],[150,60,140]])assert(span(gradePixel(p,1))>span(gradePixel(p,0)),p.join());
    // Brighter paint never comes out darker.
    let last=0;for(let v=0;v<256;v+=3){const now=light(gradePixel([v,v,v],1));assert(now>=last-1);last=now;}
    assert(gradePixel([120,120,120],0,1)[0]<gradePixel([120,120,120])[0]-20,'planted feet deepen the ground');
    const [r,,b]=gradePixel([20,20,20]);assert(b>r,'shadows lean blue');
    const levels=new Set(Array.from({length:LOOK.steps+1},(_,i)=>Math.round(i*255/LOOK.steps)));
    for(let v=0;v<256;v+=5)for(const body of [0,1])for(const p of gradePixel([v,255-v,(v*7)%256],body))assert(levels.has(p));
});

test('fighters, floor and camera move in whole blocks of the picture',()=>{
    const code=read('core/render.mjs');
    for(const part of ['const floor=onGrid(','?onGrid(origin):origin','const x=onGrid(screenX(a.x)),y=onGrid(screenY(a.y));'])assert(code.includes(part),part);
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

test('without WebGL the shared stage light goes on after the fighters',()=>{
    const draws=[],stops=[];
    const doc={createElement:()=>({getContext:type=>type==='2d'?{}:null,addEventListener(){}})};
    const c={save(){},restore(){},setTransform(){},
        createLinearGradient:()=>({addColorStop:(at,color)=>stops.push(color)}),
        fillRect(...bounds){draws.push([this.globalCompositeOperation,...bounds]);}};
    const look=createLook(doc);
    const ambience={key:'#ffcbaa',shadow:'#121533',bounce:'#ffffff'};
    look.begin(c,{W:960,H:540,floor:428,stage:{ambience}});
    assert.deepEqual(draws,[]);
    look.finish(c);
    assert.deepEqual(stops,[ambience.key,ambience.shadow,ambience.bounce]);
    assert.deepEqual(draws,[['soft-light',0,0,960,540]]);
});

test('the graphics card gives the same colours as the formula, in even blocks with a line round the fighter',()=>{
    if(typeof document==='undefined')return;
    const W=96,H=64,make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
    const scene=make(W,H),c=scene.getContext('2d',{willReadFrequently:true});
    const wall=[70,90,140],coat=[190,80,60];
    c.fillStyle=`rgb(${wall})`;c.fillRect(0,0,W,H);c.fillStyle=`rgb(${coat})`;c.fillRect(20,10,24,30);
    const body=make(W,H),b=body.getContext('2d');b.fillStyle='#fff';b.fillRect(20,10,24,30);
    const strip=make(W,8),s=strip.getContext('2d');s.fillStyle='#000';s.fillRect(64,0,16,8);
    const look=createLook();look.begin(c,{W,H,floor:48});
    if(!look.ready)return;
    look.body(body,{x:0,y:0,w:W,h:H});look.feet(strip,1);look.finish(c);
    const out=c.getImageData(0,0,W,H).data,at=(x,y)=>[...out.slice((y*W+x)*4,(y*W+x)*4+3)];
    const close=(p,q,what)=>assert(p.every((v,i)=>Math.abs(v-q[i])<=9),`${what}: ${p} for ${q}`);
    close(at(32,24),gradePixel(coat,1),'fighter');close(at(6,6),gradePixel(wall),'wall');
    close(at(72,51),gradePixel(wall,0,1),'under the feet');
    for(const [x,y] of [[18,24],[45,24],[32,8],[32,41]])assert(Math.max(...at(x,y))<80,`line at ${x},${y}: ${at(x,y)}`);
    for(let y=0;y<H;y+=PIXEL)for(let x=0;x<W;x+=PIXEL)assert.deepEqual(at(x,y),at(x+1,y+1));
    // The right way up.
    close(at(32,60),gradePixel(wall),'bottom');
});
