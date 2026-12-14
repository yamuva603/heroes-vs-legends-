// Cut-out animation for B (working ID arcane-katana-mage), built from the
// standing pose on his second drawn sheet (source/b-keyposes-v2.webp, the same
// sheet as his crouch, hit and fall poses), so every rigged frame matches them.
// loadStance() lifts that pose into the drawing space below. The drawing is split into both arms (upper arm, forearm with
// hand), the front leg with its robe panel, and the sheathed katana hilt; each
// part rotates about its joint. Pixels a part covered are filled from the
// surrounding art so nothing shows through when it moves.
//
// The drawing only shows the hilt, so when a pose draws the sword the hilt
// moves to his lead hand and a plain steel blade is drawn out of the guard.
// Magic is never baked into these frames; the engine draws it as effects.
//
// The alter ego uses the same frames recoloured (recolourAlter), so both forms
// keep one silhouette and the same ground anchor.

export const SOURCE='source/b-keyposes-v2.webp';
// The standing figure's crop on the sheet and where it lands in drawing
// pixels: rear ankle (245,532) on the sheet goes to (425,1236), scaled so his
// height matches the first stance (1225 drawing pixels).
const STANCE_CROP=[190,0,300,545],STANCE_SCALE=1225/517;
export async function loadStance(base=''){
    const sheet=new Image();sheet.src=base+SOURCE;await sheet.decode();
    const c=document.createElement('canvas');c.width=1254;c.height=1254;
    const x=c.getContext('2d');x.imageSmoothingQuality='high';
    const [sx,sy,w,h]=STANCE_CROP,k=STANCE_SCALE;
    x.drawImage(sheet,sx,sy,w,h,(sx-245)*k+425,(sy-532)*k+1236,w*k,h*k);
    return c;
}
export const FRAME={width:440,height:340,anchor:[220,280]};
// Ground point between the boots in the drawing and its scale to game size.
export const GROUND=[570,1236];
export const SCALE=165/(1236-11);

// Joints in drawing pixels. Angles are screen angles: 0 = right, 90 = down.
export const JOINTS={
    rearShoulder:[455,320],rearElbow:[430,454],rearHand:[638,398],
    leadShoulder:[698,310],leadElbow:[805,444],leadHand:[902,306],leadGrip:[883,366],
    hip:[690,620],frontBoot:[735,1189],
    pommel:[374,176],guard:[453,269],
};
const ang=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
const J=JOINTS;
const BAND=(a,b,w)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*w,ny=dx/l*w;return [[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]];};

// Parts in claim order: a pixel belongs to the first part whose shape holds it.
export const PARTS=[
    {id:'hilt',parent:null,pivot:J.pommel,end:J.guard,poly:BAND([364,164],[462,281],26)},
    {id:'rF',parent:'rU',pivot:J.rearElbow,end:J.rearHand,
        poly:[[455,420],[560,395],[610,370],[660,360],[690,390],[680,440],[640,460],[560,470],[480,485],[440,470]]},
    {id:'lF',parent:'lU',pivot:J.leadElbow,end:J.leadHand,
        poly:[[781,389],[856,352],[865,269],[879,231],[906,212],[939,236],[948,306],[934,370],[893,392],[837,447],[805,466],[772,435]]},
    {id:'rU',parent:null,pivot:J.rearShoulder,end:J.rearElbow,
        poly:[[400,290],[460,270],[515,290],[520,360],[505,420],[480,470],[430,490],[388,460],[382,380]]},
    {id:'lU',parent:null,pivot:J.leadShoulder,end:J.leadElbow,
        poly:[[680,287],[717,292],[763,333],[814,398],[809,454],[781,463],[735,435],[698,389],[675,343]]},
    {id:'leg',parent:null,pivot:J.hip,end:J.frontBoot,fillHoles:true,
        poly:[[600,600],[760,600],[818,860],[848,960],[800,1013],[781,1105],[862,1180],[862,1245],[636,1245],[640,1150],[650,1080],[596,1040],[590,980]]},
];
for(const p of PARTS){p.rest=ang(p.pivot,p.end);}

function inside(poly,x,y){
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [xi,yi]=poly[i],[xj,yj]=poly[j];
        if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
    }
    return hit;
}
const bbox=poly=>poly.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);

// Fill covered pixels from their neighbours where art surrounds the hole on at
// least three sides — an arm against open background leaves air.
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

// Split the drawing once; returns a canvas per part plus the filled body.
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
            const b=boxes[k];
            if(x<b[0]||x>b[2]||y<b[1]||y>b[3]||!inside(PARTS[k].poly,x,y))continue;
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
    PARTS.forEach((p,k)=>{const L=layer(k);L.x.putImageData(L.im,0,0);parts[p.id]=L.c;});
    return parts;
}

