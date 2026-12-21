import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createMatch} from '../core/engine.mjs';
import {visualPose} from '../core/render.mjs';

const project=JSON.parse(await readFile(new URL('../project.json',import.meta.url)));
const fighter=project.characters.find(c=>c.id==='overload');
const match=()=>createMatch(project,{ids:['overload','guy']});

test('Overload has one scale, one anchor and every active tick shows contact in both directions',()=>{
    assert.equal(Object.keys(fighter.animations).length,44);
    const spec=match().state.fighters[0].spec;
    assert.equal(Object.keys(spec.moves).length,32);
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
            assert.match(f.image,/^assets\/overload\/(arcade-(pair|return|windup)|footwork|mobility|specials|abilities(-ii)?|technique|strikes|normals|armed)\.png$/);
            assert.ok(f.scaleX>0&&f.scaleX===f.scaleY&&f.crop&&f.offset&&f.pose);
            if(m)assert.equal(f.phase==='contact',age>=m.startup&&age<m.startup+m.active,name);
        }
    }
});

test('Crimson Slash connects at sword range and misses beyond it in both directions',()=>{
    for(const facing of [-1,1])for(const gap of [165,225]){
        const game=createMatch(project,{ids:['overload','astrid']});
        const [actor,target]=game.state.fighters;
        actor.x=720;target.x=actor.x+gap*facing;
        game.step();
        assert.equal(actor.facing,facing);
        const hp=actor.spec.moves.hp;
        const frame=visualPose(actor.spec,'hp',hp.startup,facing).sample.frame;
        assert.equal(frame.pose,'slash');
        assert.equal(frame.image,'assets/overload/arcade-pair.png');
        const life=target.life;
        game.step({press:['hp']});
        for(let i=0;i<60;i++)game.step();
        assert.equal(target.life<life,gap===165,'gap '+gap+' facing '+facing);
        assert.equal(actor.state,'idle');
    }
});

test('Overload commands enter all 32 attack states facing either way, including low and air attacks',()=>{
    const moves=Object.keys(match().state.fighters[0].spec.moves);
    for(const facing of [1,-1])for(const name of moves){
        const game=match(),[a,b]=game.state.fighters;
        if(facing===-1){[a.x,b.x]=[b.x,a.x];a.facing=-1;b.facing=1;}
        game.step({down:true});
        assert.equal(a.state,'crouch');
        if(name.includes('air-')||['ash-vault','flash-cut'].includes(name)){
            game.step({press:['jump']});
            for(let i=0;i<8;i++)game.step({});
            assert.ok(a.y<0);
        }
        const input=fighter.commands.find(cmd=>cmd.action===name&&!cmd.motion);
        const back=name.includes('reverse')||input?.direction==='4';
        const forward=name==='air-throw'||['6','3'].includes(input?.direction);
        const down=name.startsWith('crouch-')||['2','3'].includes(input?.direction);
        const key=input?.buttons[0]??name.split('-').at(-1);
        a.meter=100;
        game.step({left:facing===1?back:forward,right:facing===1?forward:back,down,press:[key]});
        assert.equal(a.state,name,name+' facing '+facing);
    }
});
