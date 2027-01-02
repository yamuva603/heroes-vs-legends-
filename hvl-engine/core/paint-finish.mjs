// The brushwork on maps that are drawn in code.
//
// Canvas shapes come out smooth and flat: clean gradients, ruler edges, no
// surface. This goes over a finished picture once, when it is first painted:
//   - edges wander by a pixel or so, as if drawn by hand
//   - light falls in ragged steps instead of smooth gradients
//   - surfaces get broad strokes of lighter and darker tone
//   - shapes get a dark line on their shadow side and a lit one on top
// The same picture always comes out the same. Nothing here runs during a fight.

const SIZE=256;
let lattice=null;
function noiseGrid(){
    if(lattice)return lattice;
    lattice=new Float32Array(SIZE*SIZE);let a=0x9e3779b9;
    for(let i=0;i<lattice.length;i++){
        a=a+0x6d2b79f5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
        lattice[i]=((t^t>>>14)>>>0)/4294967296;
    }
    return lattice;
}
// Smooth noise, 0 to 1.
function noise(x,y){
    const g=lattice,xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const x0=xi&255,x1=xi+1&255,y0=(yi&255)*SIZE,y1=(yi+1&255)*SIZE;
    const top=g[y0+x0]+(g[y0+x1]-g[y0+x0])*u,low=g[y1+x0]+(g[y1+x1]-g[y1+x0])*u;
    return top+(low-top)*v;
}
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const BRUSH={warp:1.3,strokes:.11,steps:15,ragged:.95,ink:.5,lit:.16,edge:15,vivid:1.1,contrast:1.08,middle:96};

// Night maps: little windows stay square, and nothing sinks into black.
export const NIGHT={warp:.6,strokes:.1,ink:.4,contrast:1.12,middle:14};

const FADE=46,ROWS=24;
// Works on an ImageData-like {data,width,height} in place. `floor` is the row
// the ground starts on: below it strokes lie flatter and wider. `seam` names the
// edge, 'top' or 'bottom', where another picture carries on (the heights over a
// map): the brushwork fades out toward it on both, so they meet in plain paint.
export function brush(image,options){for(const _ of brushSteps(image,options));return image;}
// The same, pausing after every few rows so a menu can carry on between them.
export function* brushSteps(image,{floor=image.height,seam=null,...over}={}){
    noiseGrid();
    const {warp:wander,strokes,steps,ragged,ink,lit,edge,vivid,contrast,middle}={...BRUSH,...over},{width:w,height:h,data:d}=image,src=new Uint32Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.length)),from=new Uint32Array(w*h),out=new Uint32Array(d.buffer,d.byteOffset,w*h),lum=new Float32Array(w*h),alpha=new Uint8Array(w*h);
    const full=y=>seam?ease(((seam==='top'?y:h-1-y)-3)/FADE):1;
    // Noise is worked out once for every two by two pixels, the size of one
    // block on screen. It is most of the work.
    const half=(w>>1)+1,one=new Float32Array(half),two=new Float32Array(half);
    for(let y=0;y<h;y++){
        if(y&&y%ROWS===0)yield;
        const warp=wander*full(y);
        if(!(y&1))for(let n=0;n<half;n++){one[n]=noise(n/3,y/6)-.5;two[n]=noise(n/3+91,y/6+37)-.5;}
        for(let x=0;x<w;x++){
            const i=y*w+x,k=x>>1;
            let sx=Math.floor(x+one[k]*2*warp+.5),sy=Math.floor(y+two[k]*1.4*warp+.5);
            if(sx<0)sx=0;else if(sx>=w)sx=w-1;
            // Across the ground line nothing wanders: fighters stand along it.
            if((y<floor)!==(sy<floor))sy=y;else if(sy<0)sy=0;else if(sy>=h)sy=h-1;
            const p=from[i]=src[sy*w+sx],r=p&255,g=p>>>8&255,b=p>>>16&255;
            alpha[i]=p>>>24;lum[i]=(54*r+183*g+19*b)/256;
        }
    }
    const step=255/steps;
    for(let y=0;y<h;y++){
        if(y%ROWS===0)yield;
        const much=full(y),ground=y>=floor,near=ground?1+(y-floor)/60:1;
        if(!(y&1)||y===floor)for(let n=0;n<half;n++){
            const x=n*2;
            one[n]=ground?noise(x/(34*near),y/(7*near)+50):noise(x/38,y/15);
            two[n]=ground?noise(x/(11*near)+20,y/(3*near)):noise(x/12+70,y/6);
        }
        const colour=1+(vivid-1)*much;
        for(let x=0;x<w;x++){
            const i=y*w+x,p=from[i];
            if(alpha[i]<8){out[i]=p;continue;}
            const fine=two[x>>1],grain=one[x>>1]*.62+fine*.38,v=lum[i]<1?1:lum[i];
            let to=((v-middle)*contrast+middle)*(1+(Math.floor(grain*6+.5)/6-.5)*strokes*2);
            to=to*.35+(Math.floor(to/step+(fine-.5)*ragged)+.5)*step*.65;
            // Lines: dark where the next shape is brighter, lit along upper edges.
            const l=x>1?i-2:i,r=x<w-2?i+2:i,u=y>1?i-2*w:i,b=y<h-2?i+2*w:i;
            let over=alpha[l]<8?40:lum[l]-v,n=alpha[r]<8?40:lum[r]-v;if(n>over)over=n;
            n=alpha[u]<8?40:lum[u]-v;if(n>over)over=n;
            n=alpha[b]<8?40:lum[b]-v;if(n>over)over=n;
            if(over>edge)to*=1-ink*Math.min(1,(over-edge)/34);
            else if((alpha[u]<8?40:v-lum[u])>edge)to*=1+lit;
            to=v+(to-v)*much;if(to<0)to=0;
            const k=to/v*colour,rest=to-to*colour+.5;
            let red=(p&255)*k+rest|0,green=(p>>>8&255)*k+rest|0,blue=(p>>>16&255)*k+rest|0;
            if(red<0)red=0;else if(red>255)red=255;
            if(green<0)green=0;else if(green>255)green=255;
            if(blue<0)blue=0;else if(blue>255)blue=255;
            out[i]=(p&0xff000000|blue<<16|green<<8|red)>>>0;
        }
    }
    return image;
}
