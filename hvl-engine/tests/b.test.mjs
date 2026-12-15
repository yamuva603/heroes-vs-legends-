import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createMatch, validate} from '../core/engine.mjs';
import {alterImage,buildAlterSpec} from '../core/alter-form.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const b=project.characters.find(character=>character.id==='arcane-katana-mage');
const start=(options={})=>{
    const log=[];
    const match=createMatch(project,{ids:['arcane-katana-mage','guy'],stageId:'tokyo-station',observe:event=>log.push(event),...options});
    return {match,log,actor:match.state.fighters[0],target:match.state.fighters[1]};
};
const until=(match,done,limit=120)=>{for(let i=0;i<limit&&!done();i++)match.step();};
const hits=(log,move)=>log.filter(event=>event.side===0&&event.move===move&&event.outcome==='hit');
// Spend a full meter on Alter Awakening and wait for the form to take hold.
function awaken(match,actor){
    actor.meter=100;
    match.step({press:['signature']});
    until(match,()=>actor.state!=='alter-awakening',60);
}

test('B is a complete fighter built from his own purple and red frames',()=>{
    validate(project);
    assert.ok(b,'arcane-katana-mage is in the roster');
    assert.equal(b.name,'B');
    assert.equal(b.signature,'alter-awakening');
    for(const [name,animation] of Object.entries(b.animations))for(const frame of animation.frames){
        assert.match(frame.image,/^assets\/b\/[a-z0-9-]+\.png$/,name);
        assert.deepEqual(frame.anchor,[220,280],name+' shares one ground anchor');
        assert.ok(existsSync(new URL('../'+frame.image,import.meta.url)),frame.image);
        assert.ok(existsSync(new URL('../'+alterImage(frame.image,b.alterForm),import.meta.url)),'alter '+frame.image);
    }
    for(const [name,move] of Object.entries(b.moves)){
        const ticks=b.animations[name].frames.reduce((sum,frame)=>sum+frame.ticks,0);
        assert.equal(ticks,move.startup+move.active+move.recovery,name+' animation matches its frame data');
    }
    assert.ok(existsSync(new URL('../assets/portraits/arcane-katana-mage.png',import.meta.url)));
});

test('Special plus a direction picks each of B\'s specials',()=>{
    for(const [held,expected] of [[{},'special'],[{right:true},'violet-flurry'],[{down:true},'arcane-lance'],
        [{down:true,right:true},'crescent-iai']]){
        const {match,actor}=start();
        match.step({...held,press:['special']});
        assert.equal(actor.state,expected,JSON.stringify(held));
    }
});

test('Violet Flurry lands four hits and Arcane Lance three from range',()=>{
    let {match,log,actor,target}=start();
    target.x=actor.x+80;
    match.step({right:true,press:['special']});
    until(match,()=>actor.state!=='violet-flurry',60);
    assert.equal(hits(log,'violet-flurry').length,4);
    ({match,log,actor,target}=start());
    target.x=actor.x+260;
    match.step({down:true,press:['special']});
    until(match,()=>actor.state!=='arcane-lance',80);
    assert.equal(hits(log,'arcane-lance').length,3,'the lance reaches across the screen');
});

