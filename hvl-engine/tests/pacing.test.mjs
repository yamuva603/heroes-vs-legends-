import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {SHAKEN,breathOf,easeOf} from '../core/pacing.mjs';

const base=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const arcade={...base,rules:{...base.rules,arcadeImpact:true}};
// One button lands on a standing opponent who holds `reply` from then on.
function exchange(id,button,reply,project=arcade){
    const match=createMatch(project,{ids:[id,'guy']}),[a,b]=match.state.fighters;
    b.x=a.x+a.spec.push+b.spec.push+10;
    let hit=null,free=null;
    for(let tick=0;tick<120;tick++){
        match.step({press:tick===2?[button]:[]},hit===null?{}:reply(tick));
        if(hit===null&&b.state==='hit')hit=tick;
        if(hit!==null&&free===null&&!b.stun)free=tick;
        if(free!==null&&b.spec.moves[b.state])return {free,swung:tick,b,match};
        if(free!==null&&tick-free>40)break;
    }
    return {hit,free,swung:null,b,match};
}
const mash=tick=>({press:tick%2?['lp']:[]});

test('nobody swings straight back out of a hit, and harder hits last longer',()=>{
    for(const {id} of arcade.characters){
        const wait=button=>{const {free,swung}=exchange(id,button,mash);assert(swung!==null,id+' '+button);return swung-free;};
        const light=wait('lp'),heavy=wait('hp');
        assert(light>=SHAKEN.light-1&&light<=SHAKEN.light+3,id+' light '+light);
        assert(heavy>=SHAKEN.heavy-1&&heavy<=SHAKEN.heavy+3,id+' heavy '+heavy);
    }
});

test('a shaken fighter can still guard, walk and jump at once',()=>{
    const moved=exchange('guy','hp',()=>({right:true}));
    assert(moved.b.vx>0);
    const match=createMatch(arcade,{ids:['guy','guy']}),b=match.state.fighters[1];
    b.shaken=18;
    match.step({},{press:['jump']});match.step();
    assert(b.y<0);
    const close=createMatch(arcade,{ids:['guy','guy']}),[a,d]=close.state.fighters;
    d.x=a.x+a.spec.push+d.spec.push+10;
    close.step({press:['lp']},{});d.shaken=18;
    for(let tick=0;tick<14&&!/^block/.test(d.state);tick++)close.step({},{right:true});
    assert(/^block/.test(d.state));assert.equal(d.shaken,undefined,'a block gives the turn back');
});

test('a full-bar super is still a way out, and the classic rules are untouched',()=>{
    const match=createMatch(arcade,{ids:['guy','guy']}),b=match.state.fighters[1];
    b.shaken=18;b.meter=100;
    match.step({},{press:['hp','hk']});match.step();
    assert(b.finisher);
    const {free,swung}=exchange('guy','hp',mash,base);
    assert(swung-free<=2);
});

test('better CPUs breathe less and crowd more',()=>{
    const levels=['easy','normal','hard','expert','nightmare'];
    const breath=levels.map(level=>breathOf(level,.5));
    assert.deepEqual([...breath].sort((x,y)=>y-x),breath);
    assert.equal(easeOf('easy',.5),22);assert.equal(easeOf('nightmare',.5),null);
});

test('a CPU that was hit covers up before it attacks',()=>{
    for(const cpuLevel of ['easy','normal','nightmare']){
        const {free,swung}=(()=>{
            const match=createMatch(arcade,{ids:['guy','vera-strike'],bots:[false,true],cpuLevel}),b=match.state.fighters[1];
            b.state='hit';b.stun=10;b.shaken=SHAKEN.heavy;
            let free=null;
            for(let tick=0;tick<240;tick++){
                match.step();
                if(free===null&&!b.stun)free=tick;
                if(free!==null&&b.spec.moves[b.state])return {free,swung:tick};
            }
            return {free,swung:Infinity};
        })();
        assert(swung-free>=SHAKEN.heavy-1,cpuLevel+' '+(swung-free));
    }
});
