import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {preloadFighter,drawVisual} from '../core/render.mjs';
import {wingLayers} from '../core/feather-wings.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const setup={ids:['astrid','pulseforge-reactor'],stageId:'tokyo-station'};
const wait=(match,predicate,limit=160)=>{for(let i=0;i<limit&&!predicate();i++)match.step();assert(predicate());};

test('Valkyrie wings attach to every stance, attack and reaction, including both directions',()=>{
    const spec=createMatch(project,setup).state.fighters[0].spec;
    const loaded=new Set();
    preloadFighter(spec,url=>loaded.add(url));
    assert.ok(loaded.has(spec.wings.image));
    for(const [state,clip] of Object.entries(spec.animations))for(const frame of clip.frames){
        const layers=wingLayers(spec.wings,frame,0);
        assert.ok(layers.length>0,state+' '+frame.pose);
        for(const layer of layers){
            const [x,y,w,h]=layer.crop;
            assert.ok(x>=0&&y>=0&&x+w<=1536&&y+h<=1024);
            assert.ok(Number.isFinite(layer.x)&&Number.isFinite(layer.y));
        }
    }
    for(const facing of [-1,1]){
        const calls=[],scales=[];
        const ctx={save(){},restore(){},translate(){},rotate(){},scale(x){scales.push(x)},
            fillRect(...coords){assert.ok(coords.every(Number.isFinite));},
            drawImage(image){calls.push(image)}};
        drawVisual(ctx,spec,'idle',0,facing,100,200,1,url=>url);
        // The trailing cloth is a painted canvas; the drawings are named files.
        assert.deepEqual(calls.filter(image=>typeof image==='string'),[spec.wings.image,spec.wings.image,spec.animations.idle.frames[0].image]);
        assert.equal(Math.sign(scales[0]),facing);
    }
});

test('Ascension cycles the feather drawings while the hover body is held',()=>{
    const spec=createMatch(project,setup).state.fighters[0].spec;
    const frame=spec.animations.jump.frames.at(-1);
    for(let age=0;age<30;age++){
        const launch=wingLayers(spec.wings,spec.animations.jump.frames[0],age);
        assert.deepEqual(launch[0].crop,launch[1].crop);
        assert.deepEqual(launch[1].crop,wingLayers(spec.wings,frame,age)[1].crop);
    }
    const cycle=Array.from({length:30},(_,age)=>wingLayers(spec.wings,frame,age));
    assert.equal(new Set(cycle.map(pair=>pair[1].crop.join(','))).size,5);
    assert.deepEqual(cycle[0],wingLayers(spec.wings,frame,30));
    for(const [far,near] of cycle){
        assert.ok(far.scaleX<0&&near.scaleX>0);
        assert.equal(near.x,cycle[0][1].x);
        assert.equal(near.y,cycle[0][1].y);
    }
});

test('Astrid presentation uses a breathing idle on one calibrated body anchor',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert.equal(astrid.scale,.84);
    assert(astrid.animations.idle.frames.length>=3);
    assert.deepEqual(astrid.animations.idle.frames.map(f=>f.pose),['ready','inhale','ready','exhale']);
    assert.equal(new Set(astrid.animations.idle.frames.map(f=>String(f.crop))).size,3);
    assert(astrid.animations.idle.frames.every(frame=>frame.ticks>=8&&frame.ticks<=24));
    assert(!JSON.stringify(astrid.animations).includes('assets/astrid/ready.png'),'ground stances use the idle pose');
    assert.equal(astrid.moves['crouch-hk'].name,'Spear Sweep');
    for(const clip of Object.values(astrid.animations))for(const frame of clip.frames){
        assert.deepEqual(frame.anchor,[120,236]);
        assert.match(frame.image,/^assets\/astrid\/(abilities|technique|strikes|footwork|mobility|specials)\.png$/);
        assert.ok(frame.crop&&frame.offset&&frame.pose&&frame.scaleX===frame.scaleY);
    }
    assert.equal(astrid.animations['reaction-fall'].frames[0].pose,'tumble');
    assert.equal(astrid.animations['starfall-dive'].frames[1].pose,'plunge');
});

