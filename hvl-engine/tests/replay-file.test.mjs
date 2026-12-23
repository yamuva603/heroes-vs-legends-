import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {createMatchReplay} from '../core/match-flow.mjs';
import {replayRecord,replayFileName,packReplay,unpackReplay,REPLAY_EXTENSION} from '../replay-file.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));

test('a saved replay file plays back the same fight',async()=>{
    const settings={ids:['guy','vera-strike'],stageId:'tokyo-station',bots:[false,false],seconds:30,training:{enabled:false}};
    const live=createMatch(project,settings),tape=[];
    const moves=['lp','lk','hp','hk','special'];
    for(let tick=0;tick<500;tick++){
        const input=side=>tick%11===side*5?{press:[moves[(tick>>3)%moves.length]],held:[],release:[],[side?'left':'right']:tick%50<25}:{press:[],held:[],release:[]};
        const frame=[input(0),input(1)];
        tape.push(structuredClone(frame));live.step(...frame);
    }
    const blob=await packReplay(replayRecord({tapes:[tape,null],settings,print:'abc'}));
    assert.ok(blob.size<20000,'a replay file stays small: '+blob.size);
    const record=await unpackReplay(blob);
    assert.equal(record.print,'abc');
    assert.equal(record.tapes.length,1,'empty rounds are left out');
    const replay=createMatchReplay(record.tapes,project,record.settings,{hold:1});
    for(let i=0;i<510&&!replay.done;i++)replay.step();
    const view=match=>match.state.fighters.map(a=>[a.x,a.y,a.life,a.state]);
    assert.deepEqual(view(replay.match),view(live));
    assert.ok(replayFileName(settings).endsWith(REPLAY_EXTENSION));
    assert.match(replayFileName(settings),/^replay-guy-vs-vera-strike-/);
});

test('a file that is not a replay gives a clear message',async()=>{
    let message='';try{await unpackReplay(new Blob(['hello']));}catch(error){message=error.message;}
    assert.match(message,/isn't a Fractured Plains replay/);
});
