import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetReferences,resolveAsset} from './core/assets.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Usage: node pack-offline.mjs output.html');
const read=name=>fs.readFile(path.join(root,name),'utf8');
const retiredCharacterIds=new Set(['pulseforge','velastrike']);
const rawConfig=JSON.parse(await read('project.json'));
const config={...rawConfig,
    characters:rawConfig.characters.filter(character=>!retiredCharacterIds.has(character.id)),
    teamMode:rawConfig.teamMode?{
        ...rawConfig.teamMode,
        rosters:rawConfig.teamMode.rosters.map(team=>team.filter(id=>!retiredCharacterIds.has(id))),
    }:rawConfig.teamMode,
};
const embedded=new Map();
const types={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml',
    '.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff':'font/woff','.woff2':'font/woff2'};
for(const source of new Set(assetReferences(config).map(ref=>resolveAsset(config,ref.source)))){
    if(!source||source.startsWith('data:'))continue;
    const file=path.resolve(root,source);
    if(!file.startsWith(root)||!Object.hasOwn(types,path.extname(file).toLowerCase()))
        throw Error('Provide a supported local asset file: '+source);
    const mime=types[path.extname(file).toLowerCase()];
    embedded.set(source,'data:'+mime+';base64,'+(await fs.readFile(file)).toString('base64'));
}
const standalone=JSON.stringify({config,art:Object.fromEntries(embedded)}).replaceAll('<','\\u003c');
const modules=[];
for(const name of ['core/assets.mjs','core/content-tools.mjs','core/commands.mjs','core/movement.mjs','core/smart-spar.mjs','core/team-ai.mjs','core/engine.mjs','core/training-rig.mjs','core/render.mjs','core/diagnostics.mjs','demo.mjs','combat-lab.mjs','combo-recipes.mjs','app.mjs']){
    modules.push((await read(name)).replace(/^import [^\n]+\n/gm,'').replace(/^export /gm,'')
        .replace("const defaults=validate(await (await fetch('./project.json')).json());",
            "const offline=JSON.parse(document.getElementById('hvl-data').textContent); const defaults=validate(offline.config);")
        .replace("const embeddedAssets={};","const embeddedAssets=offline.art;"));
}
const html=(await read('index.html')).replace('<link rel="stylesheet" href="./style.css">','<style>'+await read('style.css')+'</style>')
    .replace('<script type="module" src="./app.mjs"></script>',
        ()=>'<script id="hvl-data" type="application/json">'+standalone+'</script>\n<script type="module">'+modules.join('\n')+'</script>');
await fs.writeFile(output,html);
