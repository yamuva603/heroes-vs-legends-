import {cells} from './cells.mjs';
import {png} from '../overload/pixels.mjs';
import assert from 'node:assert/strict';

// Horizontal roots in the drawing. Keep one scale through compression and flight.
export const settings={
    'vera-strike':[.527,[164,472,788,1095,164,482,782,1087,161,463,780,1094,151,451,770,1080],'violet-rush'],
    astrid:[.737,[151,463,774,1086,166,472,775,1084,150,462,761,1091,123,443,739,1071],'wingspear'],
    'synth-dual-saber':[.69,[173,484,784,1096,166,474,800,1105,165,467,775,1090,160,448,697,1079],'twin-thrust'],
    overload:[.678,[161,468,783,1085,161,477,784,1090,156,460,780,1076,147,438,716,1077],'ember-rush'],
    'lion-blade':[.80,[162,470,775,1076,161,468,789,1104,157,469,765,1083,130,430,699,1064],'gatebreaker']
};
const shoulders=[[124,92],[440,92],[702,163],[1038,194],[125,397],[430,402],[727,394],[1047,390],
    [103,719],[420,706],[714,720],[1045,799],[111,1089],[421,1098],[718,1082],[1035,1075]];
const W=352,H=264,X=132,Y=242;
export function sheet(id,anchor){
    const [scale,roots]=settings[id],{b,w,labels,sorted}=cells(id);
    const width=W*4,pixels=Buffer.alloc(width*H*16),mounts={};
    const frames=sorted.map(({l,t,r,d,tag,size},n)=>{
        const x=n%4*W,y=(n>>2)*H,root=roots[n],floor=d+1;
        const lift=n===9?Math.round(62*scale):0;
        const pose='ensemble-'+n;
        assert(size>5000&&X+(l-root)*scale>0&&X+(r-root)*scale<W-1&&Y-lift+(t-floor)*scale>0,id+' '+n);
        for(let j=0;j<Y-lift;j++)for(let i=0;i<W;i++){
            let red=0,green=0,blue=0,count=0;
            for(let v=0;v<3;v++)for(let u=0;u<3;u++){
                const sx=Math.floor(root+(i-X+(u+.5)/3)/scale);
                const sy=Math.floor(floor+(j-Y+lift+(v+.5)/3)/scale);
                if(sx<l||sx>r||sy<t||sy>d||labels[sy*w+sx]!==tag)continue;
                // Discard ground strokes unsupported by a boot or knee.
                if(id==='astrid'&&sy>d-8&&labels[(d-9)*w+sx]!==tag)continue;
                const p=4*(sy*w+sx);
                red+=b[p];green+=b[p+1];blue+=b[p+2];count++;
            }
            if(count<5)continue;
            const p=4*((y+j)*width+x+i);
            for(const [k,c] of [red,green,blue].entries())pixels[p+k]=Math.min(255,Math.round(c/count/7)*7);
            pixels[p+3]=255;
        }
        if(id==='astrid'){
            const [sx,sy]=shoulders[n];
            mounts[pose]=[x+X+(sx-root)*scale,y+Y-lift+(sy-floor)*scale,
                n>=8&&n<=10?'soar':[2,3,11,12,13].includes(n)?'low':'guard'];
        }
        return {image:'design/ensemble/'+id+'-motion.png',pose,crop:[x,y,W,H],anchor,
            offset:[anchor[0]-X,anchor[1]-Y],scaleX:1,scaleY:1};
    });
    return {frames,mounts,bytes:png(pixels,width,H*4)};
}
