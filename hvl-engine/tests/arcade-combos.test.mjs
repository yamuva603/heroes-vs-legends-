import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {comboRecipes} from '../combo-recipes.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stageId='tokyo-station';
const opponent=id=>id==='guy'?'pulseforge-reactor':'guy';

for(const recipe of comboRecipes)test(recipe.fighter+' / '+recipe.name,()=>{
    for(const side of [0,1]){
        const ids=side===0?[recipe.fighter,opponent(recipe.fighter)]:[opponent(recipe.fighter),recipe.fighter];
        const events=[];
        const match=createMatch(project,{ids,stageId,observe:e=>{if(e.side===side)events.push(e);}});
        const actors=match.state.fighters,actor=actors[side];
        actors[1].x=actors[0].x+recipe.gap;
        actor.meter=recipe.meter??0;
        const toward=side===0?'right':'left',away=side===0?'left':'right';
        function advance(input){
            const pair=[{},{}];pair[side]=input;match.step(...pair);
        }
        let previousHits=0;
        for(const step of recipe.steps){
            const start=events.length;
            for(let tick=0;tick<(step.wait??0);tick++)advance({});
            if(step.motion){
                const direction=step.motion==='236'?toward:away;
                advance({down:true});
                advance({down:true,[direction]:true});
                advance({[direction]:true,press:[step.button]});
            }else advance({[step.direction==='away'?away:toward]:!!step.direction,down:!!step.down,up:!!step.jump,press:[step.button]});
            const completed=()=>step.jump?actor.y<0&&events.slice(start).some(e=>e.kind==='action'&&e.move==='jump'):
                step.utility?actor.state===step.move:
                events.slice(start).filter(e=>e.outcome==='hit'&&e.move===step.move).length===(step.hits??1);
            for(let tick=0;tick<54&&!completed();tick++)advance(step.down?{down:true}:{});
            const recorded=events.slice(start);
            assert(completed(),step.move+' from P'+(side+1)+'; actual '+recorded.filter(e=>e.kind==='action'||e.outcome==='hit').map(e=>e.move).join(', '));
            const contacts=recorded.filter(e=>e.outcome==='hit');
            for(const contact of contacts)assert.equal(contact.combo,++previousHits);
        }
        if(recipe.steps.at(-1).utility)assert.equal(previousHits,2,'Veil repositions after a two-hit route');
    }
});