test('Ascension is free, allows steering and ends on a timer',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    target.x=astrid.x+400;
    assert.equal(astrid.meter,0);
    match.step({press:['signature']});
    assert.equal(astrid.state,'ascension');
    assert.equal(astrid.meter,0);
    wait(match,()=>astrid.flightUntil&&astrid.state==='jump');
    const origin=astrid.x,altitude=astrid.y;
    for(let tick=0;tick<12;tick++)match.step({right:true,up:true});
    assert(astrid.x>origin&&astrid.y<altitude);
    const until=astrid.flightUntil;
    wait(match,()=>match.state.tick>=until&&astrid.flightUntil===undefined);
    wait(match,()=>astrid.y===0);
});

test('Wingspear is exclusive to flight and hits at spear range',()=>{
    for(const side of [0,1]){
        const contacts=[];
        const match=createMatch(project,{...setup,ids:side?[...setup.ids].reverse():setup.ids,observe:e=>{
            if(e.side===side&&e.outcome==='hit')contacts.push(e.move);
        }});
        const [left,right]=match.state.fighters,astrid=match.state.fighters[side];
        right.x=left.x+126;astrid.meter=80;
        const step=input=>match.step(...(side?[{},input]:[input,{}]));
        astrid.y=-34;step({press:['hp']});assert.equal(astrid.state,'air-hp');
        wait(match,()=>astrid.y===0&&astrid.state==='idle');
        step({press:['signature']});
        wait(match,()=>astrid.flightUntil&&astrid.state==='jump');
        step({press:['hp']});
        assert.equal(astrid.state,'wingspear');
        wait(match,()=>contacts.includes('wingspear'));
    }
});

test('a clean opponent hit ends Ascension',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    target.x=astrid.x+58;astrid.meter=80;
    match.step({press:['signature']});
    wait(match,()=>astrid.flightUntil);
    match.step({}, {press:['hp']});
    wait(match,()=>astrid.state==='hit');
    assert.equal(astrid.flightUntil,undefined);
});

test('Celestial Spear Throw launches a visible spear projectile',()=>{
    const match=createMatch(project,setup),[astrid,target]=match.state.fighters;
    target.x=astrid.x+240;
    match.step({down:true});
    match.step({down:true,right:true});
    match.step({right:true,press:['lp']});
    wait(match,()=>match.state.projectiles.length===1,40);
    assert.equal(astrid.spec.moves.special.name,'Celestial Spear Throw');
    assert.equal(match.state.projectiles[0].spec.visual.frames[0].image,'assets/astrid/spear-projectile.png');
    wait(match,()=>match.state.projectiles.length===0,80);
    assert(target.life<target.spec.life);
});

test('Astrid feel pass keeps normals fast without creating self-linking heavies',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert(astrid.speed>=5&&astrid.acceleration>=3);
    const total=key=>{const m=astrid.moves[key];return m.startup+m.active+m.recovery;};
    assert.deepEqual(['lp','hp','lk','hk'].map(total),[17,21,16,22]);
    for(const key of ['lp','hp','lk','hk','crouch-lp','crouch-lk','crouch-hk']){
        const m=astrid.moves[key],advantage=m.stun-(m.active-1+m.recovery);
        assert(advantage<=4,key+' advantage '+advantage);
    }
    for(const [key,clip] of Object.entries(astrid.animations)){
        const m=astrid.moves[key];
        if(m&&!key.includes('throw')&&clip.frames.length===3&&!['special','ascension','wingspear'].includes(key))
            assert.deepEqual(clip.frames.map(frame=>frame.ticks),[m.startup,m.active,m.recovery],key);
    }
    assert.equal(astrid.moves['crouch-hp'].movement.vx,5);
    assert(astrid.animations['crouch-lk'].frames.every(frame=>frame.hurtboxes?.[0].h===90));
});

