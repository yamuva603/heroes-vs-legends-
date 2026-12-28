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
imports['review/stock']=encode("import {finishScene} from 'review/look';\n"+stock.replace(hook,hook+'finishScene(c,fxView);'));
imports['hvl/app.mjs']=encode(decode('hvl/app.mjs')+'\n'+read('controls.txt'));
const panel=read('panel.html');
fs.writeFileSync(out,html.slice(0,start).replace('<title>Fractured Plains · HVL</title>','<title>Fractured Plains · Graphics Lab</title>')+
    panel+'<script type="importmap">'+JSON.stringify(map)+html.slice(end));
console.log('Wrote '+out);
