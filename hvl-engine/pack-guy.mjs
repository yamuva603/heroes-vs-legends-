import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {portablePackage} from './core/assets.mjs';
import {validate} from './core/engine.mjs';

const target=process.argv[2];
if(!target)throw Error('Usage: node pack-guy.mjs output-directory');
const root=fileURLToPath(new URL('./',import.meta.url));
const project=validate(JSON.parse(await readFile(new URL('project.json',import.meta.url),'utf8')));
const guy=project.characters.find(character=>character.id==='guy');
const bundle=await portablePackage(project,'character',guy,async source=>
    'data:image/png;base64,'+(await readFile(path.join(root,source))).toString('base64'));
await writeFile(path.join(target,'HVL-Guy-Character.json'),JSON.stringify(bundle));
const clips=JSON.stringify(bundle.data.animations).replaceAll('<','\\u003c');
const textures=Object.fromEntries(Object.entries(bundle.assets).map(([id,asset])=>['asset:'+id,asset.source]));
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>HVL · Guy animation preview</title>
<style>body{background:#101523;color:#eef1fa;margin:24px;font:16px system-ui}canvas{display:block;width:min(100%,760px);margin-top:1rem;background:#263043}label,button{margin:.3rem}</style>
<h1>Guy animation preview</h1>
<label>Animation <select id="clip"></select></label><button id="play">Pause</button><button id="step">Next frame</button>
<label><input id="mirror" type="checkbox"> Face left</label><label><input id="boxes" type="checkbox"> Collision regions</label>
<canvas width="760" height="450" id="view"></canvas><output id="status"></output>
<script>
const clips=${clips};
const textures=new Map(Object.entries(${JSON.stringify(textures)}).map(([key,source])=>{
    const image=new Image();
    image.src=source;
    return [key,image];
}));
const clip=document.querySelector('#clip'),view=document.querySelector('#view'),ctx=view.getContext('2d');
for(const key of Object.keys(clips))clip.add(new Option(key,key));
let playing=true,tick=0,previous=performance.now();
document.querySelector('#play').onclick=event=>{playing=!playing;event.target.textContent=playing?'Pause':'Play';};
document.querySelector('#step').onclick=()=>{
    playing=false;document.querySelector('#play').textContent='Play';
    let end=0;for(const frame of clips[clip.value].frames){end+=frame.ticks;if(end>tick){tick=end;return;}}
    tick=0;
};
clip.onchange=()=>{tick=0;};
function render(now){
    const frames=clips[clip.value].frames,total=frames.reduce((sum,frame)=>sum+frame.ticks,0);
    if(playing)tick=(tick+Math.min(.1,(now-previous)/1000)*60)%total;
    tick%=total;previous=now;
    let index=0,remainder=tick;
    while(remainder>=frames[index].ticks){remainder-=frames[index].ticks;index++;}
    const frame=frames[index],scale=1.55;
    ctx.clearRect(0,0,760,450);
    ctx.fillStyle='#74939f';ctx.fillRect(40,401,680,1);
    ctx.save();ctx.translate(380,401);ctx.scale(document.querySelector('#mirror').checked?-scale:scale,scale);
    const image=textures.get(frame.image);
    if(image?.complete&&image.naturalWidth){
        const [sx,sy,w,h]=frame.crop??[0,0,image.naturalWidth,image.naturalHeight],[x,y]=frame.anchor;
        const [dx,dy]=frame.offset??[0,0];
        ctx.save();
        if(frame.flipX)ctx.scale(-1,1);
        if(frame.rotation)ctx.rotate(frame.rotation*Math.PI/180);
        ctx.drawImage(image,sx,sy,w,h,-x+dx,-y+dy,w,h);
        ctx.restore();
    }
    if(document.querySelector('#boxes').checked)for(const [color,regions] of [['#82ffe3',frame.hurtboxes??${JSON.stringify(guy.hurtboxes)}],['#ff8c97',frame.hitboxes??[]]]){
        ctx.strokeStyle=color;ctx.lineWidth=1;
        for(const box of regions)ctx.strokeRect(box.x,box.y,box.w,box.h);
    }
    ctx.restore();
    document.querySelector('#status').value=clip.value+' · frame '+(index+1)+' of '+frames.length;
    requestAnimationFrame(render);
}
requestAnimationFrame(render);
</script>`;
await writeFile(path.join(target,'HVL-Guy-Animation-Preview.html'),html);
