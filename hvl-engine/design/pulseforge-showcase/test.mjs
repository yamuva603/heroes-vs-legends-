import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withPulseTuning} from '../../pulse-tuning.mjs';
import {createMatch} from '../../core/engine.mjs';
import {fighter,exposures} from './exposures.mjs';
import {preview} from './preview.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const meta=json('../incoming/pulseforge-reactor/manifest.json');
const match=()=>createMatch(withPulseTuning(json('../../project.json')),{ids:[fighter,'guy']});

test('every cel is exposed in its own phase, including the super',()=>{
    const spec=match().state.fighters[0].spec,clips=exposures(spec,meta);
    for(const id of [...Object.keys(spec.moves),'fusion-drive']){
        const m=spec.moves[id==='fusion-drive'?'piston-cycle':id];
        const {frames}=clips[id];
        assert.equal(frames.length,m.startup+m.active+m.recovery);
        assert.equal(new Set(frames.map(f=>f.image)).size,meta.drawings[id].reduce((a,b)=>a+b));
        frames.forEach((frame,t)=>{
            const phase=t<m.startup?'startup':t<m.startup+m.active?'contact':'recovery';
            assert(frame.image.includes(id+'-'+phase));
            assert.deepEqual(frame.anchor,[144,236]);
            for(const layer of frame.layers??[]){
                const name=layer.image.split('/').pop().split('.')[0];
                const [x,y,w,h]=layer.crop;
                assert(y/h*4+x/w<meta.atlases[name].count);
            }
        });
    }
});

for(const facing of [1,-1])test('burst flies and collapses without mutating the match, facing '+facing,()=>{
    const {state,step}=match(),[a,b]=state.fighters;
    a.x=facing===1?635:935;b.x=a.x+300*facing;
    const draw=preview(s=>s,()=>{},meta);
    step();step();step({press:['special']});
    let flight=false,end=false;
    for(let t=0;t<65;t++){
        const before=JSON.stringify([state.projectiles,a.state,a.age,b.life]);
        const copy=draw(state);
        assert.equal(JSON.stringify([state.projectiles,a.state,a.age,b.life]),before);
        assert.notEqual(copy.fighters[0].spec,a.spec);
        for(const p of copy.projectiles){
            assert.equal(p.facing,facing);
            const asset=p.spec.visual.frames[0].image;
            flight||=asset.endsWith('/flight.png');
            end||=asset.endsWith('/collapse.png');
        }
        step();
    }
    assert(flight,'projectile');assert(end,'collapse');
});
