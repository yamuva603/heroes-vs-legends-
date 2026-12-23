import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultRoute,deviceFor,emptySides,moveSide} from '../side-select.mjs';
import {createMatch} from '../core/engine.mjs';
import {createLockstep,EMPTY_INPUT} from '../core/lockstep.mjs';
import {previewFight} from '../core/prediction.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));

test('a device steps from Player 1 through not playing to Player 2 and stops at the ends',()=>{
    assert.deepEqual([0,-1,1].map(side=>moveSide(side,'right')),[-1,1,1]);
    assert.deepEqual([0,-1,1].map(side=>moveSide(side,'left')),[0,0,-1]);
});

test('both players need a device, and an unplugged controller does not count',()=>{
    assert.deepEqual(emptySides(defaultRoute()),[]);
    assert.deepEqual(emptySides({keys:[0,-1],pads:[1,1]},0),[1]);
    assert.deepEqual(emptySides({keys:[0,-1],pads:[1,1]},1),[]);
    assert.deepEqual(emptySides({keys:[-1,-1],pads:[0,1]},0),[0,1]);
    assert.equal(deviceFor([1,0],0),1);assert.equal(deviceFor([-1,0],1),1,'nobody there: the usual keys');
});

test('online 2 v 2: tags and assists stay identical on both computers, and the preview matches them',()=>{
    const teams=[['guy','overload'],['pulseforge-reactor','ronin-7']].map(team=>team.map(id=>project.characters.some(c=>c.id===id)?id:project.characters.find(c=>!team.includes(c.id)&&c.assist).id));
    const settings={ids:teams.map(team=>team[0]),teams,teamPlay:true,training:{enabled:false}};
    const games=[0,1].map(()=>createMatch(project,settings)),predict=previewFight(project,settings);
    const peers=[0,1].map(side=>createLockstep({side,rollback:10}));
    // A tag is refused mid-attack or while hit, so it is asked for until it lands;
    // its cooldown then outlasts the asking.
    const script=(side,at)=>{
        const press=at===20+side*30?['assist']:at>=200&&at<290?(at%10===0?['tag']:[]):at%23===side?['lp']:[];
        return {...EMPTY_INPUT,press,held:press,...(at%90<45?{right:side===0,left:side===1}:{})};
    };
    let sent=0;const seen=new Set();
    for(let batch=0;batch<60;batch++){
        const messages=peers.map((peer,side)=>Array.from({length:10},(_,i)=>peer.local(script(side,sent+i))));
        sent+=10;
        for(const side of [0,1])for(const {frame,input} of messages[1-side])peers[side].receive(frame,input);
        const ahead=batch%6===0?predict(games[0].state,peers[0].preview()):null;
        while(peers[0].ready()){
            const pair=peers[0].take();assert.deepEqual(pair,peers[1].take());
            for(const game of games){game.step(...structuredClone(pair));}
            for(const event of games[0].state.events)seen.add(event.kind);
        }
        assert.deepEqual(games[0].state,games[1].state);
        if(ahead){
            assert.deepEqual(ahead.teams,games[0].state.teams);
            assert.deepEqual(ahead.fighters.map(a=>[a.spec.id,a.x,a.life,a.state]),games[0].state.fighters.map(a=>[a.spec.id,a.x,a.life,a.state]));
        }
    }
    assert(seen.has('tag'),'someone tagged');assert(seen.has('assist'),'someone called an assist');
    assert.deepEqual(games[0].state.teams.map(team=>team.activeIndex),[1,1]);
});
