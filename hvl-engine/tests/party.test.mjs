import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPartyLockstep,createPartyRoom,mergeInputs,ownersOf} from '../core/party.mjs';
import {createPartyHost,joinParty} from '../party.mjs';
import {createMatch} from '../core/engine.mjs';
import {EMPTY_INPUT} from '../core/lockstep.mjs';
import {previewFight} from '../core/prediction.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));
const rules={roster:['a','b','c','d'],stages:6,times:4,time:2};
const press=(...buttons)=>({...EMPTY_INPUT,press:buttons});

test('friends land on two teams, spots swap, and only the host starts',()=>{
    const {state,apply}=createPartyRoom(rules);
    for(const id of [0,1,2,3])assert(apply(id,{k:'join'}));
    assert.deepEqual(state.seats,[0,2,1,3]);
    assert(!apply(4,{k:'join'}),'full');
    assert(apply(1,{k:'seat',to:0}));assert.deepEqual(state.seats,[1,2,0,3]);
    assert(!apply(1,{k:'start'}));assert(apply(0,{k:'start'}));assert.equal(state.phase,'select');
    assert(!apply(1,{k:'seat',to:3}),'seats are fixed once picking starts');
});

test('everyone picks their own fighter, teammates pick different ones, and a rematch needs everybody',()=>{
    const {state,apply}=createPartyRoom(rules);
    for(const id of [0,1,2,3])apply(id,{k:'join'});
    apply(0,{k:'start'});
    assert(apply(0,{k:'pick',id:'a'}));assert(!apply(0,{k:'pick',id:'b'}),'one each');
    assert(!apply(2,{k:'pick',id:'a'}),'the teammate has it');assert(!apply(2,{k:'pick',id:'nobody'}));
    assert(apply(1,{k:'pick',id:'a'}),'the other team can');
    apply(2,{k:'pick',id:'b'});assert.equal(state.phase,'select');
    apply(3,{k:'pick',id:'c'});assert.equal(state.phase,'stage');
    assert.deepEqual(state.picks,['a','b','a','c']);
    assert(!apply(1,{k:'go'}));assert(apply(0,{k:'go'}));assert.equal(state.match,1);
    for(const id of [0,1,2])apply(id,{k:'again',want:'rematch',n:1});
    assert.equal(state.match,1);apply(3,{k:'again',want:'rematch',n:1});assert.equal(state.match,2);
    assert(!apply(1,{k:'again',want:'lobby',n:1}),'a late answer to the last match');
    assert(apply(1,{k:'again',want:'lobby',n:2}));assert.equal(state.phase,'select');
    assert(apply(3,{k:'leave'}));assert.equal(state.phase,'room');assert(state.note);
});

test('with three players the one on their own has both fighters',()=>{
    assert.deepEqual(ownersOf([0,2,1,null]),[[0,2],[1,1]]);
    assert.equal(ownersOf([0,1,null,null]),null);
    const {state,apply}=createPartyRoom(rules);
    for(const id of [0,1,2])apply(id,{k:'join'});
    apply(0,{k:'start'});apply(0,{k:'pick',id:'a'});apply(2,{k:'pick',id:'b'});
    assert(apply(1,{k:'pick',id:'c'}));assert(apply(1,{k:'pick',id:'d'}));
    assert.equal(state.phase,'stage');assert.deepEqual(state.picks,['a','b','c','d']);
});

test('the player whose fighter is in controls it; the bench can only tag or assist',()=>{
    const owners=[[0,1],[2,3]],inputs={0:press('lp'),1:press('hp','assist'),2:press('mk'),3:press('throw')};
    const teams=[{activeIndex:0},{activeIndex:1}];
    const [one,two]=mergeInputs(inputs,owners,teams);
    assert.deepEqual(one.press,['lp','assist']);
    assert.deepEqual(two.press,['throw'],'the partner is in; the lead\'s kick is ignored');
    assert.deepEqual(mergeInputs({...inputs,3:press('tag')},owners,[teams[0],{activeIndex:0}])[1].press,['mk','tag']);
    // Both fighters are one person's: nothing is mixed in.
    assert.deepEqual(mergeInputs({0:press('special')},[[0,0],[0,0]],teams)[0].press,['special']);
});

