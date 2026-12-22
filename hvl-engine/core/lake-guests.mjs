// Lake-only animation. Coordinates are in a 96 x 124 cel, rooted at
// the feet. Keep a small set of exposures so hit-stop freezes the crowd.
const fabrics=[
    ['#573046','#b4516a','#f28b91','#ffe4cf'],
    ['#193355','#39619a','#699ed3','#d4f1ff'],
    ['#174450','#378a91','#7ec4c1','#e7fbde'],
    ['#473456','#835e99','#bb91cf','#ffe5ff'],
    ['#422337','#92334b','#dc5b5b','#ffdaa0'],
    ['#544755','#c7aca2','#ffdfbf','#884953'],
    ['#273849','#54687b','#91adc0','#ffe9b1'],
    ['#3f315d','#67518e','#9983bf','#ffdd82']
];
const skin=[['#bb6746','#ffbd89'],['#854435','#ce8354'],['#a95e51','#ffcfaa']];
const hair=[['#241c2d','#503241'],['#432331','#a75432'],['#1b1b2d','#3e4259'],['#644139','#c69257']];
const ink='#18192c';
const cache=new Map();
const stride=[
    [14,-34,21,-10], [12,-28,14,-4], [5,-23,1,-4], [-4,-23,-13,-5],
    [-10,-26,-28,-12], [-7,-28,-29,-23], [6,-32,-16,-24], [17,-39,7,-20]
];

