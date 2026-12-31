import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {teamSparInput} from '../core/team-ai.mjs';

test('CPU partners pick up a live combo tag on entry',()=>{
    for(const id of ids){
        const game=fight(['guy',id],['vera-strike','astrid']);
        game.s.fighters[0].meter=30;connect(game);
        game.run({press:['tag']});
        for(let i=0;i<36&&game.s.fighters[0].combo<2;i++){
            const [a,b]=game.s.fighters;
            game.run(teamSparInput(a,b,game.s,0,true,true,true,'hard',true));
        }
        assert(game.seen.includes('combo-tag'),id);
        assert(game.s.fighters[0].combo>=2,id);
    }
});

test('CPU aims assists up close and chases pushback in either direction',()=>{
    for(const facing of [1,-1])for(const gap of [70,140]){
        const {s}=fight(['guy','astrid'],['vera-strike','overload']);
        const [a,b]=s.fighters;
        Object.assign(a,{state:'lp',age:a.spec.moves.lp.startup+1,attackOutcome:'hit',facing,combo:2,meter:0});
        Object.assign(b,{x:a.x+gap*facing,state:'hit',age:1,stun:18});
        const input=teamSparInput(a,b,s,0,true,true,true,'hard',true);
        assert(input.press.includes('assist'));
        assert.deepEqual(input.aim,gap<100?{down:true}:facing===1?{right:true}:{left:true});
    }
});
import {mergeInputs} from '../core/party.mjs';
import {EMPTY_INPUT,createLockstep} from '../core/lockstep.mjs';
import {previewFight} from '../core/prediction.mjs';
import {RED_HEAL,RED_SHARE,SNAP_LOCK,assistFor} from '../core/team-combat.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));
const arcade={...project,rules:{...project.rules,arcadeImpact:true}};
const ids=project.characters.map(character=>character.id);
function fight(left,right,{gap=66,...options}={}){
    const teams=[left,right],match=createMatch(arcade,{ids:teams.map(team=>team[0]),teams,teamPlay:true,training:{enabled:false},...options});
    const [a,b]=match.state.fighters;a.x=500;b.x=500+gap;
    const seen=[];
    const run=(input={},foe={},count=1)=>{for(let i=0;i<count;i++){match.step(i?{...input,press:[]}:input,foe);seen.push(...match.state.events.map(event=>event.kind));}};
    return {match,s:match.state,run,seen};
}
// Steps until the first fighter's attack has hit.
function connect(game,button='mp',held={}){
    game.run({press:[button],...held});
    for(let i=0;i<40&&game.s.fighters[0].attackOutcome!=='hit';i++)game.run(held);
    assert.equal(game.s.fighters[0].attackOutcome,'hit');
}

test('a tag as an attack connects carries the combo on, for a quarter of the meter',()=>{
    for(const id of ids){
        const partner=id==='guy'?'overload':'guy',game=fight([id,partner],['vera-strike','astrid']);
        game.s.fighters[0].meter=30;connect(game);
        const meter=game.s.fighters[0].meter;
        game.run({press:['tag']});game.run({},{},14);
        const [a,b]=game.s.fighters;
        assert.equal(a.spec.id,partner,id);assert(game.seen.includes('combo-tag'));
        assert.equal(game.s.teams[0].reserves[0].meter,meter-25);
        assert(b.stun>0,id+' leaves the opponent open');assert.equal(a.combo,1);
        game.run({press:['lp']});game.run({},{},14);
        assert(a.combo>=2,id+': the partner continues the string');
    }
});

test('without the meter, on a miss or on cooldown there is no combo tag',()=>{
    const poor=fight(['guy','overload'],['astrid','guy']);connect(poor);poor.s.fighters[0].meter=20;
    poor.run({press:['tag']});poor.run({},{},12);assert.equal(poor.s.fighters[0].spec.id,'guy');
    const miss=fight(['guy','overload'],['astrid','guy'],{gap:400});miss.s.fighters[0].meter=100;
    miss.run({press:['mp']});miss.run({},{},4);miss.run({press:['tag']});miss.run({},{},8);
    assert.equal(miss.s.fighters[0].spec.id,'guy');
    const tired=fight(['guy','overload'],['astrid','guy']);tired.s.fighters[0].meter=60;tired.s.teams[0].tagCooldown=90;
    connect(tired);tired.run({press:['tag']});tired.run({},{},12);assert.equal(tired.s.fighters[0].spec.id,'guy');
});

