import test from 'node:test';
import assert from 'node:assert/strict';
import {CLOTHS,clothMotion,clothOffset} from '../plains-wind.mjs';

test('cloth stays fixed where it is tied and blows most at its loose end',()=>{
    for(const cloth of CLOTHS){
        const tied=cloth.pin?clothMotion(cloth,cloth.pin[0]-2,cloth.pin[1]):clothMotion(cloth,cloth.box.x+20,cloth.hang);
        assert.equal(tied.amount,0,cloth.name+' is held');
        const loose=cloth.pin?clothMotion(cloth,cloth.pin[0]-cloth.reach,cloth.pin[1]):clothMotion(cloth,cloth.box.x+20,cloth.hang+cloth.reach);
        assert.ok(loose.amount>.99,cloth.name+' is loose');
    }
});

test('waves move the cloth both ways and never past the drawn margin',()=>{
    for(const cloth of CLOTHS){
        let low=0,high=0;
        for(let time=0;time<20;time+=.05)for(let phase=0;phase<13;phase+=.5){
            const offset=clothOffset(cloth,phase,time);low=Math.min(low,offset);high=Math.max(high,offset);
        }
        assert.ok(low>=-24&&high<=24,cloth.name+' '+low+' to '+high);
        assert.ok(high-low>4,cloth.name+' visibly moves');
    }
});
