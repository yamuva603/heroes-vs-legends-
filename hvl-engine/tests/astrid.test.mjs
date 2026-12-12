import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['astrid','pulseforge-reactor'],stageId:'guy-dojo'};
const wait=(match,predicate,limit=160)=>{for(let i=0;i<limit&&!predicate();i++)match.step();assert(predicate());};

test('Astrid presentation uses the refreshed idle set and calibrated shared anchor',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert.equal(astrid.scale,.84);
    assert.equal(astrid.animations.idle.frames.length,4);
    assert.deepEqual(astrid.animations.idle.frames.map(frame=>frame.image),[
        'assets/astrid/ready-alt.png',
        'assets/astrid/idle-b.png',
        'assets/astrid/idle-c.png',
        'assets/astrid/idle-d.png',
    ]);
    assert.deepEqual(astrid.animations.idle.frames[0].anchor,[144,236]);
    assert.equal(astrid.moves['crouch-hk'].name,'Spear Sweep');
    for(const clip of Object.values(astrid.animations))for(const frame of clip.frames)
        assert.deepEqual(frame.anchor,[144,236]);
});

test('Ascension spends meter, allows steering and ends on a timer',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    match.step({press:['signature']});
    assert.equal(astrid.state,'idle');
    target.x=astrid.x+400;astrid.meter=80;
    match.step({press:['signature']});
    assert.equal(astrid.meter,40);
    wait(match,()=>astrid.flightUntil&&astrid.state==='jump');
    const origin=astrid.x,altitude=astrid.y;
    for(let tick=0;tick<12;tick++)match.step({right:true,up:true});
    assert(astrid.x>origin&&astrid.y<altitude);
    const until=astrid.flightUntil;
    wait(match,()=>match.state.tick>=until&&astrid.flightUntil===undefined);
    wait(match,()=>astrid.y===0);
});

test('Wingspear is exclusive to flight and hits at spear range',()=>{
    for(const side of [0,1]){
        const contacts=[];
        const match=createMatch(project,{...setup,ids:side?[...setup.ids].reverse():setup.ids,observe:e=>{
            if(e.side===side&&e.outcome==='hit')contacts.push(e.move);
        }});
        const [left,right]=match.state.fighters,astrid=match.state.fighters[side];
        right.x=left.x+126;astrid.meter=80;
        const step=input=>match.step(...(side?[{},input]:[input,{}]));
        astrid.y=-34;step({press:['hp']});assert.equal(astrid.state,'air-hp');
        wait(match,()=>astrid.y===0&&astrid.state==='idle');
        step({press:['signature']});
        wait(match,()=>astrid.flightUntil&&astrid.state==='jump');
        step({press:['hp']});
        assert.equal(astrid.state,'wingspear');
        wait(match,()=>contacts.includes('wingspear'));
    }
});

test('a clean opponent hit ends Ascension',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    target.x=astrid.x+58;astrid.meter=80;
    match.step({press:['signature']});
    wait(match,()=>astrid.flightUntil);
    match.step({}, {press:['hp']});
    wait(match,()=>astrid.state==='hit');
    assert.equal(astrid.flightUntil,undefined);
});

test('Celestial Spear Throw launches a visible spear projectile',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    target.x=astrid.x+240;
    match.step({down:true});
    match.step({down:true,right:true});
    match.step({right:true,press:['lp']});
    wait(match,()=>match.state.projectiles.length===1,40);
    assert.equal(astrid.spec.moves.special.name,'Celestial Spear Throw');
    assert.equal(match.state.projectiles[0].spec.visual.frames[0].image,'assets/astrid/spear-projectile.png');
    wait(match,()=>match.state.projectiles.length===0,80);
    assert(target.life<target.spec.life);
});
