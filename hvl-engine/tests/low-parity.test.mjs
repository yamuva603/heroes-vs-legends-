import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatch} from '../core/engine.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const roster=['guy','pulseforge-reactor'];

function kick(attackerId,defenderId,button,defense={}){
    const contacts=[];
    const match=createMatch(project,{ids:[attackerId,defenderId],stageId:'tokyo-station',
        observe:event=>{if(event.kind==='contact'&&event.outcome)contacts.push(event);}});
    const [attacker,defender]=match.state.fighters;
    defender.x=attacker.x+67;
    match.step({down:true,press:[button]},defense);
    for(let tick=0;!contacts.length&&tick<15;tick++)match.step({},defense);
    assert(contacts.length,'the close kick makes contact');
    return {match,defender,contact:contacts[0]};
}

test('both fighters use the same grounded low-light and sweep reactions in either matchup',()=>{
    for(const attacker of roster)for(const defender of roster){
        const light=kick(attacker,defender,'lk');
        assert.equal(light.contact.outcome,'hit');
        assert.equal(light.defender.state,'hit');
        assert.equal(light.defender.y,0);
        assert.equal(light.defender.reaction.clip,'reaction-low-hit');
        const heavy=kick(attacker,defender,'hk');
        assert.equal(heavy.contact.outcome,'hit');
        assert.equal(heavy.defender.state,'knockdown');
        assert.equal(heavy.defender.stun,23);
        assert.equal(heavy.defender.y,0);
        for(let tick=0;tick<30&&heavy.defender.state==='knockdown';tick++)heavy.match.step();
        assert.equal(heavy.defender.state,'rise');
        for(const button of ['lk','hk']){
            const block=kick(attacker,defender,button,{right:true,down:true});
            assert.equal(block.contact.outcome,'blocked');
            assert.equal(block.defender.state,'block-low');
            assert.equal(block.defender.reaction,undefined);
        }
    }
});

test('one uppercut gives either defender the same airborne path without changing voluntary jump gravity',()=>{
    const paths=roster.map(defender=>{
        const {match,defender:victim}=kick('guy',defender,'hp');
        assert(victim.y<0);
        assert.equal(victim.reaction.clip,'reaction-launch');
        const trail=[];
        for(let tick=0;tick<21;tick++){
            match.step();
            trail.push([victim.y,victim.vy]);
        }
        return trail;
    });
    assert.deepEqual(paths[0],paths[1]);
    assert.notEqual(project.characters.find(c=>c.id===roster[0]).gravity,project.characters.find(c=>c.id===roster[1]).gravity);
});
