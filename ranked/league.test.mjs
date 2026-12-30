import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLeague} from './league.mjs';
const project=JSON.parse(readFileSync(new URL('../hvl-engine/project.json',import.meta.url)));
const idle={press:[],held:[],release:[]};
function setup(file=':memory:'){
    let time=100;
    const l=createLeague(project,file,{now:()=>time,seconds:4,flowOptions:{roundsToWin:1,introTicks:0,outroTicks:0}});
    function queue(c,fighter){
        const token=c.repeat(64);
        const {ticket}=l.request({action:'join',token,version:l.version,fighter});
        return data=>l.request({token,ticket,...data});
    }
    const a=queue('a','guy'),b=queue('b','pulseforge-reactor');
    return {l,a,b,advance:n=>{time+=n;l.sweep();}};
}
test('A simulated match rates once even with lost replies, forged scores and restarts',()=>{
    const dir=mkdtempSync(join(tmpdir(),'hvl-league-')),file=join(dir,'league.db');
    const {l,a,b,advance}=setup(file);
    let opened=l;
    try{
        assert.throws(()=>a({action:'tick',from:10,frames:[idle]}));
        assert.throws(()=>a({action:'tick',from:0,frames:[{...idle,press:['autowin']}]}));
        let end;
        // The round clock pauses during hit-stop. Allow the full sequence
        // of heavy strikes to finish before checking the persisted score.
        for(let i=0;i<600&&!end;i++){
            const input=i<65?{...idle,right:true}:i%14===0?{...idle,press:['hp']}:idle;
            const data={action:'tick',from:i,frames:[input],ack:i};
            a(data);a(data);
            const reply=b({...data,frames:[idle],winner:1,score:99999});
            assert.equal(reply.frames.length,1);
            end=reply.done;advance(17);
        }
        assert.equal(end?.reason,'played');
        assert.equal(end.winner,0);
        assert.equal(a({action:'poll'}).profile.wins,1);
        assert.equal(b({action:'poll'}).profile.losses,1);
        l.close();
        opened=null;
        const reopened=createLeague(project,file);
        opened=reopened;
        const {top}=reopened.request({action:'board'});
        assert.deepEqual(top.map(p=>p.rating),[1016,984]);
    }finally{
        opened?.close();
        rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
    }
});
test('Queue cancellation, session ownership and stalled player forfeit',()=>{
    const {l,a,b,advance}=setup();
    try{
        assert.throws(()=>a({action:'leave',ticket:'stale'}));
        const send={action:'tick',from:0,frames:[idle]};
        a(send);b(send);advance(12000);a({...send,from:1});advance(6500);
        assert.equal(a({action:'poll'}).done.reason,'forfeit');
        assert.equal(b({action:'poll'}).profile.losses,1);
        const token='c'.repeat(64);
        const {ticket}=l.request({action:'join',token,fighter:'astrid',version:l.version});
        l.request({action:'leave',ticket,token});
        assert.equal(l.request({action:'board'}).top.length,2);
    }finally{l.close();}
});
