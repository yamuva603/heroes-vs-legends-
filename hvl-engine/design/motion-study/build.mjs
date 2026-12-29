import fs from 'node:fs';
import {trace} from './trace.mjs';
const data={},images={};
for(const mode of ['walk','lp','jump']){
    data[mode]=trace(mode);
    for(const f of data[mode])images[f.image]??='data:image/png;base64,'+fs.readFileSync(f.image).toString('base64');
}
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const code=['pose.mjs','draw.mjs','play.mjs'].map(n=>read(n).replaceAll('export function','function')).join('\n');
fs.writeFileSync(process.argv[2],read('study.html').replace('/*study*/',()=> 'const data='+JSON.stringify(data)+',images='+JSON.stringify(images)+';\n'+code));
