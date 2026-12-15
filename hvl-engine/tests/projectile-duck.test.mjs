import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {smartSparInput} from '../core/smart-spar.mjs';

const config=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const guy='guy',pulse='pulseforge-reactor',stageId='tokyo-station';

for(const fighter of [guy,pulse])test(fighter+' projectile can be ducked but still hits standing opponents',()=>{
    for(const side of [0,1])for(const down of [false,true]){
        const defender=fighter===guy?pulse:guy;
        const ids=side===0?[fighter,defender]:[defender,fighter];
        const results=[];
        const match=createMatch(config,{ids,stageId,observe:e=>{if(e.side===side&&e.source==='projectile')results.push(e);}});
        match.state.fighters[1].x=match.state.fighters[0].x+240;
        const inputs=[{},{}];inputs[side]={press:['special']};inputs[1-side]={down};
        match.step(...inputs);
        inputs[side]={};
        for(let tick=0;tick<45;tick++)match.step(...inputs);
        assert.equal(results.some(e=>e.outcome==='hit'),!down);
        if(down)assert(results.some(e=>e.ducked));
    }
});

test('Pulse Beam still requires guard against a crouching fighter',()=>{
    for(const guard of [false,true]){
        const match=createMatch(config,{ids:[pulse,guy],stageId});
        const [a,b]=match.state.fighters;
        a.meter=90;b.x=a.x+200;
        const defend={down:true,right:guard};
        match.step({press:['signature']},defend);
        for(let tick=0;tick<45;tick++)match.step({},defend);
        assert.equal(b.life<b.spec.life,!guard);
    }
});

test('bots duck an incoming bolt while leaving friendly or receding bolts alone',()=>{
    const match=createMatch(config,{ids:[guy,pulse],stageId});
    const [dummy,other]=match.state.fighters;
    other.x=dummy.x+220;
    const spec=other.spec.moves.special.projectile;
    const bolt={owner:1,x:dummy.x+80,y:-100,facing:-1,spec};
    match.state.projectiles=[bolt];
    assert.deepEqual(smartSparInput(dummy,other,match.state,0,true),{down:true});
    bolt.owner=0;
    assert.notDeepEqual(smartSparInput(dummy,other,match.state,0,true),{down:true});
    bolt.owner=1;bolt.facing=1;
    assert.notDeepEqual(smartSparInput(dummy,other,match.state,0,true),{down:true});
});
