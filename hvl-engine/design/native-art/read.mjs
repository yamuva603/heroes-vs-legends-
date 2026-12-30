import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';

// The game's source sheets and packed atlases are non-interlaced RGBA8.
export function read(file){
    const b=Buffer.isBuffer(file)?file:readFileSync(file),w=b.readUInt32BE(16),h=b.readUInt32BE(20);
    assert(b[25]===6&&b[24]===8&&b[28]===0,'Expected RGBA8 PNG');
    const chunks=[];
    for(let i=8;i<b.length;){
        const n=b.readUInt32BE(i);
        if(b.toString('ascii',i+4,i+8)==='IDAT')chunks.push(b.subarray(i+8,i+8+n));
        i+=n+12;
    }
    const raw=inflateSync(Buffer.concat(chunks)),stride=w*4,out=Buffer.alloc(stride*h);
    assert.equal(raw.length,(stride+1)*h);
    let k=0,j=0;
    for(let y=0;y<h;y++){
        const type=raw[k++];
        assert(type<=4);
        for(let x=0;x<stride;x++,j++){
            const a=x<4?0:out[j-4],d=y?out[j-stride]:0,c=x<4||!y?0:out[j-stride-4];
            const p=a+d-c,pa=Math.abs(p-a),pd=Math.abs(p-d),pc=Math.abs(p-c);
            const paeth=pa<=pd&&pa<=pc?a:pd<=pc?d:c;
            out[j]=raw[k++]+[0,a,d,(a+d)>>1,paeth][type];
        }
    }
    return {w,h,b:out};
}
