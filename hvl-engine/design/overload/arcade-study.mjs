// Render one provisional attack in the actual game's stage, with an isolated project.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createMatch} from '../../core/engine.mjs';
import assert from 'node:assert/strict';
const dir=process.argv[2];
const html=readFileSync(join(dir,'HVL-Overload.html'),'utf8');
const {config,art}=JSON.parse(html.split('<script id="hvl-data" type="application/json">')[1].split('</script>')[0]);
const importMap=html.match(/<script type="importmap">.*?<\/script>/s)[0];
const ids=['overload','pulseforge-reactor'];
const images={};
for(const [src,data] of Object.entries(art)){
    if(/tokyo-(empty|audience)|portraits\/(overload|pulseforge-reactor)\.png|overload\/(idle|hp)-|pulseforge-reactor\/(ready|idle-b|recoil)\.png/.test(src))images[src]=data;
}
for(const name of ['pair','windup','return']){
    const b=readFileSync(new URL('arcade-'+name+'.png',import.meta.url));
    assert.equal(b.readUInt32BE(16),1983);assert.equal(b.readUInt32BE(20),793);
    images[name+'.png']='data:image/png;base64,'+b.toString('base64');
}
// Register against the rear foot and common sole line, never the blade or the hair.
const frame=(name,x,w,root,y,ticks)=>({image:name+'.png',crop:[x,0,w,793],anchor:[root-x,y],ticks});
const guard=frame('pair',0,830,350,754,20);
const load=frame('windup',0,780,448,754,5);
const lift=frame('return',0,970,318,764,2);
const hit=frame('pair',830,1153,1130,754,4);
const finish=frame('windup',780,1203,1147,754,5);
const reset=frame('return',970,1013,1286,764,3);
const study={
    scale:160/702,smoothSprites:true,
    idle:{loop:true,frames:[guard]},
    hp:{loop:false,frames:[{...guard,ticks:1},load,lift,hit,finish,reset,{...guard,ticks:2}]}
};
const copy=structuredClone(config);
const spec=copy.characters.find(c=>c.id===ids[0]);
Object.assign(spec,{scale:study.scale,smoothSprites:study.smoothSprites});
Object.assign(spec.animations,{idle:study.idle,hp:study.hp});
const session=createMatch(copy,{ids,training:{enabled:true}});
const [p1,p2]=session.state.fighters;
p1.x=710;p2.x=841;
const seen=new Set();
for(let k=0;k<70;k++){
    session.step(k===10?{press:['hp']}:{},{});
    if(p1.state==='hp')seen.add(p1.age);
}
assert.ok(p2.life<p2.spec.life&&seen.has(8)&&seen.has(17));
assert.equal(study.hp.frames.reduce((n,f)=>n+f.ticks,0),22);
console.log('22 ticks, damage',p2.spec.life-p2.life);
const page=readFileSync(new URL('arcade-study.html',import.meta.url),'utf8');
writeFileSync(join(dir,'Overload-Tokyo.html'),page.replace('<!--modules-->',()=>importMap)
    .replace('/*sources*/',()=>JSON.stringify({config,images,ids,study}).replaceAll('<','\\u003c')));
