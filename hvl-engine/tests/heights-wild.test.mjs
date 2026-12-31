import test from 'node:test';
import assert from 'node:assert/strict';
import {WILD_HEIGHTS,carAt,carpAt,shuttle,wireAt} from '../core/heights-wild.mjs';
import {ROOF,heightsOf} from '../core/stage-heights.mjs';
import {STAGE_PAINTERS,paintedBackdrop,paintedSize} from '../core/stage-painters.mjs';
import {readFileSync} from 'node:fs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const IDS=['frozen-lake','tidal-utopia','ember-gate'],drawn=typeof document!=='undefined';
const stageOf=id=>project.stages.find(stage=>stage.id===id);
const canvasOf=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
const roofs=new Map();
function roof(id){
    if(!roofs.has(id)){
        const [w,H]=paintedSize(stageOf(id)),h=Math.round(ROOF*H/540),canvas=canvasOf(w,h);
        WILD_HEIGHTS[id].paint(canvas.getContext('2d'),w,h,paintedBackdrop(stageOf(id)).canvas);
        roofs.set(id,{canvas,w,h});
    }
    return roofs.get(id);
}

test('the three open stages have something painted over them',()=>{
    for(const id of IDS){
        assert(stageOf(id),id);assert.equal(heightsOf(stageOf(id)),WILD_HEIGHTS[id]);
        assert.equal(typeof WILD_HEIGHTS[id].paint,'function');assert.equal(typeof WILD_HEIGHTS[id].animate,'function');
        assert(STAGE_PAINTERS[stageOf(id).backdrop.painter]);
    }
});

test('heights fill every pixel and are more than an empty sky',()=>{
    if(!drawn)return;
    for(const id of IDS){
        const {canvas,w,h}=roof(id),d=pixels(canvas);
        for(let i=3;i<d.length;i+=4)if(d[i]!==255)assert.fail(`${id}: see-through at ${(i>>2)%w},${Math.floor((i>>2)/w)}`);
        // The part a super jump shows, across the middle: light and dark both.
        const lights=[];
        for(let y=Math.round(h*.35);y<h*.97;y+=6)for(let x=Math.round(w*.3);x<w*.7;x+=6){const i=(y*w+x)*4;lights.push(d[i]+d[i+1]+d[i+2]);}
        lights.sort((a,b)=>a-b);
        assert(lights[Math.floor(lights.length*.93)]-lights[Math.floor(lights.length*.07)]>120,id+' has bold shapes');
    }
});

test('the seam does not show',()=>{
    if(!drawn)return;
    for(const id of IDS){
        const {canvas,w,h}=roof(id),above=pixels(canvas),below=pixels(paintedBackdrop(stageOf(id)).canvas);
        let gap=0,worst=0;
        for(let x=0;x<w;x+=16){
            // Averages over a small patch, since both sides are dithered.
            const mean=(d,row)=>[0,1,2].map(ch=>{let n=0;for(let y=0;y<2;y++)for(let i=0;i<16;i++)n+=d[((row+y)*w+Math.min(w-1,x+i))*4+ch];return n/32;});
            const a=mean(above,h-2),b=mean(below,0),far=Math.max(...a.map((v,ch)=>Math.abs(v-b[ch])));gap+=far*16/w;worst=Math.max(worst,far);
        }
        assert(gap<9,`${id}: ${gap.toFixed(1)} apart on average`);assert(worst<40,`${id}: ${worst.toFixed(1)} apart at worst`);
    }
});

test('what moves up there follows the match clock alone',()=>{
    for(const tick of [0,777,40000]){assert.deepEqual(carpAt(tick),carpAt(tick));assert.equal(carAt(tick),carAt(tick));}
    // The car stays on its wire, moves smoothly and goes both ways.
    let least=1,most=0;
    for(let tick=0;tick<1600;tick++){const u=carAt(tick);least=Math.min(least,u);most=Math.max(most,u);assert(Math.abs(carAt(tick+1)-u)<.01);}
    assert(least<.01&&most>.99);
    assert(wireAt(.5)[1]>(wireAt(0)[1]+wireAt(1)[1])/2,'the wire sags');
    for(let tick=0;tick<3000;tick+=5){const {at,face}=shuttle(tick,1500);assert(Math.abs(at)<=1&&Math.abs(face)<=1);}
    if(!drawn)return;
    for(const id of IDS){
        const {w,h}=roof(id);
        const shot=tick=>{
            const canvas=canvasOf(960,540),c=canvas.getContext('2d',{willReadFrequently:true}),k=1.3;
            c.globalAlpha=1;c.fillStyle='#123';
            WILD_HEIGHTS[id].animate(c,{W:960,H:540,w,h,k,stage:stageOf(id),state:{tick},at:(x,y)=>[480+(x-w/2)*k,400+y*k*.9]});
            assert.equal(c.globalAlpha,1);assert.equal(c.globalCompositeOperation,'source-over');assert.equal(c.fillStyle,'#112233');
            assert.deepEqual([c.getTransform().a,c.getTransform().e],[1,0]);
            return pixels(canvas);
        };
        const same=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
        const one=shot(300);assert(same(one,shot(300)),id+' is the same for the same tick');assert(!same(one,shot(420)),id+' moves');
    }
});