// Plain katana blade from the guard outward, in drawing pixels along +x.
function drawBlade(x,length=560){
    x.save();
    x.fillStyle='#120e1c';x.beginPath();x.moveTo(0,-17);x.lineTo(length-48,-18);x.quadraticCurveTo(length,-14,length+8,3);x.lineTo(length-44,17);x.lineTo(0,17);x.closePath();x.fill();
    x.fillStyle='#bbc4d3';x.beginPath();x.moveTo(5,-10);x.lineTo(length-50,-11);x.quadraticCurveTo(length-8,-9,length-6,2);x.lineTo(length-48,10);x.lineTo(5,10);x.closePath();x.fill();
    x.fillStyle='#eef2f8';x.fillRect(8,-10,length-66,5);
    x.fillStyle='#7d8598';x.fillRect(8,4,length-70,5);
    x.restore();
}

// Pose angles are absolute screen angles in the body frame; a joint left out
// keeps its rest angle relative to its parent. pose.sword (degrees) draws the
// katana in the lead hand pointing that way; without it the katana stays
// sheathed at the hip.
export function renderCutout(parts,pose={}){
    const mats={},deltas={};
    const byId=Object.fromEntries(PARTS.map(p=>[p.id,p]));
    for(const id of ['rU','rF','lU','lF','leg']){
        const p=byId[id],parent=p.parent?mats[p.parent]:new DOMMatrix();
        const d=pose[id]!==undefined?pose[id]-p.rest:(p.parent?deltas[p.parent]:0);
        deltas[id]=d;
        const pv=parent.transformPoint(new DOMPoint(p.pivot[0],p.pivot[1]));
        mats[id]=new DOMMatrix().translate(pv.x,pv.y).rotate(d).translate(-p.pivot[0],-p.pivot[1]);
    }
    const [gx,gy]=GROUND;
    const root=new DOMMatrix().translate(gx+(pose.x??0),gy+(pose.y??0)).rotate(pose.rot??0).scale(pose.sx??1,pose.sy??1).translate(-gx,-gy);
    const half=.5,W=Math.round(FRAME.width/SCALE*half),H=Math.round(FRAME.height/SCALE*half);
    const big=document.createElement('canvas');big.width=W;big.height=H;const bx=big.getContext('2d');bx.imageSmoothingQuality='high';
    const place=new DOMMatrix().scale(half).translate(FRAME.anchor[0]/SCALE-gx,FRAME.anchor[1]/SCALE-gy).multiply(root);
    const draw=(img,m)=>{bx.setTransform(place.multiply(m));bx.drawImage(img,0,0);};
    // Katana in hand: grip centred on the lead hand, blade along pose.sword.
    const sword=()=>{
        const hand=mats.lF.transformPoint(new DOMPoint(...J.leadGrip));
        const grip=[(J.pommel[0]+J.guard[0])/2,(J.pommel[1]+J.guard[1])/2];
        const m=new DOMMatrix().translate(hand.x,hand.y).rotate(pose.sword-byId.hilt.rest).translate(-grip[0],-grip[1]);
        draw(parts.hilt,m);
        const g=m.transformPoint(new DOMPoint(...J.guard));
        bx.setTransform(place.multiply(new DOMMatrix().translate(g.x,g.y).rotate(pose.sword)));
        drawBlade(bx);
    };
    const drawn=pose.sword!==undefined;
    const rearArm=()=>{draw(parts.rU,mats.rU);draw(parts.rF,mats.rF);};
    if(pose.rearBehind)rearArm();
    draw(parts.base,new DOMMatrix());
    if(!drawn)draw(parts.hilt,new DOMMatrix());
    // A leg kicked out (pose.legFree) is drawn after any squat at full length
    // from the lowered hip, so it is not pressed flat with the trousers.
    const freeLeg=pose.squat&&pose.legFree;
    if(!freeLeg)draw(parts.leg,mats.leg);
    if(!pose.rearBehind)rearArm();
    if(drawn&&pose.swordBehind)sword();
    draw(parts.lU,mats.lU);draw(parts.lF,mats.lF);
    if(drawn&&!pose.swordBehind)sword();
    bx.setTransform(1,0,0,1,0,0);
    if(pose.squat){
        const moved=squat(big,pose.squat,pose.squatWide??1,pose.lean??0);
        if(freeLeg){
            const m=place.multiply(mats.leg),hip=m.transformPoint(new DOMPoint(...J.hip)),[hx,hy]=moved(hip.x,hip.y);
            bx.setTransform(new DOMMatrix().translate(hx-hip.x,hy-hip.y).multiply(m));bx.drawImage(parts.leg,0,0);
            bx.setTransform(1,0,0,1,0,0);
        }
    }
    const mid=document.createElement('canvas');mid.width=Math.round(W/2);mid.height=Math.round(H/2);
    const mx=mid.getContext('2d');mx.imageSmoothingQuality='high';mx.drawImage(big,0,0,mid.width,mid.height);
    const out=document.createElement('canvas');out.width=FRAME.width;out.height=FRAME.height;
    const o=out.getContext('2d',{willReadFrequently:true});o.imageSmoothingQuality='high';o.drawImage(mid,0,0,FRAME.width,FRAME.height);
    // Hard alpha so the sprite stays crisp with smoothing off, like the cast.
    const id=o.getImageData(0,0,FRAME.width,FRAME.height),p=id.data;
    for(let i=0;i<p.length;i+=4){const a=p[i+3];if(a<110)p[i+3]=0;else{if(a<255)for(let q=0;q<3;q++)p[i+q]=Math.min(255,p[i+q]*255/a);p[i+3]=255;}}
    dropCrumbs(p,FRAME.width,FRAME.height);
    o.putImageData(id,0,0);
    return out;
}

