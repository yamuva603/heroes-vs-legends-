import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {artFor,preloadFighter,visualPose} from '../core/live-render.mjs';
import {roster,shapes} from '../core/roster-data.mjs';
import {shapeKey} from '../core/body-motion.mjs';
import {preview} from '../core/roster-view.mjs';

const project=withPulseTuning(JSON.parse(readFileSync(new URL('../project.json',import.meta.url))));
const duration=clip=>clip.frames.reduce((n,f)=>n+f.ticks,0);
test('the arena, preload list and partner assists use the same nine registered forms',()=>{
    const match=createMatch(project),seen=new Set();
    const draw=preview((s,d,p)=>[s,p],()=>{},roster,artFor);
    for(const {id} of project.characters){
        const base=createMatch(project,{ids:[id,'guy']}).state.fighters[0].spec;
        const warm=new Set(preloadFighter(base,()=>{}));
        for(const spec of [base,buildAlterSpec(base)].filter(Boolean)){
            const key=id+(spec.alterOf?'/alter':''),pack=artFor(spec);
            assert(pack,key);
            seen.add(key);
            for(const file of pack.images)assert(warm.has(file),file);
            const a={...match.state.fighters[0],spec};
            const [view,p]=draw({...match.state,fighters:[a,match.state.fighters[1]],assists:[{id}]},false,project);
            assert.equal(view.fighters[0].spec.animations,pack.clips);
            assert.equal(p.characters.find(c=>c.id===id).animations,roster[id].clips);
            assert.equal(a.spec,spec);
            for(const [name,clip] of Object.entries(pack.clips)){
                const m=spec.moves[name.split(':')[0]];
                if(m)assert.equal(duration(clip),m.startup+m.active+m.recovery,key+' '+name);
                for(const f of clip.frames){
                    assert(f.image.startsWith('assets/roster/'+key+'/'),f.image);
                    for(const layer of [f,...f.layers??[]])assert(warm.has(layer.image),layer.image);
                    assert(shapes[shapeKey(f,{scale:[spec.scale,spec.scale],offset:[0,0]})],key+' '+name);
                }
                for(const facing of [-1,1]){
                    const v=visualPose(spec,name,0,facing);
                    assert.equal(v.sample.frame.image,clip.frames[0].image,key+' '+name);
                    assert.equal(v.facing,facing);
                }
            }
        }
    }
    assert.equal(seen.size,9);
});

test('Studio imports retain their own sheets',()=>{
    const c=structuredClone(project.characters[0]);
    c.animations.idle.frames[0].image='asset:guard';
    assert.equal(artFor(c),null);
    assert.equal(visualPose(c,'idle',0,1).sample.frame.image,'asset:guard');
    assert.equal(artFor({...c,id:'custom'}),null);
});
