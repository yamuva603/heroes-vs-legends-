import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {FINISHERS} from '../core/fighter-traits.mjs';
import {SUPER_PAUSE,SPECIAL_PAUSE,holdClocks,pauseOf} from '../core/arcade-rules.mjs';
import {CLOSE_UPS,closeUpOf,nameLines} from '../core/super-cinema.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const fight=(id,gap=70)=>{
    const match=createMatch(arcade,{ids:[id,id==='lion-blade'?'guy':'lion-blade']}),[a,b]=match.state.fighters;
    b.x=a.x+gap;a.meter=100;return {...match,a,b,s:match.state};
};

test('every full-power super stops the fight, then ends on one huge hit',()=>{
    for(const {id} of project.characters){
        const {s,step,a,b}=fight(id),life=b.life;
        step({press:['hp','hk']});
        assert.deepEqual([s.cinema.side,s.cinema.name,s.cinema.length],[0,FINISHERS[id].name,SUPER_PAUSE],id);
        const x=b.x,age=a.age;
        for(let i=0;i<SUPER_PAUSE;i++){step({},{left:true,press:['lp']});assert(b.x===x&&a.age===age&&b.life===life,id+' moved during the cut-in');}
        const hits=[];
        for(let i=0;i<150;i++){step();hits.push(...s.events.filter(e=>e.kind==='hit'&&e.target===1));}
        assert(hits.length,id);
        assert.equal(hits.filter(e=>e.strength==='super').length,1,id);
        assert.equal(hits.at(-1).strength,'super',id);
        assert.equal(hits.reduce((sum,e)=>sum+e.damage,0),life-b.life,id);
    }
});

test('the cut-in gives the opponent no extra time to block, but a guard held before it counts',()=>{
    for(const {id} of project.characters)for(const early of [true,false]){
        // Overload's dashes through to the other side of a guard.
        if(early&&project.characters.find(c=>c.id===id).moves[FINISHERS[id].move].passThrough)continue;
        const {s,step,a,b}=fight(id),guard={right:true},life=b.life,kinds=[];
        if(early)for(let i=0;i<3;i++){step({},guard);b.x=a.x+70;}
        step({press:['hp','hk']},early?guard:{});
        for(let i=0;i<110;i++){step({},guard);kinds.push(...s.events.map(e=>e.kind));}
        assert.equal(b.life<life,!early,id+' '+early);
        assert.equal(kinds.includes('block'),early,id+' '+early);
    }
});

test('signatures that cost half the meter get a shorter cut-in, free ones none',()=>{
    for(const spec of project.characters){
        const move=spec.moves[spec.signature],{s,step}=fight(spec.id);
        step({press:['signature']});
        assert.equal(s.cinema?.length??0,(move.cost??0)>=50?SPECIAL_PAUSE:0,spec.id);
    }
    assert.equal(pauseOf({cost:0},true),SUPER_PAUSE);
});

test('the pause eats no combo time, power or cooldown',()=>{
    const a={comboUntil:120,hotUntil:90,formUntil:400,smokeClone:{until:130},moveReady:{x:150,y:80}};
    holdClocks(a,42,100);
    assert.deepEqual(a,{comboUntil:162,hotUntil:90,formUntil:442,smokeClone:{until:172},moveReady:{x:192,y:80}});
});

test('the cut-in falls back to the portrait and splits long names evenly',()=>{
    for(const {id} of project.characters)
        assert.equal(closeUpOf(id),CLOSE_UPS.includes(id)?'assets/supers/'+id+'.png':'assets/portraits/'+id+'.png');
    assert.deepEqual(nameLines('Ghost Cross'),['GHOST','CROSS']);
    assert.deepEqual(nameLines("King's Fall"),["KING'S",'FALL']);
    assert.deepEqual(nameLines('Meltdown'),['MELTDOWN']);
});
