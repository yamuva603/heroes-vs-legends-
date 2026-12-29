export function draw(c,q,t,rig){
    const {hip,chest,head,hips,knees,feet,shoulders,elbows,hands,tip,trail,twist}=q;
    const ink='#110e20',shadow='#211932',dark='#352943',lit='#584561',skin='#ae6955',gold='#efb356',violet='#8643ae';
    function line(color,w,...pts){
        c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
        c.lineWidth=w;c.strokeStyle=color;c.stroke();
    }
    function poly(color,...pts){
        c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
        c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=1;c.stroke();
    }
    function dot([x,y],r,col){
        c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill();
    }
    const add=([x,y],a,b)=>[x+a,y+b];
    c.lineCap='round';c.lineJoin='round';
    function limb(a,b,w,col){
        line(ink,w+2,a,b);line(col,w,a,b);line(lit,w*.22,add(a,-w*.24,0),add(b,-w*.24,0));
    }
    for(let n=0;n<2;n++){
        const points=Array.from({length:8},(_,k)=>add(hip,-k*(9+trail/7),n*6+Math.sin(t*.23-k*.73+n)*k*1.4+k*(n?4:1)));
        line(ink,6,...points);line(n?'#562e79':violet,4,...points);
    }
    for(const i of [1,0]){
        const h=hips[i],k=knees[i],f=feet[i];
        limb(h,k,23,i?shadow:dark);limb(k,add(f,0,-10),18,i?shadow:dark);
        line(ink,4,add(h,-3,0),add(k,-6,-2),add(f,-6,-12));
        line('#735186',1,add(k,-7,-4),add(f,-6,-15));
        limb(add(f,0,-12),f,11,ink);
        poly(shadow,add(f,-6,-5),add(f,5,-5),add(f,14,3),add(f,13,7),add(f,-7,7));
        line(gold,1,add(f,-4,-8),add(f,5,-6));line(lit,2,add(f,6,1),add(f,12,3));
    }
    function arm(i){
        const [a,b,d]=[shoulders[i],elbows[i],hands[i]];
        line(ink,14,a,b);line('#814636',11,a,b);line(skin,5,add(a,-2,-1),add(b,-2,-1));
        limb(b,d,10,dark);
        line(violet,7,add(b,(d[0]-b[0])*.56,(d[1]-b[1])*.56),d);
        dot(d,6,ink);dot(d,4,skin);
        if(i)line(skin,4,d,add(d,3,-7));
    }
    arm(1);
    poly(dark,add(chest,-17,-7),add(chest,15,-8),add(chest,18,9),add(hip,12,1),add(hip,-14,1),add(chest,-19,8));
    line(ink,8,add(chest,-10,4),add(hip,-6,-9));line(lit,2,add(chest,4,10),add(hip,4,-9));
    line(gold,1.5,add(chest,-11,-6),add(chest,7,4),add(hip,9,-5));
    line(ink,11,add(hip,-14,0),add(hip,13,0));line(violet,7,add(hip,-14,0),add(hip,13,0));
    const buckle=add(hip,5+twist*4,0);
    poly('#562676',buckle,add(buckle,6,37),add(buckle,-6,44),add(buckle,-3,3));
    line(gold,1,buckle,add(buckle,6,37),add(buckle,-6,44));dot(buckle,5,gold);dot(buckle,2,shadow);
    line(ink,14,chest,head);
    poly(skin,add(head,-9,-10),add(head,9,-8),add(head,11,2),add(head,8,3),add(head,7,11),add(head,-6,8));
    dot(add(head,-4,-5),12,ink);
    for(let k=0;k<6;k++){
        const a=add(head,9-k*2,-7-k*.7),b=add(head,-5,-14+k),d=add(head,-15-k*2-trail*.28,-9+k*3+Math.sin(t*.22-k)*2);
        line(ink,5,a,b,d);line('#663782',1.5,a,b,d);
    }
    line(ink,2,add(head,3,-2),add(head,9,0));dot(add(head,7,1),1,'#eda6ff');
    dot(add(head,-6,6),1.8,gold);
    const grip=hands[0],handle=add(grip,(grip[0]-tip[0])*.26,(grip[1]-tip[1])*.26);
    line(ink,6,handle,tip);line('#7736ae',4,grip,tip);line('#edc8ff',1.4,add(grip,1,1),tip);
    line(gold,3,add(grip,-8,3),add(grip,4,11));arm(0);
    if(rig){
        for(const i of [0,1]){
            line('#6affed',1,feet[i],knees[i],hips[i],hip,chest,shoulders[i],elbows[i],hands[i]);
            for(const p of [feet[i],knees[i],hips[i],shoulders[i],elbows[i],hands[i]])dot(p,2,'#affff5');
        }
        line('#fff',1,hips[0],hips[1]);line('#fff',1,shoulders[0],shoulders[1]);
    }
}
