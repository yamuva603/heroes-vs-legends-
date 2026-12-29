import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {png} from '../overload/pixels.mjs';
import {read} from './read.mjs';

// Area coverage in local sprite coordinates. Sample from the original sheet
// exactly once, independent of camera position, facing, and screen scale.
function cel(src,f){
    const [x,y,w,h]=f.crop??[0,0,src.w,src.h], [u,v]=f.offset??[0,0];
    const sx=f.scaleX??1,sy=f.scaleY??1;
    const ox=Math.round((u-f.anchor[0])*sx),oy=Math.round((v-f.anchor[1])*sy);
    const W=Math.round(w*sx),H=Math.round(h*sy),b=Buffer.alloc(W*H*4);
    let l=W,t=H,r=-1,d=-1;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
        let a=0,R=0,G=0,B=0;
        const x0=i*w/W,x1=(i+1)*w/W,y0=j*h/H,y1=(j+1)*h/H;
        for(let py=Math.floor(y0);py<y1;py++)for(let px=Math.floor(x0);px<x1;px++){
            if(x+px<0||x+px>=src.w||y+py<0||y+py>=src.h)continue;
            const p=((y+py)*src.w+x+px)*4;
            const weight=(Math.min(x1,px+1)-Math.max(x0,px))*(Math.min(y1,py+1)-Math.max(y0,py))*src.b[p+3];
            a+=weight;R+=weight*src.b[p];G+=weight*src.b[p+1];B+=weight*src.b[p+2];
        }
        if(a<127.5*(x1-x0)*(y1-y0))continue;
        const p=(j*W+i)*4;
        b[p]=Math.round(R/a);b[p+1]=Math.round(G/a);b[p+2]=Math.round(B/a);b[p+3]=255;
        l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);d=Math.max(d,j);
    }
    assert(r>=l&&d>=t,'Empty '+f.image);
    const width=r-l+1,height=d-t+1,pixels=Buffer.alloc(width*height*4);
    for(let j=t;j<=d;j++)b.copy(pixels,(j-t)*width*4,(j*W+l)*4,(j*W+r+1)*4);
    // Match high-frequency attack art to the area-sampled guard. Keep
    // outlines, blade edges and transparent pixels out of the colour mix.
    if(sx===1&&sy===1&&f.image.startsWith('design/incoming/')){
        const source=Buffer.from(pixels);
        for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
            const p=(j*width+i)*4;
            if(!source[p+3])continue;
            const neighbors=[p-4,p+4,p-width*4,p+width*4].filter(q=>source[q+3]);
            if(neighbors.length<4)continue;
            for(let k=0;k<3;k++){
                const value=source[p+k],avg=neighbors.reduce((s,q)=>s+source[q+k],0)/4;
                pixels[p+k]=Math.round(value+Math.max(-18,Math.min(18,(avg-value)*.36)));
            }
        }
    }
    return {pixels,width,height,x:ox+l,y:oy+t};
}

// Build one palette per costume. Weight rare highlights enough to keep
// small gold trim, blade edges, eyes and jewellery distinct from skin.
function palette(cels,budget){
    const hist=new Uint32Array(32768);
    for(const {pixels:b} of cels)for(let i=0;i<b.length;i+=4)
        if(b[i+3])hist[index(b,i)]++;
    const points=[];
    for(const [n,count] of hist.entries())if(count)
        points.push([4+(n>>10)*8,4+((n>>5)&31)*8,4+(n&31)*8,Math.sqrt(count),n]);
    function box(list){
        const avg=[0,0,0],sd=[0,0,0];let sum=0;
        for(const p of list){
            sum+=p[3];
            for(let k=0;k<3;k++)avg[k]+=p[k]*p[3];
        }
        for(let k=0;k<3;k++)avg[k]/=sum;
        for(const p of list)for(let k=0;k<3;k++)sd[k]+=(p[k]-avg[k])**2*p[3];
        const score=Math.max(...sd);
        return {list,avg,score,axis:sd.indexOf(score)};
    }
    const boxes=[box(points)];
    while(boxes.length<budget){
        boxes.sort((a,b)=>a.score-b.score);
        if(boxes.at(-1).score<1)break;
        const {list,axis,avg}=boxes.pop();
        boxes.push(box(list.filter(p=>p[axis]<avg[axis])),box(list.filter(p=>p[axis]>=avg[axis])));
    }
    const colors=boxes.map(b=>b.avg.map(Math.round)),map=[];
    for(const p of points){
        let best=Infinity;
        for(const rgb of colors){
            const dist=(rgb[0]-p[0])**2+1.25*(rgb[1]-p[1])**2+(rgb[2]-p[2])**2;
            if(dist<best){best=dist;map[p[4]]=rgb}
        }
    }
    return map;
}
function index(b,i){return (b[i]>>3)*1024+(b[i+1]>>3)*32+(b[i+2]>>3)}

export function pack(key,clips){
    const dir='design/native-art/'+key;
    fs.mkdirSync(dir,{recursive:true});
    const byFrame=new Map(),unique=new Map(),sources=new Map(),states={};
    for(const [name,clip] of Object.entries(clips)){
        states[name]=clip.frames.map(frame=>{
            // Match the shipped guard override. Both heels stay planted.
            const f=name==='idle'&&frame.image==='assets/guy/detail-idle-b.png'?clip.frames[0]:frame;
            const id=JSON.stringify([f.image,f.crop,f.offset,f.anchor,f.scaleX,f.scaleY]);
            if(!byFrame.has(id)){
                if(!sources.has(f.image)){
                    if(sources.size>=5)sources.delete(sources.keys().next().value);
                    sources.set(f.image,read(f.image));
                }
                const c=cel(sources.get(f.image),f);
                const hash=createHash('sha256').update(c.pixels).digest('hex')+'-'+c.width;
                if(!unique.has(hash))unique.set(hash,{...c,id:unique.size});
                byFrame.set(id,[unique.get(hash).id,c.x,c.y]);
            }
            const [n,x,y]=byFrame.get(id);
            return [n,x,y];
        });
    }
    const cells=[...unique.values()],colors=palette(cells,128);
    const ground=([id,,y])=>cells[id].height+y;
    const sole=ground(states.idle[0]);
    for(const f of states.idle){
        const correction=sole-ground(f);
        assert(Math.abs(correction)<=1,key+' needs manual idle registration');
        f[2]+=correction;
    }
    let x=1,y=1,row=0;
    const width=2048,crops=[];
    for(const c of cells.sort((a,b)=>b.height-a.height)){
        if(x+c.width+1>width){x=1;y+=row+2;row=0}
        crops[c.id]=[x,y,c.width,c.height];
        x+=c.width+2;row=Math.max(row,c.height);
    }
    const height=y+row+1,atlas=Buffer.alloc(width*height*4);
    assert(height<=4096&&cells.every(c=>c.width<=width-2));
    for(const c of cells){
        const [left,top,w,h]=crops[c.id],b=c.pixels;
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const p=(j*w+i)*4;if(!b[p+3])continue;
            const q=((top+j)*width+left+i)*4;
            const rgb=colors[index(b,p)];
            atlas[q]=rgb[0];atlas[q+1]=rgb[1];atlas[q+2]=rgb[2];atlas[q+3]=255;
        }
    }
    fs.writeFileSync(dir+'/body.png',png(atlas,width,height));
    fs.writeFileSync(dir+'/frames.json',JSON.stringify({crops,states})+'\n');
    console.log(key, Object.keys(states).length,'clips',cells.length,'drawings',width,height);
}
