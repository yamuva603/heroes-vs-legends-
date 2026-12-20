import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch,animationFrame,validate} from '../core/engine.mjs';
import {buildMoveList} from '../pause.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const lion=project.characters.find(c=>c.id==='lion-blade');
const special={press:['special']};
function setup(facing,gap){
    const results=[];
    const g=createMatch(project,{ids:[lion.id,'guy'],observe:e=>{
        if(e.kind==='contact'&&e.outcome&&e.side===0)results.push(e);
    }});
    const [a,b]=g.state.fighters;
    a.x=720;b.x=a.x+gap*facing;
    g.step();
    return {a,b,g,results};
}
const run=(game,n)=>{for(let i=0;i<n;i++)game.step()};

test('Lion Blade has independent commands, specials and a physical overhead finisher',()=>{
    const list=buildMoveList(lion).sections.flatMap(section=>section.entries);
    for(const id of ['lion-rush','sunbreaker','royal-charge','golden-guard','alter-awakening']){
        assert.ok(!lion.moves[id]&&!lion.animations[id]&&!lion.commands.some(c=>c.action===id));
        for(const m of Object.values(lion.moves))assert.ok(!m.cancelRules.some(rule=>rule.to===id));
    }
    for(const id of ['special','sky-hunt','shoulder-barge','kings-fall']){
        assert.ok(list.some(e=>e.id===id),id);
        assert.ok(lion.moves[id].groundOnly);
        assert.ok(!lion.moves[id].counter&&lion.moves[id].effect?.kind!=='beam');
    }
    const {a,b,g,results}=setup(1,160);
    a.meter=100;
    g.step({press:['signature']});
    assert.equal(a.state,'kings-fall');
    assert.equal(a.meter,0);
    run(g,68);
    assert.equal(results.length,1);
    assert.ok(b.life<b.spec.life);
    assert.equal(lion.moves['kings-fall'].level,'overhead');
});

test('both throws lead the leaping fighter to the catch, then land, in either direction',()=>{
    for(const facing of [-1,1])for(const up of [true,false]){
        const {a,g}=setup(facing,560);
        const id=up?'sky-hunt':'special',m=lion.moves[id];
        const start=a.x;
        g.step(up?{...special,down:true}:{...special,[facing===1?'right':'left']:true});
        assert.equal(a.state,id);
        run(g,m.startup);
        const sword=g.state.projectiles[0];
        assert.equal(sword.facing,facing);
        assert.equal(a.y,0);
        assert.equal(a.x,start);
        assert.ok(sword.spec.visual.frames[0].image.endsWith('/hunt.png'));
        const {x,y}=sword;
        run(g,5);
        assert.ok((sword.x-x)*facing>0);
        assert.equal(sword.y<y,up);
        assert.ok(a.y<0&&(a.x-start)*facing>0);
        run(g,m.active-6);
        assert.equal(a.age,m.startup+m.active);
        assert.equal(g.state.projectiles.length,0);
        assert.equal(animationFrame(lion.animations[id],a.age).frame.pose,up?'sky-catch':'catch');
        assert.ok(Math.abs((sword.x-a.x)*facing-m.projectile.pursuit.handX)<.01);
        assert.ok(Math.abs(sword.y-a.y-m.projectile.pursuit.handY)<.01);
        assert.ok(up?a.y<-100:a.y>-40);
        run(g,55);
        assert.equal(a.y,0);assert.equal(a.state,'idle');
    }
});

test('Sky Hunt punishes jumps and forces a fall, while the low line ducks Claymore Toss',()=>{
    for(const facing of [-1,1]){
        for(const air of [true,false]){
            const {a,b,g,results}=setup(facing,145);
            if(air){b.y=-60;b.vy=-6;}
            g.step({...special,down:true});
            run(g,8);
            assert.equal(!!b.hardLanding,air);
            if(air)assert.ok(b.vy>0);
            run(g,70);
            assert.equal(results.filter(e=>e.outcome==='hit').length,air?1:0);
            assert.equal(a.state,'idle');
        }
        const {b,g}=setup(facing,250);
        for(let t=0;t<65;t++)g.step(t?{}:special,{down:true});
        assert.equal(b.life,b.spec.life);
    }
});

test('caught swords only strike once even on block or in the corner, and vanish on interruption',()=>{
    for(const guard of [false,true]){
        const {g,a,b,results}=setup(1,135);
        b.x=g.state.stage.width-b.spec.push;
        a.x=b.x-135;
        const input=guard?{right:true,trainingHold:true}:{};
        for(let t=0;t<70;t++)g.step(t?{}:special,input);
        assert.deepEqual(results.map(e=>e.outcome),[guard?'blocked':'hit']);
        assert.equal(g.state.projectiles.length,0);
        assert.equal(a.state,'idle');
    }
    const {g,a}=setup(1,500);
    g.step(special);run(g,lion.moves.special.startup);
    assert.equal(g.state.projectiles.length,1);
    a.state='hit';a.stun=6;
    g.step();
    assert.equal(g.state.projectiles.length,0);
    run(g,30);assert.equal(a.y,0);
});

test('back plus special commits to a grounded shoulder barge and knocks down once',()=>{
    for(const facing of [-1,1]){
        const {a,b,g,results}=setup(facing,215),start=a.x;
        g.step({...special,[facing===1?'left':'right']:true});
        assert.equal(a.state,'shoulder-barge');
        let down=false;
        for(let t=0;t<56;t++){
            g.step();assert.equal(a.y,0);
            if(b.state==='knockdown')down=true;
        }
        assert.ok(down);
        assert.equal(results.length,1);
        assert.ok((a.x-start)*facing>110);
        assert.equal(a.state,'idle');
    }
});

test('a catch must occur inside the projectile flight',()=>{
    const bad=structuredClone(project);
    const p=bad.characters.find(c=>c.id===lion.id).moves.special.projectile;
    p.pursuit.delay=p.life;
    assert.throws(()=>validate(bad),/pursuit/);
});
