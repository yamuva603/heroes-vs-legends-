import {compile} from './compile.mjs';
import {isolate} from '../ensemble/pack.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const read=p=>readFileSync(p,'utf8'),dir='design/roster-showcase/';
const out=process.argv[2];
assert(out?.endsWith('.html'),'Pass an output HTML path');
const fighter=['b','guy','pulseforge','ensemble'].find(id=>process.argv.includes('--'+id+'-playtest'));
const bodies=!!fighter||process.argv.includes('--native-art');
const {data,art}=compile({bodies});
let outlines;
if(fighter)outlines=(await import(fighter==='ensemble'?'../ensemble/art.mjs':'../'+fighter+'-playtest/art.mjs')).prepare({data,art});
else if(bodies)useNativeArt({data,art});
// Shared drawings across move phases should only be embedded once.
const files=new Map(),aliases=new Map();
for(const [file,url] of Object.entries(art)){
    if(fighter==='ensemble')continue;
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
// The full game already embeds the wing sheet. The standalone viewer needs its own copy.
for(const pack of Object.values(data))if(pack.wings)delete art[pack.wings.image];
const temp=mkdtempSync(path.join(tmpdir(),'moves-')),file=path.join(temp,'game.html');
execFileSync(process.execPath,['pack-offline.mjs',file],{stdio:'inherit'});
const html=read(file);
unlinkSync(file);rmdirSync(temp);
const tag='<script type="importmap">',start=html.indexOf(tag)+tag.length,end=html.indexOf('</script>',start);
const map=JSON.parse(html.slice(start,end));
const mod=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
if(fighter){
    function append(key,code){
        const source=Buffer.from(map.imports[key].split(',')[1],'base64').toString();
        map.imports[key]=mod(source+'\n'+code);
    }
    append('hvl/core/body-shapes.mjs','Object.assign(SHAPES,'+JSON.stringify(outlines)+');');
    const ids=fighter==='ensemble'?['vera-strike','astrid']:fighter==='pulseforge'?['pulseforge-reactor','guy']:fighter==='guy'?['guy','arcane-katana-mage']:['arcane-katana-mage','guy'];
    append('hvl/app.mjs',read(dir+'start.txt').replace('/*players*/',JSON.stringify(ids)));
}
if(fighter==='ensemble')isolate(map.imports,mod,read('design/ensemble/filters.mjs'));
map.imports['review/stock']=map.imports['hvl/core/render.mjs'];
map.imports['review/preview']=mod(read(dir+'preview.mjs'));
map.imports['hvl/core/render.mjs']=mod(`
export * from 'review/stock';
import {renderGame as stock} from 'review/stock';
import {preview} from 'review/preview';
const data=JSON.parse(document.getElementById('review-clips').textContent);
export function renderGame(canvas,cache){
    const base=stock(canvas,cache),show=preview(base,cache,data);
    ${fighter&&fighter!=='ensemble'?"return (...args)=>(document.body.hasAttribute('data-original-art')?base:show)(...args);":"return show;"}
}
`);
const marker='"art":{',at=html.indexOf(marker,html.indexOf('id="hvl-data"'))+marker.length;
assert(at>=marker.length&&at<start);
const clips='<script type="application/json" id="review-clips">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>';
const picker=fighter==='ensemble'?read('design/ensemble/picker.html'):'';
const panel=fighter?read(dir+'fighter-panel.html').replaceAll('{FIGHTER}',fighter==='ensemble'?'Roster':fighter.toUpperCase())
    .replace('<!--picker-->',picker)
    .replace(/<button id="trial-original".*?<\/button>/,picker?'':'$&')
    .replace('{COMMANDS}',fighter==='ensemble'?'Shift　Dash　 ·　 U I O　Punch　 ·　 H J K　Kick　 ·　 Y　Special':fighter==='pulseforge'?
        'Shift　Dash　 ·　 Forward + O　Piston Rush　 ·　 Air S + K　Stomp　 ·　 Air Y　Jet Hammer　 ·　 B　Beam':fighter==='guy'?
        'U I　Punch　 ·　 H J K　Kick　 ·　 O　Overhead　 ·　 Forward / Back + O　Sword　 ·　 Y　Bolt　 ·　 O + K　Super':
        'U I O　Punch　 ·　 H J K　Kick　 ·　 Y　Special　 ·　 B　Transform'):'';
writeFileSync(out,html.slice(0,at)+JSON.stringify(art).slice(1,-1)+','+html.slice(at,start-tag.length)+clips+panel+tag+JSON.stringify(map)+html.slice(end));
console.log('Wrote',out);
