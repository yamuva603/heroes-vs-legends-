// Cut-out animation built from the one hand-drawn Ronin-7 stance
// (source/ronin-7-stance-pixel-v1.webp). The drawing is split into parts —
// both arms (upper arm, forearm with fist), both sabers and the lead leg — and
// each part is rotated about its joint. Pixels a part covered in the drawing
// are filled from the surrounding art so nothing shows through when it moves.
// Everything is posed at full resolution and scaled down once, so every frame
// keeps the same pixel density as the idle frame.

export const SOURCE='source/ronin-7-stance-pixel-v1.webp';
// Wider and taller than the old placeholder canvas so long blades and falls fit.
export const FRAME={width:440,height:340,anchor:[220,280]};
// Ground point between the boots in the drawing and its scale to game size.
export const GROUND=[574,1265];
export const SCALE=161/(1265-58);

const BAND=(a,b,w)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*w,ny=dx/l*w;return [[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]];};

// Joints in drawing pixels. Angles are screen angles: 0 = right, 90 = down.
export const JOINTS={
    rearShoulder:[375,310],rearElbow:[248,262],rearFist:[355,125],rearTip:[1065,20],
    leadShoulder:[745,395],leadElbow:[850,530],leadFist:[962,733],leadTip:[640,1272],
    hip:[720,700],frontBoot:[1030,1250],
};
const ang=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
const J=JOINTS;

// Parts in claim order: a pixel belongs to the first part whose shape holds it.
// Saber parts only claim blade and hilt colours, so cloth under a blade stays put.
export const PARTS=[
    {id:'rF',parent:'rU',pivot:J.rearElbow,end:J.rearFist,
        poly:[[298,70],[430,70],[432,176],[356,214],[296,244],[270,290],[214,272],[212,212],[250,168],[298,164]]},
    {id:'lF',parent:'lU',pivot:J.leadElbow,end:J.leadFist,
        poly:[[822,484],[890,494],[950,600],[1004,630],[1026,700],[1024,778],[966,790],[918,766],[892,708],[860,646],[808,570]]},
    {id:'rU',parent:null,pivot:J.rearShoulder,end:J.rearElbow,
        poly:[[212,272],[270,290],[296,244],[345,212],[362,250],[372,300],[360,345],[330,352],[252,334],[206,298]]},
    {id:'lU',parent:null,pivot:J.leadShoulder,end:J.leadElbow,
        poly:[[700,344],[800,336],[852,412],[896,498],[836,486],[824,570],[786,544],[748,474],[704,436]]},
    {id:'rS',parent:'rF',pivot:J.rearFist,end:J.rearTip,saber:true,bladeFrom:112,
        poly:BAND([236,141],[1074,15],52)},
    {id:'lS',parent:'lF',pivot:J.leadFist,end:J.leadTip,saber:true,bladeFrom:84,
        poly:BAND([1062,645],[630,1288],56)},
    {id:'leg',parent:null,pivot:J.hip,end:J.frontBoot,fillHoles:true,
        poly:[[650,640],[775,628],[922,758],[1022,894],[1030,1032],[1190,1205],[1200,1289],[890,1289],[892,1152],[860,1066],[752,982],[682,884],[636,760]]},
];
for(const p of PARTS){p.rest=ang(p.pivot,p.end);p.ux=Math.cos(p.rest*Math.PI/180);p.uy=Math.sin(p.rest*Math.PI/180);}

function inside(poly,x,y){
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [xi,yi]=poly[i],[xj,yj]=poly[j];
        if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
    }
    return hit;
}
const bbox=poly=>poly.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);
// Blade glow (including the red it casts on cloth under it) and white-hot core.
const saberColour=(r,g,b)=>(r>g+25&&r>b+25)||(r>200&&g>170&&b>170);

// Fill covered pixels from their neighbours, but only where art surrounds the
// hole on at least three sides — an arm against open background leaves air.
function fillHoles(data,W,H,isHole,isArt,reach=150){
    const todo=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        if(!isHole(x,y))continue;
        let sides=0;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
            for(let k=1;k<=reach;k++){
                const nx=x+dx*k,ny=y+dy*k;if(nx<0||ny<0||nx>=W||ny>=H)break;
                if(isHole(nx,ny))continue;
                if(isArt(nx,ny))sides++;break;
            }
        }
        if(sides>=3)todo.push(y*W+x);
    }
    const pending=new Set(todo);
    while(pending.size){
        const done=[];
        for(const i of pending){
            const x=i%W,y=(i-x)/W;let r=0,g=0,b=0,n=0;
            for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
                if(!dx&&!dy)continue;const j=(y+dy)*W+x+dx;
                if(pending.has(j)||data[j*4+3]<128)continue;
                r+=data[j*4];g+=data[j*4+1];b+=data[j*4+2];n++;
            }
            if(n>=2)done.push([i,r/n,g/n,b/n]);
        }
        if(!done.length)break;
        for(const [i,r,g,b] of done){data[i*4]=r;data[i*4+1]=g;data[i*4+2]=b;data[i*4+3]=255;pending.delete(i);}
    }
}

