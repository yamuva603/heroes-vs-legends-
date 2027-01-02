import {read} from '../native-art/read.mjs';
import {png} from '../overload/pixels.mjs';
import {writeFileSync} from 'node:fs';

// Work on fresh atlas exports only. Keep pixel positions and opacity intact.
// Break up oversized corners inside the armour, then ink a one-pixel contour.
export function detailReactor(art){
    for(const sheet of ['body','motion','breath']){
        const path='assets/roster/pulseforge-reactor/'+sheet+'.png';
        const {b,w,h}=read(path),out=Buffer.from(b),stride=w*4;
        const distance=(i,j)=>Math.abs(b[i]-b[j])+Math.abs(b[i+1]-b[j+1])+Math.abs(b[i+2]-b[j+2]);
        for(let i=0;i<b.length;i+=4){
            if(!b[i+3])continue;
            const n=[i-stride,i+4,i+stride,i-4];
            if(i%stride===0||i%stride===stride-4||n.some(j=>!b[j+3])){
                if(b[i]+b[i+1]+b[i+2]<380)out.writeUIntBE(0x130f21,i,3);
                continue;
            }
            let source=i;
            for(let d=0;d<4;d++){
                const a=n[d],c=n[(d+1)%4],diagonal=a+c-i;
                if(distance(a,c)<37&&distance(a,i)>100&&distance(diagonal,a)<52&&
                    distance(n[(d+2)%4],i)<45&&distance(n[(d+3)%4],i)<45){
                    source=a;break;
                }
            }
            for(let k=0;k<3;k++)out[i+k]=Math.min(255,Math.max([14,10,22][k],Math.round(b[source+k]/17)*17));
        }
        const bytes=png(out,w,h);
        writeFileSync(path,bytes);
        art[path]='data:image/png;base64,'+bytes.toString('base64');
    }
}
