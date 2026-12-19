// Standalone animation test. No changes to project.json or the playable roster.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createMatch} from '../../core/engine.mjs';
import assert from 'node:assert/strict';
const out=process.argv[2];
const read=f=>readFileSync(new URL(f,import.meta.url));
const game=readFileSync(join(out,'Myths-Ronin-7.html'),'utf8');
const {config,art}=JSON.parse(game.split('<script id="hvl-data" type="application/json">')[1].split('</script>')[0]);
const importMap=game.match(/<script type="importmap">.*?<\/script>/s)[0];
const imgs={};
for(const [key,value] of Object.entries(art)){
    if(/tokyo-(empty|audience)|portraits\/pulseforge-reactor\.png|pulseforge-reactor\/(ready|idle-b|recoil|hit|body|hurt|stagger).*\.png/.test(key))imgs[key]=value;
}
const files=['guard-impact','overhead-finish','downswing-recovery','breath-lift'];
const sizes=files.map(file=>{
    const b=read('gold/'+file+'.png');
    assert.equal(b[25],6);
    imgs[file+'.png']='data:image/png;base64,'+b.toString('base64');
    return [b.readUInt32BE(16),b.readUInt32BE(20)];
});
imgs['assets/portraits/lion-blade.png']='data:image/png;base64,'+read('gold/portrait.png').toString('base64');
const names=['Guard','Breath','Lift','Wind-up','Downswing','Impact','Finish','Recovery'];
// The second atlas pair was drawn at a different pixel density. Register the
// sole of the back boot on the same world coordinate in all eight drawings.
const cel=(sheet,right,xFoot,y,ticks,k=1)=>{
    const [w,h]=sizes[sheet],split=[946,980,1055,966][sheet],sx=right?split:0;
    return {image:files[sheet]+'.png',crop:[sx,0,right?w-split:split,h],
        anchor:[Math.round(xFoot+190/k)-sx,y],scaleX:k,scaleY:k,ticks};
};
const frames=[
    cel(0,0,266,697,27),cel(3,0,390,775,18,1.17),
    cel(3,1,1204,775,4,1.20),cel(1,0,318,707,7,1.09),
    cel(2,0,194,705,2,1.04),cel(0,1,1040,697,5),
    cel(1,1,1124,707,8,1.02),cel(2,1,1314,705,6,1.08)
];
const attacks=[{...frames[1],ticks:2},...frames.slice(2),{...frames[0],ticks:3}];
const move={name:'Lion Cleave',startup:15,active:5,recovery:17,damage:110,
    stun:24,block:12,stop:9,push:5.5,level:'mid',box:{x:72,y:-107,w:161,h:33},cancelRules:[]};
const ids=['lion-blade','pulseforge-reactor'];
const fighter=structuredClone(config.characters.find(c=>c.id===ids[1]));
Object.assign(fighter,{id:ids[0],name:'The Lion Blade',color:'#ffbe21',bio:'Armored claymore wielder.',
    scale:174/666,smoothSprites:true,signature:'hp',hurt:{x:-36,y:-167,w:72,h:167}});
fighter.animations.idle={loop:true,frames:frames.slice(0,2)};
fighter.animations.hp={loop:false,frames:attacks};
fighter.animationRequirements.idle={frames:2,placeholder:false};
fighter.animationRequirements.hp={frames:attacks.length,placeholder:false};
fighter.moves.hp=move;
config.characters.push(fighter);
const spacing=228;
const ron=config.characters.find(c=>c.id==='synth-dual-saber');
const ronFrames=[...ron.animations.idle.frames.slice(0,3),...ron.animations.hp.frames];
for(const path of ['assets/portraits/'+ron.id+'.png',...ronFrames.map(f=>f.image)]){
    assert.ok(art[path],path);
    imgs[path]=art[path];
}
const studies=[
    {ids,spacing,names,frames,move,title:fighter.name},
    {ids:[ron.id,ids[1]],spacing:149,names:['Guard','Rise','Dip','Wind-up','Impact','Recovery'],
        frames:ronFrames,move:ron.moves.hp,title:ron.name}
];
for(const {ids,spacing,move} of studies)
for(const side of [-1,1])for(const gap of [spacing,285]){
    const game=createMatch(config,{ids,training:{enabled:true}});
    const [a,b]=game.state.fighters;
    a.x=780-side*gap/2;b.x=780+side*gap/2;a.facing=side;b.facing=-side;
    let landed=false;
    for(let i=0;i<96;i++){
        const age=a.age;
        game.step(i===12?{press:['hp']}:{},{});
        if(!landed&&b.life<b.spec.life){
            assert.ok(age>=move.startup&&age<move.startup+move.active);
            landed=true;
        }
    }
    assert.equal(landed,gap===spacing);
    assert.equal(a.state,'idle');
}
assert.equal(attacks.reduce((n,f)=>n+f.ticks,0),move.startup+move.active+move.recovery);
const manifest={names,frames,scale:fighter.scale,animations:{idle:fighter.animations.idle,hp:fighter.animations.hp},move};
writeFileSync(new URL('./gold/manifest.json',import.meta.url),JSON.stringify(manifest,null,2));
const page=read('study.html').toString().replace('<!--imports-->',()=>importMap)
    .replace('/*data*/',()=>JSON.stringify({config,imgs,studies}).replaceAll('<','\\u003c'));
writeFileSync(join(out,'Lion-Blade.html'),page);
console.log('Verified both fighters for reach, miss, recovery and timing in both directions. Built Lion-Blade.html.');
