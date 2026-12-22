import test from 'node:test';
import assert from 'node:assert/strict';
import {quickMatch} from '../relay.mjs';
import {recordOnline,onlineRecords} from '../leaderboard.mjs';
import {makeRoomCode,cleanRoomCode,ROOM_LETTERS,ROOM_LENGTH,publishPacket,connectPacket,subscribePacket,readPackets} from '../relay.mjs';

test('room codes are five easy-to-read characters and tidy up what was typed',()=>{
    let seed=7;const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    for(let i=0;i<200;i++){
        const code=makeRoomCode(random);
        assert.equal(code.length,ROOM_LENGTH);
        assert.ok([...code].every(char=>ROOM_LETTERS.includes(char)),code);
        assert.equal(cleanRoomCode(code.toLowerCase()),code);
    }
    for(const char of '01OIL')assert.ok(!ROOM_LETTERS.includes(char),char);
    assert.equal(cleanRoomCode(' k7q-2m '),'K7Q2M');
    assert.equal(cleanRoomCode('k7q 2m'),'K7Q2M');
    assert.equal(cleanRoomCode('K7Q2'),null);
    assert.equal(cleanRoomCode('K7Q2O'),null);
});

test('MQTT packets carry long invite codes and split back out of a stream',()=>{
    const invite='MM1-'+'x'.repeat(1800);
    const one=publishPacket('mythsmayhem/v1/K7Q2M/offer',JSON.stringify({g:'a',code:invite}));
    const two=publishPacket('mythsmayhem/v1/K7Q2M/join','{"g":"b"}');
    const connack=new Uint8Array([0x20,2,0,0]);
    const stream=new Uint8Array([...connack,...one,...two]);
    const seen=[];
    // Delivered in awkward pieces, as a websocket may.
    let left=new Uint8Array(0),from=0;
    for(const cut of [3,10,700,stream.length]){
        const part=stream.slice(from,cut);from=cut;
        const joined=new Uint8Array(left.length+part.length);joined.set(left);joined.set(part,left.length);
        left=readPackets(joined,(topic,message,refused)=>seen.push(topic===null?['connack',refused]:[topic,message.length]));
    }
    assert.equal(left.length,0);
    assert.deepEqual(seen,[['connack',0],['mythsmayhem/v1/K7Q2M/offer',JSON.stringify({g:'a',code:invite}).length],['mythsmayhem/v1/K7Q2M/join',9]]);
    assert.equal(connectPacket('mm1')[0],0x10);
    assert.equal(subscribePacket(1,'t')[0],0x82);
});

test('Quick Match pairs compatible clients once despite duplicate messages and closes on cancel',async()=>{
    const clients=new Set(),messages=[],pairs=[];
    const open=async receive=>{
        const client={
            subscribe(topic){client.topic=topic;clients.add(client);},
            publish(topic,text){
                for(const c of clients)if(c.topic===topic)
                    for(let i=0;i<2;i++)messages.push(()=>c.receive(topic,text));
            },
            close(){clients.delete(client);},receive,
        };
        return client;
    };
    const handles=[];
    try{
        for(const [version,n] of [['v2',0],['v1',.1],['v1',.2],['v1',.3]]){
            handles.push(await quickMatch(version,p=>pairs.push(p),{open,random:()=>n}));
        }
        for(let i=0;i<500&&messages.length;i++)messages.shift()();
        assert.equal(pairs.length,2);
        assert.notEqual(pairs[0].host,pairs[1].host);
        assert.equal(pairs[0].code,pairs[1].code);
        assert.equal(clients.size,2);
    }finally{for(const handle of handles)handle.close();}
    assert.equal(clients.size,0);
});

test('leaving Quick Match during broker setup never advertises a search',async()=>{
    const controller=new AbortController();
    let closed=false;
    const request=quickMatch('version',()=>assert.fail('unexpected pair'),{
        open:async()=>({close(){closed=true;}}),signal:controller.signal,
    });
    controller.abort();
    await request;
    assert.ok(closed);
});

