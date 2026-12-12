import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {portablePackage,mergePackageAssets} from './core/assets.mjs';
import {validate} from './core/engine.mjs';

const [id,output]=process.argv.slice(2);
if(!id||!output)throw Error('Usage: node pack-character.mjs fighter-id output.json');
const root=new URL('./',import.meta.url);
const project=JSON.parse(await readFile(new URL('project.json',root),'utf8'));
const fighter=project.characters.find(spec=>spec.id===id);
if(!fighter)throw Error('Unknown fighter '+id);
const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',ogg:'audio/ogg',wav:'audio/wav',mp3:'audio/mpeg'};
const bundle=await portablePackage(project,'character',fighter,async source=>{
    const url=new URL(source,root);
    if(url.protocol!=='file:'||!url.href.startsWith(root.href))throw Error('Expected project-local asset '+source);
    const type=mime[url.pathname.split('.').at(-1).toLowerCase()];
    if(!type)throw Error('Unsupported asset '+source);
    return 'data:'+type+';base64,'+(await readFile(fileURLToPath(url))).toString('base64');
});
const roundTrip=structuredClone(project);
const imported=mergePackageAssets(roundTrip,bundle);
roundTrip.characters=roundTrip.characters.map(spec=>spec.id===id?imported:spec);
validate(roundTrip);
await writeFile(output,JSON.stringify(bundle));
console.log(id+' portable fighter verified with '+Object.keys(bundle.assets).length+' embedded assets');
