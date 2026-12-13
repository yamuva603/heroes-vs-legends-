import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch, validate} from '../core/engine.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const fighter=id=>project.characters.find(character=>character.id===id);
const builtIn=['guy','pulseforge-reactor','vera-strike','astrid'];

test('every built-in special is free and limited by its cooldown instead',()=>{
    validate(project);
    for(const id of builtIn){
        const move=fighter(id).moves[fighter(id).signature];
        assert.equal(move.cost,0,id);
        assert.ok(move.cooldown>=90,id+' keeps a cooldown');
    }
    assert.ok(comboRecipes.every(recipe=>!recipe.meter),'no combo route needs meter');
});

test('specials come out with an empty meter',()=>{
    for(const id of builtIn){
        const match=createMatch(project,{ids:[id,'guy'],stageId:'guy-dojo'});
        const actor=match.state.fighters[0];
        assert.equal(actor.meter,0);
        match.step({press:['signature']});
        for(let tick=0;tick<3&&actor.state!==fighter(id).signature;tick++)match.step();
        assert.equal(actor.state,fighter(id).signature,id);
    }
});

test("Astrid's Wing Shot only fires in flight and hits as its own move",()=>{
    const events=[];
    const match=createMatch(project,{ids:['astrid','guy'],stageId:'guy-dojo',observe:e=>events.push(e)});
    const [astrid,guy]=match.state.fighters;
    guy.x=astrid.x+150;
    // A normal jump: P does not fire a Wing Shot.
    match.step({up:true,press:['jump']});
    for(let tick=0;tick<6;tick++)match.step();
    match.step({press:['special']});
    for(let tick=0;tick<4;tick++)match.step();
    assert.notEqual(astrid.state,'wing-shot');
    for(let tick=0;tick<80&&astrid.y<0;tick++)match.step();
    for(let tick=0;tick<30;tick++)match.step();
    // Ascension, then P: the feathers fly and land as 'wing-shot'.
    guy.x=astrid.x+150;
    match.step({press:['signature']});
    for(let tick=0;tick<14;tick++)match.step();
    assert.ok(astrid.flightUntil>match.state.tick);
    match.step({press:['special']});
    for(let tick=0;tick<4&&astrid.state!=='wing-shot';tick++)match.step();
    assert.equal(astrid.state,'wing-shot');
    for(let tick=0;tick<40&&!events.some(e=>e.outcome==='hit');tick++)match.step();
    const hit=events.find(e=>e.outcome==='hit');
    assert.equal(hit?.move,'wing-shot');
    assert.equal(hit.source,'projectile');
});

test('CPU fighters use Wing Shot, Violet Dive and their free specials',()=>{
    const seen={};
    for(const [a,b] of [['astrid','pulseforge-reactor'],['vera-strike','pulseforge-reactor'],['guy','astrid'],['pulseforge-reactor','vera-strike']]){
        const match=createMatch(project,{ids:[a,b],stageId:'guy-dojo',bots:[true,true],
            training:{enabled:true,infiniteHealth:true,infiniteBoth:true},
            observe:e=>{if(e.kind==='action')seen[e.move]=(seen[e.move]??0)+1;}});
        for(let tick=0;tick<3600;tick++)match.step();
    }
    for(const move of ['wing-shot','ascension','violet-dive','violet-rush','pulse-beam','smoke-veil'])
        assert.ok(seen[move]>0,move+' used: '+JSON.stringify(seen));
});