test('local online records rank by fighter wins and ignore unfinished matches',()=>{
    const data=new Map();
    const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
    const roster=[{name:'Guy',id:'guy'},{name:'Astrid',id:'astrid'}];
    for(const result of ['win','loss','draw'])assert.ok(recordOnline('guy',result,storage));
    assert.equal(recordOnline('astrid','disconnect',storage),false);
    const [first,second]=onlineRecords(roster,storage);
    assert.equal(first.name,'Guy');
    assert.equal(first.total,3);
    assert.equal(first.rate,1/3);
    assert.equal(second.total,0);
    assert.equal(recordOnline('guy','win',{}),false);
});

test('online rematch, reconnect and invite links stay wired up',async()=>{
    const {readFileSync}=await import('node:fs');
    const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
    const online=read('online.mjs'),app=read('app.mjs'),relay=read('relay.mjs'),screens=read('match-screens.mjs');
    // Both pick Rematch to go again; either picking the lobby takes both there.
    assert.match(screens,/online\?\[\{id:'rematch',label:'Rematch'\},\{id:'lobby'/);
    assert.match(app,/after\.mine==='rematch'&&after\.theirs==='rematch'\)\{online\.after=null;startNetplay\(online\.last\)/);
    // A dropped link (not a goodbye) re-hosts or re-joins the same room code.
    assert.match(relay,/export async function hostRoom\(offerCode,onAnswer,room=makeRoomCode\(\),channel=''\)/);
    assert.match(online,/if\(was\.side===0\)startHost\(was\.code\);else joinRoomCode\(was\.code,6\);/);
    assert.match(read('peer.mjs'),/finish\('bye'\)/);
    assert.match(app,/lobby\.dropped\('Your friend left or the connection dropped\.',why\)/);
    // The Host button must not hand its click event to startHost as a room.
    assert.match(online,/button\('Host a match',\(\)=>startHost\(\)/);
    // Invite links: #join=CODE opens straight into joining.
    assert.match(online,/'#join='\+code/);
    assert.match(app,/#join=\(\[A-Za-z0-9\]\{5\}\)/);
    assert.match(app,/window\.history\.replaceState/);
});

test('loading: a boot screen until the menu is ready, and the VS splash waits for the fighters',async()=>{
    const {readFileSync}=await import('node:fs');
    const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
    const app=read('app.mjs'),menu=read('menu.mjs'),html=read('index.html'),render=read('core/render.mjs');
    assert.match(html,/<div id="boot" class="boot"/);
    assert.match(app,/document\.getElementById\('boot'\)\?\.remove\(\);/);
    assert.match(render,/return \[\.\.\.assets\];/);
    assert.match(app,/warming\.push\(\.\.\.preloadFighter\(spec,cache\)\?\?\[\]\)/);
    assert.match(app,/loaded:warmProgress/);
    assert.match(menu,/if\(share<1&&performance\.now\(\)-launchWait<20000\)/);
});

test('spectators knock on the room\'s watch channel and replay the host\'s inputs',async()=>{
    const {readFileSync}=await import('node:fs');
    const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
    const online=read('online.mjs'),app=read('app.mjs'),relay=read('relay.mjs'),screens=read('match-screens.mjs');
    assert.match(relay,/export async function hostRoom\(offerCode,onAnswer,room=makeRoomCode\(\),channel=''\)/);
    assert.match(relay,/TOPIC\+room\+'\/'\+channel\+'join'/);
    assert.match(online,/\},code,'w'\);/);
    assert.match(online,/\},15000,'w'\);/);
    assert.match(online,/if\(side===0&&code\)openWatchers\(code\);/);
    // The host logs every confirmed frame and sends it on in small batches.
    assert.match(app,/if\(netplay\.side===0\)\{netplay\.log\.push\(structuredClone\(inputs\)\);if\(netplay\.log\.length-netplay\.sent>=4\)flushWatchers\(\);\}/);
    assert.match(app,/function finishMatch\(\)\{\n    const winner=flow\.winner;\n    flushWatchers\(\);/);
    // A late spectator gets every frame so far and catches up.
    assert.match(app,/live\.send\(\{t:'w-in',n:netplay\.number,from:0,frames:netplay\.log\}\)/);
    assert.match(app,/spectate\?\.queue\.length>20/);
    assert.match(app,/const inputs=netplay\?netplayInputs\(\):spectate\?spectateInputs\(\):\[readInput\(0\),readInput\(1\)\];/);
    assert.match(screens,/choices:spectator\?\[\{id:'leave',label:'Stop Watching'\}\]/);
});
