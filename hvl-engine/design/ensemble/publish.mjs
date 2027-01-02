import {register,writeRoster} from './register.mjs';
// From hvl-engine: node design/ensemble/publish.mjs
// Materialize the approved review set as a browser-ready, per-form asset tree.
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname,basename} from 'node:path';
import assert from 'node:assert/strict';
import {compile} from '../roster-showcase/compile.mjs';
import {prepare} from './art.mjs';
import {outlines} from '../roster-showcase/outlines.mjs';

const build=compile({bodies:true});
prepare(build);
const {data}=build,art={},paths=new Map();
for(const [key,p] of Object.entries(data)){
    const images=new Set();
    function ship(layer){
        const source=layer.image;
        if(!paths.has(source)){
            const name='assets/roster/'+key+'/'+basename(source);
            assert(build.art[source]&&!art[name],name);
            paths.set(source,name);
            art[name]=build.art[source];
            mkdirSync(dirname(name),{recursive:true});
            writeFileSync(name,Buffer.from(art[name].split(',')[1],'base64'));
            paths.set(name,name);
        }
        layer.image=paths.get(source);
        assert(layer.image.startsWith('assets/roster/'+key+'/'),layer.image);
        images.add(layer.image);
    }
    for(const clip of [...Object.values(p.clips),...Object.values(p.shots),{frames:p.end}]){
        for(const f of clip.frames)for(const layer of [f,...f.layers??[]])ship(layer);
    }
    if(p.wings)images.add(p.wings.image);
    p.images=[...images];
    delete p.info;
}
import {detailReactor} from './detail-reactor.mjs';
detailReactor(art);
register(data,art);writeRoster(data,outlines({data,art}));
