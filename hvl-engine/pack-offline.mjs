import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Usage: node pack-offline.mjs output.html');
const read=name=>fs.readFile(path.join(root,name),'utf8');
const config=JSON.parse(await read('project.json')),embedded=new Map();
for(const c of config.characters)for(const a of Object.values(c.animations))for(const f of a.frames){
    if(f.image.startsWith('data:'))continue;
    if(!embedded.has(f.image))embedded.set(f.image,'data:image/png;base64,'+
        (await fs.readFile(path.join(root,f.image))).toString('base64'));
}
const standalone=JSON.stringify({config,art:Object.fromEntries(embedded)}).replaceAll('<','\\u003c');
const modules=[];
for(const name of ['core/engine.mjs','core/render.mjs','core/diagnostics.mjs','app.mjs']){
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
