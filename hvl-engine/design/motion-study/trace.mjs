import fs from 'node:fs';
import {createMatch} from '../../core/engine.mjs';
import {withPulseTuning} from '../../pulse-tuning.mjs';
import {visualPose,poseAge} from '../../core/render.mjs';
const project=withPulseTuning(JSON.parse(fs.readFileSync('project.json')));
export function trace(mode){
    const {state,step}=createMatch(project,{ids:['arcane-katana-mage','guy']});
    const [a,b]=state.fighters;a.x=460;b.x=1200;
    const frames=[];
    for(let t=0;t<({walk:81,lp:47,jump:66})[mode];t++){
        step(mode==='walk'?{right:t>=10&&t<61}:t===12?(mode==='lp'?{press:['lp']}:{up:true,press:['jump']}):{});
        const drawingAge=poseAge(a.spec,a.state,a.age);
        const f=visualPose(a.spec,a.state,drawingAge,1).sample.frame;
        const {image,crop,offset,anchor,scaleX,scaleY}=f;
        frames.push({x:a.x-460,y:a.y,v:a.vx,state:a.state,age:a.age-1,drawingAge,image,crop,offset,anchor,scaleX,scaleY});
    }
    return frames;
}
