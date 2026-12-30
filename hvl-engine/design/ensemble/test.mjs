import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare} from './art.mjs';
import {settings,sheet} from './sheet.mjs';
import {read} from '../native-art/read.mjs';
import {steadyFx,steadyMotion} from './filters.mjs';
import {preview} from '../roster-showcase/preview.mjs';
import {visualPose} from '../../core/render.mjs';

test('all nine forms retain their durations, effects and dependencies',()=>{
    const build=compile({bodies:true}),original=structuredClone(build.data);
    prepare(build);
    assert.equal(Object.keys(build.data).length,9);
    const owners=new Map();
    const draw=preview(s=>s.fighters[0].spec,()=>{},build.data);
    const ticks=c=>c.frames.reduce((n,f)=>n+f.ticks,0);
    for(const [id,{clips,info,scale}] of Object.entries(build.data)){
        assert.equal(original[id].scale,scale);
        assert.deepEqual(original[id].info,info);
        const pack=build.data[id];
        const [key,alterOf]=id.split('/');
        const stale={frames:[{image:'legacy.png',ticks:1}]};
        const spec={id:key,alterOf,scale,moves:{},animations:{old:stale},states:{idle:{animation:'old'}},
            visualModel:'old',visualModels:{old:{left:{idle:stale},right:{idle:stale}}}};
        const shown=draw({fighters:[{spec}],tick:0,projectiles:[]});
        assert.equal(shown.animations.old,undefined);
        assert.equal(spec.animations.old,stale);
        const image='design/ensemble/'+id+'/breath.png';
        const im=read(Buffer.from(build.art[image].split(',')[1],'base64'));
        for(const facing of [-1,1])for(let t=0;t<ticks(clips.idle);t++){
            const view=visualPose(shown,'idle',t,facing);
            assert.equal(view.sample.frame.image,image);
            assert.deepEqual(view.scale,[scale,scale]);
            assert.equal(view.facing,facing);
        }
        // Use visible height. The sheet padding varies by fighter and weapon.
        const occupied=y=>im.b.subarray(y*im.w*4,(y+1)*im.w*4).some((v,i)=>i%4===3&&v);
        let top=0,bottom=im.h-1;
        while(top<im.h&&!occupied(top))top++;
        while(bottom>=0&&!occupied(bottom))bottom--;
        assert(bottom-top>125,id);
        for(let y=Math.ceil(top+(bottom-top)*.6);y<=bottom;y++){
            const p=y*im.w*4,half=im.w*2;
            assert(im.b.subarray(p,p+half).equals(im.b.subarray(p+half,p+2*half)),id);
        }
        if(pack.wings)assert(build.art[pack.wings.image]);
        for(const c of [...Object.values(clips),...Object.values(pack.shots),{frames:pack.end}]){
            for(const f of c.frames)for(const l of [f,...f.layers??[]]){
                assert(l.image.startsWith('design/')&&build.art[l.image],l.image);
                assert.equal(owners.get(l.image)??id,id,l.image);
                owners.set(l.image,id);
            }
        }
        for(const [name,clip] of Object.entries(clips)){
            const before=original[id].clips[name];
            assert.equal(ticks(clip),ticks(before),id+' '+name);
            // B adds independently animated cloth ahead of the original effects.
            const effects=f=>(f.layers??[]).filter(l=>!l.image.endsWith('-tails.png'));
            if(info[name])assert.deepEqual(clip.frames.map(effects),before.frames.map(effects));
            for(const f of clip.frames)for(const layer of [f,...f.layers??[]])assert(build.art[layer.image],layer.image);
        }
    }
});
test('idle stays rigid while landing and attacks keep their motion',()=>{
    const motion=steadyMotion({solve:()=>true}),fx=steadyFx({squash:()=>true});
    const actor={spec:{steadyGuard:true},state:'idle',y:0};
    assert.equal(motion.solve(0,actor),null);
    assert.equal(fx.squash(actor,false),false);
    for(const state of ['land','dash','mp','jump']){
        actor.state=state;
        assert(motion.solve(0,actor)&&fx.squash(actor,false));
    }
});
test('80 isolated cells with grounded soles and registered wings',()=>{
    for(const id in settings){
        const {bytes,frames,mounts}=sheet(id,[144,236]),{b,w}=read(bytes);
        assert.equal(frames.length,16);
        for(const [i,f] of frames.entries()){
            const [x,y,width,height]=f.crop;
            let bottom=-1;
            for(let j=0;j<height;j++)for(let k=0;k<width;k++){
                if(!b[4*((y+j)*w+x+k)+3])continue;
                assert(k>0&&j>0&&k<width-1&&j<height-1);
                bottom=j;
            }
            assert(bottom>0);
            if(i!==9)assert(Math.abs(bottom+1+f.offset[1]-f.anchor[1])<=1,id+' '+i+' '+bottom);
            if(id==='astrid')assert(mounts[f.pose]);
        }
    }
});
