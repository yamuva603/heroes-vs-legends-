// Run with node design/overload/build.mjs. No Blender installation needed at build time.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {placement,statePlan,attackPlan,contactFrame,phaseNames,PHASES} from '../poses/poses.mjs';
import {paint} from './paint.mjs';
import {W,H,anchor,png} from './pixels.mjs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url));
const json=file=>JSON.parse(readFileSync(resolve(root,file)));
const project=json('project.json'),fighter=project.characters.find(c=>c.id==='overload');
const library=json('design/poses/joints.json'),clips=json('design/poses/clips.json').fighters.overload;
const place=placement(library,{ground:anchor,standHeight:149});
const dir=resolve(root,'assets/overload');
mkdirSync(dir,{recursive:true});
const plans={},animations={},requirements={},gallery=[];
assert.deepEqual(Object.keys(clips).sort(),Object.keys(fighter.animations).sort());

function drawings(state,clip,move,source){
    if(!move){
        const plan=statePlan(library,clip,state);
        const ticks={idle:8,walk:5,'back-walk':5,jump:11,rise:8,'recovery-roll':6}[state]??6;
        return plan.map(item=>({...item,ticks,weight:0}));
    }
    const contact=contactFrame(library,clip).frame;
    const plan=attackPlan(move,source.length,contact);
    const durations=[move.startup,move.active,move.recovery];
    return PHASES.flatMap((phase,p)=>{
        const count=plan[phase].length,names=phaseNames(state,phase,count);
        const time=i=>Math.round(i*durations[p]/count);
        return plan[phase].map(({frame},i)=>({
            name:names[i],phase,frame,ticks:time(i+1)-time(i),
            weight:p===1?1:p===0?(i/count)**2:((count-i-1)/count)**1.6
        }));
    });
}
for(const [state,clip] of Object.entries(clips)){
    const source=library.clips[clip].frames, move=fighter.moves[state];
    const air=state.includes('air')||['jump','reaction-launch','reaction-fall','reactor-stomp'].includes(state);
    const loop=['idle','walk','back-walk'].includes(state);
    const list=drawings(state,clip,move,source);
    plans[state]={clip,air,drawings:list};
    const frames=list.map((item,i)=>{
        const points=source[item.frame].map(place.map);
        // Jump travel is already applied by the game. Retain the pose relative to its hips.
        const lift=air?Math.min(0,points[0][1]-anchor[1]+88):0;
        item.guide=points.map(([x,y,z])=>[Math.round(x),Math.round(y-lift),z]);
        const joints=Object.fromEntries(library.points.map((name,n)=>{
            const [x,y]=item.guide[n];return [name,[x-anchor[0],y-anchor[1]]];
        }));
        const buf=paint(joints,{state,air,...item});
        writeFileSync(resolve(dir,item.name),png(buf,W,H));
        if(item.phase==='contact'||(!move&&i===(state==='jump'?1:0)))gallery.push(buf);
        return {image:'./assets/overload/'+item.name,anchor,ticks:item.ticks};
    });
    requirements[state]={frames:frames.length,placeholder:false};
    animations[state]={frames,loop};
}
const guides={width:W,height:H,anchor,points:library.points,plans};
writeFileSync(resolve(root,'design/overload/guides.json'),JSON.stringify(guides,null,0)+'\n');
Object.assign(fighter,{scale:1,smoothSprites:false,animations,animationRequirements:requirements,
    motionSource:'design/overload/guides.json',renderMode:'2d-pixel'});
delete fighter.animationRegistry;
for(const move of Object.values(fighter.moves)){
    if(move.swingTrail)move.swingTrail.color='#ff3957';
    if(move.effect)move.effect.color='#ff1639';
}
writeFileSync(resolve(root,'project.json'),JSON.stringify(project)+'\n');
console.log(gallery.length+' states, '+Object.values(animations).reduce((sum,a)=>sum+a.frames.length,0)+' drawings');
if(process.argv[2]){
    const width=5*276,height=Math.ceil(gallery.length/5)*240;
    const out=Buffer.alloc(width*height*4);
    gallery.forEach((buf,i)=>{
        for(let y=0;y<240;y++)for(let x=0;x<276;x++){
            const idx=4*((Math.floor(i/5)*240+y)*width+(i%5)*276+x);
            const src=4*((y+55)*W+x+104);
            out.writeUInt32BE(buf[src+3]?buf.readUInt32BE(src):y===225?0x776376ff:i%2?0x43394eff:0x51465aff,idx);
        }
    });
    writeFileSync(process.argv[2],png(out,width,height));
}
