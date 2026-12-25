import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(await readFile(new URL('../project.json',import.meta.url)));
const fight=(id,arcade=true)=>createMatch({...project,rules:{...project.rules,arcadeImpact:arcade}},
    {fighters:[id,'guy'],stage:project.stages[0].id,roundSeconds:0});
const jump=(id,arcade)=>{
    const match=fight(id,arcade),a=match.state.fighters[0];let top=0,rise=0,air=0;
    for(let i=0;i<30;i++)match.step({});
    match.step({up:true,press:['jump']});
    for(let i=0;i<10&&a.y>=0;i++)match.step({up:true});
    while(a.y<0&&air<90){air++;if(a.vy<0)rise++;top=Math.min(top,a.y);match.step({up:true});}
    return {top,rise,fall:air-rise,air};
};

for(const c of project.characters)test(c.id+' keeps its jump height but drops faster than it rose',()=>{
    const now=jump(c.id),before=jump(c.id,false);
    assert(now.rise>10);
    assert(Math.abs(now.top-before.top)<1.5,'same height');
    assert(now.fall<=now.rise*.88,`rise ${now.rise}, fall ${now.fall}`);
    assert(now.air<=before.air-3,`air ${before.air} to ${now.air}`);
});

test('a shove starts harder, stops sooner and ends in about the same place',()=>{
    const shove=arcade=>{
        const match=fight('guy',arcade),[a,b]=match.state.fighters;
        for(let i=0;i<30;i++)match.step({});
        b.x=a.x+60;const from=b.x;let first=0,frames=0;
        match.step({press:['hp']});
        for(let i=0;i<90;i++){const was=b.x;match.step({});if(b.x>was+.01){first||=b.x-was;frames++;}}
        return {far:b.x-from,first,frames};
    };
    const now=shove(true),before=shove(false);
    assert(now.far>0&&now.first>before.first,'snappier');
    assert(now.frames<before.frames,'stops sooner');
    assert(Math.abs(now.far-before.far)<=before.far*.25+4,`${before.far} to ${now.far}`);
});
