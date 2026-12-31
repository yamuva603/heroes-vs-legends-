import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {AIR,LANDING,airCel,airStyle,arcOf,createBodyMotion,landingSize,leanAt,phaseOf,rollAt,stretchAt} from '../core/body-motion.mjs';
import {createFx} from '../core/fx.mjs';
import {contactOf} from '../core/grounding.mjs';
const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const ids=project.characters.map(c=>c.id),G=.85;
const hero=(id,extra={})=>({spec:{...project.characters.find(c=>c.id===id),gravity:G},x:400,y:0,vx:0,vy:0,facing:1,state:'idle',age:0,stun:0,life:100,...extra});

// A whole jump by the match's own steps: rise at `gravity`, fall faster.
function arc(id,{leap=15.5,run=0,facing=1}={}){
    const a=hero(id,{facing,vx:run,vy:-leap,y:-.01,state:'jump'}),foe=hero('guy',{x:700}),motion=createBodyMotion(),seen=[];
    const state={tick:10,freeze:0,phase:'fight',fighters:[a,foe]};
    motion.air(0,{...a,y:0,vy:0,state:'idle'},state);
    for(let i=0;i<140;i++){
        state.tick++;
        if(a.y<0||a.vy<0){
            a.age++;a.x+=a.vx;a.y+=a.vy;a.vy+=a.vy>0?G*1.6:G;
            if(a.y>=0){a.y=0;a.vy=0;a.vx=0;a.state='land';a.age=0;}
        }else if(a.state==='land'){a.state='idle';a.age=0;}
        seen.push({tick:state.tick,a:{...a},cel:airCel(a,state.tick),...motion.air(0,a,state)});
        if(a.state==='idle'&&a.age++>20)break;
    }
    return seen;
}
const straight=v=>v.turn===0&&v.sx===1&&v.sy===1;
const apart=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

test('a jump goes push, rise, top, fall, however high it is',()=>{
    for(const leap of [9.6,15.5,26])for(const id of ids){
        const phases=arc(id,{leap}).filter(f=>f.cel).map(f=>f.cel.phase);
        const order=phases.filter((p,i)=>p!==phases[i-1]);
        assert.deepEqual(order,['push','rise','top','fall'],id+' '+leap);
        // A long jump no longer sits on one drawing.
        assert(phases.filter(p=>p==='top').length<phases.length*.7);
    }
    assert.deepEqual([-1,-.7,0,.9].map(phaseOf),['push','rise','top','fall']);
});

test('the drawing shown is one the fighter has, inside its own clip',()=>{
    for(const id of ids)for(const {cel,a} of arc(id,{leap:26}))if(cel){
        const clip=a.spec.animations[cel.clip],length=clip.frames.reduce((n,f)=>n+f.ticks,0);
        assert(clip,id+' '+cel.clip);assert(cel.age>=0&&cel.age<length,id+' '+cel.age);
    }
    // Astrid's wings keep beating for as long as she flies.
    const a=hero('astrid',{state:'jump',y:-120,age:70});a.flightUntil=999;
    const one=airCel(a,1).age;a.age=71;assert.equal(airCel(a,1).age,one+1);
    // Anything but a plain jump keeps its own drawing.
    for(const extra of [{state:'lp'},{reaction:{clip:'x'}},{y:0}])assert.equal(airCel(hero('guy',{state:'jump',y:-50,...extra}),1),null);
});

test('height and speed give the same place on the arc for any gravity',()=>{
    for(const g of [.65,.85,1.1]){
        const a=hero('guy',{state:'jump',vy:-20,y:0});a.spec={...a.spec,gravity:g};
        let last=-1.001;
        while(true){
            a.y+=a.vy;a.vy+=a.vy>0?g*1.6:g;a.age++;
            if(a.y>=0)break;
            const {s,leap}=arcOf(a);
            assert(s>=last,'never goes back');assert(s-last<.12);last=s;
            assert(Math.abs(leap-20)<1.6,`leap ${leap}`);
        }
        assert(last>.85);
    }
});

