import {compile} from './compile.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const read=p=>readFileSync(p,'utf8'),dir='design/roster-showcase/';
const out=process.argv[2];
assert(out?.endsWith('.html'),'Pass an output HTML path');
const bodies=process.argv.includes('--native-art');
const {data,art}=compile({bodies});
if(bodies)useNativeArt({data,art});
// Shared drawings across move phases should only be embedded once.
const files=new Map(),aliases=new Map();
for(const [file,url] of Object.entries(art)){
    if(!files.has(url))files.set(url,file);
    else{aliases.set(file,files.get(url));delete art[file]}
}
for(const pack of Object.values(data)){
    for(const clip of [...Object.values(pack.clips),...Object.values(pack.shots),{frames:pack.end}]){
        for(const f of clip.frames)for(const layer of [f,...f.layers??[]])
            layer.image=aliases.get(layer.image)??layer.image;
    }
}
const review=read(dir+'review.html').replace('/*__WINGS__*/',()=>read('core/feather-wings.mjs')).replace('/*__ART__*/null',()=>JSON.stringify({data,art}));
writeFileSync(out.slice(0,-5)+'-Moves.html',review);
const temp=mkdtempSync(path.join(tmpdir(),'moves-')),file=path.join(temp,'game.html');
execFileSync(process.execPath,['pack-offline.mjs',file],{stdio:'inherit'});
const html=read(file);
unlinkSync(file);rmdirSync(temp);
const tag='<script type="importmap">',start=html.indexOf(tag)+tag.length,end=html.indexOf('</script>',start);
const map=JSON.parse(html.slice(start,end));
const mod=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
map.imports['review/stock']=map.imports['hvl/core/render.mjs'];
map.imports['review/preview']=mod(read(dir+'preview.mjs'));
map.imports['hvl/core/render.mjs']=mod(`
export * from 'review/stock';
import {renderGame as stock} from 'review/stock';
import {preview} from 'review/preview';
const data=JSON.parse(document.getElementById('review-clips').textContent);
export function renderGame(canvas,cache){return preview(stock(canvas,cache),cache,data);}
`);
const marker='"art":{',at=html.indexOf(marker,html.indexOf('id="hvl-data"'))+marker.length;
assert(at>=marker.length&&at<start);
const clips='<script type="application/json" id="review-clips">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>';
writeFileSync(out,html.slice(0,at)+JSON.stringify(art).slice(1,-1)+','+html.slice(at,start-tag.length)+clips+tag+JSON.stringify(map)+html.slice(end));
console.log('Wrote',out);
