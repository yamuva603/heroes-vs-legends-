// Procedural source art for the synthetic dual-saber fighter.
// Every frame is drawn from one skeleton so body height, blade length and the
// ground anchor stay identical across poses (see SYNTH_DUAL_SABER.md).
// Coordinates: x forward (facing right), y down, origin = ground anchor.

export const FRAME={width:340,height:300,anchor:[150,280]};
export const BLADE=62;

export const PALETTES={
    default:{cloth:'#171417',clothHi:'#3a3238',lining:'#6f111c',liningHi:'#952030',glow:'#ef2638',core:'#fff1f1'},
    ash:{cloth:'#2b2b2e',clothHi:'#414145',lining:'#b9b6b2',liningHi:'#dcd8d2',glow:'#ff5a64',core:'#ffffff'},
    violet:{cloth:'#151318',clothHi:'#2a2430',lining:'#4b1d6e',liningHi:'#6c2f99',glow:'#a24dff',core:'#f6ecff'},
    gold:{cloth:'#241b14',clothHi:'#3a2c20',lining:'#8a6a28',liningHi:'#b48d3c',glow:'#ff6a2a',core:'#fff3e0'}
};
const FIXED={
    metal:'#4d4a4b',metalHi:'#86817f',metalLo:'#2a2829',pants:'#23242b',pantsHi:'#4a4c57',pantsLo:'#0f0f13',
    boot:'#2a211c',bootHi:'#45362d',strap:'#4b3022',strapHi:'#73503a',buckle:'#9a958f',
    skin:'#4f2f1f',skinHi:'#8a5a3d',skinLo:'#2a170e',hair:'#0d0b0c',glove:'#1c1919',gloveHi:'#353030',out:'#0a0809'
};

const D=Math.PI/180;
const vec=(a,l)=>[Math.sin(a*D)*l,Math.cos(a*D)*l];
const add=(...ps)=>ps.reduce((s,p)=>[s[0]+p[0],s[1]+p[1]],[0,0]);
const mul=(p,k)=>[p[0]*k,p[1]*k];

const BASE={x:0,y:null,lean:6,tilt:0,flare:.15,
    fl:{t:22,s:4},bl:{t:-20,s:-12},
    fa:{u:55,f:150,s:172},ba:{u:-25,f:30,s:-8}};

export function resolvePose(pose){
    const p={...BASE,...pose};
    for(const k of ['fl','bl','fa','ba'])p[k]={...BASE[k],...pose[k]};
    return p;
}

// Joint positions for a pose, before the ground offset is applied.
function skeleton(p){
    const H=[0,0];
    const u=vec(180-p.lean,1),n=[-u[1],u[0]];       // torso up, torso forward
    const fwd=n[0]<0?mul(n,-1):n;
    const N=add(H,mul(u,52));
    const sF=add(N,mul(fwd,16),mul(u,-4)),sB=add(N,mul(fwd,-14),mul(u,-3));
    const arm=(s,a)=>{const e=add(s,vec(a.u,28)),w=add(e,vec(a.f,26)),ang=a.s??a.f+(a.r??180);return {s,e,w,dir:vec(ang,1),ang,on:a.saber!==false,lit:a.lit!==false};};
    const leg=(h,l)=>{const k=add(h,vec(l.t,44)),a=add(k,vec(l.s,42)),fa=l.foot??l.s+90;return {h,k,a,toe:add(a,vec(fa,15)),fa};};
    const C=add(N,mul(vec(180-p.lean-p.tilt,1),19));
    return {H,N,u,fwd,C,sF,sB,
        fa:arm(sF,p.fa),ba:arm(sB,p.ba),
        fl:leg(add(H,mul(fwd,5)),p.fl),bl:leg(add(H,mul(fwd,-5)),p.bl)};
}