test('a roll ends exactly upright and nothing pops from tick to tick',()=>{
    for(const id of ids)for(const leap of [9.6,15.5,26])for(const run of [-6,0,7])for(const facing of [1,-1]){
        const seen=arc(id,{leap,run,facing}),name=[id,leap,run,facing].join(' ');
        let before={turn:0,sx:1,sy:1};
        for(const now of seen){
            assert(apart(now.turn,before.turn)<.75,`${name} turned ${apart(now.turn,before.turn).toFixed(2)} at ${now.tick}`);
            assert(Math.abs(now.sy-before.sy)<=.21&&Math.abs(now.sx-before.sx)<=.21,name);
            assert(now.sy>.75&&now.sy<1.3);
            before=now;
        }
        const landed=seen.find(f=>f.a.y>=0);
        assert(Math.abs(landed.turn)<.12,name+' lands upright');
        assert(straight(seen.at(-1)),name+' settles');
    }
    assert.equal(rollAt(-1),0);assert.equal(rollAt(.5),1);assert.equal(leanAt(1),0);
    assert(stretchAt(-.95,1)>1.1&&stretchAt(0,1)<1);
});

test('forward jumps go forward, backward jumps back, and only some bodies roll',()=>{
    for(const id of ids){
        const {roll}=airStyle({id});
        const most=(run,leap,facing=1)=>arc(id,{run,leap,facing}).filter(f=>f.a.y<0);
        const early=(run,leap,facing)=>most(run,leap,facing).find(f=>Math.abs(f.turn)>.12)?.turn;
        assert(early(7,26)>0,id+' forward');assert(early(-7,26)<0,id+' back');
        assert(early(-7,26,-1)>0,id+' forward on the other side');
        const upside=seen=>seen.some(f=>apart(f.turn,Math.PI)<.5);
        assert.equal(upside(most(7,26)),roll[1]>0,id);assert.equal(upside(most(6,15.5)),roll[0]>0,id);
        // Straight up and short hops stay upright.
        assert(most(0,15.5).every(f=>f.turn===0),id);assert(!upside(most(6,9.6)),id);
    }
    // Wings, a great cape and long cloth never go upside down.
    for(const id of ['astrid','lion-blade','arcane-katana-mage'])assert.deepEqual(AIR[id].roll,[0,0]);
    assert.deepEqual(airStyle({id:'someone-new'}).roll,[0,0]);
});

test('every blow, guard and fall is drawn exactly, even out of the middle of a roll',()=>{
    for(const id of ids){
        const spec=project.characters.find(c=>c.id===id),moves=Object.keys(spec.moves);
        for(const change of [...moves.map(state=>({state})),{state:'block-air'},{state:'hit',stun:12},{state:'knockdown'},{reaction:{clip:'reaction-fall',age:2}},{turn:.4},{stun:5}])for(const freeze of [0,8]){
            const motion=createBodyMotion(),a=hero(id,{state:'jump',y:-130,vy:-1,vx:7,age:18}),state={tick:50,freeze:0,phase:'fight'};
            for(let i=0;i<6;i++){state.tick++;a.age++;motion.air(0,a,state);}
            state.tick++;state.freeze=freeze;
            const now=motion.air(0,Object.assign(a,{age:0},change),state);
            assert(straight(now),id+' '+JSON.stringify(change));
        }
        const motion=createBodyMotion(),state={tick:50,freeze:0,phase:'finish'};
        assert(straight(motion.air(0,hero(id,{state:'jump',y:-130,vx:7}),state)));
    }
});

test('coming out of an air attack eases into a lean and never starts a roll half way',()=>{
    for(const id of ids){
        const motion=createBodyMotion(),state={tick:50,freeze:0,phase:'fight'},a=hero(id,{state:'hp',y:-140,vy:-2,vx:6,age:20});
        motion.air(0,a,state);a.state='jump';a.age=0;let last=0;
        for(let i=0;i<14&&a.y<0;i++){
            state.tick++;a.y+=a.vy;a.vy+=a.vy>0?G*1.6:G;a.age++;
            const {turn}=motion.air(0,a,state);
            assert(Math.abs(turn)<.7&&Math.abs(turn-last)<=.1,id);last=turn;
        }
    }
});

