import {read} from '../native-art/read.mjs';
import {png} from '../overload/pixels.mjs';
import {readShape,shapeKey,packShape} from '../../core/body-motion.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import assert from 'node:assert/strict';
import {secondary} from './secondary.mjs';
const dir='design/b-playtest/',id='arcane-katana-mage';
// Source rectangle, horizontal pivot, floor and native pixel scale.
// The jump uses a virtual floor, keeping the pelvis close to its guard height.
const cells=[
 [18,14,390,420,245,406,.432],[451,14,855,420,688,407,.432],
 [901,14,1300,420,1120,408,.432],[1350,14,1720,420,1566,406,.432],
 [10,453,420,871,225,849,.432],[455,453,850,865,666,840,.432],
 [890,449,1300,855,1102,817,.432],[1335,453,1750,870,1555,843,.432],
 [0,0,440,441,230,437,.38],[443,0,884,441,673,437,.38],
 [888,0,1324,441,1117,437,.38],[1332,0,1774,441,1560,437,.38],
 [0,449,428,887,221,873,.38],[429,449,883,887,662,873,.38],
 [884,449,1320,887,1108,873,.38],[1332,449,1774,887,1550,873,.38]
];
const W=224,H=200,cols=4;
function sheet(red){
    const src=['steps','guard'].map(n=>read(dir+n+'.png'));
    const w=W*cols,h=H*4,b=Buffer.alloc(w*h*4);
    const frames=cells.map(([l,t,r,d,ax,ay,k],n)=>{
        const im=src[n>>3],x0=n%4*W,y0=(n>>2)*H;
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            let a=0,R=0,G=0,B=0;
            for(let j=0;j<3;j++)for(let i=0;i<3;i++){
                const u=Math.floor(ax+(x-112+(i+.5)/3)/k),v=Math.floor(ay+(y-180+(j+.5)/3)/k);
                if(u<l||u>=r||v<t||v>=d)continue;
                const o=4*(v*im.w+u),m=im.b[o+3];
                a+=m;R+=im.b[o]*m;G+=im.b[o+1]*m;B+=im.b[o+2]*m;
            }
            if(a<9*114)continue;
            R/=a;G/=a;B/=a;
            // The alter palette maps violet cloth and blade to crimson.
            if(red&&B>G+12&&B>R*1.05){
                const light=Math.max(0,G-95);
                R=Math.max(R,B*1.24);B=G*.74+light*.54;G=G*.37+light*.77;
            }
            const out=4*((y0+y)*w+x0+x);
            for(const [j,v] of [R,G,B].entries())b[out+j]=Math.min(255,Math.max(9,Math.round(v/6)*6));
            b[out+3]=255;
        }
        return {image:dir+(red?'alter':'violet')+'.png',crop:[x0,y0,W,H],anchor:[220,280],offset:[108,100],scaleX:1,scaleY:1};
    });
    const tails=Buffer.alloc(w*h*8*4);
    for(let n=0;n<16;n++)for(let phase=0;phase<8;phase++){
        const x=n%4*W,y=((n>>2)*4+(phase>>1))*H,tx=x+(phase%2)*w;
        // Reserve the opaque body before drawing the animated ends.
        for(let j=0;j<H;j++){
            const p=4*(((n>>2)*H+j)*w+x);
            b.copy(tails,4*((j+y)*w*2+tx),p,p+W*4);
        }
        secondary(tails,w*2,tx,y,n,phase/8,red);
        for(let j=0;j<H;j++)for(let i=0;i<W;i++){
            if(b[4*(((n>>2)*H+j)*w+x+i)+3])tails.writeUInt32BE(0,4*((j+y)*w*2+tx+i));
        }
    }
    const url=(pixels,width,height)=>'data:image/png;base64,'+png(pixels,width,height).toString('base64');
    return {frames,url:url(b,w,h),tails:url(tails,w*2,h*4)};
}

