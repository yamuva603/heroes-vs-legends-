import test from 'node:test';
import assert from 'node:assert/strict';
import {pose} from './pose.mjs';
import {trace} from './trace.mjs';
import fs from 'node:fs';
const lp=JSON.parse(fs.readFileSync('project.json')).characters.find(a=>a.id==='arcane-katana-mage').moves.lp;
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
for(const mode of ['walk','lp','jump'])test(mode+' maintains contacts and joint lengths',()=>{
    const frames=trace(mode);
    let previous,contacts=0;
    frames.forEach((f,t)=>{
        const q=pose(mode,frames,t);
        for(let side=0;side<2;side++){
            for(const [start,end,len] of [['hips','knees',46],['knees','feet',46],['shoulders','elbows',25],['elbows','hands',24]]){
                const [x,y]=q[start][side],[u,v]=q[end][side];
                near(Math.hypot(x-u,y-v),len);
            }
            if(q.locked[side]){
                near(f.y+q.feet[side][1]+7,0);
                if(previous?.locked[side])near(frames[t-1].x+previous.feet[side][0],f.x+q.feet[side][0]);
            }
        }
        if(mode==='walk')assert(q.locked.some(Boolean));
        if(f.state==='lp'&&f.age>=lp.startup&&f.age<lp.startup+lp.active){
            const [x,y]=q.hands[1];
            near(x+5,lp.box.x+lp.box.w);
            assert(y>=lp.box.y&&y<=lp.box.y+lp.box.h);
            contacts++;
        }
        previous=q;
    });
    if(mode==='lp')assert.equal(contacts,lp.active);
});