test('a rewind shows the same body again',()=>{
    for(const id of ids){
        const states=arc(id,{leap:26,run:7}).map(f=>f.a),motion=createBodyMotion();
        const show=i=>{const {turn,sx,sy}=motion.air(0,states[i],{tick:100+i,freeze:0,phase:'fight'});return {turn,sx,sy};};
        const first=states.map((_,i)=>show(i));
        for(const back of [states.length-1-30,states.length-12]){
            for(let i=back;i<states.length;i++)assert.deepEqual(show(i),first[i],id+' '+i);
        }
        // The same tick drawn twice changes nothing.
        assert.deepEqual(show(states.length-1),first.at(-1));
    }
});

test('a freeze holds a jumper still, and a fresh partner starts settled',()=>{
    const motion=createBodyMotion(),a=hero('overload',{state:'jump',y:-100,vy:-6,vx:6,age:9}),state={tick:50,freeze:0,phase:'fight'};
    motion.air(0,a,state);state.freeze=10;
    const held=motion.air(0,a,state);
    for(let i=0;i<10;i++){state.tick++;assert.deepEqual(motion.air(0,a,state),held);}
    assert(straight(motion.air(0,hero('guy'),{tick:62,freeze:0,phase:'fight'})));
});

test('a landing sinks further the higher the fall, then recovers',()=>{
    assert.equal(landingSize(10),0);assert(landingSize(400)>landingSize(150)&&landingSize(150)>landingSize(55));
    const deepest=leap=>Math.min(...arc('guy',{leap}).filter(f=>f.a.y>=0).map(f=>f.sy));
    assert(deepest(26)<deepest(15.5)-.05&&deepest(15.5)<deepest(9.6)&&deepest(26)>.75);
    const after=arc('guy',{leap:26}).filter(f=>f.a.y>=0);
    assert(after.slice(LANDING+3).every(straight));
    assert(after.every(f=>f.pivot===0),'squashed onto the floor, not into it');
});

test('a dash leans and stretches the way it goes',()=>{
    for(const [key,way] of [['dash',1],['backdash',-1]]){
        const motion=createBodyMotion(),state={tick:50,freeze:0,phase:'fight'},a=hero('guy');
        motion.air(0,a,state);Object.assign(a,{state:key,mobilityAction:{key}});
        state.tick++;a.age=1;motion.air(0,a,state);state.tick++;a.age=2;
        const now=motion.air(0,a,state);
        assert(now.turn*way>.05&&now.sx>1.05&&now.sy<1);
    }
});

test('the contact shadow shrinks and pales with height but never goes',()=>{
    let last=contactOf(hero('guy'));
    for(let up=20;up<=420;up+=20){
        const now=contactOf(hero('guy',{y:-up}));
        assert(now.wide<last.wide&&now.deep<last.deep&&now.alpha<last.alpha);last=now;
    }
    assert(last.wide>10&&last.alpha>.4);
    assert(contactOf(hero('guy',{state:'knockdown'})).wide>contactOf(hero('guy')).wide,'longer under a body on the floor');
});

test('in a real match, drawing the air never writes to it',()=>{
    const match=createMatch({...project,rules:{...project.rules,arcadeImpact:true}},{ids:['guy','astrid']}),motion=createBodyMotion(),fx=createFx();
    let air=0;
    for(let t=0;t<90;t++){
        match.step(t===12?{right:true,press:['jump'],held:['jump']}:{right:t<40});
        const before=JSON.stringify(match.state);
        fx.update(match.state,match.state.events);
        match.state.fighters.forEach((a,side)=>{
            fx.reactionClip(side,a);motion.follow(side,a,match.state,a.age);
            const body=motion.air(side,a,match.state);
            assert([body.turn,body.sx,body.sy].every(Number.isFinite));if(a.y<0)air++;
        });
        assert.equal(JSON.stringify(match.state),before);
    }
    assert(air>20);
});
