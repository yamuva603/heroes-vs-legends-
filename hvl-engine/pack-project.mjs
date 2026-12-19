import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {portablePackage} from './core/assets.mjs';
import {validate} from './core/engine.mjs';
import {makeDemo} from './demo.mjs';

const output=process.argv[2];
if(!output)throw Error('Usage: node pack-project.mjs output.json [--examples]');
const root=fileURLToPath(new URL('./',import.meta.url));
const raw=JSON.parse(await readFile(path.join(root,'project.json'),'utf8'));
const retiredCharacterIds=new Set(['pulseforge','velastrike','volt']);
const stock={...raw,
    characters:raw.characters.filter(character=>!retiredCharacterIds.has(character.id)),
    teamMode:raw.teamMode?{
        ...raw.teamMode,
        rosters:raw.teamMode.rosters.map(team=>team.filter(id=>!retiredCharacterIds.has(id))),
    }:raw.teamMode,
};
const project=validate(process.argv.includes('--examples')?makeDemo(stock):stock);
const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp',
    '.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff':'font/woff','.woff2':'font/woff2'};
const bundle=await portablePackage(project,'project',{...project,schemaVersion:1},async source=>{
    const file=path.resolve(root,source),ext=path.extname(file).toLowerCase();
    if(!file.startsWith(root)||!Object.hasOwn(mime,ext))throw Error('Provide a supported local asset file: '+source);
    return 'data:'+mime[ext]+';base64,'+(await readFile(file)).toString('base64');
});
await writeFile(output,JSON.stringify(bundle));
