import test from 'node:test';
import assert from 'node:assert/strict';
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