// A crouch that bends the legs instead of shrinking the whole fighter: above
// the waist the art keeps its size and drops by `amount` of his height, and
// the upper body tips forward by `lean` degrees. Only the baggy trousers
// between waist and ankles are pressed into the space left and spread by
// `wide`, so the cloth bunches as if the knees bent. The boots keep their
// size and step outward to meet the spread trouser legs, which reads as a
// wide horse stance. Works on the half-size working canvas, where the ground
// sits at the frame anchor.
export const WAIST=700,ANKLE=1110;
function squat(big,amount,wide,lean){
    const half=big.width/(FRAME.width/SCALE);
    const ground=FRAME.anchor[1]/SCALE*half,centre=FRAME.anchor[0]/SCALE*half;
    const waist=ground-(GROUND[1]-WAIST)*half,ankle=ground-(GROUND[1]-ANKLE)*half;
    const drop=amount*(GROUND[1]-11)*half;
    const copy=document.createElement('canvas');copy.width=big.width;copy.height=big.height;
    copy.getContext('2d').drawImage(big,0,0);
    const x=big.getContext('2d');x.clearRect(0,0,big.width,big.height);x.imageSmoothingQuality='high';
    // Boots: each half moves out as far as its trouser leg spread (boot
    // centres sit about 155 drawing pixels either side of the ground point).
    const shift=155*(wide-1)*half,boots=ground+4*half-ankle;
    x.drawImage(copy,0,ankle,centre,boots,-shift,ankle,centre,boots);
    x.drawImage(copy,centre,ankle,big.width-centre,boots,centre+shift,ankle,big.width-centre,boots);
    // Trousers: waist to ankle, pressed down and spread about the centre.
    x.drawImage(copy,0,waist,big.width,ankle-waist,centre-centre*wide,waist+drop,big.width*wide,ankle-waist-drop);
    x.save();x.translate(centre,waist+drop);x.rotate(lean*Math.PI/180);
    x.drawImage(copy,0,0,big.width,waist,-centre,-waist,big.width,waist);x.restore();
    // Where a point of the trouser band lands after the squat.
    const squeeze=(ankle-waist-drop)/(ankle-waist);
    return (px,py)=>[centre+(px-centre)*wide,waist+drop+(py-waist)*squeeze];
}

// Remove detached specks (outline pixels left where a part swung away) so no
// sprite carries fragments; the blade and body are far larger than this.
function dropCrumbs(p,W,H,limit=12){
    const seen=new Uint8Array(W*H);
    for(let i=0;i<W*H;i++){
        if(!p[i*4+3]||seen[i])continue;
        const blob=[i],stack=[i];seen[i]=1;
        while(stack.length){
            const q=stack.pop(),x=q%W,y=(q-x)/W;
            for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
                const nx=x+dx,ny=y+dy,n=ny*W+nx;
                if(nx<0||ny<0||nx>=W||ny>=H||seen[n]||!p[n*4+3])continue;
                seen[n]=1;stack.push(n);blob.push(n);
            }
        }
        if(blob.length<limit)for(const q of blob)p[q*4+3]=0;
    }
}

const RAMP=[[0,[14,4,8]],[.35,[38,8,14]],[.55,[110,15,28]],[.75,[196,26,42]],[.9,[224,32,46]],[1,[255,90,90]]];
function ramp(t){
    for(let k=1;k<RAMP.length;k++){
        const [t1,c1]=RAMP[k];if(t>t1)continue;
        const [t0,c0]=RAMP[k-1],f=(t-t0)/(t1-t0);
        return c0.map((v,i)=>Math.round(v+(c1[i]-v)*f));
    }
    return RAMP.at(-1)[1];
}

// Alter ego: purple cloth and locs become burgundy and crimson, his eyes turn
// red; skin, gold trim and steel keep their colours. Works on a finished frame
// so both forms share every outline.
export function recolourAlter(canvas){
    const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height;
    const x=out.getContext('2d',{willReadFrequently:true});x.drawImage(canvas,0,0);
    const id=x.getImageData(0,0,out.width,out.height),p=id.data;
    for(let i=0;i<p.length;i+=4){
        if(!p[i+3])continue;
        const r=p[i],g=p[i+1],b=p[i+2];
        const max=Math.max(r,g,b),min=Math.min(r,g,b);
        // Purple family: blue and red both well above green.
        if(b>g+30&&r>g+10&&max-min>40){
            // Deep shades go near-black burgundy, mid tones burgundy, the
            // brightest panels crimson to scarlet (palette in ARCANE_KATANA_MAGE.md).
            const [R,G,B]=ramp(max/255);
            p[i]=R;p[i+1]=G;p[i+2]=B;
        }
    }
    x.putImageData(id,0,0);
    return out;
}