export function poseGeometry(pose){
    const p=resolvePose(pose),k=skeleton(p);
    const low=Math.max(k.fl.a[1]+7,k.fl.toe[1]+5,k.bl.a[1]+7,k.bl.toe[1]+5);
    const off=[p.x,p.y==null?-low:p.y];
    const at=q=>add(q,off);
    const blade=a=>a.on&&a.lit?[at(add(a.w,mul(a.dir,9))),at(add(a.w,mul(a.dir,9+BLADE)))]:null;
    return {p,k,off,at,blades:{front:blade(k.fa),back:blade(k.ba)},
        feet:{front:at(k.fl.toe),back:at(k.bl.toe)},hands:{front:at(k.fa.w),back:at(k.ba.w)},head:at(k.C)};
}

function limb(ctx,a,b,r1,r2,lo,base,hi){
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ang=Math.atan2(dy,dx);
    let nx=-dy/L,ny=dx/L;if(nx-ny*.6<0){nx=-nx;ny=-ny;}
    ctx.beginPath();ctx.arc(a[0],a[1],r1,ang+Math.PI/2,ang-Math.PI/2);ctx.arc(b[0],b[1],r2,ang-Math.PI/2,ang+Math.PI/2);ctx.closePath();
    const r=Math.max(r1,r2),g=ctx.createLinearGradient(a[0]-nx*r,a[1]-ny*r,a[0]+nx*r,a[1]+ny*r);
    g.addColorStop(0,lo);g.addColorStop(.5,base);g.addColorStop(.85,hi);g.addColorStop(1,base);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=FIXED.out;ctx.stroke();
}
function band(ctx,a,b,t,r,color){
    const p=add(a,mul([b[0]-a[0],b[1]-a[1]],t)),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*r,ny=dx/L*r,ux=dx/L*2.2,uy=dy/L*2.2;
    ctx.beginPath();ctx.moveTo(p[0]+nx-ux,p[1]+ny-uy);ctx.lineTo(p[0]-nx-ux,p[1]-ny-uy);ctx.lineTo(p[0]-nx+ux,p[1]-ny+uy);ctx.lineTo(p[0]+nx+ux,p[1]+ny+uy);ctx.closePath();
    ctx.fillStyle=color;ctx.fill();ctx.lineWidth=.9;ctx.strokeStyle=FIXED.out;ctx.stroke();
}
function poly(ctx,pts,fill,stroke=FIXED.out,w=1.3){
    ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();}
}

function saber(ctx,a,pal,glowScale){
    if(!a.on)return;
    const h0=add(a.w,mul(a.dir,-7)),h1=add(a.w,mul(a.dir,9)),t=add(h1,mul(a.dir,BLADE));
    if(a.lit){
    ctx.save();ctx.lineCap='round';
    ctx.shadowColor=pal.glow;ctx.shadowBlur=14*glowScale;
    ctx.strokeStyle=pal.glow;ctx.globalAlpha=.55;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(...h1);ctx.lineTo(...t);ctx.stroke();
    ctx.globalAlpha=1;ctx.shadowBlur=6*glowScale;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(...h1);ctx.lineTo(...t);ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle=pal.core;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(...add(h1,mul(a.dir,1)));ctx.lineTo(...add(t,mul(a.dir,-1.5)));ctx.stroke();
    ctx.restore();
    }   // lit:false retracts the blade and leaves the hilt in his fist
    limb(ctx,h0,h1,2.3,2.6,FIXED.metalLo,FIXED.metal,FIXED.metalHi);
    band(ctx,h0,h1,.35,3,FIXED.metalLo);band(ctx,h0,h1,.95,3.4,FIXED.metalHi);
}