test('four computers step one identical fight, and the preview matches it',()=>{
    const pick=[...new Set(project.characters.filter(c=>c.assist).map(c=>c.id))].slice(0,4);
    const teams=[pick.slice(0,2),pick.slice(2)],owners=[[0,2],[1,3]],players=[0,1,2,3];
    const settings={ids:[teams[0][0],teams[1][0]],teams,teamPlay:true,training:{enabled:false}};
    const games=players.map(()=>createMatch(project,settings)),predict=previewFight(project,settings);
    const locks=players.map(player=>createPartyLockstep({player,players}));
    // A tag is refused mid-attack, so everyone stops hitting while the bench asks.
    const script=(id,at)=>({...EMPTY_INPUT,press:at===30+id?['assist']:at>=200&&at<290?(id>1&&at%10===0?['tag']:[]):at%19===id?['lp']:[],
        ...(at%80<40?{right:id%2===0,left:id%2===1}:{})});
    let sent=0;const seen=new Set();
    for(let batch=0;batch<40;batch++){
        const out=locks.map((lock,id)=>Array.from({length:10},(_,i)=>lock.local(script(id,sent+i))));sent+=10;
        assert(!locks[0].needsLocal());assert.deepEqual(locks[0].missing(),[1,2,3]);
        for(const id of players)for(const to of players)if(to!==id)for(const {frame,input} of out[id])locks[to].receive(id,frame,input);
        const ahead=batch%5===0?predict(games[0].state,locks[0].preview().map(inputs=>state=>mergeInputs(inputs,owners,state.teams))):null;
        while(locks[0].ready())for(const id of players){
            games[id].step(...mergeInputs(locks[id].take(),owners,games[id].state.teams));
            for(const event of games[id].state.events)seen.add(event.kind);
        }
        for(const id of [1,2,3])assert.deepEqual(games[id].state,games[0].state);
        if(ahead)assert.deepEqual(ahead.fighters.map(a=>[a.spec.id,a.x,a.life,a.state]),games[0].state.fighters.map(a=>[a.spec.id,a.x,a.life,a.state]));
    }
    assert(seen.has('tag'),'tagged');assert(seen.has('assist'),'assisted');
    assert.deepEqual(games[0].state.teams.map(team=>team.activeIndex),[1,1],'both bench players tagged themselves in');
});

test('the host lets friends in one after another, passes inputs on, and frees a leaver\'s spot',async()=>{
    // A pair of links joined in memory, delivered in order.
    const pair=()=>{
        const make=()=>({on:{},onClose:null,closed:false,send(m){if(this.closed)return;const copy=structuredClone(m);queueMicrotask(()=>{if(!this.far.closed)this.far.on[copy.t]?.(copy);});},
            close(){if(this.closed)return;this.closed=true;queueMicrotask(()=>{if(!this.far.closed){this.far.closed=true;this.far.onClose?.('bye');}});}});
        const a=make(),b=make();a.far=b;b.far=a;return [a,b];
    };
    const settle=()=>new Promise(resolve=>setTimeout(resolve,5));
    let door=null,opened=0;
    const states=[];
    const host=createPartyHost({print:'v',rules,onState:state=>states.push(state),now:()=>0,
        offer:async()=>({code:'invite',accept:async link=>link,cancel(){}}),
        open:async(invite,onAnswer,code='ROOM1')=>{opened++;door=onAnswer;return {code,close(){}};}});
    const guests=[];
    async function join(print='v'){
        const [near,far]=pair();void door(near);
        const guest=joinParty(far,{onState(){},onEnd(){guest.ended=true;},now:()=>0});guest.heard=[];
        guest.on.in=message=>guest.heard.push([message.p,message.f]);
        far.send({t:'hello',print});guests.push(guest);await settle();return guest;
    }
    try{
        await settle();assert.equal(host.code,'ROOM1');
        await join();await join();await join();
        assert.deepEqual(host.state.seats,[0,2,1,3]);assert.equal(opened,3,'a full room stops asking');
        assert.deepEqual(guests.map(guest=>guest.player),[1,2,3]);assert.equal(guests[2].code,'ROOM1');
        guests[0].send({t:'in',n:1,f:7,i:EMPTY_INPUT,p:3});await settle();
        assert.deepEqual(guests.map(guest=>guest.heard),[[],[[1,7]],[[1,7]]],'signed by who really sent it, and not echoed');
        for(const guest of guests)guest.heard.length=0;
        host.send({t:'in',n:1,f:8,i:EMPTY_INPUT});await settle();
        assert.deepEqual(guests.map(guest=>guest.heard),[[[0,8]],[[0,8]],[[0,8]]],'the host\'s own inputs count as player 0\'s');
        guests[1].close();await settle();
        assert.deepEqual(host.state.seats,[0,null,1,3]);assert.equal(opened,4,'the free spot can be joined again');
        await join('other');assert.deepEqual(host.state.seats,[0,null,1,3],'a different version gets no spot');
        host.close();await settle();assert(guests[0].ended);
    }finally{host.close();for(const guest of guests)guest.close();}
});
