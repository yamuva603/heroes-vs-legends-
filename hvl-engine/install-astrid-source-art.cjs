const fs=require('node:fs');
const file='work/hvl-guy-polish/project.json',p=JSON.parse(fs.readFileSync(file,'utf8')),a=p.characters.find(c=>c.id==='astrid');
if(!a)throw Error('Astrid is missing from project.json');
const map={ready:'ready.png',walk:'walk.png',crouch:'crouch.png',jump:'jump.png',hover:'jump.png',guard:'guard.png','block-low':'guard-low.png','block-air':'jump.png',recoil:'recoil.png',down:'down.png',rise:'rise.png',pommel:'grab.png',thrust:'thrust.png',knee:'knee.png',wide:'wide.png','low-jab':'low-jab.png','low-kick':'sweep.png',uppercut:'uppercut.png','low-sweep':'sweep.png','air-jab':'air-jab.png','air-heavy':'air-heavy.png','air-knee':'air-knee.png','air-kick':'air-kick.png',grab:'grab.png',bolt:'thrust.png','wing-lance':'air-heavy.png'};
for(const anim of Object.values(a.animations))for(const frame of anim.frames){const hit=/assets\/astrid\/([^./]+)\.svg$/.exec(frame.image);if(hit&&map[hit[1]])frame.image='assets/astrid/'+map[hit[1]];}
for(const anim of Object.values(a.animations))for(const frame of anim.frames)frame.placeholder=false;
fs.writeFileSync(file,JSON.stringify(p)+'\n');
console.log('Installed cleaned Astrid PNG frames into the project.');
