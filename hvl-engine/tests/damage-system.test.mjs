import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createMatch, validate} from '../core/engine.mjs';
const config=JSON.parse(await readFile(new URL('../project.json',import.meta.url)));
const steps=(g,count,a={},b={})=>{for(let n=0;n<count;n++)g.step(a,b);};

// Lands one standing LP from P1 on P2 and returns the damage it did.
function jabDamage(rules,lifeRatio=1){
    const project=structuredClone(config);project.rules={...project.rules,...rules};
    const g=createMatch(project);const [a,b]=g.state.fighters;
    a.x=600;b.x=656;b.life=Math.round(b.spec.life*lifeRatio);
    const before=b.life;
    g.step({press:['lp']});steps(g,a.spec.moves.lp.startup+2);
    return before-b.life;
}

test('the shipped ruleset turns the damage system on',()=>{
    assert.equal(config.rules.damageMultiplier,.4);
    assert.deepEqual(config.rules.guts,{below:.5,floor:.7});
});
test('damage multiplier scales every hit',()=>{
    const full=jabDamage({damageMultiplier:1,guts:undefined});
    const scaled=jabDamage({damageMultiplier:.4,guts:undefined});
    assert.ok(full>0);
    assert.equal(scaled,Math.max(1,Math.round(full/1*.4)));
});
test('guts reduces damage only below the threshold, easing toward the floor',()=>{
    const rules={damageMultiplier:1,guts:{below:.5,floor:.7}};
    const healthy=jabDamage(rules,1),edge=jabDamage(rules,.5),low=jabDamage(rules,.1);
    assert.equal(edge,healthy);
    assert.ok(low<healthy);
    assert.equal(low,Math.round(healthy*(.7+.3*.1/.5)));
});
test('fighters take many more hits before a knockout',()=>{
    // Same CPU vs CPU round with and without the damage system.
    const round=rules=>{
        const project=structuredClone(config);project.rules={...project.rules,...rules};
        let hits=0;
        const g=createMatch(project,{ids:['guy','vera-strike'],stageId:'tokyo-station',bots:[true,true],
            observe:e=>{if(e.outcome==='hit')hits++;}});
        let t=0;for(;t<60*99&&g.state.phase!=='finish';t++)g.step();
        return {t,hits};
    };
    const before=round({damageMultiplier:1,guts:undefined}),after=round({});
    assert.ok(after.hits>=before.hits*2,`hits ${before.hits} -> ${after.hits}`);
    assert.ok(after.t>before.t*2,`ticks ${before.t} -> ${after.t}`);
});
test('invalid guts settings are rejected',()=>{
    for(const guts of [null,{below:0,floor:.7},{below:.5,floor:1.5},{below:.5}]){
        const project=structuredClone(config);project.rules={...project.rules,guts};
        assert.throws(()=>validate(project));
    }
});