// Muscled limb: widths along the bone give a deltoid, bicep and tapering
// forearm instead of a tube. Each entry is [t along bone, lit side, shade side].
function shapedLimb(ctx,a,b,profile,lo,base,hi){
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;
    let nx=-dy/L,ny=dx/L;if(nx-ny*.6<0){nx=-nx;ny=-ny;}
    const lit=[],shade=[];
    for(const [t,w1,w2] of profile){const px=a[0]+dx*t,py=a[1]+dy*t;lit.push([px+nx*w1,py+ny*w1]);shade.push([px-nx*w2,py-ny*w2]);}
    const pts=[...lit,...shade.reverse()];
    ctx.beginPath();ctx.moveTo((pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2);
    for(let i=1;i<=pts.length;i++){const p=pts[i%pts.length],q=pts[(i+1)%pts.length];ctx.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}
    ctx.closePath();
    const r=Math.max(...profile.map(p=>Math.max(p[1],p[2]))),g=ctx.createLinearGradient(a[0]-nx*r,a[1]-ny*r,a[0]+nx*r,a[1]+ny*r);
    g.addColorStop(0,lo);g.addColorStop(.45,base);g.addColorStop(.8,hi);g.addColorStop(1,base);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=FIXED.out;ctx.stroke();
    return {at:(t,side)=>[a[0]+dx*t+nx*side,a[1]+dy*t+ny*side]};
}
const UPPER=[[-.12,3,3],[0,7.6,7.6],[.18,9.8,8.6],[.42,9.4,7.6],[.62,8,6.8],[.86,6.2,5.8],[1,5.8,5.4],[1.12,3,3]];
const FORE=[[-.1,3.4,3.4],[0,5.8,5.4],[.22,7.4,6.4],[.5,6.4,5.4],[.8,4.8,4.4],[1,4.4,4.2],[1.1,2.6,2.6]];

function arm(ctx,a,front){
    const s=FIXED,k=front?1.06:1;
    const up=shapedLimb(ctx,a.s,a.e,UPPER.map(([t,x,y])=>[t,x*k,y*k]),s.skinLo,s.skin,s.skinHi);
    ctx.save();ctx.lineCap='round';
    ctx.strokeStyle=s.skinHi;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(...up.at(.2,5.5));ctx.quadraticCurveTo(...up.at(.4,7),...up.at(.62,4.8));ctx.stroke();
    ctx.strokeStyle='rgba(18,9,5,.8)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...up.at(.2,-1));ctx.quadraticCurveTo(...up.at(.1,3),...up.at(.12,7));ctx.stroke();   // deltoid edge
    ctx.restore();
    const fo=shapedLimb(ctx,a.e,a.w,FORE,s.skinLo,s.skin,s.skinHi);
    ctx.save();ctx.strokeStyle=s.skinHi;ctx.lineWidth=1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...fo.at(.12,4));ctx.quadraticCurveTo(...fo.at(.3,5.6),...fo.at(.5,3.6));ctx.stroke();ctx.restore();
    // studded leather bracer
    band(ctx,a.e,a.w,.7,6,s.strap);band(ctx,a.e,a.w,.86,5.6,s.strapHi);
    ctx.fillStyle=s.buckle;for(const t of [.7,.86]){const p=fo.at(t,2.5);ctx.fillRect(p[0]-.8,p[1]-.8,1.6,1.6);}
}

// Gloved fist wrapped around the hilt, knuckles toward the blade side.
function fist(ctx,a){
    const s=FIXED,ang=Math.atan2(a.w[1]-a.e[1],a.w[0]-a.e[0]);
    ctx.save();ctx.translate(...a.w);ctx.rotate(ang);
    ctx.beginPath();ctx.moveTo(-3,-4.8);ctx.quadraticCurveTo(5.5,-6,6.4,-1);ctx.quadraticCurveTo(7,4.6,1,5);ctx.quadraticCurveTo(-3.6,5,-3.6,0);ctx.closePath();
    const g=ctx.createLinearGradient(0,-5,0,5);g.addColorStop(0,s.gloveHi);g.addColorStop(1,s.glove);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle=s.out;ctx.stroke();
    ctx.strokeStyle='#0a0809';ctx.lineWidth=.8;for(const y of [-2.2,.4,3])
        {ctx.beginPath();ctx.moveTo(3.2,y);ctx.lineTo(6.2,y+.3);ctx.stroke();}
    ctx.beginPath();ctx.ellipse(1,-4.4,2.6,1.6,-.3,0,Math.PI*2);ctx.fillStyle=s.gloveHi;ctx.fill();ctx.strokeStyle=s.out;ctx.stroke();   // thumb
    ctx.restore();
}

