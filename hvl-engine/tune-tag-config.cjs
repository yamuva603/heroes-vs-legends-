const fs=require('node:fs');
const file='project.json';
const project=JSON.parse(fs.readFileSync(file,'utf8'));
project.teamMode={...(project.teamMode??{}),tagEntryDuration:10,tagEntryDistance:90,tagInvulnerability:8};
fs.writeFileSync(file,JSON.stringify(project)+'\n');
console.log('Configured readable tag entry timing and protection.');
