import test from 'node:test';
import assert from 'node:assert/strict';
import {assistCommand,compileCommands,matchCommands} from '../core/commands.mjs';

// Replays a list of [tick,direction] steps into an actor's history (relative
// directions, facing right) and asks which commands a button press at `tick` hits.
const actorWith=steps=>({facing:1,state:'idle',history:steps.map(([tick,relative])=>({tick,relative,absolute:relative}))});
const pad=direction=>({right:'369'.includes(direction),left:'147'.includes(direction),down:'123'.includes(direction),up:'789'.includes(direction),press:['lp']});
const hits=(command,steps,tick,direction)=>matchCommands([assistCommand(command)],actorWith(steps),pad(direction),'lp',tick).length===1;

const fireball={buttons:['lp'],direction:'6',motion:['2','3'],resetOnStart:true,window:24,action:'special'};
const loose={buttons:['lp'],motion:['2','3'],resetOnStart:true,window:24,action:'special'};
const half={buttons:['lp'],motion:['4','1','2','3'],resetOnStart:true,window:30,action:'super'};
const backward={buttons:['lp'],motion:['2','1'],resetOnStart:true,window:24,action:'special'};

test('specials get a longer window and button buffer; dashes keep theirs',()=>{
    const special=assistCommand(fireball);
    assert.equal(special.window,36);
    assert.ok(special.buffer>=14);
    const dash={buttons:[],trigger:'direction',motion:['6','5','6'],direction:'6',window:10,action:'dash'};
    assert.equal(assistCommand(dash),dash);
    const registry=compileCommands({commands:[fireball,dash]},[]);
    assert.ok(registry.find(command=>command.action==='special').assist);
    assert.ok(!registry.find(command=>command.action==='dash').assist);
});

test('a quarter circle still works the strict way',()=>{
    assert.ok(hits(fireball,[[0,'5'],[2,'2'],[5,'3'],[8,'6']],10,'6'));
});

test('crouch then forward with a button stays a forward attack, not a special',()=>{
    assert.ok(!hits(fireball,[[0,'5'],[2,'2'],[6,'6']],10,'6'));
    assert.ok(!hits(loose,[[0,'5'],[2,'2'],[6,'6']],10,'6'));
    assert.ok(!hits(backward,[[0,'5'],[2,'2'],[6,'4']],10,'4'));
    assert.ok(!hits(fireball,[[0,'5'],[2,'2'],[5,'3']],8,'3'),'down-forward with a button stays a crouch attack');
});

test('the button can come a little after the motion ends',()=>{
    assert.equal(assistCommand({...fireball,buffer:10}).buffer,14);
});

test('a slower motion is still read',()=>{
    assert.ok(hits(fireball,[[0,'2'],[20,'3'],[30,'6']],34,'6'));
    assert.ok(!hits(fireball,[[0,'2'],[20,'3'],[30,'6']],50,'6'),'not forever');
});

test('a half circle may skip its middle diagonal',()=>{
    assert.ok(hits(half,[[0,'4'],[4,'2'],[8,'3']],12,'3'));
    assert.ok(hits(half,[[0,'4'],[3,'1'],[6,'2'],[9,'3']],12,'3'));
});

test('a plain crouch or walk is not a special',()=>{
    assert.ok(!hits(fireball,[[0,'2']],4,'2'),'crouch jab stays a crouch jab');
    assert.ok(!hits(fireball,[[0,'6']],4,'6'),'walking jab stays a jab');
    assert.ok(!hits(loose,[[0,'2']],4,'2'));
});
