import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {fightCameraCenter} from '../core/render.mjs';
import {smartSparInput} from '../core/smart-spar.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const opponentIds=['guy','pulseforge-reactor'];

test('Guy can chain jab, knee, advancing cut and crossbow against either fighter in either direction',()=>{
    for(const defender of opponentIds)for(const side of [0,1]){
        const ids=side===0?['guy',defender]:[defender,'guy'];
        const hits=[];
        const match=createMatch(project,{ids,stageId:'tokyo-station',observe:e=>{
            if(e.side===side&&e.outcome==='hit')hits.push([e.move,e.combo,e.comboDamage]);
        }});
        const [a,b]=match.state.fighters;
        b.x=a.x+64;
        const route=[
            ['lp',{press:['lp']}],['lk',{press:['lk']}],
            ['advancing-cut',{[side===0?'right':'left']:true,press:['arcade-heavy']}],
            ['special',{press:['special']}],
        ];
        for(const [move,input] of route){
            const inputs=[{},{}];inputs[side]=input;
            match.step(...inputs);
            for(let tick=0;tick<42&&!hits.some(([what])=>what===move);tick++)match.step();
            assert.equal(hits.at(-1)?.[0],move);
        }
        assert.deepEqual(hits.map(([,combo])=>combo),[1,2,3,4]);
        // 0.4 damage multiplier; Guy deals 10% more since the five-fighter balance pass (was 85).
        assert.equal(hits.at(-1)[2],93);
    }
});

test('the corner camera keeps space beyond both fighter positions during fast tracking',()=>{
    const width=1340,half=366,pad=110;
    for(const [left,right,previous] of [[27,79,670],[1261,1313,670],[390,890,670]]){
        const camera=fightCameraCenter(width,half,pad,left,right,previous,.25);
        assert(left>=camera-half+pad&&right<=camera+half-pad);
    }
    assert.equal(fightCameraCenter(500,400,0,30,450,undefined,.25),250);
});

test('careful CPU waits through protected wake-up and avoids panic throws into active normals',()=>{
    const match=createMatch(project,{ids:opponentIds,stageId:'tokyo-station'});
    const [guy,pulse]=match.state.fighters;
    pulse.x=guy.x+55;
    guy.y=-43;guy.vy=10;
    pulse.state='knockdown';pulse.stun=7;
    assert(smartSparInput(guy,pulse,match.state,0,false).press?.includes('hk'));
    assert.deepEqual(smartSparInput(guy,pulse,match.state,0,true),{});
    guy.y=0;guy.vy=0;guy.state='lp';guy.age=1;
    pulse.state='idle';pulse.stun=0;
    match.state.tick=65;
    assert(smartSparInput(pulse,guy,match.state,1,false).press?.includes('throw'));
    assert(!smartSparInput(pulse,guy,match.state,1,true).press?.includes('throw'));
});

test('two CPU fighters can spar with full health on both sides in training',()=>{
    const match=createMatch(project,{ids:opponentIds,stageId:'tokyo-station',bots:[true,true],
        training:{enabled:true,infiniteHealth:true,infiniteBoth:true}});
    // Lively CPUs space out and guard, so give the opening exchanges time.
    for(let tick=0;tick<1200;tick++)match.step();
    assert(match.state.fighters.every(actor=>actor.life===actor.spec.life));
    assert(match.state.fighters.every(actor=>actor.lastDamage>0));
});