export function prepare(build){
    const {data,art}=build,shapes={};
    for(const key in data)if(key!==id&&key!==id+'/alter')delete data[key];
    useNativeArt(build);
    const used=new Set(),textures=new Map();
    for(const [key,pack] of Object.entries(data)){
        const {frames,url,tails}=sheet(key.endsWith('/alter'));
        art[frames[0].image]=url;
        const cloth=frames[0].image.replace('.png','-tails.png');
        art[cloth]=tails;
        const clips=pack.clips;
        function set(state,poses){
            const before=clips[state],next=poses.map(([i,ticks])=>({...frames[i],ticks}));
            const length=list=>list.reduce((s,f)=>s+f.ticks,0);
            assert.equal(length(next),length(before.frames),state);
            clips[state]={...before,frames:next};
        }
        set('idle',[[8,9],[9,6],[10,8],[9,6],[8,7],[11,6],[8,6]]);
        set('walk',[[0,3],[1,3],[2,3],[3,2],[0,3],[1,3],[2,3],[3,2]]);
        set('back-walk',[[0,3],[3,2],[2,3],[1,3],[0,3],[3,2],[2,3],[1,3]]);
        set('jump',[[4,2],[5,10],[6,10],[7,14]]);
        set('land',[[4,2],[0,1]]);
        // The palm uses the new extension during its existing contact window.
        // Other strikes retain their contact art and timing.
        for(const name of ['lp','mp','hp','special','palm-break','arcane-lance','violet-flurry','crescent-iai','crimson-cataclysm','palm-break:super']){
            const {s,a,r}=pack.info[name],seq=clips[name].frames;
            const replace=(i,n)=>Object.assign(seq[i],frames[n]);
            const palm=['lp','mp','special','arcane-lance','palm-break','palm-break:super'].includes(name);
            for(let i=0;i<Math.min(3,Math.ceil(s*.36));i++)replace(i,palm?12:15);
            if(name==='lp')for(let i=s;i<s+a;i++)replace(i,13);
            const end=s+a+r;
            for(let i=end-Math.min(5,r);i<end;i++)replace(i,i>=end-2?8:palm?14:12);
        }
        for(const [name,clip] of Object.entries(clips)){
            let age=0;
            clip.frames=clip.frames.flatMap(f=>{
                if(f.image!==frames[0].image){age+=f.ticks;return [f]}
                const [x,y]=f.crop;
                return Array.from({length:f.ticks},()=>{
                    const phase=Math.floor(age++*8/(name==='idle'?48:name.includes('walk')?11:24))%8;
                    const tail={image:cloth,anchor:f.anchor,offset:f.offset,crop:[x+phase%2*W*cols,y*4+(phase>>1)*H,W,H]};
                    return {...f,ticks:1,layers:[tail,...f.layers??[]]};
                });
            });
        }
        for(const clip of [...Object.values(clips),...Object.values(pack.shots),{frames:pack.end}]){
            for(const f of clip.frames){
                used.add(f.image);
                for(const layer of f.layers??[])used.add(layer.image);
            }
        }
        for(const clip of Object.values(clips))for(const f of clip.frames){
            const hash=shapeKey(f,{scale:[1,1],offset:[0,0]});
            if(shapes[hash])continue;
            if(!textures.has(f.image))textures.set(f.image,readTexture(art[f.image]));
            const im=textures.get(f.image),[u,v,w,h]=f.crop;
            const left=f.offset[0]-f.anchor[0],top=f.offset[1]-f.anchor[1];
            const shape=readShape((x,y)=>{
                const i=x-left,j=-y-top-1;
                return i>=0&&i<w&&j>=0&&j<h&&im.b[4*((v+j)*im.w+u+i)+3]>110;
            });
            assert(shape,f.image);shapes[hash]=packShape(shape);
        }
    }
    for(const name in art)if(!used.has(name))delete art[name];
    return shapes;
}
function readTexture(url){return read(Buffer.from(url.split(',')[1],'base64'))}
