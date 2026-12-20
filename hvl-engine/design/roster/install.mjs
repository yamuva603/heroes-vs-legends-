// Rebuild the two sword fighters from the live B command data and the authored atlases.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validate} from '../../core/engine.mjs';
import {registerNormals} from './normals.mjs';
const path=new URL('../../project.json',import.meta.url);
const project=JSON.parse(fs.readFileSync(path,'utf8'));
const b=project.characters.find(f=>f.id==='arcane-katana-mage');
const gold=JSON.parse(fs.readFileSync(new URL('../lion-blade/gold/manifest.json',import.meta.url)));
const motion=['stride','run','low','leap','shield','hurt','down','kneel','fall'];
const strikes=['palm','knee','boot','jab','sweep','rise','fly','dive','grab'];
// Source pixels. The root is between the boots, or below the pelvis in the air.
function atlas(folder){
    const out={};
    function add(pose,image,crop,x,y,k){
        const [sx,sy]=crop;
        out[pose]={image:'assets/'+folder+'/'+image+'.png',pose,crop,anchor:[220,280],
            offset:[220-x+sx,280-y+sy],scaleX:k,scaleY:k};
    }
    function grid(names,image,cols,rows,anchors,k){
        names.forEach((pose,i)=>{
            const x=i%3,y=Math.floor(i/3);
            const [root,floor]=anchors[i];
            add(pose,image,[cols[x],rows[y],cols[x+1]-cols[x],rows[y+1]-rows[y]],root,floor,k);
        });
    }
    return {out,add,grid};
}
function makeB(red){
    const {out,add,grid}=atlas('b');
    grid(motion,'mobility',[0,501,1017,1536],[0,342,694,1024],
        red?[[246,339],[714,336],[1257,329],[246,666],[768,678],[1280,677],[236,987],[762,1003],[1270,1005]]:
            [[260,341],[720,334],[1263,326],[248,665],[769,678],[1280,675],[238,983],[764,1002],[1275,1005]],.487);
    grid(strikes,'martial-contact',[0,487,991,1536],[0,349,657,1024],
        red?[[260,342],[712,342],[1219,342],[244,644],[721,640],[1262,649],[224,992],[727,998],[1225,1006]]:
            [[260,339],[729,339],[1246,339],[244,642],[730,638],[1274,647],[224,992],[736,998],[1252,1003]],.487);
    const defs=red?[
        [0,0,725,520,383,507],[740,0,796,522,1110,505],[0,541,821,483,259,1009],[821,535,715,489,1039,1011],
        [0,0,727,505,371,496],[760,0,776,497,1007,488],[0,510,743,514,334,1006],[760,498,776,526,1123,1006]
    ]:[
        [0,0,710,511,376,495],[722,0,814,492,1112,485],[0,525,832,499,260,1004],[840,492,696,532,1130,1007],
        [0,0,728,509,354,497],[775,0,761,501,1030,491],[0,513,756,511,322,1010],[760,504,776,520,1138,1010]
    ];
    ['guard','coil','strike','finish','breath','cut','settle','charge'].forEach((pose,i)=>{
        const f=defs[i];add(pose,i<4?'first':'second',f.slice(0,4),f[4],f[5],1/3);
    });
    return out;
}
function makeLion(){
    const {out,add,grid}=atlas('lion-blade');
    grid(motion,'mobility',[0,497,1009,1536],[0,327,700,1024],
        [[257,320],[724,315],[1225,313],[254,666],[748,677],[1270,674],[243,994],[740,988],[1250,1001]],.567);
    grid(strikes,'martial-contact',[0,511,1010,1536],[0,331,669,1024],
        [[267,326],[738,324],[1272,323],[278,624],[744,628],[1250,653],[242,996],[740,999],[1225,1006]],.567);
    gold.frames.forEach((f,i)=>add(gold.names[i].toLowerCase(),f.image.slice(0,-4),f.crop,
        f.crop[0]+f.anchor[0],f.anchor[1],gold.scale*f.scaleX));
    return out;
}
const common={
    idle:'guard breath breath guard',walk:'guard stride breath stride','back-walk':'stride breath stride guard',
    dash:'stride run run',backdash:'shield stride guard',crouch:'low low',jump:'low leap leap leap',land:'kneel low',
    block:'shield','block-low':'low','block-air':'leap',hit:'hurt hurt','reaction-low-hit':'kneel',
    'reaction-launch':'hurt fall','reaction-fall':'fall fall',knockdown:'down down',rise:'down kneel low guard',
    'recovery-roll':'fall kneel low',lp:'breath palm guard',hp:'coil grab settle guard',lk:'guard knee low guard',
    hk:'knee boot knee guard','crouch-lp':'low jab low','crouch-lk':'low sweep low','crouch-hp':'low rise kneel guard',
    'crouch-hk':'low sweep kneel low','air-lp':'leap palm leap leap','air-hp':'leap dive leap leap',
    'air-lk':'leap knee leap','air-hk':'leap fly dive leap',
    throw:'breath grab palm guard','reverse-throw':'breath grab palm guard',
    'air-throw':'leap grab dive leap','reverse-air-throw':'leap grab dive leap',
    special:'charge palm settle','violet-flurry':'coil palm grab palm grab settle guard',
    'arcane-lance':'charge palm settle guard','crescent-iai':'coil strike finish settle',
    'alter-awakening':'guard breath coil charge charge finish guard',
    'crimson-cataclysm':'charge coil cut strike finish cut settle guard','still-water':'guard shield breath'
};
function wire(fighter,poses,map){
    for(const [state,clip] of Object.entries(fighter.animations)){
        const names=map[state].split(' ');
        assert.equal(clip.frames.length,names.length,state);
        let time=0;
        clip.frames=clip.frames.map(({ticks,hurtboxes},i)=>{
            const move=fighter.moves[state];
            const phase=!move?undefined:time<move.startup?'startup':time<move.startup+move.active?'contact':'recovery';
            time+=ticks;
            const art=poses[names[i]];
            assert(art,state+' '+names[i]);
            return {...art,ticks,...(phase?{phase}:{}),...(hurtboxes?{hurtboxes}:{})};
        });
        if(fighter.moves[state]){
            const {startup,active,recovery}=fighter.moves[state];assert.equal(time,startup+active+recovery,state);
        }
        fighter.animationRequirements[state]={frames:names.length,placeholder:false};
    }
}
b.name='B';b.smoothSprites=true;
b.bio='A disciplined swordsman who combines palm strikes and low kicks with a rising katana slash. Alter Awakening unleashes his crimson form.';
wire(b,makeB(false),common);
b.alterForm.poses=makeB(true);
// Share the standard command bindings, movement states, tag and throw rules.
// Lion Blade has his own attacks, timing, stamina and artwork.
const lion=structuredClone(b);
delete lion.alterForm;
Object.assign(lion,{id:'lion-blade',name:'Lion Blade',faction:'Golden Guard',classification:'Heavy • Claymore',
    color:'#ffbe28',bio:'A heavy swordsman in golden plate. Control space with Lion Cleave or break through with a charging shoulder.',
    life:1140,speed:4.4,acceleration:1.2,jump:12.9,push:25,signature:'kings-fall',assist:'hk',hurt:{x:-35,y:-164,w:70,h:164}});
