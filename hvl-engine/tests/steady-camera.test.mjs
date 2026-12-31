import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {framePicture,steadyLift,steadyZoom} from '../core/steady-camera.mjs';

const project=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));
const stages=[project.stage,...project.stages];

test('the view holds one size until the fighters would leave the sides',()=>{
    for(const {id,camera} of stages){
        const zoom=gap=>steadyZoom(gap,960,camera.maxZoom,camera.minZoom);
        for(const gap of [0,108,300,500,600])assert.equal(zoom(gap),camera.maxZoom,id+' '+gap);
        assert(zoom(1000)<camera.maxZoom&&zoom(1000)*1000<=830.001,id+' pulls back to keep both in');
        assert(zoom(5000)>=camera.minZoom,id);
    }
});

test('an ordinary jump leaves every painted map still and a high one never loses the fighter',()=>{
    for(const {id,camera,ground} of stages){
        const lift=height=>steadyLift(height,camera.maxZoom,ground,camera.verticalLimit);
        assert.equal(lift(0),0,id);
        if(id!=='fractured-plains')assert.equal(lift(118),0,id);
        assert(lift(118)<30&&lift(400)===camera.verticalLimit,id);
    }
});

test('a stage picture keeps its shape at every zoom and lift',()=>{
    for(const zoom of [.7,1,1.16,1.34])for(const line of [410,440,500]){
        const {top,ky,kf}=framePicture({height:540,floor:454,line,zoom,screen:540});
        assert(Math.abs(ky-zoom)<1e-9,'as tall as it is wide');
        assert(Math.abs(top+454*ky-line)<1e-9,'the floor meets the fighters');
        assert(line+(540-454)*kf>=540-1e-9,'and reaches the bottom of the screen');
    }
});
