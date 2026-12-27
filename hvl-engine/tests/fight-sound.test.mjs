import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLIPS,FLOOR,armed,blockLayers,clipFiles,createFightSound,eventLayers,hitLayers,swingLayers} from '../core/fight-sound.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const fighter=id=>project.characters.find(c=>c.id===id);
const metal=layers=>layers.some(part=>['clash','steel','spear','ring'].includes(part.set));
const sum=layers=>layers.reduce((total,part)=>total+part.gain,0);

test('every blow, block and swing uses recordings that exist',()=>{
    const files=clipFiles();assert.equal(new Set(files).size,files.length);
    for(const spec of project.characters)for(const move of Object.keys(spec.moves))for(const strength of ['light','medium','heavy','super'])
        for(const make of [hitLayers,blockLayers,swingLayers])for(const part of make(spec,move,strength))
            assert(CLIPS[part.set]>1&&part.gain>0&&part.rate>.4&&part.rate<1.8,spec.id+' '+move+' '+part.set);
    for(const part of [...FLOOR.slam,...FLOOR.step,...eventLayers('super'),...eventLayers('anything')])assert(CLIPS[part.set]>1);
});

test('only attacks made with a weapon ring like one',()=>{
    assert(metal(hitLayers(fighter('synth-dual-saber'),'lp','light')));
    assert(metal(hitLayers(fighter('lion-blade'),'crouch-hp','heavy')));
    assert(metal(hitLayers(fighter('astrid'),'hp','heavy')));
    assert(!metal(hitLayers(fighter('lion-blade'),'hk','heavy')));
    // Guy draws his sword for a standing heavy, but his rising punch is a fist.
    assert(metal(hitLayers(fighter('guy'),'hp','heavy')));
    assert(!metal(hitLayers(fighter('guy'),'crouch-hp','heavy')));
    for(const spec of project.characters)for(const move of ['lk','mk','hk','crouch-hk','throw'])assert(!armed(spec,move),spec.id+' '+move);
    for(const move of Object.keys(fighter('vera-strike').moves))assert(!armed(fighter('vera-strike'),move),move);
});

test('no two fighters sound the same, and harder blows are louder',()=>{
    const voices=project.characters.map(spec=>JSON.stringify([hitLayers(spec,'hk','heavy'),blockLayers(spec,'hp','heavy')]));
    assert.equal(new Set(voices).size,voices.length);
    for(const spec of project.characters){
        const [l,m,h,s]=['light','medium','heavy','super'].map(strength=>sum(hitLayers(spec,'hk',strength)));
        assert(l<m&&m<h&&h<s,spec.id);
    }
});

test('a recording never plays twice in a row, and missing ones fall back',async()=>{
    const played=[],node=()=>({connect(){},gain:{value:0},pan:{value:0},playbackRate:{value:1},threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},
        start(){played.push(this.buffer);this.onended?.();}});
    const ctx={currentTime:0,destination:{},createDynamicsCompressor:node,createBufferSource:node,createGain:node,createStereoPanner:node,decodeAudioData:async path=>path};
    const sound=createFightSound(ctx,async path=>path,()=>0);
    assert.equal(sound.play(FLOOR.step,1),false);
    await sound.ready;
    for(let i=0;i<20;i++)assert.equal(sound.play(FLOOR.step,1),true);
    assert.equal(played.length,20);
    for(let i=1;i<20;i++)assert.notEqual(played[i],played[i-1]);
    const broken=createFightSound(ctx,async()=>{throw Error('offline');});await broken.ready;
    assert.equal(broken.play(FLOOR.step,1),false);
});
