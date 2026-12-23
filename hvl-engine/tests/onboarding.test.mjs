import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SETUP_ACTIONS,assign,boundTo,readMap,keyAllowed,padAllowed} from '../button-setup.mjs';
import {LESSONS,TUTORIAL,createTutorial,promptFor,tutorialView} from '../tutorial.mjs';
import {createVersionWatch} from '../game-version.mjs';
import {createMatch} from '../core/engine.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const project=JSON.parse(read('../project.json'));
const p1={KeyA:'left',KeyD:'right',KeyS:'down',KeyW:'jump',KeyU:'lp',KeyI:'mp',KeyO:'arcade-heavy',KeyL:'assist',KeyF:'assist'};
const p2={ArrowLeft:'left',Numpad4:'lp',Numpad6:'hp'};

test('choosing a button that is taken swaps the two, so nothing is left without one',()=>{
    const [next]=assign([p1,p2],0,'mp','KeyU');
    assert.equal(next.KeyU,'mp');assert.equal(next.KeyI,'lp');
    assert.equal(p1.KeyU,'lp','the old map is untouched');
    // A free key simply replaces every key the action had.
    const [free]=assign([p1,p2],0,'assist','KeyQ');
    assert.deepEqual(boundTo(free,'assist'),['KeyQ']);
    // Taking one of an action's two keys leaves it the other.
    const [spare]=assign([p1,p2],0,'lp','KeyL');
    assert.deepEqual(boundTo(spare,'assist'),['KeyF']);assert.equal(spare.KeyU,undefined);
    // Choosing the key it already has changes nothing.
    assert.deepEqual(assign([p1,p2],0,'lp','KeyU'),[p1,p2]);
});

test('the two players share one keyboard, and heavy punch keeps its own name per side',()=>{
    const [one,two]=assign([p1,p2],0,'lp','Numpad4');
    assert.equal(one.Numpad4,'lp');assert.equal(two.Numpad4,undefined);assert.equal(two.KeyU,'lp','Player 2 gets the key that was let go');
    const [heavy]=assign([p1,p2],0,'hp','KeyZ');
    assert.equal(heavy.KeyZ,'arcade-heavy');assert.equal(heavy.KeyO,undefined);
    assert.equal(assign([p1,p2],1,'hp','KeyZ')[1].KeyZ,'hp');
});

test('pause and browser keys cannot be chosen, and broken saves fall back to the normal buttons',()=>{
    for(const code of ['Escape','F5','F11','MetaLeft',''])assert(!keyAllowed(code),code);
    for(const code of ['KeyQ','Space','Enter','Numpad5','ShiftLeft'])assert(keyAllowed(code),code);
    assert(!padAllowed(9));assert(padAllowed(0));
    for(const bad of [null,'x',[],{},{Escape:'lp'},{KeyA:'explode'}])assert.equal(readMap(bad,'keys'),null);
    assert.deepEqual(readMap({KeyA:'lp',Escape:'hp'},'keys'),{KeyA:'lp'});
    assert.deepEqual(readMap({0:'lp',9:'hp'},'pad'),{0:'lp'});
    assert.equal(new Set(SETUP_ACTIONS.map(([id])=>id)).size,SETUP_ACTIONS.length);
});

test('lessons move on once every goal is met, after a moment of praise',()=>{
    const lesson=createTutorial(),still={toward:false,away:false,air:false,crouch:false,dash:false};
    for(let i=0;i<24;i++)lesson.tick({...still,toward:true});
    assert.deepEqual(lesson.counts,[24,0]);assert(!lesson.cleared);
    for(let i=0;i<24;i++)lesson.tick({...still,away:true});
    assert(lesson.cleared);
    let moved=false;for(let i=0;i<lesson.PRAISE;i++)moved=lesson.tick(still)||moved;
    assert(moved);assert.equal(lesson.lesson.id,'jump');
    // One long jump counts once; being in the air already doesn't count.
    lesson.tick({...still,air:true});assert.equal(lesson.counts[0],0);
    lesson.tick(still);lesson.tick({...still,air:true});lesson.tick({...still,air:true});
    assert.equal(lesson.counts[0],1);
    while(!lesson.finished)lesson.skip();
    assert.equal(lesson.lesson,null);assert.equal(lesson.tick(still),false);
});

