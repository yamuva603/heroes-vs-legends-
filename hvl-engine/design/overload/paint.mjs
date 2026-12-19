import {canvas} from './pixels.mjs';

const ink=0x100c1b,black=0x211a2b,cloth=0x392d43,lit=0x58465c,edge=0x806177,
    steel=0x6f5a72,silver=0xbca4b3,bright=0xefe1dc,white=0xfff9e8,
    wine=0x550d2a,red=0xb00833,fire=0xf21839,heat=0xff7553,
    shade=0x9c473c,skin=0xe58c5b,light=0xffc086;
const add=([x,y],dx,dy)=>[x+dx,y+dy];
const mix=([x,y],[a,b],t)=>[x+(a-x)*t,y+(b-y)*t];
const direction=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const unit=(angle,r=1)=>[Math.cos(angle)*r,Math.sin(angle)*r];

export function paint(j,{state:s,phase,frame,weight:t,air,swordStudy}){
    const {poly,disk,finish}=canvas();
    const cut=swordStudy?.cut;
    // The generic uppercut starts standing. Coil into the crouching input and
    // push through the knees while leaving the boot anchor in place.
    if(s==='crouch-hp'){
        const load=(1-t)*(phase==='startup'?1:.63);
        for(const key of Object.keys(j)){
            if(/Foot|Toe/.test(key))continue;
            if(key==='RightLeg')j[key]=mix(j[key],[8,-15],load);
            else if(key==='LeftLeg')j[key]=mix(j[key],[30,-42],load);
            else j[key]=add(j[key],/Hips|UpLeg/.test(key)?-6*load:6*load,34*load);
        }
    }
    const prone=['knockdown','recovery-roll'].includes(s);
    const drift=Math.sin(frame*Math.PI/8),wind=air||s.includes('dash')||s==='piston-rush';
    const strike=phase==='contact',kick=/[lh]k$/.test(s),grab=s.includes('throw');
    // Draw a motif in its own local coordinate system.
    function brush(at,a=0,sx=1,sy=1){
        const c=Math.cos(a),d=Math.sin(a);
        const pt=(x,y)=>add(at,x*sx*c-y*sy*d,x*sx*d+y*sy*c);
        function p(col,...v){
            const path=[];
            for(let i=0;i<v.length;i+=2)path.push(pt(v[i],v[i+1]));
            poly(col,...path);
        }
        return {p,pt};
    }
    function gem(at,r){
        for(const [f,col] of [[1,ink],[.87,silver],[.71,wine],[.59,fire],[.38,heat],[.23,white]])disk(at,r*f,col);
        disk(add(at,-r*.23,-r*.27),1.2,white);
    }
    function segment(a,b,w,v,metal=false,far=false){
        const len=Math.hypot(a[0]-b[0],a[1]-b[1]);
        const {p}=brush(a,direction(a,b));
        const [dark,mid,hi,shine]=metal?[cloth,steel,far?edge:silver,far?silver:bright]:[black,cloth,far?cloth:lit,far?lit:edge];
        disk(a,w,ink);disk(b,v,ink);
        p(ink,-1,-w,len*.46,-w-1,len+1,-v,len+1,v,len*.38,w+1,-1,w);
        disk(a,w-1,dark);disk(b,v-1,dark);
        p(dark,0,-w+1,len*.4,-w,len,-v+1,len,v-1,len*.42,w,0,w-1);
        p(mid,-2,-w*.65,len*.43,-w,len-2,-v+1,len-1,0,len*.62,v*.46,0,w*.54);
        p(hi,-1,-w*.62,len*.38,-w,len*.83,-v*.76,len*.52,-w*.32,2,0);
        p(shine,0,-w*.57,len*.38,-w,len*.33,-w+2);
        p(ink,len*.34,w,len*.65,0,len*.54,w*.78);
        if(metal){
            p(wine,1,-3,len*.6,-1,len-1,-3,len-2,2,len*.4,3);
            p(fire,2,-2,len-3,-1,len*.38,1);
            p(bright,len*.14,-2,len*.49,-1,len*.16,0);
            p(silver,len-5,-v-1,len-2,-v-1,len-2,v,len-5,v);
        }
    }
    const hip=j.Hips,neck=j.Neck,chest=j.Spine2;
    const tilt=direction(hip,neck)+Math.PI/2;
    const head=add(j.Head,0,-2);
    const stance=['idle','block','walk','back-walk','dash','backdash'].includes(s);
    // The coat splits around the legs and streams back with momentum.
    function coat(){
        if(prone)return;
        if(cut)return cut.coat({brush,hip,poly});
        const {p}=brush(hip,(wind ? .93 : .34)+drift*.11+.23*t);
        const L=Math.min(72,Math.max(33,-hip[1]-10));
        p(ink,-18,-10,-33,18,-47,L*.76,-39,L*.65,-46,L,-26,L*.73,-20,L+2,-11,L*.67,6,L*.8,15,8);
        p(wine,-12,-7,-29,26,-40,L-5,-26,L*.63,-20,L-3,-12,L*.45,1,L*.73,9,4);
        p(red,-15,4,-24,36,-37,L-11,-27,L*.55,-19,L-9,-11,L*.47);
        p(black,-12,-8,-31,19,-44,L*.71,-29,L*.53,-33,L*.69,-10,L*.46,4,0);
        p(cloth,-15,-3,-32,24,-39,L*.61,-28,L*.46,-26,L*.56,-13,18);
        p(fire,-15,2,-22,L*.37,-36,L*.61,-25,L*.34);
        p(red,-12,-3,-34,7,-56,11+6*drift,-47,14,-65,23+6*drift,-38,17,-13,12);
        p(fire,-20,4,-45,11,-31,6);
    }
    function leg(side,far){
        const lead=side==='Left',a=j[side+'UpLeg'];
        let k=add(j[side+'Leg'],lead?5:-6,0),foot=j[side+'Foot'];
        const raised=lead&&kick&&t>.1,step=s.includes('walk');
        if(!air&&!prone&&!raised){
            foot=[foot[0]+(lead?7:-7),step?Math.min(-11,foot[1]): -11];
            if(!step)k=add(k,0,(-11-j[side+'Foot'][1])*.45);
        }
        if(!air&&!prone)k[1]=Math.min(-14,k[1]);
        if(cut)[k,foot]=lead?cut.front:cut.back;
        if(s==='reactor-stomp'){
            if(lead)foot=mix(foot,[30,-18],t);
            else k=add(k,-8*t,-11*t);
        }
        if(raised&&s==='air-hk')foot=add(foot,0,31*t);
        if(raised&&s==='crouch-hk')foot=add(foot,10*t,13*t);
        if(raised&&s==='lk')k=add(k,7*t,-7*t);
        if(lead&&s==='air-lk'){
            // Open the projected knee away from the torso so both boots read.
            const drive=Math.min(1,t*1.6);
            k=mix(k,[44,-84],drive);
            foot=mix(foot,[31,-52],drive);
        }
        if(cut)cut.leg({a,k,foot,far,brush,disk});
        else{
            segment(a,k,14,10,false,far);
            segment(k,foot,10,7,true,far);
        }
        const knee=brush(k,direction(k,foot)-Math.PI/2,cut?.knee??1,cut?.knee??1);
        knee.p(ink,-10,-5,2,-11,12,-6,9,6,2,12,-9,5);
        knee.p(steel,-9,-4,2,-9,10,-5,7,5,2,10,-8,4);
        knee.p(far?edge:silver,2,-9,10,-5,7,5,2,10,-2,-1);
        knee.p(bright,-8,-4,2,-9,9,-5,1,-6);
        knee.p(red,1,-4,6,-2,3,4);
        const angle=s==='air-lk'&&lead ? .45 : s==='reactor-stomp'&&lead ? .16 : raised&&s.includes('hk')?-.2:
            raised||air||prone?direction(j[side+'Foot'],j[side+'Toe_End']):lead?0:.02;
        const boot=brush(foot,cut?(lead?0:cut.heel):angle,cut?.boot??1,1);
        const {p}=boot;
        p(ink,-8,-7,5,-9,13,-3,21,0,23,6,20,10,-9,10);
        p(black,-7,-5,5,-7,11,-2,19,1,21,7,-7,7);
        p(red,-5,-4,4,-7,13,1,5,1);
        p(steel,6,6,10,-1,18,0,21,4,20,7);
        p(far?edge:silver,9,4,12,0,18,1,20,4);
        p(bright,12,1,16,1,17,3,11,2);
        p(edge,-7,6,19,7,17,8,-7,8);
        disk(foot,4,ink);disk(foot,3,steel);disk(add(foot,-1,-1),1.5,bright);
    }
    function torso(){
        if(cut)segment(hip,neck,11,12);
        else segment(hip,neck,16,17);
        const {p,pt}=brush(chest,tilt,cut?.torso??1);
        p(ink,-23,-10,-15,-16,13,-14,23,-3,19,14,12,28,-13,30,-21,10);
        p(black,-20,-9,-12,-14,11,-12,21,-3,18,13,10,26,-12,26);
        p(cloth,-13,-10,4,0,6,14,-10,7,-16,2);
        p(lit,-8,-9,3,-3,6,3,-7,-2);
        p(cloth,8,-6,17,-8,20,0,15,10,9,13);
        p(wine,-14,-12,-3,-9,10,4,15,23,5,16);
        p(fire,-10,-10,9,2,11,9,5,3);
        p(steel,-10,9,6,17,11,14,8,21,-8,15);
        p(silver,-5,11,6,17,9,16,7,19);
        p(ink,-9,17,6,23,11,20,9,25,-11,23);
        gem(pt(cut?cut.core:11,2),cut?6:8);
        p(ink,-9,-1,-23,-25,-5,-22,7,-13,20,-20,15,-5,9,0);
        p(red,-7,-5,-20,-23,-5,-20,7,-10,19,-18,12,-4);
        p(fire,-19,-22,-6,-20,3,-13,-10,-18);
        p(black,-6,-6,-15,-18,-2,-14,8,-6,14,-11,11,-2);
        const belt=brush(hip,tilt*.45,cut?.waist??1);
        belt.p(ink,-19,-8,18,-7,17,5,1,9,-18,5);
        belt.p(red,-18,-6,17,-5,15,2,3,5,-17,2);
        belt.p(lit,-18,-5,13,-3,9,2,-18,0);
        belt.p(black,-16,1,13,1,10,4,-14,4);
        for(let x of [-14,-6,3])belt.p(silver,x,-5,x+3,-5,x+2,-2,x,-2);
        gem(belt.pt(11,-1),cut?4.5:6);
        belt.p(wine,8,5,15,3,13,20,5,28,7,18,3,21);
        belt.p(fire,11,5,14,4,11,17,7,22);
    }
    function face(){
        const {p,pt}=brush(head,cut?cut.nod:prone?tilt:tilt*.38);
        p(ink,-11,-9,10,-12,15,-4,14,2,17,6,14,6,12,13,7,14,-5,9,-10,3);
        p(shade,-9,-5,11,-8,13,1,12,10,9,12,4,11,-7,5);
        p(skin,-4,-3,10,-9,13,2,16,5,13,5,11,12,6,11,0,5);
        p(light,3,0,13,-3,12,3,15,5,12,5,11,11,7,10,4,6);
        p(ink,2,-3,13,0,12,3,7,3);
        p(white,5,0,12,1,11,3,8,2);
        disk(pt(10,1),1.6,fire);disk(pt(10,1),.7,wine);
        p(ink,7,8,13,7,12,8);
        p(ink,-7,10,-15,10,-11,6,-22,7,-15,0,-27,-3,-18,-7,-25,-12,-13,-11,-18,-19,-3,-15,-8,-23,5,-18,9,-13,13,-21,14,-11,20,-12,16,-7,19,0,13,-5,9,1,8,-7,1,1,1,7,-4,1);
        p(black,-10,8,-7,3,-18,5,-10,-2,-24,-4,-13,-6,-21,-11,-10,-10,-15,-17,2,-12,-5,-21,8,-12,12,-17,12,-9,17,-10,14,-7,17,-3,11,-7,10,-3,8,-10,1,-1,0,4,-4,-2);
        p(cloth,-21,-4,-8,-7,4,-12,-4,-5,-12,-3);
        p(lit,-19,-10,-6,-10,1,-12,-7,-8);
        p(cloth,-11,-15,3,-13,6,-10,-3,-12);
        p(cloth,-16,4,-5,-5,6,-9,-3,-1);
        p(lit,-11,1,-4,-5,3,-7);
        p(red,-18,-5,-4,-10,6,-11,-3,-7);
        p(fire,-11,-7,-4,-10,5,-11,-3,-9);
        p(fire,-3,-19,5,-15,7,-11,3,-15);
        p(red,-1,1,6,-10,8,-10,5,-4);
        p(fire,3,-5,8,-10,5,-5);
        p(fire,10,-10,14,-6,15,-4,12,-6);
        p(skin,-6,1,-4,0,-1,5,-4,5);
        p(light,-6,1,-4,0,-3,2);
    }
    function arm(side,far){
        const right=side==='Right',sign=right?-1:1;
        let a=add(j[side+'Arm'],sign*6,2),e=add(j[side+'ForeArm'],sign*9,0),h=j[side+'Hand'];
        const casting=['special','pulse-beam','pulse-blast'].includes(s);
        const reaching=grab||casting||/[lh]p$/.test(s)||s==='piston-rush'||s==='reactor-charge';
        const guard=s.startsWith('block');
        const ready=prone||s.startsWith('reaction')||s==='hit'||s==='rise'||guard?0:1-(reaching?t:0);
        if(right){
            // Lower the sword arm from the unarmed guard, then drive from the shoulder.
            h=mix(h,add(hip,-31+drift*3+(h[0]-hip[0])*.37,-8+drift*2),ready);
            e=mix(e,add(a,-13+drift,20),ready);
            if(guard)h=add(h,12,0);
            if(reaching){
                const target=grab?[46,-98]:({
                    special:[66,-112],'pulse-beam':[70,-109],'pulse-blast':[42,-163],'reactor-charge':[46,-99],
                    lp:[65,-114],hp:[74,-115],'crouch-lp':[66,-68],'crouch-hp':[31,-143],
                    'air-lp':[73,-123],'air-hp':[53,-56],'piston-rush':[78,-113]
                })[s];
                if(target){
                    h=mix(h,target,t);
                    a=mix(a,add(chest,8,0),t);
                    e=mix(e,add(mix(a,h,.48),-2,s==='crouch-hp'?21:5),t);
                }
            }
        }else{
            if(stance)h=add(h,6,-3);
            if(casting||grab){
                h=mix(h,grab?[54,-110]:s==='pulse-blast'?[31,-97]:s==='special'?[32,-93]:[59,-124],t);
                e=mix(e,add(mix(a,h,.5),1,7),t);
            }
        }
        if(swordStudy){
            [a,e,h]=right?swordStudy.main:swordStudy.off;
        }
        const weapon=right&&!prone&&!grab&&!casting&&!guard&&!s.startsWith('reaction');
        let angle=2.28+.08*drift;
        if(reaching)angle+=(s==='crouch-hp'?2.05:s==='air-hp'?-1.54:s==='lp'||s.endsWith('-lp')?-.64:s==='reactor-charge'?-.88:-2.34)*t;
        if(swordStudy)angle=swordStudy.angle;
        if(weapon&&swordStudy){
            const {p}=brush(h,angle);
            // A continuous hilt and an invariant tip, measured from the grip.
            p(ink,-22,-3,12,-4,64,-4,73,-2,63,4,11,5,-22,3);
            p(wine,-19,-2,12,-2,12,2,-19,2);
            for(let x=-17;x<=4;x+=4)p(red,x,-2,x+2,-2,x+4,2,x+2,2);
            p(silver,-22,-3,-18,-4,-18,4,-22,3);
            p(red,10,-3,65,-3,72,-2,62,3,11,4);
            p(fire,13,-2,68,-2,61,2,13,3);
            p(white,14,0,70,-2,61,1,13,2);
            p(steel,12,-12,14,-10,11,0,14,10,12,12,7,4,7,-4);
            p(bright,12,-12,10,-1,7,-4);
            p(silver,8,2,13,10,9,7);
        }else if(weapon){
            // Keep the point off the ground, even in the low guard.
            const limit=Math.asin(Math.max(0,Math.min(1,(-h[1]-6)/71)));
            if(Math.sin(angle)>Math.sin(limit))angle=angle>Math.PI/2?Math.PI-limit:limit;
            const {p}=brush(h,angle);
            const L=73-(s==='hp'||s==='piston-rush'?39:s==='crouch-hp'?35:0)*t;
            p(ink,-14,-3,15,-4,L-13,-3,L,0,L-15,4,14,4,-14,3);
            p(wine,9,-4,L-11,-3,L-1,0,L-12,3,9,4);
            p(fire,10,-3,L-14,-2,L-2,0,L-14,2,10,3);
            p(white,12,-1,L-18,-1,L-5,0,L-20,1,12,1);
            p(silver,8,-10,12,-10,12,10,8,10);
            p(steel,10,-9,12,-9,12,10,10,10);
            p(red,-12,-1,10,-1,10,1,-12,1);
        }
        segment(a,e,10,8,false,far);
        segment(e,h,9,6,true,far);
        const {p,pt}=brush(a,tilt*.5);
        for(let i=2;i>=0;i--){
            const y=i*6-12;
            p(ink,-15,y-2,-6,y-4,6,y-3,13,y+3,8,y+8,-10,y+12);
            p(steel,-13,y-1,-6,y-3,6,y-2,11,y+3,7,y+7,-9,y+10);
            p(far?edge:silver,-11,y,-5,y-2,6,y-2,11,y+3,6,y+6,-6,y+6);
            p(far?silver:bright,-12,y,-5,y-3,6,y-2,11,y+3,3,y,-4,y+1);
            p(cloth,-11,y+3,4,y+7,-9,y+9);
        }
        gem(pt(6,0),4);
        disk(h,8,ink);disk(h,6.8,black);
        const glove=brush(h,right&&swordStudy?angle-Math.PI/2:direction(e,h));
        glove.p(cloth,-5,-3,0,-6,5,-5,6,2,2,4,-4,2);
        glove.p(silver,-4,-4,0,-6,4,-5,5,-2,-2,-2);
        for(let i=-2;i<5;i+=3)glove.p(steel,i,0,i+2,0,i+1,4,i,3);
        if(right&&swordStudy){
            const grip=brush(h,angle);
            for(let x=-6;x<=3;x+=3){
                grip.p(ink,x,-4,x+3,-4,x+3,4,x,4);
                grip.p(steel,x,-4,x+2,-4,x+2,2,x,3);
                grip.p(silver,x,-4,x+2,-4,x+2,-2,x,-1);
            }
            grip.p(black,-7,0,2,1,6,5,0,7,-6,4);
            grip.p(edge,-4,1,2,2,4,4,0,4);
        }
        if(weapon)gem(add(h,...unit(angle,10)),4.5);
        if(casting&&strike&&right)gem(add(h,9,-1),10);
    }
    coat();
    if(cut)cut.trail(poly);
    if(swordStudy?.arc){
        const [start,end]=swordStudy.arc;
        const tip=add(swordStudy.main[2],...unit(swordStudy.angle,72));
        const pivot=add(tip,...unit(end,-96));
        const arc=(r,w,col)=>{
            const outer=[],inner=[];
            for(let i=0;i<=32;i++){
                const u=i/32,a=start+(end-start)*u;
                outer.push(add(pivot,...unit(a,r)));
                inner.unshift(add(pivot,...unit(a,r-w*Math.sin(u*Math.PI*.84))));
            }
            poly(col,...outer,...inner);
        };
        arc(97,11,wine);arc(96,7,fire);arc(95,3,white);
    }
    leg('Left',true);
    leg('Right',false);
    if(cut){
        const draw={brush,poly,disk,gem};
        cut.arm(draw,swordStudy.off,true);
        torso();
        face();
        cut.arm(draw,swordStudy.main,false);
        cut.weapon(draw,swordStudy);
        return finish(false);
    }
    arm('Left',true);
    torso();
    face();
    arm('Right',false);
    return finish(!air);
}
