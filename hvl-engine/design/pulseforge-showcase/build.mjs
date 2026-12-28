// Run from hvl-engine with node design/pulseforge-showcase/build.mjs <output.html>
// Embed only this preview's art and add a presentation adapter to the import map.
// The production bundle, gameplay configuration and renderer source stay intact.
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {root,fighter,exposures} from './exposures.mjs';
import {withPulseTuning} from '../../pulse-tuning.mjs';
import {createMatch} from '../../core/engine.mjs';
import assert from 'node:assert/strict';
const read=p=>readFileSync(p,'utf8');
const out=process.argv[2];
if(!out||!out.endsWith('.html'))throw Error('Specify a review HTML file');
const meta=JSON.parse(read(root+'manifest.json'));
const project=withPulseTuning(JSON.parse(read('project.json')));
const spec=createMatch(project,{ids:[fighter,'guy']}).state.fighters[0].spec;
const clips=exposures(spec,meta),art={};
const add=p=>art[p]??='data:image/png;base64,'+readFileSync(p).toString('base64');
const timing=[];
for(const [id,clip] of Object.entries(clips)){
    const m=spec.moves[id==='fusion-drive'?'piston-cycle':id];
    assert.equal(clip.frames.length,m.startup+m.active+m.recovery);
    const cels=new Set();
    clip.frames.forEach((f,i)=>{
        const phase=i<m.startup?'startup':i<m.startup+m.active?'contact':'recovery';
        assert(f.image.includes(id+'-'+phase),f.image);
        cels.add(f.image);add(f.image);
        f.layers?.forEach(l=>add(l.image));
    });
    assert.equal(cels.size,meta.drawings[id].reduce((s,n)=>s+n),id);
    timing.push([id,m.startup,m.active,m.recovery,clip.frames.length].join(' '));
}
for(const id of Object.keys(spec.moves))assert(clips[id],id);
for(const id of Object.keys(meta.atlases))add(root+'effects/'+id+'.png');
console.log('Validated all attack phases and live timing for',timing.length,'sequences');
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({art,clips,timing,meta}));
const temp=mkdtempSync(path.join(tmpdir(),'pulseforge-')),file=path.join(temp,'game.html');
execFileSync(process.execPath,['pack-offline.mjs',file],{stdio:'inherit'});
const html=read(file);
unlinkSync(file);rmdirSync(temp);
const tag='<script type="importmap">',start=html.indexOf(tag)+tag.length,end=html.indexOf('</script>',start);
const map=JSON.parse(html.slice(start,end));
const mod=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
map.imports['review/stock']=map.imports['hvl/core/render.mjs'];
map.imports['review/art']=mod(read('design/pulseforge-showcase/exposures.mjs'));
map.imports['review/preview']=mod(read('design/pulseforge-showcase/preview.mjs').replace("'./exposures.mjs'","'review/art'"));
map.imports['hvl/core/render.mjs']=mod(`
export * from 'review/stock';
import {renderGame as stock} from 'review/stock';
import {preview} from 'review/preview';
export function renderGame(canvas,cache){return preview(stock(canvas,cache),cache,${JSON.stringify(meta)});}
`);
const marker='"art":{',at=html.indexOf(marker,html.indexOf('id="hvl-data"'))+marker.length;
assert(at>=marker.length&&at<start);
writeFileSync(out,html.slice(0,at)+JSON.stringify(art).slice(1,-1)+','+html.slice(at,start)+JSON.stringify(map)+html.slice(end));
console.log('Wrote',out);
const names=Object.fromEntries(Object.keys(clips).map(id=>[id,spec.moves[id]?.name??'Fusion Drive']));
const review=read('design/pulseforge-showcase/review.html');
writeFileSync(out.slice(0,-5)+'-Moves.html',review.replace('/*__ART__*/null',()=>JSON.stringify({art,clips,timing,meta,names})));
