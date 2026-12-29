// Extra drawings registered to the approved body art. Coordinates are
// measured in local pixels from the fighter's foot anchor, before zoom.
import {mirrorPixel} from './mirror-palette.mjs';

const mounts={
    guy:{
        'detail-ready':[0,-94],'detail-idle-b':[0,-90],'detail-veil-load':[3,-77],
        'detail-veil-step':[4,-62],'detail-veil-settle':[8,-78]},
    'pulseforge-reactor':{ready:[-6,-85],'idle-b':[-10,-80],'beam-load':[-10,-78],
        'beam-fire':[-7,-77],'beam-settle':[-11,-81]},
    'vera-strike':{'guard-flight':[-11,-132],dash:[17,-110],rush:[0,-94]},
    astrid:{ready:[-6,-166],inhale:[-6,-170],exhale:[-6,-163],
        low:[16,-124],rise:[8,-141],ascend:[-2,-151],hover:[-7,-176]},
    'synth-dual-saber':{'idle-1':[-10,-108],'idle-2':[-10,-113],'idle-3':[-10,-104],
        'twin-fang-rush-startup':[10,-85],'twin-fang-rush-contact':[9,-96],'twin-fang-rush-recovery':[10,-92]},
    'arcane-katana-mage':{guard:[5,-89],breath:[5,-92],coil:[12,-65],charge:[6,-92],finish:[12,-85]},
    overload:{ready:[5,-81],breathe:[4,-84],sink:[6,-73],'ability-redline-0':[5,-84],
        'ability-redline-1':[15,-82],'ability-redline-2':[15,-81],'ability-redline-3':[18,-76]},
    'lion-blade':{guard:[-12,-130],breath:[-11,-128],brace:[20,-107],lift:[-14,-127],
        'wind-up':[-3,-109],downswing:[36,-91],impact:[38,-96],crush:[0,-108],recovery:[-7,-123]}
};
// length, width, resting drop, cloth colours dark to light, power colours
const costumes={
    guy:[58,7,33,'300f1d 801221 bf1823 f34b34','464057 a3a2b5 f5e1c9'],
    'pulseforge-reactor':[62,10,35,'0f102c 142663 2747b1 5079ea','2354d5 28e9ff f1ffff'],
    'vera-strike':[37,4,48,'110e1a 251628 5c2058 a9539f','7933b6 ed8eff ffffff'],
    astrid:[56,5,61,'542d24 995736 e2a055 fff0ba','96abeb f5da89 fffffa'],
    'synth-dual-saber':[76,11,52,'120f1a 370f1a 921526 f2353e','dc092b ff5f4a ffead8'],
    'arcane-katana-mage':[82,9,17,'241031 4a1763 762889 ac55b3','7529ba d78aff fdf1ff'],
    overload:[76,9,16,'260f20 601220 b6192d ed4250','d11c36 ff6a25 fff7b3'],
    'lion-blade':[92,16,75,'270e1e 4a101d 791425 b42b36','be6526 ffc232 fffbd2']
};
const palettes=new Map();
function palette(s,alt){
    if(!alt)return s.split(' ').map(hex=>'#'+hex);
    if(!palettes.has(s))palettes.set(s,s.split(' ').map(hex=>{
        const n=parseInt(hex,16);
        return 'rgb('+mirrorPixel(n>>16,n>>8&255,n&255).join(',')+')';
    }));
    return palettes.get(s);
}

// Rasterise each taper as contiguous stepped columns. No alpha gradients or
// transformed pieces of a body. A separate wave travels from knot to hem.
function streamer(ctx,x,y,len,drop,w,phase,p,power){
    for(let i=0;i<len;i+=2){
        const t=i/len;
        const center=y+t*drop+Math.sin(t*7-phase)*(5+power*6)*t+
            Math.sin(t*3.1-phase*.5)*9*t;
        const top=Math.round(center-w*(1-t*t)*.48);
        const h=Math.max(2,Math.round(w*(1-t*t)*(1+.22*Math.cos(phase-t*7))));
        ctx.fillStyle=p[0];ctx.fillRect(x-i,top-1,3,h+3);
        ctx.fillStyle=p[1];ctx.fillRect(x-i,top,3,h);
        ctx.fillStyle=Math.cos(phase-t*7)>.32?p[3]:p[2];
        ctx.fillRect(x-i,top,3,Math.ceil(.46*h));
    }
}

// A pair of streamers is hundreds of small rectangles. Each shape is painted
// once, at one pixel per stage pixel, and reused while it is on screen.
const PAD=70,STEPS=29,kept=new Map();
function streamers(ctx,x,y,pair,key){
    const reach=Math.ceil(Math.max(...pair.map(([,,length])=>length)))+8,tall=PAD*2+100;
    if(typeof document==='undefined'||!ctx.drawImage){for(const one of pair)streamer(ctx,x+one[0],y+one[1],...one.slice(2));return;}
    let art=kept.get(key);
    if(!art){
        art=Object.assign(document.createElement('canvas'),{width:reach+6,height:tall});
        const c=art.getContext('2d');
        for(const one of pair)streamer(c,reach+one[0],PAD+one[1],...one.slice(2));
        if(kept.size>=400)kept.delete(kept.keys().next().value);
        kept.set(key,art);
    }
    ctx.drawImage(art,x-reach,y-PAD);
}

