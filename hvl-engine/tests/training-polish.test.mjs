import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {signatureReadout} from '../core/render.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=['pulseforge-reactor','guy'],stageId='guy-dojo';

test('training spacing preserves the stage defaults and clamps overlapping spawns',()=>{
    for(const [spacing,expected] of [[undefined,108],[64,64],[320,320],[12,52]]){
        const match=createMatch(project,{ids,stageId,training:{enabled:true,spacing}});
        const [a,b]=match.state.fighters;
        assert.equal(b.x-a.x,expected);
    }
    const versus=createMatch(project,{ids,stageId,training:{enabled:false,spacing:320}});
    assert.equal(versus.state.fighters[1].x-versus.state.fighters[0].x,108);
});

test('signature HUD distinguishes insufficient meter, a cast and remaining cooldown',()=>{
    const match=createMatch(project,{ids,stageId});
    const actor=match.state.fighters[0];
    assert.equal(signatureReadout(actor,match.state.tick).phase,'meter');
    assert.match(signatureReadout(actor,match.state.tick).text,/Need 40 meter/);
    actor.meter=60;
    assert.equal(signatureReadout(actor,match.state.tick).phase,'ready');
    match.step({press:['signature']});
    assert.match(signatureReadout(actor,match.state.tick).text,/Starting/);
    for(let tick=0;tick<61;tick++)match.step();
    assert.match(signatureReadout(actor,match.state.tick).text,/cooldown/);
    for(let tick=0;tick<140;tick++)match.step();
    assert.match(signatureReadout(actor,match.state.tick).text,/Need 20 meter/);
});
