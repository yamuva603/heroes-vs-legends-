import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clipLength,drawFigure} from '../showpiece.mjs';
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
    assert.equal(STAGE_COLUMNS,6);
    assert(read('style.css').includes('repeat(6,minmax(0,1fr))'));
});

test('the shatter never takes input, always clears itself and respects reduced motion',()=>{
    assert.match(read('style.css'),/\.shatter\{[^}]*pointer-events:none/);
    const code=read('showpiece.mjs');
    assert.match(code,/prefers-reduced-motion: reduce/);
    assert.match(code,/setTimeout\(finish,SHATTER_MS\+300\)/);
});