const THIGH=[[-.1,6,6],[0,12,12],[.3,13.6,12.4],[.7,11.4,10.4],[1,9.6,9],[1.1,5,5]];
const SHIN=[[-.1,5,5],[0,9.4,9],[.35,10.4,9.4],[.62,9.6,8.8],[1,8.4,8],[1.08,4,4]];
function leg(ctx,l,front){
    const s=FIXED;
    const th=shapedLimb(ctx,l.h,l.k,THIGH,s.pantsLo,s.pants,s.pantsHi);
    if(front){band(ctx,l.h,l.k,.5,11.4,s.strap);band(ctx,l.h,l.k,.72,10.6,s.strap);
        ctx.fillStyle=s.buckle;for(const t of [.5,.72]){const p=th.at(t,8);ctx.fillRect(p[0]-1.2,p[1]-1.2,2.4,2.4);}}
    const sh=shapedLimb(ctx,l.k,l.a,SHIN,s.pantsLo,s.pants,s.pantsHi);
    ctx.save();ctx.strokeStyle='rgba(6,6,8,.85)';ctx.lineWidth=1;ctx.lineCap='round';
    for(const [t,o] of [[.2,3],[.45,-2],[.78,2]]){ctx.beginPath();ctx.moveTo(...th.at(t,o-5));ctx.lineTo(...th.at(t+.08,o+4));ctx.stroke();}   // trouser folds
    ctx.beginPath();ctx.moveTo(...sh.at(.2,-4));ctx.lineTo(...sh.at(.3,5));ctx.stroke();
    ctx.restore();
    // rugged boot: shaft over the lower shin, then the foot with a thick sole
    const top=add(l.k,mul([l.a[0]-l.k[0],l.a[1]-l.k[1]],.6));
    shapedLimb(ctx,top,l.a,[[-.05,6,6],[0,9,8.6],[.5,8.6,8.2],[1,8.2,7.8],[1.1,4,4]],s.boot,s.boot,s.bootHi);
    band(ctx,top,l.a,.12,9.4,s.strapHi);band(ctx,top,l.a,.6,8.8,s.strap);
    const fx=Math.sin(l.fa*D),fy=Math.cos(l.fa*D),toe=add(l.a,[fx*16,fy*16]);
    shapedLimb(ctx,l.a,toe,[[-.15,5,5],[0,7.4,7.4],[.6,6.4,6.6],[1,5,5.6],[1.12,2.5,3]],s.boot,s.boot,s.bootHi);
    ctx.save();ctx.strokeStyle='#120d0b';ctx.lineWidth=2.4;ctx.lineCap='round';
    const nx=-fy,ny=fx,side=(ny>0?1:-1)*6.4;ctx.beginPath();ctx.moveTo(l.a[0]+nx*side-fx*4,l.a[1]+ny*side-fy*4);ctx.lineTo(toe[0]+nx*side*.85,toe[1]+ny*side*.85);ctx.stroke();ctx.restore();
}

function cloakBack(ctx,k,p,pal){
    const f=p.flare,u=k.u,w=k.fwd,sB=k.sB;
    const bottom=add(sB,[-16-46*f,96*(1-.42*f)]);
    const back=add(sB,mul(w,-12),[-8-22*f,40*(1-.3*f)]);
    const front=add(k.H,mul(w,-6),mul(u,30));
    const jag=[];for(let i=0;i<=6;i++){const t=i/6;jag.push(add(bottom,[-22+40*t-8*f*t,(i%2?-7:3)-10*t*(1-f)]));}
    const shape=[add(k.N,mul(w,2),mul(u,2)),add(sB,mul(u,7),mul(w,-5)),add(sB,mul(w,-14)),back,...jag.slice(0,1),...jag.slice(1),add(front,[0,22]),front];
    poly(ctx,shape.map(q=>add(q,[5.5,-2])),pal.lining,FIXED.out);
    poly(ctx,shape,pal.cloth,FIXED.out);
    ctx.save();ctx.strokeStyle=pal.clothHi;ctx.lineWidth=1.2;
    for(const t of [.3,.55,.8]){const a=add(sB,mul(w,-6+6*t),mul(u,-2)),b=add(bottom,[-20+34*t,-6]);ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...add(back,[10*t,8]),...b);ctx.stroke();}
    ctx.restore();
}

