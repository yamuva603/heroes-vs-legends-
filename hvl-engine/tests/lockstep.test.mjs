import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLockstep,delayForRoundTrip,fightFingerprint,EMPTY_INPUT} from '../core/lockstep.mjs';
import {createMatchFlow} from '../core/match-flow.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));

// Two peers joined by message queues; `lag` holds messages back a few ticks.
function pair(delay,lag=0){
    const peers=[createLockstep({side:0,delay}),createLockstep({side:1,delay})];
    const wires=[[],[]];
    const send=(from,message,now)=>wires[1-from].push({...message,at:now+lag});
    const deliver=(to,now)=>{
        while(wires[to].length&&wires[to][0].at<=now){const m=wires[to].shift();peers[to].receive(m.frame,m.input);}
    };
    return {peers,send,deliver};
}

test('two peers run the same frames with the same inputs, each delayed by the same amount',()=>{
    const {peers,send,deliver}=pair(3,2);
    const ran=[[],[]],script=side=>tick=>({press:tick%7===side?['lp']:[],held:[],release:[]});
    for(let now=0;now<400;now++){
        for(const side of [0,1]){
            const peer=peers[side];deliver(side,now);
            if(peer.needsLocal()){const out=peer.local(script(side)(now));if(out)send(side,out,now);}
            if(peer.ready())ran[side].push(peer.take());
        }
    }
    const shared=Math.min(ran[0].length,ran[1].length);
    assert.ok(shared>300,'both keep running despite the lag');
    assert.deepEqual(ran[0].slice(0,shared),ran[1].slice(0,shared));
    assert.deepEqual(ran[0][0],[EMPTY_INPUT,EMPTY_INPUT],'the first frames are empty on both sides');
});

test('a peer waits for its friend and keeps local presses for the next free frame',()=>{
    const peer=createLockstep({side:0,delay:2});
    const press=name=>({press:[name],held:[],release:[]});
    // Frames 0 and 1 are the empty lead-in; the presses go to frames 2 and 3.
    assert.deepEqual(peer.local(press('hp')),{frame:2,input:press('hp')});peer.take();
    assert.deepEqual(peer.local(press('lp')),{frame:3,input:press('lp')});peer.take();
    peer.local(press('mk'));
    assert.equal(peer.ready(),false,'frame 2 waits for the other side');
    assert.equal(peer.needsLocal(),false,'and reads no more input while it waits');
    assert.equal(peer.local(press('hk')),null);
    peer.receive(2,press('lk'));
    assert.deepEqual(peer.take().map(input=>input.press),[['hp'],['lk']]);
    assert.equal(peer.needsLocal(),true,'the next frame is free again');
});

test('lockstep inputs drive two copies of a real match to the same result',()=>{
    const settings={ids:['guy','vera-strike'],stageId:'tokyo-station',bots:[false,false],seconds:6,training:{enabled:false}};
    const flows=[createMatchFlow(project,settings,{introTicks:10,outroTicks:5}),createMatchFlow(project,settings,{introTicks:10,outroTicks:5})];
    const {peers,send,deliver}=pair(4,3);
    const moves=['lp','lk','hp','hk','special'];
    for(let now=0;now<4000&&flows.some(flow=>flow.phase!=='over');now++){
        for(const side of [0,1]){
            const peer=peers[side];deliver(side,now);
            if(peer.needsLocal()){
                const input=now%9===side*4?{press:[moves[(now>>3)%moves.length]],held:[],release:[],[side?'left':'right']:now%40<20}:{press:[],held:[],release:[]};
                const out=peer.local(input);if(out)send(side,out,now);
            }
            if(peer.ready()&&flows[side].phase!=='over')flows[side].step(...peer.take());
        }
    }
    const view=flow=>({phase:flow.phase,wins:flow.wins,results:flow.results,fighters:flow.match.state.fighters.map(a=>[a.x,a.y,a.life])});
    assert.equal(flows[0].phase,'over');
    assert.deepEqual(view(flows[0]),view(flows[1]));
});

test('input delay follows the round trip, and the fight fingerprint ignores sound',()=>{
    assert.equal(delayForRoundTrip(0),2);
    assert.equal(delayForRoundTrip(80),4);
    assert.equal(delayForRoundTrip(2000),8);
    const quiet={...project,audio:{master:0}};
    assert.equal(fightFingerprint(project),fightFingerprint(quiet));
    assert.notEqual(fightFingerprint(project),fightFingerprint({...project,rules:{...project.rules,roundsToWin:3}}));
});

test('online versus reuses the regular select screens and keeps both browsers on one fight',()=>{
    const menu=readFileSync(new URL('../menu.mjs',import.meta.url),'utf8');
    const app=readFileSync(new URL('../app.mjs',import.meta.url),'utf8');
    // Same hexagon select, stage select and VS splash as offline; only the host starts.
    assert.match(menu,/online\(\{side,send,leave,size=1,round=0\}\)\{[^]*?show\('select'\);/);
    assert.match(menu,/function start\(\)\{\n\s*if\(guest\(\)\)return;/);
    assert.match(menu,/if\(net\)\{paintOnlineSelect\(\);return;\}/);
    // Local training switches never reach an online fight, and the menu's
    // fields never overwrite the message type.
    assert.match(app,/if\(netplay\|\|spectate\)matchSettings\.training=\{enabled:false\};/);
    assert.match(app,/link\.send\(\{\.\.\.message,t:'sel'\}\)/);
    // A tab without animation frames still steps the fight.
    assert.match(app,/if\(now-lastFrame<100\)return;/);
});
