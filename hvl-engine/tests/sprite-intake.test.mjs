import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {analyzeFrame,checkFrame,looseFragments,spreadTicks,planAttack,planLoop,groupPhases,missingPhases,candidateNames,isAirborne}
    from '../design/intake.mjs';

const canvas={width:40,height:30,ground:[20,25]};
// A synthetic frame: a solid body standing on `feet`, plus optional extras.
function frame({width=40,height=30,feet=25,top=8,alpha=255,background=0,stray=null}={}){
    const data=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<width*height;i++){data[i*4]=40;data[i*4+1]=20;data[i*4+2]=60;data[i*4+3]=background;}
    for(let y=top;y<=feet;y++)for(let x=15;x<=24;x++){const i=(y*width+x)*4;data[i+3]=alpha;}
    if(stray){const i=(stray[1]*width+stray[0])*4;data[i+3]=255;}
    return {width,height,data};
}
const texts=issues=>issues.map(issue=>issue.text).join(' | ');

test('the sprite standard and the intake tool are in the repository',()=>{
    const doc=readFileSync(new URL('../docs/SPRITE_STANDARD.md',import.meta.url),'utf8');
    for(const rule of ['440 × 340','(220, 280)','startup','contact','recovery','design/incoming/','intake.html'])
        assert.ok(doc.includes(rule),'standard mentions '+rule);
    assert.ok(existsSync(new URL('../design/intake.html',import.meta.url)));
    assert.ok(existsSync(new URL('../design/incoming/README.md',import.meta.url)));
});

test('a clean frame on the ground passes',()=>{
    assert.deepEqual(checkFrame(analyzeFrame(frame()),canvas),[]);
});

test('intake flags canvas, background, edges, soft pixels, sinking feet and stray pixels',()=>{
    assert.match(texts(checkFrame(analyzeFrame(frame({width:44})),canvas)),/canvas is 44×30/);
    assert.match(texts(checkFrame(analyzeFrame(frame({background:255})),canvas)),/background is not transparent/);
    assert.match(texts(checkFrame(analyzeFrame(frame({top:1})),canvas)),/touches the canvas edge/);
    assert.match(texts(checkFrame(analyzeFrame(frame({alpha:150})),canvas)),/see-through/);
    assert.match(texts(checkFrame(analyzeFrame(frame({feet:21})),canvas)),/feet at row 21, ground is row 25/);
    // Airborne frames may leave the ground.
    assert.deepEqual(checkFrame(analyzeFrame(frame({feet:21})),{...canvas,airborne:true}),[]);
    const stray=analyzeFrame(frame({stray:[6,12]}));
    assert.equal(looseFragments(stray).length,1);
    assert.match(texts(checkFrame(stray,canvas)),/1 loose fragment/);
});

test('idle frames must keep the fighter standing height',()=>{
    assert.deepEqual(checkFrame(analyzeFrame(frame()),{...canvas,idle:true,standHeight:18}),[]);
    assert.match(texts(checkFrame(analyzeFrame(frame({top:14})),{...canvas,idle:true,standHeight:18})),/standing height 12 px, the fighter is 18 px/);
});

test('attack clips take their timing from the move frame data',()=>{
    assert.deepEqual(spreadTicks(8,3),[3,3,2]);
    assert.deepEqual(spreadTicks(2,3),[1,1,1]);
    const phases=groupPhases('hk',['hk-recovery.png','hk-contact.png','hk-startup-2.png','hk-startup.png']);
    assert.deepEqual(phases,{startup:['hk-startup.png','hk-startup-2.png'],contact:['hk-contact.png'],recovery:['hk-recovery.png']});
    const clip=planAttack({startup:8,active:4,recovery:12},phases,{folder:'assets/b',anchor:[220,280]});
    assert.deepEqual(clip.frames.map(f=>[f.image,f.ticks]),
        [['assets/b/hk-startup.png',4],['assets/b/hk-startup-2.png',4],['assets/b/hk-contact.png',4],['assets/b/hk-recovery.png',12]]);
    assert.equal(clip.loop,false);
    assert.deepEqual(missingPhases(groupPhases('lp',['lp-startup.png','lp-contact.png'])),['recovery']);
    // Loops keep their current length and loop flag.
    const loop=planLoop({frames:[{ticks:10},{ticks:10}],loop:true},['idle-1.png','idle-2.png','idle-3.png','idle-4.png'],{folder:'assets/b',anchor:[220,280]});
    assert.deepEqual(loop.frames.map(f=>f.ticks),[5,5,5,5]);assert.equal(loop.loop,true);
});

test('standard names and airborne states',()=>{
    assert.ok(candidateNames('hk',true).includes('hk-contact-2.png'));
    assert.equal(candidateNames('idle',false)[0],'idle-1.png');
    const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'));
    const astrid=project.characters.find(character=>character.id==='astrid');
    assert.ok(isAirborne('air-hk',astrid)&&isAirborne('jump',astrid)&&isAirborne('wing-shot',astrid));
    assert.ok(!isAirborne('hk',astrid)&&!isAirborne('special',astrid));
});
