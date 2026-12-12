import * as fs from 'node:fs/promises';
import path from 'node:path';
import {validate} from './core/engine.mjs';
const input=path.resolve(process.argv[2]??'project.json');
const root=path.dirname(input),data=validate(JSON.parse(await fs.readFile(input,'utf8')));
const stored=new Map();
for(const fighter of data.characters){
    const missing=Object.keys(fighter.moves).filter(id=>!fighter.animations[id]);
    if(missing.length)console.log(fighter.id+' missing move art '+missing.join(', '));
    for(const [id,a] of Object.entries(fighter.animations))for(const frame of a.frames){
        const name=frame.image;
        if(!stored.has(name)){
            let bytes;
            if(name.startsWith('data:image/png;base64,'))bytes=Buffer.from(name.slice(22),'base64');
            else{
                const file=path.resolve(root,name),relative=path.relative(root,file);
                if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('Art reference escapes project '+name);
                bytes=await fs.readFile(file);
            }
            if(name.toLowerCase().endsWith('.svg'))stored.set(name,[Infinity,Infinity]);
            else { if(bytes.length<24||bytes.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG '+name);
                stored.set(name,[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]); }
        }
        const [w,h]=stored.get(name);
        if(frame.crop&&(frame.crop[0]+frame.crop[2]>w||frame.crop[1]+frame.crop[3]>h))
            throw Error('Atlas rectangle exceeds PNG in '+fighter.id+' '+id);
    }
}
console.log(data.characters.length+' fighters, '+stored.size+' PNG sources, one valid stage.');