function cloakShoulder(ctx,k,p,pal){
    const R=(q)=>{const c=Math.cos(p.lean*D),s=Math.sin(p.lean*D);return add(k.sB,[q[0]*c-q[1]*s,q[0]*s+q[1]*c]);};
    const pts=[[-14,-6],[-6,-11],[6,-11],[16,-6],[17,3],[12,9],[9,6],[5,13],[0,8],[-5,15],[-9,9],[-14,12],[-16,3]].map(R);
    poly(ctx,pts.map(q=>add(q,[1.5,1.5])),pal.lining,FIXED.out);
    poly(ctx,pts,pal.cloth,FIXED.out);
    ctx.strokeStyle=pal.clothHi;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...R([-10,-4]));ctx.quadraticCurveTo(...R([0,-1]),...R([12,-4]));ctx.stroke();
    // shoulder clasp and the strap that crosses the chest
    const clasp=R([10,-2]);
    ctx.save();ctx.lineCap='butt';ctx.strokeStyle=FIXED.out;ctx.lineWidth=6.2;
    const strapEnd=add(k.H,mul(k.fwd,11),mul(k.u,12));
    ctx.beginPath();ctx.moveTo(...clasp);ctx.lineTo(...strapEnd);ctx.stroke();
    ctx.strokeStyle=FIXED.strap;ctx.lineWidth=4.4;ctx.beginPath();ctx.moveTo(...clasp);ctx.lineTo(...strapEnd);ctx.stroke();ctx.restore();
    poly(ctx,[add(clasp,[-3,-3]),add(clasp,[3,-3]),add(clasp,[3,3]),add(clasp,[-3,3])],FIXED.buckle,FIXED.out,1);
}

function torso(ctx,k){
    const s=FIXED,u=k.u,w=k.fwd,H=k.H,P=(a,b)=>add(H,mul(u,a),mul(w,b));
    // deltoid of the back arm sits behind the chest
    const pts=[P(0,-13),P(0,15),P(15,14),P(29,21),P(41,27),P(51,23),P(57,2),P(54,-23),P(41,-21),P(22,-13)];
    ctx.beginPath();ctx.moveTo(...pts[0]);
    for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=pts[i%pts.length];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}
    ctx.closePath();
    const g=ctx.createLinearGradient(...P(30,-16),...P(30,18));g.addColorStop(0,s.skinLo);g.addColorStop(.55,s.skin);g.addColorStop(.85,s.skinHi);g.addColorStop(1,s.skin);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=s.out;ctx.stroke();
    // Sculpted muscle in torso space: x forward from the spine line, y up the torso.
    ctx.save();ctx.clip();ctx.transform(w[0],w[1],u[0],u[1],H[0],H[1]);
    const blob=(x,y,rx,ry,color,alpha,rot=0)=>{ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2);ctx.fill();};
    blob(-12,30,7,14,s.skinLo,.7);                                  // lat shadow
    blob(14,41,11,6.5,s.skinHi,.85,.15);blob(3,41,7,5,s.skin,.6);       // pectorals
    blob(13,33.5,12,2.4,s.skinLo,.9,.1);                              // shadow under the chest
    for(const [y,a] of [[27,.75],[20.5,.65],[14,.55]]){blob(16.5,y,3.8,2.7,s.skinHi,a);blob(9.5,y,3.4,2.5,s.skinHi,a*.8);}
    ctx.globalAlpha=.85;ctx.strokeStyle=s.skinLo;ctx.lineWidth=1.2;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(13,30);ctx.lineTo(13.2,9);ctx.stroke();                    // linea alba
    for(const y of [24,17.5])
        {ctx.beginPath();ctx.moveTo(6,y);ctx.lineTo(20,y+.4);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(15,12);ctx.quadraticCurveTo(13,4,7,1);ctx.stroke();         // oblique
    ctx.strokeStyle='#2c1710';ctx.lineWidth=.9;ctx.globalAlpha=.9;                          // old scars
    ctx.beginPath();ctx.moveTo(15,44);ctx.lineTo(9,38);ctx.stroke();ctx.beginPath();ctx.moveTo(13,46);ctx.lineTo(7,40);ctx.stroke();
    ctx.restore();
}

