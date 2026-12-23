import test from 'node:test';
import assert from 'node:assert/strict';
import {stickDirections,TEAM_BUTTONS,TOUCH_BUTTONS} from '../touch.mjs';

test('the touch stick turns a thumb position into directions, diagonals included',()=>{
    const dirs=(dx,dy)=>[...stickDirections(dx,dy,16)].sort().join('+');
    assert.equal(dirs(0,0),'');
    assert.equal(dirs(10,5),'','a small wobble in the middle presses nothing');
    assert.equal(dirs(50,0),'right');
    assert.equal(dirs(-50,0),'left');
    assert.equal(dirs(0,-50),'jump');
    assert.equal(dirs(0,50),'down');
    assert.equal(dirs(40,40),'down+right');
    assert.equal(dirs(-40,-40),'jump+left');
});

test('the touch buttons cover all six attacks, throw, special and signature',()=>{
    assert.deepEqual(TOUCH_BUTTONS.flat().map(button=>button.action),['lp','mp','hp','lk','mk','hk','throw','special','signature']);
    assert.deepEqual(TEAM_BUTTONS.map(button=>button.action),['tag','assist']);
});