test('holding away forces the opponent to switch and locks their tag',()=>{
    const game=fight(['guy','overload'],['astrid','vera-strike']);game.s.fighters[0].meter=60;connect(game);
    const left=game.s.fighters[1].life,meter=game.s.fighters[0].meter;
    game.run({press:['tag'],left:true});game.run({},{},9);
    assert.equal(game.s.fighters[0].spec.id,'guy');assert.equal(game.s.fighters[1].spec.id,'vera-strike');
    game.run({},{},14);assert(game.s.fighters[1].x>game.s.fighters[0].x,'nobody changes sides');
    assert(game.seen.includes('snap'));assert.equal(game.s.fighters[0].meter,meter-50);
    assert(game.s.teams[1].reserves[0].life>=left);assert(game.s.teams[1].tagCooldown>SNAP_LOCK-40);
    // Nobody left on their bench: nothing happens and nothing is spent.
    const last=fight(['guy','overload'],['astrid','vera-strike']);last.s.teams[1].reserves[1].life=0;
    last.s.fighters[0].meter=60;connect(last);const kept=last.s.fighters[0].meter;
    last.run({press:['tag'],left:true});last.run({},{},9);
    assert.equal(last.s.fighters[1].spec.id,'astrid');assert.equal(last.s.fighters[0].meter,kept);
});

test('every fighter has three assists: strike, a rush that closes in and one that knocks up',()=>{
    for(const id of ids){
        const partner=id,lead=id==='guy'?'overload':'guy';
        for(const [aim,held,gap] of [[null,{},66],['forward',{right:true},210],['down',{down:true},66]]){
            const game=fight([lead,partner],['vera-strike','astrid'],{gap}),spec=project.characters.find(c=>c.id===id);
            game.run({press:['assist'],...held});
            assert.equal(game.s.assists[0]?.state,assistFor(spec,aim).state);
            let rose=0;const life=game.s.fighters[1].life;
            for(let i=0;i<60;i++){game.run();rose=Math.min(rose,game.s.fighters[1].y);}
            assert(game.s.fighters[1].life<life,id+' '+aim+' lands');
            if(aim==='down')assert(rose<-20,id+' knocks up');
            assert.equal(game.s.assists.length,0);
        }
        const states=[null,'forward','down'].map(aim=>assistFor(project.characters.find(c=>c.id===id),aim).state);
        assert.equal(new Set(states).size,3,id);
    }
});

test('assist during a super brings the partner in with theirs, pressed before or after it lands',()=>{
    for(const id of ids)for(const early of [true,false]){
        const partner=id==='guy'?'overload':'guy';
        const damage=join=>{
            const game=fight([id,partner],['astrid','vera-strike'],{gap:58}),start=game.s.fighters[1].life;game.s.fighters[0].meter=100;
            game.run({press:['hp','hk']});
            if(join&&early)game.run({press:['assist']});
            for(let i=0;i<90&&game.s.fighters[0].attackOutcome!=='hit';i++)game.run();
            if(join&&!early){game.run();game.run({press:['assist']});}
            game.run({},{},140);
            if(join)assert(game.seen.includes('team-super'),id+' '+early);
            return start-game.s.fighters[1].life;
        };
        const alone=damage(false),together=damage(true);
        assert(together>alone*1.15,id+' with '+partner+(early?' early ':' late ')+alone+' -> '+together);
    }
});

test('an assist pressed just before the super still joins it',()=>{
    const game=fight(['guy','overload'],['astrid','vera-strike'],{gap:58});game.s.fighters[0].meter=100;
    game.run({press:['assist']});game.run({},{},4);assert.equal(game.s.assists[0].finisher,undefined);
    game.run({press:['hp','hk']});game.run({},{},90);assert(game.seen.includes('team-super'));
});

