import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['guy','guy'],stageId:'guy-dojo'};

test('O selects Guy’s standing, directional and aerial moves from either facing',()=>{
    for(const side of [0,1]){
        const toward=side===0?'right':'left',away=side===0?'left':'right';
        for(const [direction,air,expected] of [
            [{},false,'overhead'],[{[toward]:true},false,'advancing-cut'],[{[away]:true},false,'retreating-cut'],
            [{down:true},false,'crouch-hp'],[{},true,'air-hp'],[{down:true},true,'falling-slash'],
        ]){
            const match=createMatch(project,setup);
            if(air)match.state.fighters[side].y=-80;
            const inputs=[{},{}];inputs[side]={...direction,press:['arcade-heavy']};
            match.step(...inputs);
            assert.equal(match.state.fighters[side].state,expected);
        }
    }
});

test('Down+O stays a launcher when buffered during hitstop and down is released',()=>{
    const match=createMatch(project,setup);
    match.state.freeze=2;
    match.step({down:true,press:['arcade-heavy']});
    match.step();match.step();
    assert.equal(match.state.fighters[0].state,'crouch-hp');
});

test('Retreating Cut moves away without flipping its facing',()=>{
    const match=createMatch(project,setup),guy=match.state.fighters[0],start=guy.x;
    match.step({left:true,press:['arcade-heavy']});
    for(let tick=0;tick<9;tick++)match.step();
    assert(guy.x<start);
    assert.equal(guy.facing,1);
});

test('the new O mapping finishes Guy’s launcher route',()=>{
    const hits=[];
    const match=createMatch(project,{...setup,observe:e=>{if(e.outcome==='hit')hits.push(e.move);}});
    const waitFor=predicate=>{
        for(let tick=0;tick<50&&!predicate();tick++)match.step();
        assert(predicate());
    };
    match.step({down:true,press:['arcade-heavy']});
    match.step({up:true,press:['jump']});
    waitFor(()=>match.state.fighters[0].y<0);
    match.step({press:['lp']});match.step({press:['lk']});
    waitFor(()=>hits.includes('air-lk'));
    match.step({down:true,press:['arcade-heavy']});
    waitFor(()=>hits.includes('falling-slash'));
    assert.deepEqual(hits,['crouch-hp','air-lp','air-lk','falling-slash']);
});

test('neutral LP is a short jab that lands up close and misses beyond the fist',()=>{
    for(const [distance,expected] of [[70,true],[125,false]]){
        const match=createMatch(project,setup);
        const [guy,dummy]=match.state.fighters;
        dummy.x=guy.x+distance;
        const health=dummy.life;
        match.step({press:['lp']});
        assert.equal(guy.state,'lp');
        for(let tick=0;tick<20;tick++)match.step();
        assert.equal(dummy.life<health,expected);
    }
});

test('air throws carry opponents to the chosen side without snapping them to the floor',()=>{
    for(const side of [0,1])for(const reverse of [false,true]){
        const match=createMatch(project,setup),[left,right]=match.state.fighters;
        right.x=left.x+55;left.y=right.y=-100;
        const attacker=match.state.fighters[side],victim=match.state.fighters[1-side];
        const toward=side===0?'right':'left',away=side===0?'left':'right';
        const facing=attacker.facing;
        const inputs=[{},{}];inputs[side]={[reverse?away:toward]:true,press:['throw']};
        match.step(...inputs);
        assert.equal(attacker.state,reverse?'reverse-air-throw':'air-throw');
        const guard=side===0?'right':'left';
        const held=[{},{}];held[1-side]={[guard]:true};
        for(let tick=0;tick<9&&!victim.throwMotion;tick++)match.step(...held);
        assert(victim.throwMotion);
        assert(victim.y<-70,'throw starts at the contact altitude');
        assert(victim.life<victim.spec.life,'air guard does not block a throw');
        for(let tick=0;tick<40&&victim.throwMotion;tick++)match.step();
        assert.equal(victim.y,0);
        assert.equal(victim.state,'knockdown');
        assert.equal(Math.sign(victim.x-attacker.x),facing*(reverse?-1:1));
    }
});

test('air throws whiff against grounded, distant and hitstunned opponents',()=>{
    for(const [height,distance,stun] of [[0,55,0],[-24,130,0],[-24,55,30]]){
        const match=createMatch(project,setup),[attacker,victim]=match.state.fighters;
        attacker.y=-24;victim.y=height;victim.x=attacker.x+distance;victim.stun=stun;
        match.step({right:true,press:['throw']});
        for(let tick=0;tick<14;tick++)match.step();
        assert.equal(victim.life,victim.spec.life);
        assert.equal(victim.throwMotion,undefined);
    }
});

test('holding down brakes either dash before the next movement tick',()=>{
    for(const reverse of [false,true]){
        const match=createMatch(project,setup),guy=match.state.fighters[0];
        match.step({left:reverse,press:['dash']});
        assert.equal(guy.state,reverse?'backdash':'dash');
        const x=guy.x;
        match.step({down:true});
        assert.equal(guy.state,'crouch');
        assert.equal(guy.x,x);
        assert.equal(guy.mobilityAction,undefined);
    }
});

test('throw escape buffers during hitstop on the ground and in the air',()=>{
    for(const air of [false,true]){
        const match=createMatch(project,setup),[attacker,victim]=match.state.fighters;
        victim.x=attacker.x+55;
        if(air)attacker.y=victim.y=-100;
        match.step({right:air,press:['throw']});
        for(let tick=0;!victim.throwMotion&&tick<10;tick++)match.step();
        assert(victim.throwMotion&&match.state.freeze>0);
        const life=victim.life;
        match.step({}, {press:['throw']});
        for(let tick=0;victim.throwMotion&&tick<10;tick++)match.step();
        assert.equal(victim.throwMotion,undefined);
        assert.equal(victim.life,life);
        assert.notEqual(victim.state,'knockdown');
        assert.equal(victim.pending.length,0);
        assert.equal(victim.y<0,air);
    }
});

test('throw escape expires and a held grab does not escape automatically',()=>{
    const match=createMatch(project,setup),[attacker,victim]=match.state.fighters;
    victim.x=attacker.x+55;
    match.step({press:['throw']});
    for(let tick=0;(victim.throwMotion?.age??0)<4&&tick<24;tick++)
        match.step({}, {held:['throw']});
    assert.equal(victim.throwMotion?.age,4);
    match.step({}, {press:['throw']});
    assert(victim.throwMotion);
    for(let tick=0;victim.throwMotion&&tick<20;tick++)match.step();
    assert.equal(victim.state,'knockdown');
});

test('recovery roll moves in either current input direction, then returns control',()=>{
    for(const direction of [-1,1]){
        const match=createMatch(project,setup),[attacker,victim]=match.state.fighters;
        victim.x=attacker.x+150;
        victim.state='knockdown';victim.stun=24;
        const x=victim.x;
        match.step({}, {[direction<0?'left':'right']:true,press:['throw']});
        assert.equal(victim.state,'recovery-roll');
        assert.equal(Math.sign(victim.x-x),direction);
        assert.equal(victim.pending.length,0);
        for(let tick=0;victim.state==='recovery-roll'&&tick<12;tick++)match.step();
        assert.equal(victim.state,'idle');
        match.step({}, {press:['lp']});
        assert.equal(victim.state,'lp');
    }
});

