// Inspect the live sprite atlases without modifying the artwork. No external dependencies.
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
const load=name=>readFileSync(new URL(name,import.meta.url));
const data=JSON.parse(load('project.json'));
const cache=new Map();
function alpha(name){
    if(cache.has(name))return cache.get(name);
    const b=load(name),width=b.readUInt32BE(16),height=b.readUInt32BE(20);
    assert.equal(b[24],8);assert.equal(b[25],6);assert.equal(b[28],0);
    const chunks=[];
    for(let i=8;i<b.length;){
        const len=b.readUInt32BE(i);
        if(b.toString('ascii',i+4,i+8)==='IDAT')chunks.push(b.subarray(i+8,i+8+len));
        i+=len+12;
    }
    // Reverse PNG scanline filters just for the alpha channel.
    const raw=inflateSync(Buffer.concat(chunks)),out=Buffer.alloc(width*height);
    for(let y=0;y<height;y++){
        const row=y*(width*4+1),filter=raw[row];
        assert.ok(filter<=4);
        for(let x=0;x<width;x++){
            const i=y*width+x,a=x?out[i-1]:0,u=y?out[i-width]:0,c=x&&y?out[i-width-1]:0;
            const p=a+u-c,pa=Math.abs(p-a),pu=Math.abs(p-u),pc=Math.abs(p-c);
            const predictor=filter===0?0:filter===1?a:filter===2?u:filter===3?(a+u)>>1:
                pa<=pu&&pa<=pc?a:pu<=pc?u:c;
            out[i]=raw[row+4*x+4]+predictor;
        }
    }
    const get=(x,y)=>out[y*width+x];
    cache.set(name,get);return get;
}
for(const id of ['astrid','overload']){
    const fighter=data.characters.find(c=>c.id===id);
    assert.equal(Object.keys(fighter.animations).length,40);
    const seen=new Set();
    for(const [state,clip] of Object.entries(fighter.animations)){
        for(const frame of clip.frames){
            const {image,pose,anchor,offset,crop,scaleX,scaleY}=frame;
            assert.ok(pose&&crop&&offset&&scaleX===scaleY,state);
            if(seen.has(pose))continue;
            seen.add(pose);
            const get=alpha(image),[sx,sy,w,h]=crop,k=scaleX*fighter.scale;
            let top=h,bottom=-1,left=w,right=-1,count=0;
            for(let y=0;y<h;y++)for(let x=0;x<w;x++){
                if(get(sx+x,sy+y)<80)continue;
                count++;
                top=Math.min(top,y);bottom=Math.max(bottom,y);
                left=Math.min(left,x);right=Math.max(right,x);
            }
            const label=id+' '+pose;
            assert.ok(count*k*k>1250,label+' empty');
            const margin=Math.min(top,h-bottom-1,left,w-right-1);
            const height=Math.round((bottom-top+1)*k),floor=Math.round((bottom+1+offset[1]-anchor[1])*k);
            if(process.argv.includes('--details'))console.log(label,height,floor,margin);
            assert.ok(margin>=1,label+' touches cell edge');
            if(state==='idle'||state==='walk'||state==='back-walk'){
                assert.ok(height>=148&&height<=185,label+' height '+height);
                assert.ok(Math.abs(floor)<=2,label+' floor '+floor);
            }
        }
    }
    console.log(fighter.name,seen.size+' poses in 40 clips');
}
