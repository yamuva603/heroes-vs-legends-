import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare,sheet} from './art.mjs';
import {read} from '../native-art/read.mjs';

test('all 24 poses stay within their cells, on the registered baseline where grounded',()=>{
    const {frames,bytes}=sheet(),{b,w}=read(bytes);
    assert.equal(frames.length,24);
    for(const [n,frame] of frames.entries()){
        const [x,y,width,height]=frame.crop;
        let top=height,bottom=-1,right=-1;
        for(let j=0;j<height;j++)for(let i=0;i<width;i++){
            if(!b[((y+j)*w+x+i)*4+3])continue;
            assert(i>0&&i<width-1&&j>0&&j<height-1);
            top=Math.min(top,j);bottom=Math.max(bottom,j);right=Math.max(right,i);
        }
        assert(bottom-top>80);
        if(n<=1)assert.equal(bottom-top+1,156);
        if(n<=3||n>=7&&n<=15||n===19)assert.equal(bottom,189,'pose '+n);
        if(n===21)assert(right<180,'neighboring boot in wind-up');
        if(n===18)assert(right-104>=20&&right-104<=54&&Math.abs(bottom-189)<=1);
    }
});
test('only Pulseforge changes and all clip lengths and attack effects survive',()=>{
    const build=compile({bodies:true});
    const old=structuredClone(build.data['pulseforge-reactor']);
    prepare(build);
    assert.deepEqual(Object.keys(build.data),['pulseforge-reactor']);
    const {clips,info}=build.data['pulseforge-reactor'];
    const ticks=c=>c.frames.reduce((n,f)=>n+f.ticks,0);
    for(const [name,c] of Object.entries(clips)){
        assert.equal(ticks(c),ticks(old.clips[name]),name);
        if(info[name])assert.deepEqual(c.frames.map(f=>f.layers),old.clips[name].frames.map(f=>f.layers));
        for(const f of c.frames)assert(build.art[f.image]);
    }
});