export function guestFrame(look,action,frame){
    const key=[look,action,frame].join('/');
    if(cache.has(key))return cache.get(key);
    const tile=document.createElement('canvas');tile.width=96;tile.height=124;
    const c=tile.getContext('2d');c.translate(48,122);
    const running=action==='run',t=frame*Math.PI/4,wave=Math.sin(t);
    const fear=running?0:[0,.14,.42,.8,1,.85,.54,.16][frame];
    const [dark,base,light,trim]=fabrics[look], [shade,face]=skin[look%3], [locks,shine]=hair[look%4];
    const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
    function poly(color,...pts){
        c.beginPath();c.fillStyle=color;
        for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
        c.closePath();c.fill();
    }
    function line(color,width,x,y,u,v){
        c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';
        c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    }
    const drop=running?Math.cos(t*2)*2:fear*(action==='duck'?19:6);
    const hip=-51+drop;
    // Folded knees under the ducking guests, alternating push-off and
    // airborne poses for the runners. Cuffs and slippers track each ankle.
    function limb(x,y,u,v,far,sleeve=false){
        c.save();c.translate(x,y);c.rotate(Math.atan2(y-v,x-u)+Math.PI/2);
        const len=Math.hypot(x-u,y-v);
        if(sleeve)c.scale(.82,1);
        poly(ink,-6,-1,-3,-5,4,-5,7,0,5,len*.6,7,len-4,5,len+3,-5,len+3,-7,len-5,-6,len*.6,-8,4);
        poly(dark,-5,0,-2,-4,3,-4,6,0,4,len*.6,6,len-4,4,len+2,-4,len+2,-6,len-5,-5,len*.6,-7,4);
        poly(far?dark:base,-3,-2,3,-3,5,2,3,len*.65,5,len-3,-3,len,-1,len-6,-5,len-8,-2,len*.5,-4,4);
        poly(far?base:light,2,-2,5,1,3,len*.65,2,len*.4,0,len*.5);
        poly(dark,-5,len-9,3,len-6,-4,len-5);
        if(look%2===0)rect(trim,1,0,1,len);
        else for(let j=4;j<len-3;j+=8)rect(trim,j%16===4?-2:1,j,2,2);
        rect(trim,-5,len-3,11,2);rect(dark,-5,len-6,11,1);c.restore();
    }
    for(const s of [1,-1]){
        const [kx,ky,ax,ay]=running?stride[(frame+(s===1?4:0))%8]:
            [s*9+drop*.75,-25+drop*.49,s*11,-5];
        limb(s*5,hip,kx,ky,s===1);limb(kx,ky,ax,ay,s===1);
        poly(ink,ax-6,ay-1,ax+5,ay-2,ax+12,ay+1,ax+12,ay+4,ax-5,ay+5);
        rect(light,ax-5,ay,15,3);rect(trim,ax+1,ay-2,7,4);rect(dark,ax-5,ay+3,16,1);
    }
    c.translate(0,hip);c.rotate(running?.27:action==='duck'?.08+fear*.35:-.1-fear*.17);
    const arm=(s,far)=>{
        let ex,ey,hx,hy;
        if(running){
            const swing=s*Math.cos(t);
            ex=s*4+17*swing;ey=-15-6*Math.abs(swing);hx=ex+12;hy=ey-3-12*swing;
        }else if(action==='duck'){
            ex=s*20;ey=-31-6*fear;hx=s*7;hy=-45-3*fear;
        }else if(action==='shield'){
            ex=s*16+8;ey=-18-7*fear;hx=10+s*7+fear*11;hy=-34-9*fear;
        }else{
            ex=s*(15+4*fear);ey=-18-3*fear;hx=4+s*7;hy=-37+wave*2;
        }
        limb(9*s,-29,ex,ey,far,true);limb(ex,ey,hx,hy,far,true);
        rect(ink,hx-3,hy-6,7,9);rect(shade,hx-2,hy-5,5,7);
        rect(face,hx-2,hy-6,4,6);
        if(action==='shield')for(let i=0;i<3;i++)rect(face,hx-2+i*2,hy-9+i%2,1,5);
    };
    if(running)arm(1,true);
    if(look%2===1)poly(locks,-7,-46,-15,-38,-16-wave*3,-22,-7,-26,1,-45);
    // Loose pajama shirt with contrasting piping, collar and buttons.
    poly(ink,-14,-29,-7,-35,7,-35,14,-28,12,-14,16,6,-15,6,-12,-12);
    poly(base,-12,-28,-6,-33,6,-33,12,-27,10,-12,14,4,-13,4,-10,-14);
    poly(dark,-12,-28,-4,-16,-8,-10,6,-5,-10,-4,-12,2,-10,-14);
    if(look%2===0){
        for(let i=-6;i<=10;i+=5)rect(light,i,-26,2,28);
    }else{
        for(let i=0;i<4;i++)for(let j=0;j<3;j++)rect(trim,-8+j*7+i%2*2,-26+i*7,2,2);
    }
    rect(trim,-13,1,27,2);rect(dark,3,-25,2,26);
    for(let y=-19;y<=-4;y+=7)rect(trim,3,y,2,2);
    poly(trim,-7,-33,2,-25,-3,-20,-10,-30);poly(trim,6,-33,3,-25,8,-21,11,-30);
    rect(shade,-3,-39,9,9);
    // Raised brows, open jaw and visible whites, including in profile.
    c.save();c.translate(2,-44+Math.round(wave));c.rotate(action==='duck'?.32:-fear*.23);
    poly(ink,-10,-6,-4,-12,6,-11,11,-7,10,6,6,12,-1,12,-9,4);
    poly(shade,-8,-6,8,-7,10,4,6,10,1,10,-6,5);
    poly(face,-3,-6,8,-6,10,3,7,9,2,9,-3,4);
    rect(face,-8,0,4,5);
    for(const x of [-1,6]){
        rect(ink,x-1,-2,5,5);rect('#fff8df',x,-2,4,4);rect(ink,x+2,-1,2,3);
        line(locks,1.6,x,-4,x+3,-6);
    }
    rect(ink,2,4,6,fear>.35?7:5);rect('#ffe5d0',3,4,4,1);rect('#d75a60',3,fear>.35?9:7,4,2);
    poly(locks,-10,5,-12,-4,-9,-10,-2,-13,8,-12,12,-6,7,-7,3,-4,3,-8,-4,-3,-6,3,-7,-1);
    poly(shine,-9,-6,-5,-10,3,-11,-3,-8,-2,-6);
    if(look===1||look===4||look===7){
        poly(dark,-10,-7,-5,-17,-15,-12,-19,-6,-15,-21,0,-22,10,-11);
        poly(base,-10,-9,-5,-17,-13,-14,-1,-21,6,-15,9,-9);
        rect(trim,-11,-11,22,4);rect('#fff1d0',-22,-9,7,7);
    }
    c.restore();
    if(!running)arm(1,false);
    arm(-1,false);
    cache.set(key,tile);return tile;
}
