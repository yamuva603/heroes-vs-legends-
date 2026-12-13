// Astrid feel pass 1: faster normals, brisker movement, chains, lunges and crouch hurtboxes.
// Safe to re-run: guarded by astridFeelVersion. Usage: node astrid-feel-config.cjs [project.json]
const fs=require('node:fs');
const file=process.argv[2]??'project.json',p=JSON.parse(fs.readFileSync(file,'utf8'));
const a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid missing');
if((a.astridFeelVersion??0)>=1){console.log('Astrid feel pass already applied.');process.exit(0);}
// Movement: Astrid was the slowest fighter (3.8) with the softest start/stop.
a.speed=5;a.acceleration=3;a.friction=3;
// Timings [startup,active,recovery]; animation ticks stay in sync with the move.
const timing={lp:[4,4,9],hp:[6,4,11],lk:[4,4,8],hk:[6,4,12],
 'crouch-lp':[4,4,8],'crouch-lk':[4,4,9],'crouch-hp':[5,4,10],'crouch-hk':[7,4,13],
 'air-lp':[4,4,9],'air-hp':[7,4,11],'air-lk':[4,4,9],'air-hk':[7,4,11]};
for(const [key,t] of Object.entries(timing)){
  const move=a.moves[key],frames=a.animations[key].frames;
  // Shorter recovery shortens hit stun by the same amount, so frame advantage is unchanged
  // (otherwise a faster heavy punch would link into itself on a stunned opponent).
  if(!key.startsWith('air-')&&key!=='crouch-hp')move.stun-=move.recovery-t[2];
  [move.startup,move.active,move.recovery]=t;
  frames.forEach((frame,i)=>{frame.ticks=t[i];});
}
const to=(...names)=>names.map(name=>({to:name,on:'hit'}));
const cancels={lp:to('lk','hp','hk','special'),lk:to('hp','hk','special'),hp:to('special'),hk:to('special'),
 'crouch-lp':to('lk','hp','hk','special'),'crouch-lk':to('hp','hk','special'),'crouch-hk':to('special')};
for(const [key,rules] of Object.entries(cancels))a.moves[key].cancelRules=rules;
// Short forward steps carry the spear into the hit like Guy's and Vera's launchers.
a.moves['crouch-hp'].movement={start:1,duration:5,vx:5,direction:'forward',posture:'ground'};
a.moves.hp.movement={start:1,duration:4,vx:3,direction:'forward',posture:'ground'};
a.moves.hk.movement={start:2,duration:4,vx:2.5,direction:'forward',posture:'ground'};
// Crouching poses get a lower hurtbox instead of the fixed standing one.
for(const key of ['crouch','crouch-lp','crouch-lk','crouch-hp','crouch-hk'])
  for(const frame of a.animations[key].frames)frame.hurtboxes=[{x:-25,y:-90,w:50,h:90}];
a.astridFeelVersion=1;
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Applied Astrid feel pass 1.');
