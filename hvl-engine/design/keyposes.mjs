// Hand-drawn key poses for B and Ronin-7, cut from the pose sheets in each
// fighter's source/ folder into 440x340 game frames anchored at (220,280).
//
// Each pose names a crop of its sheet and the ground point under the
// fighter's centre. Baked-in effects the engine already draws itself (the
// Arcane Lance beam, Crescent Iai afterimages, dash dust) are erased:
// `erase` clears rectangles, `pale` clears light, washed-out pixels inside a
// rectangle (ghosts and dust) and keeps the darker, saturated body.

export const FRAME={width:440,height:340,anchor:[220,280]};

export const SHEETS={
    // B's model sheet (crossed sword tubes, flat dark background): his crouch
    // and knockdown, plus the front stance tilted back for the standing hit
    // and the crouch tilted back for the low hit. `rot` tilts a pose about its
    // feet (degrees); `drop` lowers a tilted pose (frame pixels) to the ground
    // line; `shadow` clears the drawn ground shadow under a pose.
    'arcane-katana-mage':{
        folder:'b',source:'design/b/source/b-model-sheet-v3.png',scale:.396,alter:true,background:[28,26,33],
        poses:[
            {name:'crouch-drawn',replaces:'crouch',crop:[140,470,530,845],foot:[330,832]},
            {name:'hit-drawn',replaces:'hit',crop:[340,0,580,440],foot:[440,426],rot:-8},
            {name:'low-hit-drawn',replaces:'low-hit',crop:[140,470,530,845],foot:[330,832],rot:-7},
            {name:'down-drawn',replaces:'down',crop:[660,525,1195,850],foot:[930,838],shadow:[[660,800,1195,850]]},
        ],
    },
    // B's second sheet: the airborne hit and the fall, the only poses the model
    // sheet does not show.
    'arcane-katana-mage-reactions':{
        folder:'b',source:'design/b/source/b-keyposes-v2.webp',scale:.319,alter:true,
        poses:[
            {name:'air-hit-drawn',replaces:'air-hit',crop:[150,560,570,1060],foot:[330,1045]},
            {name:'fall-drawn',replaces:'fall',crop:[150,560,570,1060],foot:[330,1045],rot:-24,drop:28},
        ],
    },
    'synth-dual-saber':{
        folder:'synth-dual-saber',source:'design/synth-dual-saber/source/ronin-7-keyposes-v1.webp',scale:.47,
        poses:[
            {name:'cross-load-drawn',replaces:'cross-load',crop:[20,70,440,490],foot:[230,468]},
            {name:'cross-drawn',replaces:'cross',crop:[470,100,1010,490],foot:[700,466]},
            {name:'storm-b-drawn',replaces:'storm-b',crop:[1000,70,1536,490],foot:[1250,466]},
            {name:'thrust-drawn',replaces:'thrust',crop:[0,600,570,940],foot:[250,924]},
            {name:'rising-fang-drawn',replaces:'rising-fang',crop:[530,495,940,940],foot:[730,924]},
            {name:'rush-drawn',replaces:'rush',crop:[880,590,1536,940],foot:[1290,924],
                pale:[[880,820,1110,940]]},
        ],
    },
};

const inside=([x0,y0,x1,y1],x,y)=>x>=x0&&x<x1&&y>=y0&&y<y1;

// Light, low-saturation pixels: afterimage ghosts and dust, not the body.
function isPale(r,g,b){
    const max=Math.max(r,g,b),min=Math.min(r,g,b);
    return (max+min)/2>150&&(max-min)<130;
}