test('Astrid CPU mixes pokes, chains, launchers and spear throws without infinites',()=>{
    const moves=new Set(),routes=new Set(),cur=[];let longest=0;
    const match=createMatch(project,{ids:['astrid','guy'],stageId:'tokyo-station',bots:[true,false],
        training:{enabled:true,dummy:'idle',infiniteHealth:true,infiniteBoth:true},observe:e=>{
            if(e.side!==0||e.outcome!=='hit')return;
            if(e.combo===1)cur.length=0;
            cur.push(e.move);moves.add(e.move);longest=Math.max(longest,e.combo);
            if(e.combo>=2)routes.add(cur.slice(0,2).join('>'));
        }});
    for(let tick=0;tick<2400;tick++)match.step({}, {});
    assert(moves.size>=6,[...moves].join(', '));
    assert(routes.size>=3,[...routes].join(', '));
    assert(moves.has('special'));
    assert(longest<12,'combo length '+longest);
});

test('Astrid spear throw is a real animation with a spear-shaped projectile that spawns in reach',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    const frames=astrid.animations.special.frames,move=astrid.moves.special;
    assert(frames.length>=4);
    assert.equal(frames.reduce((sum,frame)=>sum+frame.ticks,0),move.startup+move.active+move.recovery);
    let age=0,release;
    for(const frame of frames){if(age<=move.startup&&move.startup<age+frame.ticks)release=frame;age+=frame.ticks;}
    assert.equal(release.pose,'release','spear leaves the open hand at the projectile spawn');
    assert(frames.every(frame=>frame.ticks>=3),'no one-tick poses');
    assert.equal(move.projectile.visual.frames.length,3);
    assert(move.projectile.offsetX<=100&&move.projectile.box.w>=100,'spawns in reach and the box matches the drawn spear');
});

test('Astrid low spear sweep animates through the floor sweep with a trail and matching reach',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    const move=astrid.moves['crouch-hk'],frames=astrid.animations['crouch-hk'].frames;
    assert.equal(move.level,'low');assert(move.knockdown);
    assert.equal(frames.reduce((sum,frame)=>sum+frame.ticks,0),move.startup+move.active+move.recovery);
    let age=0,active;
    for(const frame of frames){if(age<=move.startup&&move.startup<age+frame.ticks)active=frame;age+=frame.ticks;}
    assert.equal(active.pose,'floor','the active frame is the spear along the floor');
    assert(move.box.x+move.box.w>=120&&move.box.y>=-30,'hit box reaches the drawn spear tip at floor height');
    assert(move.swingTrail.arc.length===3);
    assert(frames.length>=5);
});

test('Astrid uses smooth sprites and no attack holds a one-tick pose',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert.equal(astrid.smoothSprites,true);
    for(const key of ['lp','hp','lk','hk','crouch-lp','crouch-lk','crouch-hp','crouch-hk','special'])
        assert(astrid.animations[key].frames.every(frame=>frame.ticks>=2),key);
});

test('Astrid has distinct verified combo routes covering her ground, low, launcher, projectile and flight tools',async()=>{
    const {comboRecipes}=await import('../combo-recipes.mjs');
    const routes=comboRecipes.filter(recipe=>recipe.fighter==='astrid');
    assert(routes.length>=5);
    assert.equal(new Set(routes.map(route=>route.name)).size,routes.length);
    const used=new Set(routes.flatMap(route=>route.steps.map(step=>step.move)));
    for(const move of ['special','crouch-hk','crouch-hp','ascension','wingspear','hk','air-hk','seraph-pillar','starfall-dive'])assert(used.has(move),move);
});

