import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EMPTY_HANDED,castHeroes,clipLength,drawFigure,orbPair} from '../showpiece.mjs';
import {MENU_GROUPS,STAGE_COLUMNS} from '../menu.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const fighter={animations:{idle:{frames:[{image:'a',ticks:4,anchor:[5,10]},{image:'b',anchor:[5,10]}]},hp:{frames:[{image:'late',ticks:3}]}}};
const recorder=()=>{const drawn=[];return {drawn,save(){},restore(){},translate(){},scale(){},drawImage(img){drawn.push(img.id);}};};

test('a menu figure plays its clip and shows the stance while a clip is still loading',()=>{
    assert.equal(clipLength(fighter,'idle'),10);assert.equal(clipLength(fighter,'missing'),0);
    const image=src=>src==='late'?null:{id:src,width:10,height:10};
    const c=recorder();
    for(const tick of [0,3,4,9,10])drawFigure(c,fighter,0,0,{tick,image});
    drawFigure(c,fighter,0,0,{tick:0,clip:'hp',image});
    drawFigure(c,null,0,0,{image});
    assert.deepEqual(c.drawn,['a','a','b','b','a','a']);
});

test('every mode has its own scene and the stage pictures sit in one row',()=>{
    const scenes=read('showpiece.mjs');
    for(const id of MENU_GROUPS.map(group=>group.id).filter(id=>id!=='studio'))assert(scenes.includes("scene.id==='"+id+"'"),id);
    assert.equal(STAGE_COLUMNS,7);
    assert(read('style.css').includes('repeat(7,minmax(0,1fr))'));
});

test('the shatter never takes input, always clears itself and respects reduced motion',()=>{
    assert.match(read('style.css'),/\.shatter\{[^}]*pointer-events:none/);
    const code=read('showpiece.mjs');
    assert.match(code,/prefers-reduced-motion: reduce/);
    assert.match(code,/setTimeout\(finish,SHATTER_MS\+300\)/);
});

test('the title brings on different fighters each time',()=>{
    const roster=[...'abcdefgh'];let last=castHeroes(roster),seen=new Set(last.slice(0,2));
    for(let i=0;i<40;i++){
        const next=castHeroes(roster,last);
        assert.equal(new Set(next).size,6);
        for(const name of next.slice(0,4))assert(!last.slice(0,4).includes(name),'nobody stays on');
        next.slice(0,2).forEach(name=>seen.add(name));last=next;
    }
    assert.equal(seen.size,8,'everyone gets a turn');
    assert.equal(castHeroes(['a']).length,6);
});

test('the Online scene shows two empty-handed fighters and no lightning',()=>{
    const roster=JSON.parse(read('project.json')).characters??[],known=new Set((roster.length?roster:EMPTY_HANDED.map(id=>({id}))).map(f=>f.id));
    for(const id of EMPTY_HANDED)assert(known.has(id),id);
    const list=['guy',...EMPTY_HANDED,'astrid'].map(id=>({id})),sides=new Set();
    for(const hero of list){
        const pair=orbPair(list,[hero,list[0]]);
        assert.deepEqual(pair.map(f=>f.id).sort(),[...EMPTY_HANDED].sort());sides.add(pair[0].id);
    }
    assert.equal(sides.size,2,'they trade sides');
    const few=[{id:'x'},{id:'y'}];assert.deepEqual(orbPair(few,few),few);
    const code=read('showpiece.mjs'),online=code.slice(code.indexOf("scene.id==='online'"),code.indexOf("scene.id==='training'"));
    assert(!online.includes('drawBolt'));assert(online.includes('drawOrb'));
});
