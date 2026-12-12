const fs=require('node:fs');
const file='work/hvl-guy-polish/project.json',p=JSON.parse(fs.readFileSync(file,'utf8')),a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid missing');
// The supplied sheet is taller than Guy's source cels. Keep Astrid readable
// at spear range without letting her dominate the camera. This is versioned
// so the calibration remains safe to re-run after a handoff.
const visualScale=.84;
const previousScale=a.scale??1;
const resize=(a.astridPolishVersion??0)<2;
if(resize){
  const boxScale=visualScale/previousScale;
  a.scale=visualScale;a.push=25;a.hurt={x:-25,y:-140,w:50,h:140};
  for(const move of Object.values(a.moves))if(move.box){
    move.box.x*=boxScale;move.box.y*=boxScale;move.box.w*=boxScale;move.box.h*=boxScale;
  }
  a.astridPolishVersion=2;
}
const image=n=>'assets/astrid/'+n+'.png';
const f=(n,ticks=6,extra={})=>({image:image(n),anchor:[144,236],ticks,...extra});
const set=(key,frames,loop=false)=>{a.animations[key]={frames,loop};};
set('idle',[f('ready-alt',20)],true);
set('walk',[f('walk',6),f('ready-alt',6),f('walk',6),f('ready',6)],true);
set('back-walk',[f('ready-alt',6),f('walk',6),f('ready',6)],true);
set('dash',[f('walk',8),f('thrust-low',5)],true);
set('backdash',[f('walk',8),f('ready',5)],true);
set('jump',[f('jump',22),f('air-jab',18)]);
set('land',[f('crouch',5),f('ready',5)]);
set('crouch',[f('crouch',8)]);
set('block',[f('guard',9)]);
set('block-low',[f('guard-low',9)]);
set('block-air',[f('jump',9)]);
set('hit',[f('recoil',14)]);
set('reaction-low-hit',[f('crouch',12)]);
set('reaction-launch',[f('air-heavy',12)]);
set('reaction-fall',[f('recoil',12)]);
set('knockdown',[f('down',23)]);
set('rise',[f('rise',6),f('ready',4)]);
set('recovery-roll',[f('rise',4),f('crouch',4)]);
function attackClip(key,pose,stance='ready'){const clip=a.animations[key];if(!clip)return;const old=clip.frames;clip.frames=[f(stance,old?.[0]?.ticks??6),f(pose,old?.[1]?.ticks??4),f(stance,old?.[2]?.ticks??12)];}
attackClip('lp','guard-low');
attackClip('hp','thrust-low');
attackClip('lk','knee');
attackClip('hk','knee');
attackClip('crouch-lp','low-jab','crouch');
attackClip('crouch-lk','sweep','crouch');
attackClip('crouch-hp','uppercut','crouch');
attackClip('crouch-hk','sweep','crouch');
attackClip('air-lp','air-jab','jump');
attackClip('air-hp','air-heavy','jump');
attackClip('air-lk','air-knee','jump');
attackClip('air-hk','air-kick','jump');
for(const key of ['throw','reverse-throw','air-throw','reverse-air-throw'])attackClip(key,'grab',key.startsWith('air')?'jump':'ready');
attackClip('special','thrust-low');
attackClip('ascension','jump');
attackClip('wingspear','air-heavy','jump');
a.moves.lp.name='Spear Jab';
a.moves.hp.name='Celestial Thrust';
a.moves.hk.name='Long Reach Kick';
a.moves['crouch-hk'].name='Spear Sweep';
for(const frame of a.animations.idle.frames)frame.placeholder=false;
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Aligned Astrid idle, movement and attack clips to the cleaned source frames.');