lion.mobility.abilities.dash.vx=12;
const names={'violet-flurry':'lion-rush','arcane-lance':'sunbreaker','crescent-iai':'royal-charge',
    'still-water':'golden-guard','crimson-cataclysm':'kings-fall'};
const rename=id=>names[id]??id;
const keep=id=>id!=='alter-awakening';
for(const key of ['animations','moves','animationRequirements'])
    lion[key]=Object.fromEntries(Object.entries(lion[key]).filter(([id])=>keep(id)).map(([id,v])=>[rename(id),v]));
lion.commands=lion.commands.filter(c=>keep(c.action)).map(c=>({...c,action:rename(c.action)}));
const labels={lp:'Gauntlet',lk:'Iron Knee',hk:'Royal Boot','crouch-lp':'Low Gauntlet','crouch-hp':'Rising Blade',
    'crouch-lk':'Shin Cut','crouch-hk':'Heel Sweep','air-lp':'Air Gauntlet','air-hp':'Falling Steel','air-lk':'Air Knee',
    'air-hk':'Sky Boot',throw:'Lion Toss','reverse-throw':'Reverse Toss','air-throw':'Sky Toss','reverse-air-throw':'Reverse Sky Toss',
    special:'Solar Wave','lion-rush':'Lion Rush','sunbreaker':'Sunbreaker','royal-charge':'Royal Charge','golden-guard':'Golden Guard','kings-fall':"King's Fall"};
for(const [id,m] of Object.entries(lion.moves)){
    m.name=labels[id]??m.name;
    for(const rule of m.cancelRules)rule.to=rename(rule.to);
    for(const fx of [m.effect,m.swingTrail,m.projectile])if(fx){
        fx.color='#ffbc32';if(fx.core)fx.core='#fff0be';if(fx.darkCore)fx.darkCore='#84360e';
    }
}
const king=lion.moves['kings-fall'];
delete king.alterOnly;king.cost=100;
Object.assign(lion.moves['royal-charge'],{passThrough:false,movement:{start:6,duration:9,vx:10,direction:'forward',stopAtEnd:true}});
lion.moves.hp=structuredClone(gold.move);
lion.animations.hp=structuredClone(gold.animations.hp);
const lionMap={...common,hp:'breath lift wind-up downswing impact finish recovery guard',special:'wind-up impact recovery',
    'lion-rush':'lift palm grab palm grab recovery guard','sunbreaker':'wind-up impact recovery guard',
    'royal-charge':'shield impact finish recovery','kings-fall':'lift wind-up downswing impact finish recovery breath guard',
    'golden-guard':'guard shield breath'};
wire(lion,makeLion(),lionMap);
project.characters=project.characters.filter(f=>!['pulseforge','velastrike','volt',lion.id].includes(f.id));
project.characters.push(lion);
registerNormals(project);
validate(project);
fs.writeFileSync(path,JSON.stringify(project)+'\n');
