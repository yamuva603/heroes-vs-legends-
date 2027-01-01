import test from 'node:test';
import assert from 'node:assert/strict';
import {BRUSH,NIGHT,brush} from '../core/paint-finish.mjs';
function picture(w=120,h=90,paint){
    const data=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(paint(x,y),(y*w+x)*4);
    return {data,width:w,height:h};
}
const light=(p,x,y)=>{const i=(y*p.width+x)*4;return (54*p.data[i]+183*p.data[i+1]+19*p.data[i+2])/256;};
const halves=(x,y)=>x<60?[60,80,110,255]:[170,180,200,255];

test('the same picture always gets the same brushwork',()=>{
    assert.deepEqual(brush(picture(120,90,halves)).data,brush(picture(120,90,halves)).data);
    assert.notDeepEqual(brush(picture(120,90,halves)).data,picture(120,90,halves).data);
});
test('flat paint gets strokes and shapes a dark line on their shadow side',()=>{
    const p=brush(picture(120,90,halves));
    const tones=new Set();for(let x=5;x<50;x++)for(let y=5;y<85;y++)tones.add(Math.round(light(p,x,y)));
    assert(tones.size>4);
    let edge=0,inside=0;for(let y=5;y<85;y++){edge+=light(p,58,y);inside+=light(p,40,y);}
    assert(edge<inside*.95,`${edge} ${inside}`);
});
test('clear paint stays clear and the ground line stays level',()=>{
    const p=brush(picture(120,90,(x,y)=>y<50?[0,0,0,0]:[200,200,200,255]),{floor:50});
    for(let x=0;x<120;x++){assert.equal(p.data[(49*120+x)*4+3],0);assert.equal(p.data[(50*120+x)*4+3],255);}
});
test('night maps keep their light',()=>{
    const night=(x,y)=>[22,18,46,255],mean=p=>{let n=0;for(let y=0;y<90;y++)for(let x=0;x<120;x++)n+=light(p,x,y);return n/120/90;};
    const was=mean(picture(120,90,night)),now=mean(brush(picture(120,90,night),NIGHT));
    assert(now>was*.85&&now<was*1.25,`${was} ${now}`);assert(NIGHT.warp<BRUSH.warp);
});
test('where another picture carries on, the two meet in plain paint',()=>{
    const flat=()=>picture(120,90,()=>[90,110,150,255]);
    for(const [seam,row,far] of [['top',0,80],['bottom',89,10]]){
        const p=brush(flat(),{seam});let worst=0,strokes=0;
        for(let x=0;x<120;x++){worst=Math.max(worst,Math.abs(light(p,x,row)-light(flat(),x,row)));strokes=Math.max(strokes,Math.abs(light(p,x,far)-light(flat(),x,far)));}
        assert(worst<1.5,seam);assert(strokes>4,seam);
    }
});
