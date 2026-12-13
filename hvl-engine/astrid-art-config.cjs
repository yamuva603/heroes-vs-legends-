// Astrid art pass 1: frames re-cut at one uniform scale (cut-astrid-uniform.py), body-anchored at x=112,
// ground attacks start/end on the idle stance, and a 4-frame breathing idle (make-astrid-idle.py).
// Safe to re-run: guarded by astridArtVersion. Usage: node astrid-art-config.cjs [project.json]
const fs=require('node:fs');
const file=process.argv[2]??'project.json',p=JSON.parse(fs.readFileSync(file,'utf8'));
const a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid missing');
if((a.astridArtVersion??0)>=1){console.log('Astrid art pass already applied.');process.exit(0);}
const dir='assets/astrid/';
for(const clip of Object.values(a.animations))for(const frame of clip.frames){
  frame.anchor=[112,236];
  if(frame.image===dir+'ready.png')frame.image=dir+'ready-alt.png';
}
const base=a.animations.idle.frames[0];
const idle=[['ready-alt',20],['idle-b',10],['idle-c',14],['idle-d',10]];
a.animations.idle.frames=idle.map(([name,ticks])=>({...base,image:dir+name+'.png',anchor:[112,236],ticks}));
a.astridArtVersion=1;
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Applied Astrid art pass 1.');