test('the alter form is red, bigger and stronger, with its own overrides',()=>{
    const alter=buildAlterSpec(b);
    assert.equal(alter.id,b.id,'the same fighter, so commands and routes still apply');
    assert.equal(alter.color,b.alterForm.color);
    for(const animation of Object.values(alter.animations))for(const frame of animation.frames)
        assert.match(frame.image,/^assets\/b\/alter\//);
    for(const [name,move] of Object.entries(b.moves)){
        if(move.damage)assert.ok(alter.moves[name].damage>move.damage,name+' hits harder');
        if(move.effect)assert.equal(alter.moves[name].effect.color,b.alterForm.color,name+' turns red');
        if(move.swingTrail)assert.equal(alter.moves[name].swingTrail.color,b.alterForm.trail,name+' trail turns red');
    }
    assert.equal(alter.moves.special.projectile.color,b.alterForm.color);
    assert.ok(alter.moves.special.projectile.scale>1,'bigger motes');
    assert.equal(alter.moves['violet-flurry'].windows.length,5,'Crimson Flurry adds a hit');
    assert.ok(alter.moves['arcane-lance'].box.w>b.moves['arcane-lance'].box.w,'Crimson Lance reaches further');
    assert.equal(alter.moves['arcane-lance'].name,'Crimson Lance');
});

test('Alter Awakening needs a full meter, transforms B and wears off',()=>{
    let {match,actor}=start();
    actor.meter=99;
    match.step({press:['signature']});
    assert.notEqual(actor.state,'alter-awakening','not enough meter');
    ({match,actor}=start());
    awaken(match,actor);
    assert.equal(actor.spec.formName,'Crimson Alter');
    assert.equal(actor.spec.signature,'crimson-cataclysm','the HUD and CPU follow the alter signature');
    assert.match(actor.spec.animations.idle.frames[0].image,/^assets\/b\/alter\//);
    assert.equal(actor.formUntil-match.state.tick<=b.alterForm.duration,true);
    // No second transformation while already transformed.
    actor.meter=100;
    match.step({});
    match.step({press:['signature']});
    assert.notEqual(actor.state,'alter-awakening');
    until(match,()=>!actor.formUntil,b.alterForm.duration+120);
    assert.equal(actor.spec.formName,undefined,'back to the purple form');
    assert.match(actor.spec.animations.idle.frames[0].image,/^assets\/b\/[a-z0-9-]+\.png$/);
});

test('Crimson moves hit harder than their purple versions',()=>{
    const damage=alter=>{
        const {match,actor,target}=start();
        if(alter)awaken(match,actor);
        target.x=actor.x+80;
        const life=target.life;
        match.step({right:true,press:['special']});
        until(match,()=>actor.state!=='violet-flurry',60);
        return life-target.life;
    };
    assert.ok(damage(true)>damage(false)*1.3,'Crimson Flurry');
});

test('Crimson Cataclysm comes out only in the alter form and hits three times',()=>{
    let {match,log,actor}=start();
    actor.meter=100;
    match.step({press:['signature']});
    assert.equal(actor.state,'alter-awakening','the purple form transforms instead');
    ({match,log,actor}=start());
    const target=match.state.fighters[1];
    awaken(match,actor);
    target.x=actor.x+220;
    actor.meter=100;
    match.step({press:['signature']});
    assert.equal(actor.state,'crimson-cataclysm');
    until(match,()=>actor.state!=='crimson-cataclysm',80);
    assert.equal(hits(log,'crimson-cataclysm').length,3);
});

test('B has verified combo routes using every special',()=>{
    const routes=comboRecipes.filter(recipe=>recipe.fighter==='arcane-katana-mage');
    assert.ok(routes.length>=6);
    const used=new Set(routes.flatMap(recipe=>recipe.steps.map(step=>step.move)));
    for(const move of ['special','violet-flurry','arcane-lance','crescent-iai','crouch-hp'])assert.ok(used.has(move),move);
});

test('B\'s CPU wakes his alter ego and lands Crimson Cataclysm',()=>{
    let transformed=false,cataclysm=false;
    const match=createMatch(project,{ids:['arcane-katana-mage','guy'],stageId:'tokyo-station',bots:[true,false],
        training:{enabled:true,dummy:'idle',infiniteHealth:true,infiniteBoth:true},
        observe:event=>{
            if(event.kind==='transform')transformed=true;
            if(event.side===0&&event.move==='crimson-cataclysm'&&event.outcome==='hit')cataclysm=true;
        }});
    for(let tick=0;tick<4800&&!cataclysm;tick++)match.step({},{});
    assert.ok(transformed,'transforms');
    assert.ok(cataclysm,'finishes with Crimson Cataclysm');
});
