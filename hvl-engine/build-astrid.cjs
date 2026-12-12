const fs=require('node:fs'),path='work/hvl-guy-polish/project.json',p=JSON.parse(fs.readFileSync(path,'utf8'));
const pulse=p.characters.find(c=>c.id==='pulseforge-reactor');
const id='astrid',a={id,name:'Astrid',classification:'Legend',color:'#9ed7ff',faction:'Legends',
 bio:'An ancient celestial guardian who controls the air and keeps opponents at spear length.',
 life:1040,meter:100,push:26,speed:3.8,acceleration:1.4,friction:1.55,jump:13.6,gravity:.83,scale:1,
 hurt:{x:-28,y:-156,w:56,h:156},refinedCombat:true,damageReadout:true,
 mobility:structuredClone(pulse.mobility),defense:structuredClone(pulse.defense),signature:'ascension',assist:'hp',
 animations:{},animationRequirements:{},moves:{},commands:[]};
a.mobility.abilities.dash.vx=11;
delete a.mobility.abilities['air-boost'];
const frame=(cel,ticks,extra)=>({image:'assets/astrid/'+cel+'.svg',anchor:[144,236],ticks,...extra});
const clip=(key,frames,placeholder=false,loop=false)=>{a.animations[key]={frames,loop};a.animationRequirements[key]={frames:frames.length,placeholder};};
const box=(x,y,w,h)=>({x,y,w,h});
const low={hurtboxes:[box(-32,-103,65,103)]};
for(const [key,frames,placeholder,loop] of [
 ['idle',[frame('ready',24)],true,true],['walk',[frame('walk',6),frame('ready',4)],true,true],
 ['back-walk',[frame('ready',4),frame('walk',7)],true,true],['dash',[frame('walk',8)],true,true],
 ['backdash',[frame('walk',7)],true,true],['jump',[frame('jump',35)],true,false],
 ['land',[frame('crouch',4,low)],true,false],['crouch',[frame('crouch',8,low)],false,false],
 ['block',[frame('guard',9)],false,false],['block-low',[frame('crouch',9,low)],true,false],
 ['block-air',[frame('hover',9)],true,false],['hit',[frame('recoil',14)],false,false],
 ['reaction-low-hit',[frame('crouch',12,low)],true,false],['reaction-launch',[frame('recoil',12)],true,false],
 ['reaction-fall',[frame('down',12)],true,false],['knockdown',[frame('down',23)],false,false],
 ['rise',[frame('rise',6),frame('ready',4)],false,false],['recovery-roll',[frame('rise',4),frame('crouch',4)],true,false],
])clip(key,frames,placeholder,loop);
a.reactionCels={launch:'reaction-launch',airHit:'reaction-launch',fall:'reaction-fall',lowHit:'reaction-low-hit'};
const onHit=(...moves)=>moves.map(to=>({to,on:'hit'}));
function attack(id,name,pose,region,spec={},placeholder=false){
 const airborne=id.startsWith('air-')||id==='reverse-air-throw'||id==='wingspear';
 const crouching=id.startsWith('crouch-');
 const stance=airborne?'jump':crouching?'crouch':'ready';
 const {startup=5,active=4,recovery=12,...move}=spec;
 a.moves[id]={name,startup,active,recovery,damage:50,stun:18,block:9,stop:5,level:airborne?'overhead':'mid',
     push:3,box:region,cancelRules:[],...move};
 const props=crouching?low:{};
 clip(id,[frame(stance,startup,props),frame(pose,active,props),frame(stance,recovery,props)],placeholder);
}
attack('lp','Hilt Check','pommel',box(24,-124,55,25),{cancelRules:onHit('hp')});
attack('hp','Celestial Thrust','thrust',box(49,-120,100,25),{startup:9,recovery:17,damage:83,stun:22,cancelRules:onHit('special')});
attack('lk','Armored Knee','knee',box(19,-95,48,35),{cancelRules:onHit('hp')});
attack('hk','Halo Sweep','wide',box(43,-114,95,32),{startup:10,recovery:20,damage:88,stun:23});
attack('crouch-lp','Lower Point','low-jab',box(34,-75,60,25),{cancelRules:onHit('lk','hp')});
attack('crouch-lk','Boot Check','low-kick',box(26,-43,58,28),{level:'low',cancelRules:onHit('hp','hk')});
attack('crouch-hp','Sky Pillar','uppercut',box(21,-151,64,57),{startup:7,recovery:14,damage:76,launch:13,followJump:12,stun:31,cancelRules:onHit('jump')});
attack('crouch-hk','Runic Sweep','low-sweep',box(36,-33,98,29),{startup:9,recovery:16,level:'low',damage:79,stun:23,knockdown:true});
attack('air-lp','Sky Poke','air-jab',box(35,-126,76,36),{cancelRules:onHit('lk','hp','hk')});
attack('air-hp','Falling Spear','air-heavy',box(30,-92,84,54),{startup:8,recovery:15,damage:77});
attack('air-lk','Sky Knee','air-knee',box(17,-88,58,42),{cancelRules:onHit('hk')});
attack('air-hk','Wingless Drop','air-kick',box(46,-89,72,39),{startup:7,recovery:15,damage:79,knockdown:true,fallFinish:15});
for(const [key,reverse,air] of [['throw',false,false],['reverse-throw',true,false],['air-throw',false,true],['reverse-air-throw',true,true]]){
 attack(key,(reverse?'Reverse ':'')+(air?'Sky Throw':'Guardian Throw'),'grab',box(16,-112,47,58),{startup:5,active:3,recovery:15,
  damage:air?75:89,level:'throw',stun:18,knockdown:true,throwArc:reverse?13:11,
  ...(reverse?{throwSide:'back'}:{}),...(air?{airThrow:true,landingRecovery:10}:{groundOnly:true})},air||reverse);
}
attack('special','Celestial Spear Throw','thrust',box(0,0,1,1),{startup:12,active:1,recovery:19,damage:80,groundOnly:true,
 projectile:{speed:14,life:51,offsetX:72,offsetY:-115,duckable:true,checkMuzzle:true,box:box(-13,-8,44,18),visual:{loop:true,frames:[{image:'assets/astrid/spear-projectile.png',anchor:[7,32],ticks:6}]}}});
attack('ascension','Ascension','hover',undefined,{startup:8,active:1,recovery:6,level:'mid',noContact:true,
 damage:0,cost:40,cooldown:190,flightDuration:105,brakeOnStart:true});
attack('wingspear','Wingspear','wing-lance',box(36,-105,104,48),{startup:7,recovery:14,damage:84,
 flightOnly:true,knockdown:true,fallFinish:15,movement:{start:6,duration:5,vx:8,posture:'air'}});
a.commands=[
 ...structuredClone(pulse.commands.filter(c=>['dash','backdash','super-jump','reverse-throw','air-throw','reverse-air-throw','special'].includes(c.action))),
 {buttons:['signature'],action:'ascension',priority:20,buffer:10},
 {buttons:['hp'],direction:'4',motion:['2','1'],window:24,resetOnStart:true,priority:44,exclusive:true,action:'ascension'},
 {buttons:['hp'],posture:'air',priority:18,action:'wingspear'},
];
p.characters.push(a);
fs.writeFileSync(path,JSON.stringify(p)+'\n');
