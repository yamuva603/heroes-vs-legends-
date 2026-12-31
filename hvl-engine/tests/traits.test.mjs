import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {smartSparInput} from '../core/smart-spar.mjs';
import {traitReadout,absorbBarge,stride,traitContact} from '../core/fighter-traits.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
function setup(id,gap=75){
    const game=createMatch(project,{ids:[id,'guy']});
    const [a,b]=game.state.fighters;
    a.x=600;b.x=a.x+gap;
    return {game,a,b,run:n=>{for(let i=0;i<n;i++)game.step();}};
}
const signature={press:['signature']},special={press:['special']};

test('Guy can recall once after recovery without refreshing Smoke Veil',()=>{
    const {game,a,b,run}=setup('guy',145);
    const origin=a.x;
    game.step({...signature,right:true});
    const cooldown=a.moveReady['smoke-veil'];
    game.step(signature);run(22);
    assert.ok(a.x>origin);
    b.state='hp';b.age=0;
    const input=smartSparInput(a,b,game.state,0,false,false,false,'normal',true);
    assert.deepEqual(input.press,['signature']);
    game.step(input);
    assert.equal(a.x,origin);
    assert.equal(a.smokeClone,undefined);
    assert.equal(a.stun,5);
    assert.equal(a.moveReady['smoke-veil'],cooldown);
});

test('Flow and Overheat modify actual strikes and expire without changing move data',()=>{
    function hit(id,boost,defender=false){
        const game=createMatch(project,{ids:[id,defender?'overload':'guy']});
        const [a,b]=game.state.fighters;
        a.x=600;b.x=665;
        if(boost)Object.assign(defender?b:a,boost);
        const base=a.spec.moves.mp.damage;
        game.step({press:['mp']});
        for(let i=0;i<20&&b.life===b.spec.life;i++)game.step();
        assert.equal(a.spec.moves.mp.damage,base);
        assert.ok(b.life<b.spec.life);
        return b.spec.life-b.life;
    }
    const flow={flowHits:3,flowUntil:75},hot={hotUntil:180};
    const vera=Object.assign(setup('vera-strike').a,flow);
    assert.equal(stride(vera,10),1.06);
    assert.equal(stride(vera,75),1);
    assert.ok(hit('vera-strike',flow)>hit('vera-strike'));
    assert.ok(hit('overload',hot)>hit('overload'));
    assert.ok(hit('guy',hot,true)>hit('guy',null,true));
    assert.equal(hit('overload',{hotUntil:1}),hit('overload'));
});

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

function connect({a,b},move,tick=100,source='fighter'){
    const m=a.spec.moves[move];
    assert.ok(m,move);
    traitContact(a,b,m,{source,move},tick);
}

test('Veil Ambush rewards a live decoy and third-hit saber pressure refunds a stance change',()=>{
    const guy=setup('guy');
    guy.a.moveReady={'smoke-veil':175};
    guy.a.smokeClone={until:100};
    connect(guy,'veil-cut');
    assert.equal(guy.a.moveReady['smoke-veil'],175);
    guy.a.smokeClone.until=101;
    connect(guy,'veil-cut');
    assert.equal(guy.a.moveReady['smoke-veil'],145);
    const ronin=setup('synth-dual-saber');
    ronin.a.moveReady={'force-dash':118};
    ronin.a.combo=2;
    connect(ronin,'mp');
    ronin.a.combo=3;
    connect(ronin,'hp',100,'assist');
    assert.equal(ronin.a.moveReady['force-dash'],118);
    connect(ronin,'hp');
    assert.equal(ronin.a.moveReady['force-dash'],100);
});

test('Pulseforge needs a confirmed rush and Vera needs the aerial link for bonus stacks',()=>{
    const reactor=setup('pulseforge-reactor');
    reactor.a.combo=1;
    connect(reactor,'piston-rush');
    assert.equal(reactor.a.heat,1);
    reactor.a.combo=2;
    connect(reactor,'piston-rush');
    assert.equal(reactor.a.heat,3);
    const vera=setup('vera-strike');
    vera.a.combo=1;
    connect(vera,'crouch-hp');
    assert.equal(vera.a.flowHits,1);
    Object.assign(vera.a,{combo:2,y:-44});
    connect(vera,'air-lp',120);
    assert.equal(vera.a.flowHits,3);
    assert.equal(vera.a.flowUntil,195);
});

test('Astrid rewards air-to-air pressure and Brand sustains only active Overheat within the cap',()=>{
    const astrid=setup('astrid');
    Object.assign(astrid.a,{flightUntil:160,y:-25});
    astrid.b.y=-52;
    connect(astrid,'air-mp');
    assert.equal(astrid.a.flightUntil,190);
    connect(astrid,'air-hp',101);
    assert.equal(astrid.a.flightUntil,206);
    const red=setup('overload');
    red.a.hotUntil=100;
    connect(red,'brand');
    assert.equal(red.a.hotUntil,100);
    red.a.hotUntil=240;
    connect(red,'brand');
    assert.equal(red.a.hotUntil,270);
    connect(red,'brand',101);
    assert.equal(red.a.hotUntil,281);
});

test('Crescent Iai rewards recovery punishes only before the transformation',()=>{
    const mage=setup('arcane-katana-mage'),move=mage.b.spec.moves.hp;
    mage.b.state='hp';mage.b.age=move.startup+move.active-1;
    connect(mage,'crescent-iai');
    assert.equal(mage.a.meter,0);
    mage.b.age++;
    connect(mage,'crescent-iai');
    assert.equal(mage.a.meter,16);
    mage.a.formUntil=200;
    connect(mage,'crescent-iai');
    assert.equal(mage.a.meter,16);
});

test('a grounded Crown Breaker earns a crest by intercepting a jump, not by launching a grounded opponent',()=>{
    for(const jumps of [false,true]){
        const {game,a,b,run}=setup('lion-blade',80);
        game.step({left:true,press:['mk']},jumps?{press:['jump']}:{});run(10);
        assert.ok(b.life<b.spec.life);
        assert.equal(!!a.crest,jumps);
    }
});