export function cutPose(sheet,pose,scale,doc=document,background=null){
    const [x0,y0,x1,y1]=pose.crop,w=x1-x0,h=y1-y0;
    const crop=doc.createElement('canvas');crop.width=w;crop.height=h;
    const cx=crop.getContext('2d',{willReadFrequently:true});
    cx.drawImage(sheet,x0,y0,w,h,0,0,w,h);
    if(background)clearBackground(crop,background,8,(pose.shadow??[]).map(([a,b,c,e])=>[a-x0,b-y0,c-x0,e-y0]));
    const image=cx.getImageData(0,0,w,h),d=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const sx=x+x0,sy=y+y0,i=(y*w+x)*4;
        if(pose.erase?.some(rect=>inside(rect,sx,sy)))d[i+3]=0;
        else if(pose.pale?.some(rect=>inside(rect,sx,sy))&&isPale(d[i],d[i+1],d[i+2]))d[i+3]=0;
    }
    cx.putImageData(image,0,0);
    const frame=doc.createElement('canvas');frame.width=FRAME.width;frame.height=FRAME.height;
    const fx=frame.getContext('2d',{willReadFrequently:true});
    fx.imageSmoothingEnabled=true;fx.imageSmoothingQuality='high';
    const [ax,ay]=FRAME.anchor,[gx,gy]=pose.foot;
    if(pose.rot){
        // Tilted about the ground point under the fighter.
        fx.translate(ax,ay+(pose.drop??0));fx.rotate(pose.rot*Math.PI/180);
        fx.drawImage(crop,Math.round(-(gx-x0)*scale),Math.round(-(gy-y0)*scale),Math.round(w*scale),Math.round(h*scale));
        fx.setTransform(1,0,0,1,0,0);
    }else fx.drawImage(crop,Math.round(ax-(gx-x0)*scale),Math.round(ay-(gy-y0)*scale),Math.round(w*scale),Math.round(h*scale));
    // Pixel-art edges: drop faint fringe, make the solid body fully opaque,
    // keep the soft middle for energy glows.
    const out=fx.getImageData(0,0,FRAME.width,FRAME.height),o=out.data;
    for(let i=3;i<o.length;i+=4)o[i]=o[i]<56?0:o[i]>200?255:o[i];
    keepMainShape(o,FRAME.width,FRAME.height);
    fx.putImageData(out,0,0);
    return frame;
}

// Keeps only the fighter: the largest shape, counting pixels up to GAP apart as
// touching so saber glows and trails stay attached. Clears fragments of
// neighbouring poses and stray effect specks.
const GAP=3;
function keepMainShape(o,w,h){
    const label=new Int32Array(w*h).fill(-1),sizes=[];
    for(let start=0;start<w*h;start++){
        if(label[start]>=0||!o[start*4+3])continue;
        const id=sizes.length,stack=[start];label[start]=id;let size=0;
        while(stack.length){
            const p=stack.pop(),px=p%w,py=(p-px)/w;size++;
            for(let dy=-GAP;dy<=GAP;dy++)for(let dx=-GAP;dx<=GAP;dx++){
                const x=px+dx,y=py+dy;if(x<0||y<0||x>=w||y>=h)continue;
                const q=y*w+x;if(label[q]<0&&o[q*4+3]){label[q]=id;stack.push(q);}
            }
        }
        sizes.push(size);
    }
    const main=sizes.indexOf(Math.max(...sizes));
    for(let p=0;p<w*h;p++)if(label[p]!==main)o[p*4+3]=0;
}

// Sheets drawn on a flat background colour: clear every pixel of that colour
// (within `tolerance` per channel) reachable from the canvas edge, so dark
// outlines inside the figure stay. `shadow` rectangles also clear the
// near-black, colourless ground shadow drawn under a pose.
export function clearBackground(canvas,[r,g,b],tolerance=8,shadow=[]){
    const W=canvas.width,H=canvas.height,x=canvas.getContext('2d',{willReadFrequently:true});
    const image=x.getImageData(0,0,W,H),d=image.data,seen=new Uint8Array(W*H),stack=[];
    const flat=p=>Math.abs(d[p*4]-r)<=tolerance&&Math.abs(d[p*4+1]-g)<=tolerance&&Math.abs(d[p*4+2]-b)<=tolerance;
    for(let i=0;i<W;i++)stack.push(i,(H-1)*W+i);
    for(let i=0;i<H;i++)stack.push(i*W,i*W+W-1);
    while(stack.length){
        const p=stack.pop();if(seen[p]||!flat(p))continue;seen[p]=1;d[p*4+3]=0;
        const px=p%W;if(px>0)stack.push(p-1);if(px<W-1)stack.push(p+1);if(p>=W)stack.push(p-W);if(p<W*(H-1))stack.push(p+W);
    }
    for(const [x0,y0,x1,y1] of shadow)for(let y=Math.max(0,y0);y<Math.min(H,y1);y++)for(let px=Math.max(0,x0);px<Math.min(W,x1);px++){
        const i=(y*W+px)*4,max=Math.max(d[i],d[i+1],d[i+2]),min=Math.min(d[i],d[i+1],d[i+2]);
        if(max<40&&max-min<14)d[i+3]=0;
    }
    x.putImageData(image,0,0);
    return canvas;
}