test('Vera and Reactor kicks and sweeps have swing trails and Reactor Burst shows its firing pose',()=>{
    const vera=project.characters.find(c=>c.id==='vera-strike'),reactor=project.characters.find(c=>c.id==='pulseforge-reactor');
    for(const key of ['hk','hp','crouch-hk'])assert.equal(vera.moves[key].swingTrail.arc.length,3,'vera '+key);
    for(const key of ['hk','crouch-hk'])assert.equal(reactor.moves[key].swingTrail.arc.length,3,'reactor '+key);
    const frames=reactor.animations.special.frames,m=reactor.moves.special;
    assert.equal(frames.reduce((s,f)=>s+f.ticks,0),m.startup+m.active+m.recovery);
    let age=0,release;for(const f of frames){if(age<=m.startup&&m.startup<age+f.ticks)release=f;age+=f.ticks;}
    assert.match(release.image,/burst/);assert(frames.every(f=>f.ticks>=3));
});

test('Seraph Pillar: Down-Toward+Special rises into a knockdown anti-air that chains from her lows',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    const move=astrid.moves['seraph-pillar'];
    assert.equal(move.name,'Seraph Pillar');
    assert(move.knockdown&&move.groundOnly);
    assert(astrid.moves['crouch-lk'].cancelRules.some(rule=>rule.to==='seraph-pillar'));
    const log=[],match=createMatch(project,{...setup,observe:event=>log.push(event)}),[actor,target]=match.state.fighters;
    match.step({down:true,right:true,press:['special']});
    assert.equal(actor.state,'seraph-pillar');
    target.x=actor.x+70;target.y=-120;target.vy=2;target.state='jump';
    wait(match,()=>log.some(event=>event.side===0&&event.move==='seraph-pillar'&&event.outcome==='hit'),40);
    assert.equal(target.state,'knockdown');
});

test('Starfall Dive: Down+Special in the air dives forward as an overhead and lands with recovery',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert.equal(astrid.moves['starfall-dive'].level,'overhead');
    assert(astrid.moves['air-lk'].cancelRules.some(rule=>rule.to==='starfall-dive'));
    const log=[],match=createMatch(project,{...setup,observe:event=>log.push(event)}),[actor,target]=match.state.fighters;
    target.x=actor.x+180;
    match.step({up:true,press:['jump']});
    wait(match,()=>actor.y<-90,40);
    const start=actor.x;
    match.step({down:true,press:['special']});
    assert.equal(actor.state,'starfall-dive');
    wait(match,()=>log.some(event=>event.side===0&&event.move==='starfall-dive'&&event.outcome==='hit'),60);
    assert(actor.x>start+40,'she travels forward');
    assert.equal(target.state,'knockdown');
});

test('Astrid CPU anti-airs with Seraph Pillar and dives in with Starfall Dive',()=>{
    // Played on a floor the size of the retired training yard, where this CPU
    // pattern was tuned; Tokyo Station is wider.
    const yard={id:'test-yard',name:'Test Yard',width:1340,ground:430,spawn:[610,718]};
    const onYard={...project,stages:[...project.stages,yard]};
    const used=new Set();
    for(const opponent of ['guy','vera-strike']){
        const match=createMatch(onYard,{ids:['astrid',opponent],stageId:'test-yard',bots:[true,true],
            observe:event=>{if(event.side===0&&event.kind==='action')used.add(event.move);}});
        for(let tick=0;tick<5400&&!match.state.winner;tick++)match.step({},{});
    }
    assert(used.has('seraph-pillar'),[...used].join(', '));
    assert(used.has('starfall-dive'),[...used].join(', '));
});

test('the spear throw art loads with Astrid, so it never shows as a placeholder blob',()=>{
    const astrid=project.characters.find(character=>character.id==='astrid');
    const requested=new Set();
    preloadFighter(astrid,url=>{requested.add(url);return null;});
    for(const frame of astrid.moves.special.projectile.visual.frames)assert.ok(requested.has(frame.image),frame.image);
    // A projectile frame whose image has not loaded is skipped, not drawn as a block.
    const render=readFileSync(new URL('../core/render.mjs',import.meta.url),'utf8');
    assert.match(render,/if\(sample\)\{if\(cache\(sample\.frame\.image\)\)sprite\(/);
});