// Split the drawing once; returns a canvas per part plus a hilt-only version
// of each saber (blade switched off).
export function buildParts(img){
    const W=img.width,H=img.height;
    const src=document.createElement('canvas');src.width=W;src.height=H;
    const sx=src.getContext('2d',{willReadFrequently:true});sx.drawImage(img,0,0);
    const px=sx.getImageData(0,0,W,H).data;
    const owner=new Int8Array(W*H).fill(-1);
    const boxes=PARTS.map(p=>bbox(p.poly));
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;if(px[i*4+3]<128)continue;
        owner[i]=PARTS.length;
        for(let k=0;k<PARTS.length;k++){
            const p=PARTS[k],b=boxes[k];
            if(x<b[0]||x>b[2]||y<b[1]||y>b[3]||!inside(p.poly,x,y))continue;
            // Near the hilt a saber takes everything; along the blade only blade colours.
            if(p.saber&&(x-p.pivot[0])*p.ux+(y-p.pivot[1])*p.uy>p.bladeFrom&&!saberColour(px[i*4],px[i*4+1],px[i*4+2]))continue;
            owner[i]=k;break;
        }
    }
    const layer=id=>{
        const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});
        const im=x.createImageData(W,H);
        for(let i=0;i<W*H;i++)if(owner[i]===id){im.data.set(px.subarray(i*4,i*4+4),i*4);im.data[i*4+3]=255;}
        return {c,x,im};
    };
    const parts={};
    const base=layer(PARTS.length);
    fillHoles(base.im.data,W,H,(x,y)=>{const o=owner[y*W+x];return o>=0&&o<PARTS.length;},(x,y)=>owner[y*W+x]===PARTS.length);
    base.x.putImageData(base.im,0,0);parts.base=base.c;
    PARTS.forEach((p,k)=>{
        const L=layer(k);
        if(p.fillHoles){
            const b=boxes[k];
            const inPoly=(x,y)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&inside(p.poly,x,y);
            fillHoles(L.im.data,W,H,(x,y)=>{const o=owner[y*W+x];return o>=0&&o!==k&&PARTS[o]?.saber&&inPoly(x,y);},(x,y)=>owner[y*W+x]===k);
        }
        L.x.putImageData(L.im,0,0);parts[p.id]=L.c;
        if(p.saber){
            // Hilt only: drop everything past the emitter along the saber's axis.
            const h=layer(k),[fx,fy]=p.pivot,r=p.rest*Math.PI/180,ux=Math.cos(r),uy=Math.sin(r);
            for(let i=0;i<W*H;i++){if(owner[i]!==k)continue;const x=i%W,y=(i-x)/W;if((x-fx)*ux+(y-fy)*uy>p.bladeFrom)h.im.data[i*4+3]=0;}
            h.x.putImageData(h.im,0,0);parts[p.id+'Hilt']=h.c;
        }
    });
    return parts;
}

// Pose angles are absolute screen angles in the body frame; a joint left out
// keeps its rest angle relative to its parent.
export function renderCutout(parts,pose={}){
    // Resolve every part's matrix in parent order.
    const mats={},deltas={};
    const order=['rU','rF','rS','lU','lF','lS','leg'];
    const byId=Object.fromEntries(PARTS.map(p=>[p.id,p]));
    for(const id of order){
        const p=byId[id],parent=p.parent?mats[p.parent]:new DOMMatrix();
        const d=pose[id]!==undefined?pose[id]-p.rest:(p.parent?deltas[p.parent]:0);
        deltas[id]=d;
        const pv=parent.transformPoint(new DOMPoint(p.pivot[0],p.pivot[1]));
        mats[id]=new DOMMatrix().translate(pv.x,pv.y).rotate(d).translate(-p.pivot[0],-p.pivot[1]);
    }
    // Whole-figure move: offset, lean and squash about the ground point.
    const [gx,gy]=GROUND;
    const root=new DOMMatrix().translate(gx+(pose.x??0),gy+(pose.y??0)).rotate(pose.rot??0).scale(pose.sx??1,pose.sy??1).translate(-gx,-gy);
    // Compose at half resolution, then halve and scale once more like the idle frame.
    const half=.5,W=Math.round(FRAME.width/SCALE*half),H=Math.round(FRAME.height/SCALE*half);
    const big=document.createElement('canvas');big.width=W;big.height=H;const bx=big.getContext('2d');bx.imageSmoothingQuality='high';
    const place=new DOMMatrix().scale(half).translate(FRAME.anchor[0]/SCALE-gx,FRAME.anchor[1]/SCALE-gy).multiply(root);
    const draw=(img,m)=>{bx.setTransform(place.multiply(m));bx.drawImage(img,0,0);};
    const lit=pose.lit!==false;
    const rearArm=()=>{draw(parts.rU,mats.rU);draw(parts.rF,mats.rF);if(pose.rearSaber!==false)draw(lit?parts.rS:parts.rSHilt,mats.rS);};
    if(pose.rearBehind)rearArm();
    draw(parts.base,new DOMMatrix());
    draw(parts.leg,mats.leg);
    if(!pose.rearBehind)rearArm();
    draw(parts.lU,mats.lU);draw(parts.lF,mats.lF);draw(lit?parts.lS:parts.lSHilt,mats.lS);
    bx.setTransform(1,0,0,1,0,0);
    const mid=document.createElement('canvas');mid.width=Math.round(W/2);mid.height=Math.round(H/2);
    const mx=mid.getContext('2d');mx.imageSmoothingQuality='high';mx.drawImage(big,0,0,mid.width,mid.height);
    const out=document.createElement('canvas');out.width=FRAME.width;out.height=FRAME.height;
    const o=out.getContext('2d',{willReadFrequently:true});o.imageSmoothingQuality='high';o.drawImage(mid,0,0,FRAME.width,FRAME.height);
    // Hard alpha so the sprite stays crisp with smoothing off, like the cast.
    const id=o.getImageData(0,0,FRAME.width,FRAME.height),p=id.data;
    for(let i=0;i<p.length;i+=4){const a=p[i+3];if(a<110)p[i+3]=0;else{if(a<255)for(let q=0;q<3;q++)p[i+q]=Math.min(255,p[i+q]*255/a);p[i+3]=255;}}
    o.putImageData(id,0,0);
    return out;
}
