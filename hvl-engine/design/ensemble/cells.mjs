import {read} from '../native-art/read.mjs';
export function cells(id){
    const {w,h,b}=read('design/ensemble/'+id+'.png');
    const labels=new Int32Array(w*h),parts=[];
    for(let p=0;p<labels.length;p++){
        if(labels[p]||b[p*4+3]<128)continue;
        const tag=parts.length+1,queue=[p];
        labels[p]=tag;
        let l=w,t=h,r=0,d=0;
        for(let k=0;k<queue.length;k++){
            const n=queue[k],x=n%w,y=Math.floor(n/w);
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y);
            for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
                const a=n+j*w+i;
                if(x+i>=0&&x+i<w&&!labels[a]&&b[4*a+3]>=128){labels[a]=tag;queue.push(a)}
            }
        }
        parts.push({tag,l,t,r,d,size:queue.length});
    }
    const main=parts.sort((a,b)=>b.size-a.size).slice(0,16).sort((a,b)=>a.t+a.d-b.t-b.d);
    const sorted=[0,4,8,12].flatMap(i=>main.slice(i,i+4).sort((a,b)=>a.l-b.l));
    return {w,b,labels,sorted};
}
