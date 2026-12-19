import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createMatch} from '../core/engine.mjs';
import {visualPose} from '../core/render.mjs';

const project=JSON.parse(await readFile(new URL('../project.json',import.meta.url)));
const fighter=project.characters.find(c=>c.id==='overload');
const match=()=>createMatch(project,{ids:['overload','guy']});

test('Overload has one scale, one anchor and every active tick shows contact in both directions',()=>{
    assert.equal(Object.keys(fighter.animations).length,40);
    const spec=match().state.fighters[0].spec;
    assert.equal(Object.keys(spec.moves).length,28);
    for(const [name,clip] of Object.entries(spec.animations)){
        const m=spec.moves[name];
        const end=clip.frames.reduce((t,f)=>t+f.ticks,0);
        if(m)assert.equal(end,m.startup+m.active+m.recovery,name);
        for(let age=0;age<end;age++)for(const facing of [1,-1]){
            const pose=visualPose(spec,name,age,facing);
            const f=pose.sample.frame;
            assert.equal(pose.facing,facing);
            assert.deepEqual(pose.scale,[1,1]);
            assert.deepEqual(f.anchor,[220,280]);
            assert.ok(f.image.startsWith('./assets/overload/'));
            assert.ok(!f.scaleX&&!f.scaleY&&!f.crop&&!f.offset);
            if(m)assert.equal(f.image.includes('-contact'),age>=m.startup&&age<m.startup+m.active,name);
        }
    }
});

test('Overload commands enter all 28 attack states facing either way, including low and air attacks',()=>{
    const moves=Object.keys(match().state.fighters[0].spec.moves);
    for(const facing of [1,-1])for(const name of moves){
        const game=match(),[a,b]=game.state.fighters;
        if(facing===-1){[a.x,b.x]=[b.x,a.x];a.facing=-1;b.facing=1;}
        game.step({down:true});
        assert.equal(a.state,'crouch');
        if(name.includes('air-')||name==='reactor-stomp'){
            game.step({press:['jump']});
            for(let i=0;i<8;i++)game.step({});
            assert.ok(a.y<0);
        }
        const back=name.includes('reverse');
        const forward=['piston-rush','air-throw','reactor-charge','pulse-blast'].includes(name);
        const down=name.startsWith('crouch-')||['pulse-blast','reactor-stomp'].includes(name);
        const key=({'piston-rush':'hp','reactor-stomp':'hk','pulse-beam':'signature',
            'pulse-blast':'special','reactor-charge':'special'})[name]??name.split('-').at(-1);
        game.step({left:facing===1?back:forward,right:facing===1?forward:back,down,press:[key]});
        assert.equal(a.state,name,name+' facing '+facing);
    }
});
