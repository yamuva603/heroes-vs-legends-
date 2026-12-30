import assert from 'node:assert/strict';
import {read} from '../native-art/read.mjs';
import {png} from '../overload/pixels.mjs';
import {useNativeArt} from '../native-art/apply.mjs';
import {outlines} from '../roster-showcase/outlines.mjs';

const dir='design/guy-playtest/',W=224,H=208;
// Register each drawing to the existing grounded pivot. The three airborne
// drawings use a virtual floor measured from the belt, not the tucked toes.
const poses=[
    [224,418,.41],[668,416,.41],[1103,418,.41],[1542,418,.41],
    [211,854,.41],[656,829,.41],[1094,866,.41],[1550,861,.41],
    [219,412,.434],[656,412,.434],[1100,410,.434],[1558,411,.434],
    [216,852,.434],[649,854,.434],[1060,854,.434],[1547,855,.434]
];

export function sheet(){
    const sources=['guard','steps'].map(name=>read(dir+name+'.png'));
    const width=4*W,buf=Buffer.alloc(width*H*4*4);
    const frames=poses.map(([ax,ay,scale],n)=>{
        const source=sources[n>>3],col=n%4,row=(n>>2)%2;
        const left=col*444+10,top=row*444+(n===5?0:7);
        const right=(col+1)*444-9,bottom=(row+1)*444-9;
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
    return {frames,bytes:png(buf,width,H*4)};
}

export function prepare(build){
    const {data,art}=build;
    for(const key of Object.keys(data))if(key!=='guy')delete data[key];
    useNativeArt(build);
    const {frames,bytes}=sheet(),{clips,info}=data.guy;
    art[frames[0].image]='data:image/png;base64,'+bytes.toString('base64');
    function set(name,seq){
        const clip=clips[name];
        const next=seq.map(([n,ticks])=>({...frames[n],ticks}));
        const duration=list=>list.reduce((s,f)=>s+f.ticks,0);
        assert.equal(duration(next),duration(clip.frames),name);
        clips[name]={...clip,frames:next};
    }
    set('idle',[[0,16],[1,18],[0,12]]);
    set('walk',[[8,4],[9,3],[11,4],[10,3]]);
    set('back-walk',[[10,3],[11,4],[9,3],[8,4]]);
    set('jump',[[4,13],[5,11],[6,16]]);
    set('land',[[7,2],[2,2]]);
    set('crouch',[[2,8]]);
    set('block-low',[[3,9]]);
    // Keep active ticks, sword reach, bolt release and effect layers intact.
    for(const name of ['hp','advancing-cut','retreating-cut','twin-cut','twin-cut:super','veil-cut']){
        const {s,a,r}=info[name],seq=clips[name].frames;
        const place=(tick,i)=>{seq[tick]={...seq[tick],...frames[i]}};
        for(let i=0;i<s;i++)place(i,i<s*.45?12:13);
        for(let i=0;i<r;i++)place(s+a+i,i<r*.4?14:i<r*.78?15:0);
    }
    return outlines(build);
}
