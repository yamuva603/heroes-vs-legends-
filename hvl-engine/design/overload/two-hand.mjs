// Provisional two-handed slash. Pose controls in pixels relative to the ground.
// The weapon drives both wrists. Shoulders and hips move on separate arcs.
import {paint} from './paint.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const ref=JSON.parse(readFileSync(new URL('guides.json',import.meta.url)));
const black=0x100b19,shadow=0x211a2e,cloth=0x382b40,light=0x51415b,
    highlight=0x776076,steel=0x88768e,silver=0xc9adbb,white=0xfff4e9,
    dark=0x580c2a,red=0xbb0937,hot=0xff1d3a,shine=0xff896e;
const rad=Math.PI/180;
const offset=([x,y],a,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const dist=(a,b)=>Math.hypot(b[1]-a[1],b[0]-a[0]);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// One row per 60 Hz tick. Hips, lean, sword hand, blade, elbow,
// rear heel rotation, shoulder turn, trailing fabric, gaze.
const ready=[0,-80,7, 34,-88,-31, 2,-91, 0,0,0,0];
const poses=[
    ready,
    [-2,-78,10, 31,-88,-38, -2,-86, 0,-1,-2,2],
    [-6,-75,8, 29,-96,-49, -3,-89, 0,-2,-4,3],
    [-9,-74,4, 27,-112,-72, -3,-98, 0,-2,-6,3],
    [-10,-77,0, 27,-137,-105, 6,-112, 0,-2,-8,1],
    [-9,-80,-2, 23,-153,-135, 15,-122, 0,-1,-8,0],
    [-5,-81,0, 23,-161,-154, 20,-130, 1,1,-6,-2],
    [2,-80,3, 30,-162,-156, 26,-131, 4,3,2,-3],
    [10,-77,9, 53,-148,-110, 38,-120, 10,6,10,-2],
    [18,-72,15, 73,-106,-14, 43,-99, 16,11,17,1],
    [19,-71,16, 75,-102,-10, 45,-97, 17,12,22,2],
    [20,-70,17, 76,-96,-3, 46,-93, 18,12,26,3],
    [21,-68,18, 75,-86,10, 45,-87, 19,12,31,4],
    [22,-67,19, 71,-75,25, 42,-83, 20,12,35,5],
    [22,-66,20, 64,-68,36, 36,-80, 20,11,37,6],
    [21,-66,20, 58,-65,40, 30,-79, 19,10,36,6],
    [19,-67,19, 54,-65,39, 26,-78, 17,9,31,5],
    [16,-69,18, 50,-67,34, 21,-78, 14,8,23,4],
    [12,-71,16, 45,-70,23, 16,-78, 10,6,15,2],
    [8,-74,14, 40,-74,7, 11,-80, 6,4,7,1],
    [4,-77,12, 35,-79,-12, 6,-83, 3,2,0,0],
    [1,-79,11, 32,-84,-27, 2,-85, 1,1,-4,0],
    ready
];

function leg({a,k,foot,far,brush,disk}){
    const len=dist(a,k),shin=dist(k,foot);
    const {p}=brush(a,angle(a,k),1,.74);
    disk(a,10,black);
    p(black,-3,-14,12,-16,len-4,-11,len+3,-8,len+1,9,len-9,12,9,15,0,14);
    p(shadow,-5,-12,12,-14,len,-9,len,8,12,13,-5,12);
    p(cloth,-3,-8,13,-14,len-4,-8,len-10,0,len-6,4,11,10,15,4,1,6);
    p(light,3,-6,13,-13,len-7,-9,len-16,-6,len-13,-4,15,-1,19,-6);
    p(highlight,7,-8,14,-13,len-11,-10,16,-10);
    p(black,4,11,19,2,13,10,24,6,9,13);
    p(red,4,-14,14,-15,len-4,-10,19,-11);
    p(dark,1,-12,16,-13,21,-11,1,-10);
    const {p:q}=brush(k,angle(k,foot),1,.73);
    q(black,0,-10,10,-12,shin-1,-7,shin,7,shin-10,8,10,12,0,9);
    q(cloth,2,-8,11,-10,shin-2,-6,shin,5,11,10,4,6);
    q(far?light:steel,4,-8,12,-10,shin-4,-6,shin-11,0,9,5);
    q(far?steel:silver,10,-8,13,-9,shin-4,-6,shin-15,-4);
    q(white,11,-9,16,-9,shin-10,-7,14,-7);
    q(shadow,9,4,shin-9,-2,shin-3,5,14,9);
    q(black,12,0,shin-4,-5,shin-6,-1,15,5);
    q(red,12,1,shin-6,-4,17,3);
    q(hot,15,1,shin-9,-3,20,1);
    q(steel,shin-9,-6,shin-6,-7,shin-3,5,shin-8,7);
    q(silver,shin-8,-6,shin-6,-7,shin-5,-1,shin-7,3);
}

function arm({brush,disk,gem},[a,e,h],far){
    const L=dist(a,e),l=dist(e,h),dir=angle(a,e);
    const {p}=brush(a,dir,1,.64);
    disk(a,7,black);disk(e,5.5,black);
    p(black,-1,-11,11,-12,L+3,-7,L+5,4,L-3,9,13,11,-1,11);
    p(shadow,0,-10,10,-11,L+1,-6,L+3,3,L-2,8,9,9,2,6);
    p(far?cloth:light,5,-9,11,-10,L,-6,L-7,0,11,2,15,-3,6,1);
    p(cloth,6,3,L-9,2,L-14,6,L,3,L-8,7,9,8);
    p(red,1,-8,L-1,-6,L,-4,12,-4);
    p(highlight,11,-10,19,-8,12,-7);
    const guard=brush(e,angle(e,h),1,.68).p;
    guard(black,-4,-8,3,-10,l-4,-7,l+1,5,l-9,8,2,10,-6,6);
    guard(far?shadow:cloth,-4,-6,4,-9,l-3,-5,l-1,4,3,8,-4,5);
    guard(far?light:steel,-4,-4,5,-8,l-6,-5,l-11,0,3,4);
    guard(far?steel:silver,-4,-5,4,-9,l-8,-6,l-9,-3,4,-2);
    guard(far?silver:white,-3,-6,5,-9,14,-7,6,-7);
    guard(black,0,3,l-8,-3,l-7,2,4,6);
    guard(hot,2,3,l-9,-2,9,3);
    guard(steel,l-9,-6,l-6,-7,l-5,6,l-8,6);
    guard(silver,l-9,-5,l-6,-7,l-6,-1,l-9,0);
    // Overlapping silver plates follow the upper arm.
    const {p:q,pt}=brush(a,Math.max(-.95,Math.min(.68,dir-1.45))*.43,.71,.76);
    for(let i=2;i>=0;i--){
        const y=-10+i*5;
        q(black,-16,y+4,-9,y-3,3,y-4,12,y,13,y+6,4,y+7,-12,y+11);
        q(light,-14,y+4,-8,y-2,3,y-3,11,y+1,12,y+5,2,y+6,-11,y+9);
        q(steel,-14,y+4,-8,y-2,2,y-3,10,y+1,8,y+4,-2,y+5,-10,y+7);
        q(far?steel:silver,-13,y+3,-7,y-2,1,y-3,10,y+1,5,y+3,-5,y+2);
        q(far?silver:white,-12,y+2,-6,y-2,2,y-3,8,y,-2,y-1);
        q(cloth,-12,y+6,-2,y+5,3,y+6,-12,y+10);
    }
    gem(pt(7,1),3);
}

function weapon({brush,disk,gem},{main,off,angle:a}){
    const {p,pt}=brush(main[2],a);
    p(black,-35,-4,9,-5,67,-4,88,-9,81,-2,69,2,10,5,-35,4);
    p(dark,-33,-3,11,-3,11,3,-33,3);
    for(let x=-30;x<9;x+=5)p(red,x,-3,x+2,-3,x+5,3,x+3,3);
    p(steel,-35,-4,-31,-4,-31,4,-35,4);
    p(white,-35,-3,-31,-4,-31,-1,-35,0);
    p(red,10,-4,59,-3,75,-5,87,-8,79,-2,63,1,10,4);
    p(hot,11,-2,67,-2,84,-7,77,-2,61,1,11,3);
    p(white,12,0,63,-1,84,-7,75,-3,61,0,12,2);
    p(black,11,-13,15,-12,12,0,15,12,12,13,7,6,7,-6);
    p(steel,12,-12,14,-11,10,0,13,11,10,9,8,1);
    p(white,12,-12,14,-11,11,-3,10,-3);
    p(silver,10,2,14,11,11,9);
    for(const [i,h] of [off[2],main[2]].entries()){
        const g=brush(h,a,.82,.83).p;
        disk(h,6.8,black);
        g(shadow,-7,-4,-3,-8,6,-6,8,1,5,6,-6,6);
        g(cloth,-6,-4,-3,-7,4,-6,6,-1,-5,1);
        for(let x=-6;x<5;x+=3){
            g(black,x,-3,x+3,-3,x+3,4,x,4);
            g(i?steel:light,x,-3,x+2,-3,x+2,2,x,3);
            g(i?silver:steel,x,-4,x+2,-4,x+2,-2,x,-1);
        }
        g(black,-7,2,0,2,5,-1,7,3,3,7,-3,7);
        g(highlight,-5,3,0,3,5,0,4,3,-1,5);
        g(red,-6,-4,-3,-7,3,-6,-2,-5);
    }
    gem(pt(10,0),4.5);
}
// The slash trail follows the actual tip positions across adjacent ticks.
const tip=v=>offset(offset([v[3],v[4]],v[5]*rad,87),v[5]*rad-Math.PI/2,7);
function trail(i,poly){
    if(i<8||i>12)return;
    const [x,y]=tip(poses[i]);
    // Sweep a tapered crescent through the overhead and impact positions.
    const [a,b,c,d,e,f,width]={
        8:[-50,-181,-38,-203,-19,-223,5],
        9:[-42,-197,27,-248,132,-218,14],
        10:[-5,-216,74,-236,154,-181,11],
        11:[54,-211,120,-199,159,-148,8],
        12:[112,-175,149,-152,165,-113,4]
    }[i];
    const band=(w,color)=>{
        const outer=[],inner=[];
        for(let n=0;n<=42;n++){
            const t=n/42,u=1-t;
            const point=[u**3*a+3*u*u*t*c+3*u*t*t*e+t**3*x,u**3*b+3*u*u*t*d+3*u*t*t*f+t**3*y];
            outer.push(point);
            inner.unshift(offset(point,angle(point,[44,-97]),w*Math.sin(Math.PI*t)));
        }
        poly(color,...outer,...inner);
    };
    band(width,dark);band(width*.78,red);band(width*.46,hot);band(width*.18,white);
}
function coat({hip,brush},lag){
    const {p}=brush(hip);
    const x=-48-lag*.86,y=58-lag*.94;
    p(black,-13,-9,-28,11,x-4,y-8,x+4,y-12,x-7,y+6,x+16,y-4,x+20,y+4,-9,34,8,28,13,2);
    p(dark,-8,-4,-22,11,x-2,y+2,x+17,y-8,x+21,y,-14,18);
    p(red,-13,4,-23,22,x+5,y-4,x+28,y-18,x+23,y-6,-8,21);
    p(shadow,-17,-7,-30,16,x-2,y-11,x+13,y-16,x+6,y-5,-9,21,3,3);
    p(cloth,-14,-7,-28,13,x+4,y-14,x+18,y-20,-21,17);
    p(light,-17,-5,-35,19,x+12,y-19,-22,6);
    p(red,-16,-3,-22,13,x+8,y-9,-17,18);
    p(hot,-17,-2,-22,13,x+20,y-17,-21,9);
    const tx=-70-.4*lag,ty=16-.9*lag;
    p(dark,-10,-5,-27,1,tx+12,ty-5,tx-7,ty+5,tx+14,ty+1,tx+5,ty+9,-34,12,-10,5);
    p(red,-12,-4,-29,2,tx+13,ty-4,tx-3,ty+3,tx+23,ty-1,-25,7);
    p(hot,-13,-3,-30,4,tx+5,ty,-36,3);
}
export const drawCut=(v,i)=>{
    const [x,y,lean,hx,hy,degrees,ex,ey,heel,turn,lag,nod]=v;
    const j=Object.fromEntries(ref.points.map((name,n)=>{
        const [px,py]=ref.plans.idle.drawings[0].guide[n];return [name,[px-220,py-280]];
    }));
    j.Hips=[x,y];j.Spine2=[x+lean*.66,y-32+lean*.14];
    j.Neck=[x+lean,y-47+lean*.15];j.Head=[x+lean+5,y-55+lean*.15];
    j.LeftUpLeg=[x+4,y+5];j.RightUpLeg=[x-4,y+5];
    const h=[hx,hy],a=degrees*rad;
    const shoulder=[j.Spine2[0]-9+turn*.48+Math.max(0,-hy-112)*.13,j.Spine2[1]-5+Math.min(0,(hy+92)*.14)];
    const other=[j.Spine2[0]+11-turn*.3,j.Spine2[1]-6+Math.min(0,(hy+92)*.09)];
    const backHand=offset(h,a,-20);
    // Keep the far elbow out as the hilt travels past the chest.
    const span=dist(other,backHand);
    const elbow=offset(mix(other,backHand,.5),angle(other,backHand)+Math.PI*.5,
        Math.min(24,Math.sqrt(Math.max(0,30**2-span**2*.25))));
    // Preserve a readable cuff as the far hand crosses the torso.
    const folded={0:[38,-98],1:[36,-96],2:[34,-94],3:[36,-109],4:[30,-99],
        17:[21,-93],18:[22,-95],19:[31,-93],20:[36,-93],21:[38,-95],22:[38,-98]};
    const main=[shoulder,[ex,ey],h],off=[other,folded[i]??elbow,backHand];
    const front=[[27+x*.82,-45+(y+80)*.25],[33,-11]];
    const pivot=[-19,-1],heelAngle=heel*rad;
    const boot=offset(pivot,Math.atan2(-10,-17)+heelAngle,Math.hypot(17,10));
    const back=[[-18+.72*x,-43+(y+80)*.26],boot];
    const cut={torso:.74,waist:.73,knee:.72,boot:.85,core:10+turn*.36,nod:nod*rad,front,back,heel:heelAngle,
        coat:args=>coat(args,lag),arm,leg,weapon,trail:poly=>trail(i,poly)};
    const swordStudy={main,off,angle:a,cut};
    const buf=paint(j,{state:'hp',phase:'study',weight:0,frame:i,swordStudy});
    return {buf,main,off,front,back,tip:tip(v)};
};
export const cuts=poses.map(drawCut);
assert.equal(cuts.length,23);
assert.deepEqual(cuts[0].buf,cuts.at(-1).buf);
for(const f of cuts){
    assert.ok(Math.abs(dist(f.main[2],f.off[2])-20)<1e-6);
    assert.deepEqual(f.front[1],[33,-11]);
    assert.ok(f.tip[1]<-2);
}