// Per-exposure silhouettes. The peak starts on the actual contact pose.
const impulse={
    'smoke-veil':[.1,.36,1,.97,.86,.70,.55,.35,.15,0],
    'pulse-beam':[.1,.29,.52,1,.97,.94,.72,.41,.16,0],
    'violet-rush':[.16,.45,.68,1,.95,.86,.71,.53,.23,0],
    ascension:[.22,.38,.53,.71,1,.85,.57,.3],
    'twin-fang-rush':[.1,.27,.53,1,.97,.88,.68,.48,.24,0],
    'alter-awakening':[.07,.24,.42,.67,.8,1,.94,.81,.42,0],
    redline:[.08,.23,.48,1,.94,.84,.96,.87,.67,.46,.22,0],
    'kings-fall':[.08,.17,.28,.42,.8,1,.98,.79,.63,.46,.2,0]
};
export function drawAccent(ctx,spec,state,age,frame,alternate=false){
    const id=spec.id,config=costumes[id];
    if(!config||!frame.image||spec.visualModel)return;
    const key=frame.pose??frame.image.split('/').pop().replace(/\.png$/,'');
    const root=mounts[id][key];
    if(!root)return;
    const [x,y]=root,[length,width,drop,cloth,glow]=config;
    const i=frame.exposure,power=impulse[state]?.[i]??0;
    // The resting sway loops, so its shapes come round again.
    const phase=i===undefined?Math.floor(age/4)%STEPS*4*Math.PI/STEPS:i*.87;
    const colors=palette(cloth,alternate);
    const wake=id==='vera-strike'?power*1.1:power;
    streamers(ctx,x,y,[[0,0,length*(1+.44*wake),drop*(1-wake)-wake*12,width,phase,colors,power],
        [0,3,length*(.82+.39*wake),drop*(1-wake)-wake*17+5,Math.max(2,width*.55),phase+2.3,colors,power]],
        [id,alternate,wake,phase,cloth].join());
    if(power<=0)return;
    const [rim,ink,shine]=palette(glow,alternate);
    // Place all energy behind the silhouette so hands and weapon contacts
    // stay visible. Coordinates stay within the move's visual footprint.
    const shard=(cx,cy,dx,dy,r)=>{
        const length=Math.hypot(dx,dy);
        if(length<7)return;
        const nx=-dy/length,ny=dx/length;
        // Three nested, faceted slivers with the highlight on the leading edge.
        // Extend each adjacent scanline by one pixel to hide fractional zoom seams.
        const facet=(tone,from,to,radius,offset)=>{
            const steps=Math.ceil(length*(to-from));
            ctx.fillStyle=tone;
            for(let j=0;j<steps;j++){
                const u=j/steps,t=from+(to-from)*u;
                const w=radius*Math.min(4*u,1.28*(1-u)),d=offset*(1-u);
                const px=cx+dx*t+nx*d,py=cy+dy*t+ny*d;
                const rx=Math.abs(nx*w),ry=Math.abs(ny*w);
                ctx.fillRect(Math.round(px-rx),Math.round(py-ry),Math.round(2*rx)+2,Math.round(2*ry)+2);
            }
        };
        facet(rim,0,1,.70*r,0);
        facet(ink,.06,.86,.45*r,-.07*r);
        facet(shine,.15,.70,.13*r,-.19*r);
    };
    switch(state){
    case 'smoke-veil':
        for(let n=0;n<8;n++){
            const angle=n*2.4+i*.47,r=power*(7+n*2);
            if(r<4)continue;
            const u=Math.round(-25-n*6+Math.cos(angle)*13),v=Math.round(-10-n*9-i*3+Math.sin(angle)*10);
            for(let k=-Math.floor(r);k<=r;k+=2){
                const span=Math.round(Math.sqrt(r*r-k*k));
                ctx.fillStyle=k<-r*.67?shine:k<0?ink:rim;
                ctx.fillRect(u-span,v+k,span*2,3);
            }
        }
        break;
    case 'pulse-beam':
        for(let n=0;n<6;n++){
            const angle=n*Math.PI/3+i*.3;
            const dx=Math.cos(angle),dy=Math.sin(angle);
            shard(9+dx*54,-105+dy*54,dx*40*power,dy*40*power,8*power);
        }
        break;
    case 'violet-rush':
        for(let n=0;n<4;n++)shard(x-6,y+17*n,-(70+n*9)*power,(-12+n*6)*power,8*power);
        break;
    case 'ascension':
        for(let n=0;n<8;n++){
            const d=n%2?1:-1,h=(i*19+n*36)%190;
            shard(d*(38+n*7),-h,d*11*power,-25*power,6*power);
        }
        break;
    case 'twin-fang-rush':
        for(const d of [-1,1]){
            shard(37,-93+d*27,-112*power,-61*d*power,10*power);
            shard(-24,-85+d*19,-76*power,-52*d*power,5*power);
        }
        break;
    case 'alter-awakening':
        for(let n=0;n<8;n++){
            const a=i*.41+n*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
            shard(u*80*power,-91+v*80*power,-v*34*power,u*34*power,7*power);
        }
        break;
    case 'redline':
        for(let n=0;n<6;n++)shard(-66+n*19,-8-((i+n)%3)*12,(-23+n*5)*power,
            -(n%2?100:74)*power,11*power);
        break;
    case 'kings-fall':
        for(let n=0;n<7;n++){
            const d=n%2?1:-1;
            shard(24+d*n*10,-6,d*(18+n*6)*power,-(45+n*8)*power,8*power);
        }
        break;
    }
}
