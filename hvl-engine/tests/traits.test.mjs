import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {traitReadout,absorbBarge,stride,traitContact} from '../core/fighter-traits.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
function setup(id,gap=75){
    const game=createMatch(project,{ids:[id,'guy']});
    const [a,b]=game.state.fighters;
    a.x=600;b.x=a.x+gap;
    return {game,a,b,run:n=>{for(let i=0;i<n;i++)game.step();}};
}
const signature={press:['signature']},special={press:['special']};

test('Smoke Veil leaves a stationary clone which eats one shot',()=>{
    const {game,a,b,run}=setup('guy',240);
    const origin=a.x;
    game.step({...signature,left:true},special);
    assert.equal(a.smokeClone.x,origin);
    run(31);
    assert.ok(a.x<origin&&a.life===a.spec.life);
    assert.ok(!a.smokeClone&&game.state.projectiles.length===0);
});

test('Pulseforge charges Reactor Burst from three contacts without changing the stock projectile',()=>{
    const {game,a,b,run}=setup('pulseforge-reactor',420);
    const base=a.spec.moves.special.damage;
    for(let i=0;i<3;i++)traitContact(a,b,a.spec.moves.lp,null,i);
    game.step(special);run(a.spec.moves.special.startup);
    assert.equal(a.heat,0);
    assert.ok(game.state.projectiles[0].move.damage>base);
    assert.equal(a.spec.moves.special.damage,base);
});

test('Vera can confirm Orchid Chain into Petal Step only at full momentum',()=>{
    const {game,a}=setup('vera-strike');
    game.step({right:true,press:['mk']});
    for(let i=0;i<40&&!(a.flowHits===3&&!game.state.freeze);i++)game.step();
    assert.equal(a.flowHits,3);
    game.step({right:true,press:['mp']});
    assert.equal(a.state,'petal-step');
    assert.equal(a.flowHits,0);
});

test('Astrid replenishes flight on aerial melee hits, B gains corruption from spells',()=>{
    const {a,b}=setup('astrid');
    a.flightUntil=60;a.y=-70;
    traitContact(a,b,a.spec.moves.wingspear,null,30);
    assert.equal(a.flightUntil,80);
    traitContact(a,b,a.spec.moves['wing-shot'],null,31);
    assert.equal(a.flightUntil,80);
    const mage=setup('arcane-katana-mage',190);
    mage.game.step(special);mage.run(40);
    assert.equal(mage.a.meter,(mage.a.spec.moves.special.meterGain??12)+8);
});

test('Ronin changes stance on Force Dash and Overload gains temporary Redline speed',()=>{
    const {a,game}=setup('synth-dual-saber');
    const speed=stride(a,0);
    game.step({...special,down:true});
    assert.equal(traitReadout(a,1).label,'POWER');
    assert.ok(stride(a,1)<speed);
    const red=setup('overload');
    red.a.meter=100;red.game.step(signature);
    assert.ok(stride(red.a,15)>1);
    assert.equal(stride(red.a,181),1);
});

test('Lion earns a crest on retrieval and can spend it for armor or to break a standing guard',()=>{
    const {a,b,game,run}=setup('lion-blade',500);
    game.step(special);run(60);
    assert.equal(a.crest,true);
    const barge={...a,state:'shoulder-barge',age:2};
    assert.equal(absorbBarge(barge,b.spec.moves.throw),false);
    assert.equal(absorbBarge(barge,b.spec.moves.lp),true);
    assert.equal(absorbBarge(barge,b.spec.moves.lp),false);
    b.x=a.x+80;
    for(let i=0;i<30;i++)game.step(i?{}:{right:true,press:['hk']},{right:true,trainingHold:true});
    assert.ok(b.life<b.spec.life);
    assert.equal(a.crest,false);
});
