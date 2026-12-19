// Standalone animation test. No changes to project.json or the playable roster.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createMatch} from '../../core/engine.mjs';
import assert from 'node:assert/strict';
const out=process.argv[2];
const read=f=>readFileSync(new URL(f,import.meta.url));
const game=readFileSync(join(out,'HVL-Overload.html'),'utf8');
const {config,art}=JSON.parse(game.split('<script id="hvl-data" type="application/json">')[1].split('</script>')[0]);
const importMap=game.match(/<script type="importmap">.*?<\/script>/s)[0];
const imgs={};
for(const [key,value] of Object.entries(art)){
    if(/tokyo-(empty|audience)|portraits\/pulseforge-reactor\.png|pulseforge-reactor\/(ready|idle-b|recoil|hit|body|hurt|stagger).*\.png/.test(key))imgs[key]=value;
}
const files=['ve1','ve2','re1','re2','portraits'];
for(const file of files){
    const b=read(file+'.png');
    if(file!=='portraits'){
        assert.equal(b[25],6);
        assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[1536,1024]);
    }
    imgs[file+'.png']='data:image/png;base64,'+b.toString('base64');
}
// Each anchor is registered from the source sheet, in pixels. Never size a
// pose to its bounding box. The sword and sash are free to leave the stance.
function cel(sheet,[x,y,r,b],root,floor,ticks){
    return {image:sheet+'.png',crop:[x,y,r-x,b-y],anchor:[root-x,floor-y],ticks};
}
const names=['Guard','Breath','Wind-up','Low cut','Impact','Finish','Recovery','Charge'];
const forms=[
    {
        id:'eclipse',label:'Original',color:'#bb83ff',spacing:195,
        frames:[
            cel('ve1',[0,0,710,511],376,495,24),
            cel('ve2',[0,0,728,509],354,497,18),
            cel('ve1',[722,0,1536,492],1112,485,7),
            cel('ve2',[775,0,1536,501],1030,491,2),
            cel('ve1',[0,525,832,1024],260,1004,4),
            cel('ve1',[840,492,1536,1024],1130,1007,6),
            cel('ve2',[0,513,756,1024],322,1010,5),
            cel('ve2',[760,504,1536,1024],1138,1010,16)
        ],sequence:[2,3,4,5,6],
        move:{name:'Violet Ascent',startup:11,active:4,recovery:14,damage:90,
            stun:21,block:10,stop:7,push:4.5,level:'mid',box:{x:50,y:-114,w:123,h:46},cancelRules:[],
            swingTrail:{arc:[[129,-9],[177,-55],[175,-110]],color:'#b672ff'}}
    },{
        id:'eclipse-corrupted',label:'Corrupted',color:'#ff506a',spacing:220,
        frames:[
            cel('re1',[0,0,724,520],383,507,18),
            cel('re2',[0,0,727,505],371,496,14),
            cel('re1',[740,0,1536,522],1110,505,5),
            cel('re2',[760,0,1536,497],1007,488,4),
            cel('re1',[0,541,821,1024],259,1009,4),
            cel('re1',[821,535,1536,1024],1039,1011,3),
            cel('re2',[0,510,743,1024],334,1006,5),
            cel('re2',[760,498,1536,1024],1123,1006,16)
        ],sequence:[2,4,5,3,6],
        move:{name:'Crimson Rush',startup:7,active:4,recovery:15,damage:98,
            stun:23,block:13,stop:8,push:6,level:'mid',box:{x:58,y:-107,w:127,h:36},cancelRules:[],
            movement:{start:2,duration:5,vx:4,direction:'forward',posture:'ground'},
            swingTrail:{arc:[[-55,-76],[93,-96],[186,-92]],color:'#ff243c'}}
    }
];
const target='pulseforge-reactor';
for(const {id,label,color,frames,move,sequence,spacing} of forms){
    const ids=[id,target];
    const fighter=structuredClone(config.characters.find(c=>c.id===target));
    Object.assign(fighter,{id,name:id==='eclipse'?'Eclipse':'Eclipse • Red',color,bio:label,
        scale:1/3,smoothSprites:true,signature:'hp',hurt:{x:-32,y:-160,w:64,h:160}});
    const attacks=[{...frames[1],ticks:2},...sequence.map(i=>frames[i]),{...frames[0],ticks:3}];
    fighter.animations.idle={loop:true,frames:frames.slice(0,2)};
    fighter.animations.hp={loop:false,frames:attacks};
    fighter.animationRequirements.idle={frames:2,placeholder:false};
    fighter.animationRequirements.hp={frames:attacks.length,placeholder:false};
    fighter.moves.hp=move;
    config.characters.push(fighter);
    assert.equal(attacks.reduce((n,f)=>n+f.ticks,0),move.startup+move.active+move.recovery);
    assert.equal(attacks.slice(0,attacks.indexOf(frames[4])).reduce((n,f)=>n+f.ticks,0),move.startup);
    for(const side of [-1,1])for(const gap of [spacing,285]){
        const game=createMatch(config,{ids,training:{enabled:true}});
        const [a,b]=game.state.fighters;
        a.x=780-side*gap/2;b.x=780+side*gap/2;a.facing=side;b.facing=-side;
        let landed=false,travel=0;
        for(let i=0;i<96;i++){
            const age=a.age;
            game.step(i===12?{press:['hp']}:{},{});
            travel=Math.max(travel,(a.x-780)*side+gap/2);
            if(!landed&&b.life<b.spec.life){
                assert.ok(age>=move.startup&&age<move.startup+move.active);
                landed=true;
            }
        }
        console.log(label,{side,gap,travel,landed});
        if(move.movement)assert.ok(travel>=30&&travel<62);
        assert.equal(landed,gap===spacing);
        assert.equal(a.state,'idle');
    }
}
writeFileSync(new URL('./manifest.json',import.meta.url),JSON.stringify({names,forms,scale:1/3,
    animations:forms.map(({id})=>{const {idle,hp}=config.characters.find(c=>c.id===id).animations;return {id,idle,hp}})},null,2));
const page=read('study.html').toString().replace('<!--imports-->',()=>importMap)
    .replace('/*data*/',()=>JSON.stringify({config,imgs,target,forms,names}).replaceAll('<','\\u003c'));
writeFileSync(join(out,'Eclipse.html'),page);
console.log('Built Eclipse.html');
