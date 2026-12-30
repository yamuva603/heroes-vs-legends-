import {read} from '../native-art/read.mjs';
import {png} from '../overload/pixels.mjs';
const W=224,H=208;
export function motionSheet(dir,poses,files){
    const sources=files.map(name=>read(dir+name+'.png'));
    const width=4*W,buf=Buffer.alloc(width*H*files.length*8);
    const frames=poses.map(([ax,ay,scale,bounds],n)=>{
        const source=sources[n>>3],col=n%4,row=(n>>2)%2;
        const [left,top,right,bottom]=bounds??[col*444+10,row*444+(n===5?0:7),
            (col+1)*444-9,(row+1)*444-9];
        const x0=col*W,y0=(n>>2)*H;
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            let r=0,g=0,b=0,a=0;
            for(let j=0;j<3;j++)for(let i=0;i<3;i++){
                const u=Math.floor(ax+(x-104+(i+.5)/3)/scale);
                const v=Math.floor(ay+(y-190+(j+.5)/3)/scale);
                if(u<left||v<top||u>=right||v>=bottom)continue;
                const p=4*(v*source.w+u),alpha=source.b[p+3];
                r+=source.b[p]*alpha;g+=source.b[p+1]*alpha;b+=source.b[p+2]*alpha;a+=alpha;
            }
            if(a<9*128)continue;
            const p=4*((y0+y)*width+x0+x);
            for(const [i,value] of [r,g,b].entries())buf[p+i]=Math.min(255,Math.round(value/a/7)*7);
            buf[p+3]=255;
        }
        return {image:dir+'motion.png',crop:[x0,y0,W,H],anchor:[144,236],offset:[40,46],scaleX:1,scaleY:1};
    });
    return {frames,bytes:png(buf,width,H*files.length*2)};
}
