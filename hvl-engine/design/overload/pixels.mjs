import {crc32, deflateSync} from 'node:zlib';

const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
export function chunk(tag,...parts){
    const body=Buffer.concat([Buffer.from(tag),...parts]);
    return Buffer.concat([word(body.length-4),body,word(crc32(body))]);
}
export function png(pixels,width,height){
    const stride=width*4,raw=Buffer.alloc((stride+1)*height);
    for(let y=0;y<height;y++) pixels.copy(raw,y*(stride+1)+1,y*stride,(y+1)*stride);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
        chunk('IHDR',word(width),word(height),Buffer.from([8,6,0,0,0])),
        chunk('IDAT',deflateSync(raw)),chunk('IEND')]);
}

// Scan convert at native game resolution. Coordinates are relative to the floor.
export const W=440,H=340,anchor=[220,280];
export function canvas(){
    const buf=Buffer.alloc(W*H*4);
    function span(y,x0,x1,color){
        if(y< -280||y>=60||x0< -220||x1>220)throw Error('Drawing exceeds canvas '+[x0,x1,y]);
        const first=(y+280)*W+220;
        for(let x=x0;x<x1;x++)buf.writeUInt32BE(color*256+255,(first+x)*4);
    }
    function poly(color,...pts){
        const ys=pts.map(p=>p[1]);
        for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y++){
            const xs=[];
            for(let i=0;i<pts.length;i++){
                const [x0,y0]=pts[i],[x1,y1]=pts[(i+1)%pts.length];
                if((y0>y+.5)!==(y1>y+.5))xs.push(Math.round(x0+(x1-x0)*(y+.5-y0)/(y1-y0)));
            }
            xs.sort((a,b)=>a-b);
            for(let i=0;i<xs.length;i+=2)span(y,xs[i],xs[i+1],color);
        }
    }
    function disk([x,y],r,color){
        for(let j=Math.ceil(y-r);j<y+r;j++){
            const h=Math.sqrt(Math.max(0,r*r-(j-y)**2));
            span(j,Math.round(x-h),Math.round(x+h),color);
        }
    }
    function finish(grounded){
        const out=Buffer.from(buf);
        let bottom=0;
        for(let i=W;i<W*(H-1);i++){
            if(!buf[i*4+3])continue;
            bottom=Math.floor(i/W);
            for(let n of [i+1,i-1,i+W,i-W])if(!buf[n*4+3])out.writeUInt32BE(0x100b19ff,n*4);
        }
        if(!grounded)return out;
        // Translate the complete drawing once. Never fit its bounding box to a cell.
        const dy=anchor[1]-2-bottom,result=Buffer.alloc(out.length);
        out.copy(result,Math.max(0,dy)*W*4,Math.max(0,-dy)*W*4);
        return result;
    }
    return {poly,disk,finish};
}