test('a partner joining with any super lands it',()=>{
    for(const id of ids){
        const lead=id==='guy'?'lion-blade':'guy',game=fight([lead,id],['astrid','vera-strike'],{gap:58});
        game.s.fighters[0].meter=100;game.run({press:['hp','hk']});game.run({press:['assist']});
        for(let i=0;i<90&&!game.seen.includes('team-super');i++)game.run();
        for(let i=0;i<60&&!game.s.assists[0]?.hit&&game.s.assists.length;i++)game.run();
        assert(game.s.assists[0]?.hit,id);
    }
});

test('part of the damage heals on the bench and the rest is gone for good',()=>{
    const game=fight(['guy','overload'],['astrid','vera-strike']);connect(game,'hp');
    const b=game.s.fighters[1],full=b.spec.life,lost=full-b.life;
    assert(lost>0);assert(Math.abs(b.cap-(full-lost+lost*RED_SHARE))<1e-9);
    game.run({},{},60);game.run({},{press:['tag']});
    assert.equal(game.s.fighters[1].spec.id,'vera-strike');
    const rest=game.s.teams[1].reserves[0],before=rest.life;
    game.run();assert(Math.abs(rest.life-before-RED_HEAL)<1e-9);
    game.run({},{},Math.ceil(lost/RED_HEAL));
    assert(Math.abs(rest.life-(full-lost+lost*RED_SHARE))<1e-9);
});

test('a partner on the bench aims with their own directions',()=>{
    const press={0:{...EMPTY_INPUT,press:['mp'],right:true},1:{...EMPTY_INPUT,press:['special'],down:true}};
    const [merged]=mergeInputs({...press,2:EMPTY_INPUT,3:EMPTY_INPUT},[[0,1],[2,3]],[{activeIndex:0},{activeIndex:0}]);
    assert.deepEqual(merged.aim,{left:false,right:false,down:true});assert.equal(merged.right,true);
    const game=fight(['guy','overload'],['astrid','vera-strike']);game.run(merged);
    assert.equal(game.s.assists[0].state,'flare-rise');
});

test('CPU teams use the new options, fights end, and online copies agree',()=>{
    const seen=new Set();
    for(const [i,teams] of [[['guy','overload'],['vera-strike','astrid']],[['lion-blade','synth-dual-saber'],['pulseforge-reactor','arcane-katana-mage']]].entries()){
        const match=createMatch(arcade,{ids:teams.map(team=>team[0]),teams,teamPlay:true,training:{enabled:false},bots:[true,true],cpuLevel:'hard'});
        while(match.state.phase==='fight'&&match.state.tick<9000){match.step();for(const event of match.state.events)seen.add(event.kind);}
        assert.equal(match.state.phase,'finish',String(i));
    }
    assert(seen.has('combo-tag')||seen.has('team-super')||seen.has('snap'),[...seen].join());
    const settings={ids:['guy','astrid'],teams:[['guy','overload'],['astrid','vera-strike']],teamPlay:true,training:{enabled:false}};
    const games=[0,1].map(()=>createMatch(arcade,settings)),predict=previewFight(arcade,settings),peers=[0,1].map(side=>createLockstep({side,rollback:10}));
    const buttons=['mp','tag','lp','assist','hp','tag','mk','assist'];
    let sent=0;
    for(let batch=0;batch<60;batch++){
        const script=(side,at)=>({...EMPTY_INPUT,press:at%7===side?[buttons[(at*5+side)%8]]:[],right:side===0&&at%60<40,left:side===1&&at%60<40||side===0&&at%60>50,down:at%90>75});
        const messages=peers.map((peer,side)=>Array.from({length:10},(_,i)=>peer.local(script(side,sent+i))));sent+=10;
        for(const side of [0,1])for(const {frame,input} of messages[1-side])peers[side].receive(frame,input);
        const ahead=batch%6===0?predict(games[0].state,peers[0].preview()):null;
        while(peers[0].ready()){const pair=peers[0].take();assert.deepEqual(pair,peers[1].take());for(const game of games)game.step(...structuredClone(pair));}
        assert.deepEqual(games[0].state,games[1].state);
        if(ahead){assert.deepEqual(ahead.teams,games[0].state.teams);assert.deepEqual(ahead.assists,games[0].state.assists);}
    }
});
