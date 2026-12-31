import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';
import {withPulseTuning} from '../pulse-tuning.mjs';
import {strikePath} from '../core/strike-trails.mjs';
import {roster} from '../core/roster-data.mjs';
import {buildAlterSpec} from '../core/alter-form.mjs';

const game=withPulseTuning(JSON.parse(readFileSync(new URL('../project.json',import.meta.url))));
game.rules={...game.rules,arcadeImpact:true};
test('normal trails follow both forms and reach contact without moving the clock',()=>{
    const styles=new Set();
    for(const {id} of game.characters){
        const base=createMatch(game,{ids:[id,'guy']}).state.fighters[0].spec;
        for(const s of [base,buildAlterSpec(base)].filter(Boolean)){
            const spec={...s,steadyGuard:true};
            for(const state of Object.keys(s.moves).filter(n=>/^(air-|crouch-)?[lmh][pk]$/.test(n))){
                const move=s.moves[state],a={state,spec,age:move.startup+1};
                const p=strikePath(a);
                assert.deepEqual(strikePath(a),p);
                assert.equal(p.head,1);
                assert(strikePath({...a,age:a.age-1}).head<1);
                assert(strikePath({...a,age:a.age+move.active+5}).hidden);
                if(state==='hp'){
                    styles.add(p.color);
                    assert.equal(p.to[0],move.box.x+move.box.w);
                    const clip=roster[id+(s.alterOf?'/alter':'')].clips.hp;
                    assert.equal(clip.frames.length,move.startup+move.active+move.recovery);
                }
            }
            assert.equal(strikePath({state:'special',spec,age:1}),null);
        }
    }
    assert.equal(styles.size,9);
});
