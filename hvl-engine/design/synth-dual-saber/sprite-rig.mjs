// Procedural source art for the synthetic dual-saber fighter.
// Every frame is drawn from one skeleton so body height, blade length and the
// ground anchor stay identical across poses (see SYNTH_DUAL_SABER.md).
// Coordinates: x forward (facing right), y down, origin = ground anchor.

export const FRAME={width:340,height:300,anchor:[150,280]};
export const BLADE=62;

export const PALETTES={
    default:{cloth:'#171417',clothHi:'#2c2529',lining:'#6f111c',liningHi:'#952030',glow:'#ef2638',core:'#fff1f1'},
    ash:{cloth:'#2b2b2e',clothHi:'#414145',lining:'#b9b6b2',liningHi:'#dcd8d2',glow:'#ff5a64',core:'#ffffff'},
    violet:{cloth:'#151318',clothHi:'#2a2430',lining:'#4b1d6e',liningHi:'#6c2f99',glow:'#a24dff',core:'#f6ecff'},
    gold:{cloth:'#241b14',clothHi:'#3a2c20',lining:'#8a6a28',liningHi:'#b48d3c',glow:'#ff6a2a',core:'#fff3e0'}
};
const FIXED={
    metal:'#4d4a4b',metalHi:'#86817f',metalLo:'#2a2829',pants:'#1d1e22',pantsHi:'#383940',pantsLo:'#0e0e11',
    boot:'#2a211c',bootHi:'#45362d',strap:'#4b3022',strapHi:'#73503a',buckle:'#9a958f',
    skin:'#45291c',skinHi:'#66432f',skinLo:'#26150e',hair:'#0d0b0c',glove:'#1c1919',gloveHi:'#353030',out:'#0a0809'
};

const D=Math.PI/180;
const vec=(a,l)=>[Math.sin(a*D)*l,Math.cos(a*D)*l];
const add=(...ps)=>ps.reduce((s,p)=>[s[0]+p[0],s[1]+p[1]],[0,0]);
const mul=(p,k)=>[p[0]*k,p[1]*k];

const BASE={x:0,y:null,lean:6,tilt:0,flare:.15,
    fl:{t:22,s:4},bl:{t:-20,s:-12},
    fa:{u:40,f:80,s:118},ba:{u:20,f:62,s:78}};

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
    const sF=add(N,mul(fwd,12),mul(u,-4)),sB=add(N,mul(fwd,-14),mul(u,-3));
    const arm=(s,a)=>{const e=add(s,vec(a.u,28)),w=add(e,vec(a.f,26));return {s,e,w,dir:vec(a.s,1),ang:a.s,on:a.saber!==false};};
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
    const blade=a=>a.on?[at(add(a.w,mul(a.dir,9))),at(add(a.w,mul(a.dir,9+BLADE)))]:null;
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
    ctx.save();ctx.lineCap='round';
    ctx.shadowColor=pal.glow;ctx.shadowBlur=14*glowScale;
    ctx.strokeStyle=pal.glow;ctx.globalAlpha=.55;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(...h1);ctx.lineTo(...t);ctx.stroke();
    ctx.globalAlpha=1;ctx.shadowBlur=6*glowScale;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(...h1);ctx.lineTo(...t);ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle=pal.core;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(...add(h1,mul(a.dir,1)));ctx.lineTo(...add(t,mul(a.dir,-1.5)));ctx.stroke();
    ctx.restore();
    limb(ctx,h0,h1,2.3,2.6,FIXED.metalLo,FIXED.metal,FIXED.metalHi);
    band(ctx,h0,h1,.35,3,FIXED.metalLo);band(ctx,h0,h1,.95,3.4,FIXED.metalHi);
}

