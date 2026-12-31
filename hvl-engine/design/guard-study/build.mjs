// From hvl-engine run node design/guard-study/build.mjs path/to/output.html
import fs from 'node:fs';
import {roster} from '../../core/roster-data.mjs';
const read=f=>fs.readFileSync(f,'utf8');
const project=JSON.parse(read('project.json'));
const uri=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const paths=['guy','pulseforge-reactor','vera-strike','astrid','synth-dual-saber','arcane-katana-mage','arcane-katana-mage/alter','overload','lion-blade'];
const old=paths.map(id=>{
    const frame=roster[id].clips.idle.frames[0];
    return {...frame,src:uri(frame.image),scale:project.characters.find(c=>c.id===id.split('/')[0]).scale};
});
const images={old,atlas:uri('design/guard-study/guards.png'),plains:uri('assets/fractured-plains.png')};
fs.writeFileSync(process.argv[2],read('design/guard-study/index.html')
    .replace('/*SCENES*/',()=>['plains-scene','ember-gate'].map((file,i)=>
        'import {'+(i?'emberGate':'sceneOf')+'} from "data:text/javascript;base64,'+
        fs.readFileSync('core/'+file+'.mjs').toString('base64')+'";').join('\n'))
    .replace('/*ASSETS*/',()=>JSON.stringify(images))
    .replace('/*STAGES*/',()=>JSON.stringify(project.stages.filter(s=>['fractured-plains','ember-gate'].includes(s.id)))));
