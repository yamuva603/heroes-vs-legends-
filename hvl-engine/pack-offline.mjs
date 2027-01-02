import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetReferences,resolveAsset} from './core/assets.mjs';
import {buildAlterSpec} from './core/alter-form.mjs';
import {CLOSE_UPS} from './core/super-cinema.mjs';
import {withMediumNormals} from './core/medium-normals.mjs';
import {clipFiles} from './core/fight-sound.mjs';
import {stockRoster} from './core/stock-roster.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Usage: node pack-offline.mjs output.html');
const read=name=>fs.readFile(path.join(root,name),'utf8');
const config=stockRoster(JSON.parse(await read('project.json')));
// Playtest a new arena in isolation, without changing the shipped roster
// of maps or the user's default training stage.
const preview=process.argv.find(arg=>arg.startsWith('--stage-preview='));
if(preview){
    const stage=JSON.parse(await read(preview.slice('--stage-preview='.length)));
    const {STAGE_PAINTERS}=await import('./core/stage-painters.mjs');
    if(!stage.id||!Object.hasOwn(STAGE_PAINTERS,stage.backdrop?.painter))
        throw Error('Expected a stage with a registered painter');
    config.stage=stage;
    config.stages=[];
    config.defaultTrainingStage=stage.id;
}
const embedded=new Map();
const types={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml',
    '.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
// The HUD and menu derive portraits by ID. Alter frames have a derived path too.
const drawn=withMediumNormals(config);
const references=assetReferences(drawn);
const studioArt=process.argv.includes('--studio-art');
if(!studioArt){
    const {roster}=await import('./core/roster-data.mjs');
    for(const pack of Object.values(roster))for(const source of pack.images)references.push({source});
}
for(const fighter of drawn.characters)for(const effect of Object.values(fighter.moveArt??{}))for(const source of effect.images)references.push({source});
references.push(...assetReferences(config));
references.push({source:'assets/afterglow.mp3'},{source:'assets/thin-ice.mp3'});
references.push({source:'assets/pick-your-side.mp3'});
references.push({source:'assets/fractured-plains.png'},{source:'assets/plains-logo.png'},{source:'assets/plains-cloth.png'});
for(const source of clipFiles())references.push({source});
for(const id of CLOSE_UPS)references.push({source:'assets/supers/'+id+'.png'});
for(const fighter of config.characters){
    references.push({source:'assets/portraits/'+fighter.id+'.png'});
    if(fighter.alterForm)references.push(...assetReferences(buildAlterSpec(fighter)));
}
for(const source of new Set(references.map(ref=>resolveAsset(config,ref.source)))){
    if(!source||source.startsWith('data:'))continue;
    const file=path.resolve(root,source);
    if(!file.startsWith(root+path.sep)||!Object.hasOwn(types,path.extname(file).toLowerCase()))
        throw Error('Provide a supported local asset file: '+source);
    const mime=types[path.extname(file).toLowerCase()];
    embedded.set(source,'data:'+mime+';base64,'+(await fs.readFile(file)).toString('base64'));
}
// Keep per-state filenames and source sheets. Share identical Ronin bytes
// only inside his folder, never across fighters or between B's forms.
const ronin=new Map(),aliases=[];
for(const [key,value] of embedded){
    if(!key.startsWith('assets/synth-dual-saber/'))continue;
    if(ronin.has(value)){
        const original=ronin.get(value);
        embedded.set(key,'embedded:'+original);
        aliases.push([key,original]);
    }
    else ronin.set(value,key);
}
const standalone=JSON.stringify({config,art:Object.fromEntries(embedded)}).replaceAll('<','\\u003c');
// Walk local ES module imports, keeping module scope and exports intact.
// Bare identifiers let the import map resolve dependencies inside data URLs.
const page=await read('index.html');
const scoped=page.match(/<script type="importmap" id="game-modules">([\s\S]*?)<\/script>/);
const {scopes}=JSON.parse(scoped[1]);
if(studioArt)for(const from of ['./app.mjs','./showpiece.mjs'])delete scopes[from]['./core/render.mjs'];
const imports={},pending=new Set(['app.mjs']);
for(const name of pending){
    const code=(await read(name)).replace(
        /^(\s*(?:import|export)\b[^'"]*?)(['"])(\.\.?\/[^'"]+\.mjs)\2/gm,
        (_,prefix,quote,relative)=>{
            const target=path.posix.join(path.posix.dirname(name),relative);
            const ref=scopes['./'+name]?.['./'+target]?.slice(2)??target;
            if(ref.startsWith('../')||ref.includes('\\'))throw Error('Module outside game: '+ref);
            pending.add(ref);
            return prefix+quote+'hvl/'+ref+quote;
        });
    const setup=name==='core/assets.mjs'?'\nfor(const [from,to] of '+JSON.stringify(aliases)+')packagedSources.set(from,to);':'';
    imports['hvl/'+name]='data:text/javascript;base64,'+Buffer.from(code+setup).toString('base64');
}
// Fonts and pictures named in the stylesheet travel inside it.
const urls=/url\((assets\/[^)]+)\)/g,rawCss=await read('style.css');
const cssFiles=new Map(await Promise.all([...new Set([...rawCss.matchAll(urls)].map(match=>match[1]))].map(async source=>
    [source,'data:'+types[path.extname(source)]+';base64,'+(await fs.readFile(path.join(root,source))).toString('base64')])));
const htmlSource=page.replace(scoped[0],''),css=rawCss.replace(urls,(_,source)=>'url('+cssFiles.get(source)+')');
const styleTag='<link rel="stylesheet" href="./style.css">',entry='<script type="module" src="./app.mjs"></script>';
if(!htmlSource.includes(styleTag)||!htmlSource.includes(entry))throw Error('Check the HTML stylesheet and app entry point');
const html=htmlSource.replace(styleTag,()=>'<style>'+css+'</style>').replace(entry,()=>[
    '<script id="hvl-data" type="application/json">'+standalone+'</script>',
    '<script type="importmap">'+JSON.stringify({imports})+'</script>',
    '<script type="module">import "hvl/app.mjs";</script>'
].join('\n'));
await fs.writeFile(output,html);
console.log('Built '+output+' with '+pending.size+' modules and '+embedded.size+' assets.');