// Plays the lesson's own inputs in a real fight and checks the engine reports them.
function play(id,frames,{gap=70,...training}={}){
    const lesson=LESSONS.find(item=>item.id===id),tutorial=createTutorial([lesson]);
    const match=createMatch(project,{ids:[TUTORIAL.player,TUTORIAL.rival],
        training:{enabled:true,infiniteHealth:true,infiniteBoth:true,spacing:gap,dummy:lesson.dummy??'idle',infiniteMeter:!!lesson.meter,...training}});
    const signature=match.state.fighters[0].spec.signature;
    match.setObserver(event=>tutorial.observe({...event,signature}));
    for(let tick=0;tick<900&&!tutorial.cleared&&!tutorial.finished;tick++){
        const input={press:[],held:[],release:[],...frames(tick,match)};
        match.step(input,{press:[],held:[],release:[]});
        tutorial.tick(tutorialView(match,input));
    }
    return tutorial.cleared;
}
const every=(n,button,extra={})=>tick=>tick%n===0?{press:[button],held:[button],...extra}:extra;
test('every lesson can be passed with the tutorial fighter',()=>{
    assert(play('walk',tick=>tick%60<30?{left:true}:{right:true},{gap:200}),'walk');
    assert(play('jump',tick=>tick===5?{press:['jump'],held:['jump']}:tick<60?{}:{down:true}),'jump');
    assert(play('dash',every(60,'dash'),{gap:320}),'dash');
    assert(play('punch',(tick,match)=>({...(match.state.fighters[1].x-match.state.fighters[0].x>75?{right:true}:{}),...every(50,tick%100<50?'lp':'hp')(tick)})),'punch');
    assert(play('kick',(tick,match)=>({...(match.state.fighters[1].x-match.state.fighters[0].x>75?{right:true}:{}),...every(60,'lk')(tick)})),'kick');
    assert(play('block',(tick,match)=>match.state.fighters[0].facing===1?{left:true}:{right:true}),'block');
    assert(play('throw',(tick,match)=>({...(match.state.fighters[1].x-match.state.fighters[0].x>62?{right:true}:{}),...every(60,'throw')(tick)}),{gap:60}),'throw');
    assert(play('special',every(120,'special')),'special');
    assert(play('super',every(120,'signature')),'super');
    assert(play('combo',tick=>tick===2?{press:['lp']}:tick===12?{press:['mp']}:tick===28?{press:['hp']}:{}),'combo');
});

test('the tutorial names the player\'s own buttons and follows which way they face',()=>{
    assert.equal(promptFor('lp',{keys:{KeyQ:'lp'}}).key,'Q');
    assert.equal(promptFor('hp',{keys:p1}).key,'O');
    assert.equal(promptFor('toward',{keys:p1,facing:1}).key,'D');assert.equal(promptFor('toward',{keys:p1,facing:-1}).key,'A');
    assert.equal(promptFor('down+toward',{keys:p1}).key,'S + D');
    assert.equal(promptFor('down+toward',{device:'pad'}).key,'↘');assert.equal(promptFor('down+toward',{device:'pad',facing:-1}).key,'↙');
    assert.equal(promptFor('lp',{device:'pad',pad:{2:'lp'}}).key,'X');
    assert.equal(promptFor('special',{device:'touch'}).key,'SP');
    assert.equal(promptFor('lp',{keys:{}}).key,'Not set');
});

test('a newer version is noticed once, and being offline is not an error',async()=>{
    let time=0,answer='a1',asked=0;const seen=[];
    const watch=createVersionWatch({current:'a1',now:()=>time,latest:async()=>{asked++;if(!answer)throw Error('offline');return answer;},onNew:version=>seen.push(version)});
    await watch.check();assert.equal(asked,1);
    await watch.check();assert.equal(asked,1,'not again straight away');
    answer=null;time+=60000;await watch.check();
    answer='b2';time+=60000;await watch.check();time+=60000;await watch.check();
    assert.deepEqual(seen,['b2']);assert.equal(asked,3);
    const local=createVersionWatch({current:'',latest:()=>{throw Error('never asked');},onNew:()=>seen.push('x')});
    await local.check();assert.equal(seen.length,1);
    assert(read('../index.html').includes('<meta name="game-version" content="">'),'the stamp the publish workflow fills in');
});
