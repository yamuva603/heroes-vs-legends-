// Build from the current roster preview. All changes stay in the comparison HTML.
// node design/roster-showcase/compare.mjs Fractured-Plains.html Graphics.html
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const [, ,source,out]=process.argv;
assert(source&&out?.endsWith('.html')&&path.resolve(source)!==path.resolve(out),'Specify a roster HTML and a different destination HTML');
const html=fs.readFileSync(source,'utf8');
const start=html.indexOf('<script type="importmap">'),end=html.indexOf('</script>',start);
assert(start>0&&end>start);
const map=JSON.parse(html.slice(html.indexOf('>',start)+1,end)),imports=map.imports;
const encode=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
const decode=name=>Buffer.from(imports[name].split(',')[1],'base64').toString();
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const stock=decode('review/stock'),hook='fx.post(c,fxView);';
assert.equal(stock.split(hook).length,2,'Missing scene/HUD boundary');
imports['review/look']=encode(read('look.mjs'));
const stage='fx.marks(c,fxView);',fx=decode('hvl/core/fx.mjs');
const body='draw(body.ctx);',feet="g.fillStyle=tone;g.fillRect(0,0,W,8);";
for(const [src,key] of [[stock,stage],[fx,body],[fx,feet]])assert.equal(src.split(key).length,2,key);
imports['review/stock']=encode("import {finishScene,beginMask} from 'review/look';\n"+stock
    .replace(stage,stage+'beginMask(fxView);').replace(hook,hook+'finishScene(c,fxView);'));
imports['hvl/core/fx.mjs']=encode("import {maskBody,maskFeet} from 'review/look';\n"+fx
    .replace(body,body+'maskBody(body.canvas);').replace(feet,feet+'maskFeet(strip.canvas,floor,zoom);'));
imports['hvl/app.mjs']=encode(decode('hvl/app.mjs')+'\n'+read('controls.txt'));
const panel=read('panel.html');
fs.writeFileSync(out,html.slice(0,start).replace('<title>Fractured Plains · HVL</title>','<title>Fractured Plains · Graphics Lab</title>')+
    panel+'<script type="importmap">'+JSON.stringify(map)+html.slice(end));
console.log('Wrote '+out);