function arm(ctx,a,front){
    const s=FIXED;
    limb(ctx,a.s,a.e,front?9.6:9,7.4,s.skinLo,s.skin,s.skinHi);
    limb(ctx,a.e,a.w,7.4,5.6,s.skinLo,s.skin,s.skinHi);
    band(ctx,a.e,a.w,.78,5.6,s.strap);band(ctx,a.e,a.w,.92,5.4,s.strapHi);
    ctx.beginPath();ctx.arc(a.w[0],a.w[1],6,0,Math.PI*2);
    const g=ctx.createRadialGradient(a.w[0]+1.5,a.w[1]-1.5,1,a.w[0],a.w[1],5.4);g.addColorStop(0,s.gloveHi);g.addColorStop(1,s.glove);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=s.out;ctx.stroke();
}

function leg(ctx,l,front){
    const s=FIXED;
    limb(ctx,l.h,l.k,13,10.4,s.pantsLo,s.pants,s.pantsHi);
    limb(ctx,l.k,l.a,10.4,8.2,s.pantsLo,s.pants,s.pantsHi);
    if(front){band(ctx,l.h,l.k,.55,9.6,s.strap);band(ctx,l.h,l.k,.78,9,s.strap);}
    const shin=[l.a[0]-l.k[0],l.a[1]-l.k[1]],L=Math.hypot(...shin);
    const top=add(l.a,mul(shin,-15/L));
    limb(ctx,top,l.a,7.6,7.2,s.boot,s.boot,s.bootHi);
    limb(ctx,l.a,l.toe,6.6,4.8,s.boot,s.boot,s.bootHi);
    band(ctx,top,l.a,.35,8,s.strapHi);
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
    const pts=[P(0,-14),P(0,14),P(18,13),P(34,21),P(46,20),P(54,11),P(56,-6),P(52,-20),P(36,-19),P(18,-14)];
    ctx.beginPath();ctx.moveTo(...pts[0]);
    for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=pts[i%pts.length];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}
    ctx.closePath();
    const g=ctx.createLinearGradient(...P(30,-16),...P(30,18));g.addColorStop(0,s.skinLo);g.addColorStop(.55,s.skin);g.addColorStop(.85,s.skinHi);g.addColorStop(1,s.skin);
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=s.out;ctx.stroke();
    ctx.save();ctx.strokeStyle='rgba(20,10,6,.75)';ctx.lineWidth=1.1;ctx.lineCap='round';
    const curve=(a,c,b)=>{ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...c,...b);ctx.stroke();};
    curve(P(36,-2),P(31,8),P(35,16));                    // pectoral line
    curve(P(45,4),P(38,5),P(36,-2));
    for(const h of [28,21,14])curve(P(h,4),P(h-1.5,9),P(h,14));
    curve(P(31,6),P(18,6.5),P(6,6));                     // centre line
    ctx.strokeStyle='rgba(30,12,8,.9)';ctx.lineWidth=.9;
    curve(P(41,7),P(38,10),P(34,13));curve(P(39,6),P(36,9),P(33,11));   // old scars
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
    ctx.save();ctx.translate(...k.C);ctx.rotate((p.lean+p.tilt)*D);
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
    arm(ctx,k.ba,false);
    leg(ctx,k.bl,false);
    cloakBack(ctx,k,p,pal);
    torso(ctx,k);
    belt(ctx,k);
    leg(ctx,k.fl,true);
    cloakShoulder(ctx,k,p,pal);
    head(ctx,k,p);
    arm(ctx,k.fa,true);
    saber(ctx,k.fa,pal,glow);
    ctx.restore();
    return g;
}

// Render one frame at 2x and downsample, so edges stay clean at game scale.
export function renderFrame(pose,options={}){
    const big=document.createElement('canvas');big.width=FRAME.width*2;big.height=FRAME.height*2;
    const b=big.getContext('2d');b.scale(2,2);b.translate(...FRAME.anchor);
    const g=drawPose(b,pose,options);
    const out=document.createElement('canvas');out.width=FRAME.width;out.height=FRAME.height;
    const o=out.getContext('2d');o.imageSmoothingQuality='high';o.drawImage(big,0,0,FRAME.width,FRAME.height);
    return {canvas:out,geometry:g};
}
