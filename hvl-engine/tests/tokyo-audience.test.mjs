import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audiencePose} from '../core/render.mjs';
import {lakeCrowd} from '../core/lake-lodge.mjs';
import {createMatch,validate} from '../core/engine.mjs';
import {assetReferences} from '../core/assets.mjs';
import {CELL_H,CELL_W,CELS,HIDES} from '../core/crocodile-crowd.mjs';
import {AUDIENCE_LOOKS} from '../core/audience-looks.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stage=[project.stage,...project.stages].find(s=>s.id==='tokyo-station');

test('Frozen Lake guests shelter, recoil and run away in eight-frame cycles',()=>{
    for(let tick=0;tick<480;tick+=3){
        const people=lakeCrowd(tick);
        for(const p of people){
            assert.ok(['run','shield','duck','gasp'].includes(p.action));
            assert.ok(Number.isInteger(p.frame)&&p.frame>=0&&p.frame<8);
            if(p.action==='run')assert.equal(Math.sign(p.x)||p.facing,p.facing);
            else assert.equal(Math.sign(p.x),-p.facing);
        }
    }
    assert.ok(lakeCrowd(120).some(p=>p.action==='duck'&&p.frame>=3));
    assert.deepEqual(lakeCrowd(120),lakeCrowd(120));
});

test('Tokyo extras walk, loop and react to nearby impact cues at different times',()=>{
    const walker=stage.audience.people.find(person=>person.speed>0);
    const watchers=stage.audience.people.filter(person=>person.speed===undefined);
    assert(audiencePose(walker,stage,19).x>audiencePose(walker,stage,0).x);
    assert.notEqual(audiencePose(walker,stage,7).frame,audiencePose(walker,stage,0).frame);
    const position=audiencePose(walker,stage,100000).x;
    assert(position>=-stage.backdrop.bleed&&position<stage.width+stage.backdrop.bleed);
    const near=watchers[0];
    const far=watchers.at(-1);
    const cue={tick:100,x:near.x};
    assert.equal(audiencePose(near,stage,111,cue).frame,2);
    assert.notEqual(audiencePose(far,stage,111,cue).frame,2);
});

test('the audience is portable and presentation-only',()=>{
    validate(project);
    const sources=assetReferences(project).map(ref=>ref.source);
    assert(sources.includes(stage.audience.image));
    assert(sources.includes(stage.backdrop.image));
    const empty=structuredClone(project);
    delete [empty.stage,...empty.stages].find(s=>s.id===stage.id).audience;
    const config={stageId:stage.id,ids:['guy','pulseforge-reactor'],bots:[true,true]};
    const a=createMatch(project,config),b=createMatch(empty,config);
    for(let tick=0;tick<160;tick++){a.step();b.step();}
    const {stage:artA,...stateA}=a.state;
    const {stage:artB,...stateB}=b.state;
    assert.deepEqual(stateA,stateB);
});

test('Tokyo commuters are crocodiles and the arena crowd stays human',()=>{
    assert.equal(stage.audience.species,'crocodile');
    assert.equal([project.stage,...project.stages].find(s=>s.id==='underground-arena').audience.species,undefined);
    // Every cel of the sheet has a head, inside its own cell.
    const rows=new Set(Object.values(stage.audience.clips).flat().map(frame=>frame.crop[1]/CELL_H));
    assert.equal(CELS.length,rows.size);
    for(const cels of CELS){
        assert.equal(cels.length,4);
        for(const cel of cels){
            assert(cel.neck[0]+46<=CELL_W,'the snout fits its cell');
            assert(cel.open>=0&&cel.open<=1);
        }
    }
    assert.equal(new Set(HIDES.map(String)).size,AUDIENCE_LOOKS.length,'one hide per outfit');
});
