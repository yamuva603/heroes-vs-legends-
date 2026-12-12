const fs=require('node:fs');
const file='work/hvl-guy-polish/project.json',p=JSON.parse(fs.readFileSync(file,'utf8')),a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid missing');
a.moves.special.name='Celestial Spear Throw';
a.moves.special.projectile={speed:14,life:51,offsetX:72,offsetY:-115,duckable:true,checkMuzzle:true,box:{x:-13,y:-8,w:44,h:18},visual:{loop:true,frames:[{image:'assets/astrid/spear-projectile.png',anchor:[7,32],ticks:6}]}};
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Configured Astrid spear throw.');
