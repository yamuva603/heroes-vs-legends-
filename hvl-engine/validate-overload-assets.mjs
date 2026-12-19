// Check the actual game files. Optionally pack one transparent sheet per move.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {W,H,anchor,png} from './design/overload/pixels.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const fighter=JSON.parse(read('./project.json')).characters.find(c=>c.id==='overload');
const guides=JSON.parse(read('./design/overload/guides.json'));
const dest=process.argv[2],manifest={width:W,height:H,anchor,fps:60,states:{}},sheets={};
if(dest)mkdirSync(dest,{recursive:true});
const seen=new Set(),heights={};
assert.equal(fighter.scale,1);
assert.equal(Object.keys(fighter.animations).length,40);
assert.ok(!JSON.stringify(fighter).includes('sprite-sheets/'));
for(const [state,clip] of Object.entries(fighter.animations)){
    const plan=guides.plans[state],move=fighter.moves[state];
    const width=W*clip.frames.length,strip=Buffer.alloc(width*H*4);
    let elapsed=0;
    heights[state]=[];
    assert.equal(plan.drawings.length,clip.frames.length);
    const frames=clip.frames.map((cel,i)=>{
        const guide=plan.drawings[i],name=guide.name;
        assert.equal(cel.image,'./assets/overload/'+name);
        assert.ok(!seen.has(name));seen.add(name);
        assert.deepEqual(cel.anchor,anchor);
        assert.equal(guide.ticks,cel.ticks);
        assert.equal(guide.guide.length,guides.points.length);
        if(move)assert.equal(guide.phase,elapsed<move.startup?'startup':elapsed<move.startup+move.active?'contact':'recovery');
        elapsed+=cel.ticks;
        const file=read(cel.image);
        assert.equal(file.readUInt32BE(16),W);assert.equal(file.readUInt32BE(20),H);
        assert.equal(file.toString('ascii',37,41),'IDAT');
        const raw=inflateSync(file.subarray(41,41+file.readUInt32BE(33)));
        let count=0,top=H,bottom=0;
        for(let y=0;y<H;y++){
            const start=y*(W*4+1);
            assert.equal(raw[start],0,'Expected the native sprite encoder');
            const line=raw.subarray(start+1,start+1+W*4);
            line.copy(strip,4*(width*y+W*i));
            for(let x=0;x<W;x++){
                const a=line[x*4+3];
                if(!a)continue;
                assert.ok(a===255&&x>1&&x<W-2&&y>1&&y<H-2,name);
                top=Math.min(top,y);bottom=Math.max(bottom,y);count++;
            }
        }
        assert.ok(count>1600&&count<13000,name+' silhouette '+count);
        if(!plan.air)assert.equal(bottom,anchor[1]-1,name);
        const height=bottom-top+1;
        heights[state].push(height);
        if(state==='idle')assert.ok(height>=155&&height<=164,name);
        if(state==='crouch')assert.ok(height>95&&height<130,name);
        return {name,ticks:cel.ticks,crop:[i*W,0,W,H],phase:guide.phase};
    });
    if(move)assert.equal(elapsed,move.startup+move.active+move.recovery,state);
    manifest.states[state]={image:state+'.png',loop:clip.loop,frames};
    if(dest){
        const sheet=png(strip,width,H);
        writeFileSync(resolve(dest,state+'.png'),sheet);
        sheets[state]='data:image/png;base64,'+sheet.toString('base64');
    }
}
assert.equal(seen.size,218);
console.log('Validated '+seen.size+' cels, 40 clips. Idle heights '+heights.idle+' px, crouch '+heights.crouch+' px.');
if(dest){
    writeFileSync(resolve(dest,'manifest.json'),JSON.stringify(manifest,null,2));
    const page=read('./design/overload/review.html').toString().replace('/*DATA*/',()=>JSON.stringify({guides,sheets,moves:fighter.moves}));
    writeFileSync(resolve(dest,'Review.html'),page);
}
