// Astrid combat pass 1: real spear-throw animation and projectile, a proper low spear sweep, hit boxes matched
// to the drawn spear, swing trails, recovered (uncropped) art anchor, and smooth sprite rendering.
// Version 2 adds the air-hit cancel into Ascension; version 3 matches air-heavy and throw reach to the drawn art; version 4 replaces attack poses in the jump and launch reaction. Safe to re-run: guarded by astridCombatVersion. Usage: node astrid-combat-config.cjs [project.json]
const fs=require('node:fs');
const file=process.argv[2]??'project.json',p=JSON.parse(fs.readFileSync(file,'utf8'));
const a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid missing');
const version=a.astridCombatVersion??0;
if(version>=4){console.log('Astrid combat pass already applied.');process.exit(0);}
const dir='assets/astrid/',AX=[120,236],low=[{x:-25,y:-90,w:50,h:90}];
const F=(name,ticks,extra={})=>({image:dir+name+'.png',anchor:AX,ticks,...extra});
if(version<1){
const L=(name,ticks)=>F(name,ticks,{hurtboxes:low});
for(const clip of Object.values(a.animations))for(const frame of clip.frames)frame.anchor=AX;   // art re-cut with a 304px canvas
a.smoothSprites=true;                                                                          // detailed art drawn at 0.84 scale needs smoothing
const set=(name,frames,box,trail)=>{
  a.animations[name].frames=frames;
  if(box)Object.assign(a.moves[name].box,box);
  if(trail)a.moves[name].swingTrail=trail;
};
// Heavy punch: draw the spear back, thrust to full reach, pull back (6/4/11).
set('hp',[F('ready-alt',2),F('guard-low',4),F('thrust-low',4),F('guard-low',4),F('ready-alt',7)],
    {x:41,y:-114,w:101,h:24},{arc:[[58,-104],[104,-103],[146,-102]],color:'#dff3ff'});
// Low spear sweep (crouch + heavy kick, 7/4/13): crouch, spear swung back, kneel with the spear along the floor, follow through.
set('crouch-hk',[L('crouch',3),L('sweep',4),L('down-low',4),L('low-jab',4),L('crouch',9)],
    {x:30,y:-28,w:93,h:26},{arc:[[-62,-10],[46,-26],[124,-5]],color:'#cfeaff'});
// Crouching light attacks use the pose that matches their hit height.
set('crouch-lp',[L('crouch',4),L('sweep',4),L('crouch',8)],{x:28.56,y:-63,w:86,h:21});
set('crouch-lk',[L('crouch',4),L('low-jab',4),L('crouch',9)],{x:21.84,y:-36,w:95,h:24});
set('lk',[F('ready-alt',4),F('uppercut',4),F('ready-alt',8)]);          // knee strike uses the knee pose, not the long kick
// Spear throw (12/1/19): draw back, release the spear at tick 12, follow through. Was a single 1-tick pose.
set('special',[F('ready-alt',3),F('guard-low',5),F('thrust-low',12),F('guard-low',6),F('ready-alt',6)]);
Object.assign(a.moves.special.projectile,{
  offsetX:80,offsetY:-102,box:{x:-20,y:-9,w:116,h:18},
  visual:{loop:true,frames:['spear-projectile','spear-projectile-b','spear-projectile-c'].map(n=>({image:dir+n+'.png',anchor:[112,24],ticks:3}))}
});
}
if(version<2){
  // Combo route: an air hit can cancel into Ascension (costs the 40 meter), so flight and Wingspear can finish an air combo.
  for(const key of ['air-lp','air-lk'])a.moves[key].cancelRules.push({to:'ascension',on:'hit',airOnly:true});
  a.moves['air-lk'].stun=32;   // flight (8) + Wingspear (7) needs the air knee's hit stun to outlast the cancel, or the combo resets
}
if(version<3){
  // Reach audit: the drawn spear and grab extended past these hit boxes.
  a.moves['air-hp'].box.w=98;
  for(const key of ['throw','reverse-throw','air-throw','reverse-air-throw'])a.moves[key].box.w=56;
}
if(version<4){
  // Sheet review: neutral jump ended on an overhead attack pose, and getting launched showed a thrust pose.
  a.animations.jump.frames=[F('jump',22),F('thrust',18)];                  // thrust.png is the upright hover pose
  a.animations['reaction-launch'].frames=[F('recoil',12)];
}
a.astridCombatVersion=4;
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Applied Astrid combat pass 1.');