function belt(ctx,k){
    const s=FIXED,u=k.u,w=k.fwd,P=(a,b)=>add(k.H,mul(u,a),mul(w,b));
    poly(ctx,[P(-2,-13),P(-2,13),P(6,13),P(6,-13)],s.strap);
    poly(ctx,[P(-1,8),P(-1,13.5),P(5,13.5),P(5,8)],s.buckle,s.out,1);
    poly(ctx,[P(-1,2),P(-24,4),P(-26,8),P(-1,7)],s.strapHi,s.out,1);
}

function head(ctx,k,p){
    const s=FIXED;
    limb(ctx,add(k.N,mul(k.u,-2)),add(k.N,mul(k.u,9)),6.2,5.8,s.skinLo,s.skin,s.skinHi);
    ctx.save();ctx.translate(...k.C);ctx.rotate((p.lean+p.tilt)*D);ctx.scale(1.16,1.16);
    ctx.beginPath();ctx.ellipse(-1,0,11,12,0,0,Math.PI*2);ctx.fillStyle=s.hair;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=s.out;ctx.stroke();
    ctx.beginPath();ctx.ellipse(-4,3,3,4,0,0,Math.PI*2);ctx.fillStyle=s.skin;ctx.fill();ctx.strokeStyle=s.out;ctx.lineWidth=1;ctx.stroke();
    const helm=[[-3,-13],[5,-13],[11,-8],[13,-1],[12,7],[9,12],[1,13],[-1,9],[1,4],[-3,1],[-1,-3],[-5,-6]];
    const g=ctx.createLinearGradient(-4,-12,12,10);g.addColorStop(0,s.metalHi);g.addColorStop(.5,s.metal);g.addColorStop(1,s.metalLo);
    poly(ctx,helm,g);
    ctx.strokeStyle=s.metalLo;ctx.lineWidth=1;
    for(const seg of [[[2,-12],[4,4]],[[4,4],[11,6]],[[6,-12],[12,-5]]]){ctx.beginPath();ctx.moveTo(...seg[0]);ctx.lineTo(...seg[1]);ctx.stroke();}
    ctx.fillStyle='#050405';ctx.fillRect(4,-3,9.5,2.2);                 // visor slit
    ctx.fillStyle='rgba(239,38,56,.55)';ctx.fillRect(10,-2.6,2,1);      // reflected saber glint
    ctx.fillStyle=s.metalLo;for(const [x,y,r] of [[7,-9,1.3],[9,8,1.1],[3,9,1]]){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
    poly(ctx,[[-1,9],[1,4],[-3,1],[-4,6]],s.skin,s.out,1);              // broken side plate
    ctx.restore();
}

export function drawPose(ctx,pose,{palette='default',glow=1}={}){
    const pal={...PALETTES.default,...PALETTES[palette]};
    const g=poseGeometry(pose),{k,p}=g;
    ctx.save();ctx.translate(...g.off);ctx.lineJoin='round';
    saber(ctx,k.ba,pal,glow);
    arm(ctx,k.ba,false);fist(ctx,k.ba);
    leg(ctx,k.bl,false);
    cloakBack(ctx,k,p,pal);
    torso(ctx,k);
    belt(ctx,k);
    leg(ctx,k.fl,true);
    cloakShoulder(ctx,k,p,pal);
    head(ctx,k,p);
    arm(ctx,k.fa,true);
    saber(ctx,k.fa,pal,glow);fist(ctx,k.fa);
    ctx.restore();
    return g;
}

const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));

