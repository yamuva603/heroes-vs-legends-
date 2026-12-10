import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Usage: node pack-offline.mjs output.html');
const read=name=>fs.readFile(path.join(root,name),'utf8');
const config=JSON.parse(await read('project.json')),embedded=new Map();
function imagesIn(value){
    if(!value||typeof value!=='object')return [];
    return Object.entries(value).flatMap(([key,item])=>key==='image'&&typeof item==='string'?[item]:imagesIn(item));
}
for(const image of new Set(imagesIn(config))){
    if(image.startsWith('data:'))continue;
    embedded.set(image,'data:image/png;base64,'+(await fs.readFile(path.join(root,image))).toString('base64'));
}
const standalone=JSON.stringify({config,art:Object.fromEntries(embedded)}).replaceAll('<','\\u003c');
const modules=[];
for(const name of ['core/commands.mjs','core/movement.mjs','core/engine.mjs','core/render.mjs','core/diagnostics.mjs','demo.mjs','app.mjs']){
    modules.push((await read(name)).replace(/^import [^\n]+\n/gm,'').replace(/^export /gm,'')
        .replace("const defaults=validate(await (await fetch('./project.json')).json());",
            "const offline=JSON.parse(document.getElementById('hvl-data').textContent); const defaults=validate(offline.config);")
        .replace("const cache=assetCache(),draw=renderGame($('arena'),cache);",
            "const readAsset=assetCache(); const cache=url=>readAsset(offline.art[url]??url),draw=renderGame($('arena'),cache); cache.status=url=>readAsset.status(offline.art[url]??url);"));
}
const html=(await read('index.html')).replace('<link rel="stylesheet" href="./style.css">','<style>'+await read('style.css')+'</style>')
    .replace('<script type="module" src="./app.mjs"></script>',
        ()=>'<script id="hvl-data" type="application/json">'+standalone+'</script>\n<script type="module">'+modules.join('\n')+'</script>');
await fs.writeFile(output,html);