// The limited palette every pixel snaps to: each material gets a few hard
// shading bands (dark, mid, light) instead of a smooth gradient.
function pixelPalette(pal){
    const s=FIXED,ramps=[[s.skinLo,s.skin,s.skinHi],[s.pantsLo,s.pants,s.pantsHi],[s.metalLo,s.metal,s.metalHi],
        [s.boot,s.boot,s.bootHi],[s.strap,s.strap,s.strapHi],[s.glove,s.glove,s.gloveHi],
        [pal.cloth,pal.cloth,pal.clothHi],[pal.lining,pal.lining,pal.liningHi]];
    const colors=[rgb(s.out),rgb(s.hair),rgb(s.buckle),rgb(pal.core),rgb(pal.glow),mix(rgb(pal.glow),rgb(pal.core),.5)];
    for(const [lo,mid,hi] of ramps)colors.push(rgb(lo),mix(rgb(lo),rgb(mid),.5),rgb(mid),mix(rgb(mid),rgb(hi),.55),rgb(hi));
    return colors;
}

// Draw small, snap to the palette with hard alpha, outline the silhouette,
// then scale up with nearest-neighbour so each art pixel is a crisp block.
export function renderFrame(pose,options={}){
    const size=options.pixel??1,w=Math.round(FRAME.width/size),h=Math.round(FRAME.height/size);
    const big=document.createElement('canvas');big.width=w*2;big.height=h*2;
    const b=big.getContext('2d');b.scale(2/size,2/size);b.translate(...FRAME.anchor);
    const g=drawPose(b,pose,{...options,glow:(options.glow??1)/size});
    const small=document.createElement('canvas');small.width=w;small.height=h;
    const s=small.getContext('2d',{willReadFrequently:true});s.imageSmoothingQuality='high';s.drawImage(big,0,0,w,h);
    const pal={...PALETTES.default,...PALETTES[options.palette??'default']},colors=pixelPalette(pal),glow=rgb(pal.glow);
    const image=s.getImageData(0,0,w,h),d=image.data,solid=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++){
        const o=i*4,a=d[o+3];
        if(a<40){d[o+3]=0;continue;}
        const r=d[o],gg=d[o+1],bb=d[o+2],halo=a<235&&r>gg+50&&r>bb+30;
        if(!halo&&a<130){d[o+3]=0;continue;}
        let best=colors[0],dist=Infinity;
        for(const c of colors){const e=(c[0]-r)**2*.35+(c[1]-gg)**2*.45+(c[2]-bb)**2*.2;if(e<dist){dist=e;best=c;}}
        if(halo)best=glow;
        d[o]=best[0];d[o+1]=best[1];d[o+2]=best[2];d[o+3]=halo?(a<110?120:200):255;
        if(!halo)solid[i]=1;
    }
    const out=rgb(FIXED.out);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=y*w+x;if(solid[i])continue;
        if((x>0&&solid[i-1])||(x<w-1&&solid[i+1])||(y>0&&solid[i-w])||(y<h-1&&solid[i+w])){
            const o=i*4;if(d[o+3]>=200&&d[o]>d[o+1]+50)continue;   // keep blade glow over the outline
            d[o]=out[0];d[o+1]=out[1];d[o+2]=out[2];d[o+3]=255;
        }
    }
    s.putImageData(image,0,0);
    const canvas=document.createElement('canvas');canvas.width=FRAME.width;canvas.height=FRAME.height;
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(small,0,0,w*size,h*size);
    return {canvas,geometry:g};
}
