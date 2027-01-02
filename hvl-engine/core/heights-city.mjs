// Heights for the built stages: Tokyo Station, Night Rooftop, Underground Arena
// and Sunset Ruins. Contract: docs/ARCADE_MOTION.md.
//
// Everything is laid out in stage pixels, WIDE across and TALL down, with y=0 at
// the very top and y=TALL on the seam with the picture. Screen pixels are the
// same multiple of a stage pixel both ways, so a circle here is a circle there.
// The life bars and the camera leave about y=160 to 400 clear at the top of a
// super jump, so that band holds the shapes that matter. Where the picture's own
// upper sky is empty, front(c,view) draws over the picture itself; it takes the
// same view as animate() but comes after the picture, at every lift.
// Things that move are drawn once to a small canvas and only copied each frame.
import {brushSteps} from './paint-finish.mjs';
import {PALETTE_LEVELS,STAGE_PAINTERS} from './stage-painters.mjs';

const WIDE=1816,TALL=320,TAU=Math.PI*2;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const HEAVY='900 16px "Arial Black","Segoe UI Black",system-ui,sans-serif';

function random(seed){
    let a=seed>>>0;
    return ()=>{a=a+0x6d2b79f5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
}
const wrap=(n,span)=>((n%span)+span)%span;
const canvasOf=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.ceil(w),height:Math.ceil(h)});
function shade(c,x0,y0,x1,y1,...colors){
    const g=c.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((color,i)=>Array.isArray(color)?g.addColorStop(...color):g.addColorStop(i/(colors.length-1),color));
    return g;
}
function glow(c,x,y,r,color,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function disc(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
function shape(c,points,fill,line,width=2){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.lineJoin='round';c.stroke();}
}
function box(c,x,y,w,h,fill,line,width=2){
    c.fillStyle=fill;c.fillRect(x,y,w,h);
    if(line){c.strokeStyle=line;c.lineWidth=width;c.strokeRect(x,y,w,h);}
}
// The pictures' own pixel finish (stage-painters.mjs, pixelate): the same colour
// steps, ordered dither and grain, so the heights are not smoother than the stage.
function finish(...args){for(const _ of finishSteps(...args));return args[0];}
function* finishSteps(canvas,{levels=PALETTE_LEVELS,grain=4,strokes}={},seam=null){
    const c=canvas.getContext('2d'),{width:w,height:h}=canvas,image=c.getImageData(0,0,w,h),d=image.data;
    yield* brushSteps(image,{...strokes,seam});
    const step=255/(levels-1),values=new Uint8ClampedArray(levels+2);
    for(let i=0;i<values.length;i++)values[i]=Math.round(i*step);
    let seed=5;
    for(let y=0,i=0;y<h;y++){if(y%60===0)yield;for(let x=0;x<w;x++,i+=4){
        if(!d[i+3])continue;
        seed=Math.imul(seed,1103515245)+12345|0;
        const noise=((seed>>>16&255)/255-.5)*grain,nudge=((BAYER[(y&3)*4+(x&3)]+.5)/16-.5)*.55+.5;
        for(let k=i;k<i+3;k++){const at=(d[k]+noise)/step+nudge;d[k]=at<0?0:values[at|0];}
    }}
    c.putImageData(image,0,0);
    return canvas;
}
// Moving parts, each painted the first time it is needed.
const parts=new Map();
function part(name,w,h,draw,look){
    let made=parts.get(name);
    if(!made){
        made=canvasOf(w,h);draw(made.getContext('2d',{willReadFrequently:true}),w,h);
        if(look)finish(made,look);
        // Kept as a plain canvas: one that is read back is slow to draw from.
        const kept=canvasOf(w,h);kept.getContext('2d').drawImage(made,0,0);parts.set(name,made=kept);
    }
    return made;
}
// Stage pixels to the screen, for animate(), and with `over` for front(), which
// may reach below the seam, `down` stage pixels lower. Anything out of view is skipped.
function frame(c,v,over=false,down=0){
    const u=v.k*v.w/WIDE,[left,edge]=v.at(0,0),seam=edge+down*u,W=c.canvas.width,X=x=>left+x*u,Y=y=>seam+(y-TALL)*u,floor=over?c.canvas.height:seam;
    const sees=(x,y,w,h)=>X(x+w)>0&&X(x)<W&&Y(y+h)>0&&Y(y)<floor;
    return {u,X,Y,sees,t:v.state.tick,
        put(img,x,y,w=img.width,h=img.height){if(sees(x,y,w,h))c.drawImage(img,X(x),Y(y),w*u,h*u);},
        // Only the visible slice of a stage-wide layer.
        layer(img,x=0,y=0){
            const a=Math.max(0,Math.floor(-left/u-x)),b=Math.min(img.width,Math.ceil((W-left)/u-x));
            if(b>a&&sees(x,y,img.width,img.height))c.drawImage(img,a,0,b-a,img.height,X(x+a),Y(y),(b-a)*u,img.height*u);
        }};
}
// Lettering made of lamps: every lit dot of small type becomes a square lamp.
function lamps(name,text,color,{size=16,pitch=3,dot=2}={}){
    const known=parts.get(name);if(known)return known;
    const type=canvasOf(8,8),font=`900 ${size}px "Arial Black","Segoe UI Black",system-ui,sans-serif`;
    let x=type.getContext('2d',{willReadFrequently:true});x.font=font;type.width=Math.ceil(x.measureText(text).width)+2;type.height=size+2;
    x=type.getContext('2d');x.font=font;x.textBaseline='middle';x.fillStyle='#fff';x.fillText(text,1,size/2+2);
    const d=x.getImageData(0,0,type.width,type.height).data;
    return part(name,type.width*pitch,type.height*pitch,c=>{
        c.fillStyle=color;
        for(let y=0;y<type.height;y++)for(let i=0;i<type.width;i++)if(d[(y*type.width+i)*4+3]>120)c.fillRect(i*pitch,y*pitch,dot,dot);
    });
}
// Paints in stage pixels, gives that the pixel finish and lays it on the canvas.
// The work canvas is one made for reading back, which halves the wait. `after`
// paints in the canvas's own pixels, for what has to line up with the picture.
function* paintWide(c,w,h,look,draw,after){
    const work=canvasOf(w,h),x=work.getContext('2d',{willReadFrequently:true});
    x.save();x.scale(w/WIDE,h/TALL);draw(x);x.restore();after?.(x);
    yield* finishSteps(work,look,'bottom');c.drawImage(work,0,0);
}
const TOKYO_LOOK={levels:36,grain:9};

// ------------------------------------------------------------ Tokyo Station
// Over the platform roof: the red brick station front with its two domes, the
// evening city, and a viaduct on which the trains run past.
const INK='#0e1038';
function cityBlock(c,rnd,x,top,w,base,color,lit,edge='#5a6be0'){
    box(c,x,top,w,base-top,color,INK);
    c.fillStyle=edge;c.fillRect(x+1,top+1,3,base-top-1);c.fillRect(x+1,top+1,w-2,2);
    c.fillStyle='rgba(10,12,60,.35)';c.fillRect(x+w*.72,top+3,w*.28-1,base-top-3);
    for(let y=top+12;y<base-8;y+=13)for(let i=x+9;i<x+w-10;i+=11){
        const on=rnd()<lit;
        c.fillStyle=on?(rnd()<.2?'#9fe6ff':rnd()<.5?'#ffe27a':'#ffc04a'):'#1c2a86';c.fillRect(i,y,6,7);
    }
}
function stationDome(c,x,base){
    // Drum, slate dome with ribs, lantern and flagpole.
    const brick=shade(c,x-62,0,x+62,0,'#d0564a','#a33348','#5c1f45');
    box(c,x-62,base-96,124,96,brick,INK);
    c.fillStyle='#e8c9c4';for(const y of [base-98,base-62,base-24])c.fillRect(x-65,y,130,5);
    for(const dx of [-44,-15,14,43]){
        c.fillStyle='#e8c9c4';c.fillRect(x+dx-10,base-57,20,31);
        c.fillStyle='#ffd45c';c.fillRect(x+dx-7,base-54,14,26);
        c.fillStyle='#7a3340';c.fillRect(x+dx-1,base-54,2,26);c.fillRect(x+dx-7,base-42,14,2);
    }
    c.beginPath();c.moveTo(x-60,base-98);c.bezierCurveTo(x-58,base-140,x-34,base-164,x,base-166);
    c.bezierCurveTo(x+34,base-164,x+58,base-140,x+60,base-98);c.closePath();
    c.fillStyle=shade(c,x-60,0,x+60,0,'#8fa2f0','#4a5cc0','#232c7a');c.fill();c.strokeStyle=INK;c.lineWidth=2.5;c.stroke();
    c.strokeStyle='rgba(14,16,56,.55)';c.lineWidth=2;
    for(const s of [-.62,-.22,.22,.62]){c.beginPath();c.moveTo(x+s*60,base-99);c.quadraticCurveTo(x+s*52,base-146,x+s*10,base-165);c.stroke();}
    box(c,x-11,base-184,22,20,'#c9b4d6',INK);c.fillStyle='#ffd45c';c.fillRect(x-6,base-180,4,13);c.fillRect(x+2,base-180,4,13);
    shape(c,[[x-15,base-184],[x,base-200],[x+15,base-184]],'#4a5cc0',INK);
    c.fillStyle=INK;c.fillRect(x-1,base-216,3,17);
    // The clock stands in a stone gable on the dome.
    shape(c,[[x-31,base-97],[x-31,base-128],[x,base-153],[x+31,base-128],[x+31,base-97]],'#e8c9c4',INK);
    disc(c,x,base-119,18,INK);disc(c,x,base-119,15.5,'#fff3c4');
    c.fillStyle='#8a4a4a';for(let i=0;i<12;i++)c.fillRect(x+Math.sin(i*TAU/12)*12.5-1,base-119-Math.cos(i*TAU/12)*12.5-1,2,2);
    c.strokeStyle=INK;c.lineWidth=2.5;c.beginPath();c.moveTo(x-6,base-123);c.lineTo(x,base-119);c.lineTo(x+4,base-130);c.stroke();
}
const VIADUCT=260;
const tokyo={
    *steps(c,w,h,picture){
        yield* paintWide(c,w,h,TOKYO_LOOK,c=>{
            const rnd=random(31);
            c.fillStyle=shade(c,0,0,0,250,'#141b78','#2139b4','#3f52dc','#8b52cc','#d862b4');c.fillRect(0,0,WIDE,TALL);
            // Flat evening clouds, dark above and lit pink from below.
            for(const [x,y,s] of [[90,38,1.2],[560,24,1.4],[1090,48,1],[1330,20,1.3],[1700,60,1.2],[470,112,1],[1240,118,1.1],[1010,96,.8]]){
                const lumps=[];for(let i=0;i<9;i++)lumps.push([x+(i-4)*27*s,y-(4-Math.abs(i-4))*3*s-rnd()*5,(9+rnd()*9)*s]);
                for(const [dy,color] of [[5,'#e06cc0'],[1,'#7a50c8'],[-3,'#2a3aa8']]){
                    c.fillStyle=color;
                    for(const [lx,ly,r] of lumps){c.beginPath();c.ellipse(lx,ly+dy,r*1.9,r*.62,0,0,TAU);c.fill();}
                }
            }
            // The city, far row then near towers.
            for(let x=-10;x<WIDE;){const bw=40+rnd()*50,top=128+rnd()*60;cityBlock(c,rnd,x,top,bw,280,'#2c3fae',.22,'#4a62d8');x+=bw+rnd()*14;}
            cityBlock(c,rnd,150,34,112,290,'#27328e',.55);box(c,176,20,54,14,'#27328e',INK);
            cityBlock(c,rnd,276,92,130,290,'#313fa4',.6);
            cityBlock(c,rnd,452,66,84,290,'#232c80',.5);
            cityBlock(c,rnd,1290,58,96,290,'#232c80',.5);
            cityBlock(c,rnd,1400,28,170,290,'#27328e',.55);box(c,1446,12,70,16,'#27328e',INK);
            cityBlock(c,rnd,1590,88,120,290,'#313fa4',.6);
            c.fillStyle=INK;for(const [x,y,l] of [[203,20,30],[494,66,34],[1338,58,36],[1481,12,12]])c.fillRect(x-1,y-l,3,l);
            // A lit advertising screen, moved in animate(), and a tall upright sign.
            box(c,1416,118,138,82,'#0a0b26',INK,4);
            box(c,292,122,34,126,'#c2224e',INK,3);c.fillStyle='#fff0d8';c.font=HEAVY.replace('16px','28px');c.textAlign='center';c.textBaseline='middle';
            ['東','京','駅'].forEach((s,i)=>c.fillText(s,309,143+i*38));
            // The station front: brick wall, stone bands, slate roof, two domes.
            const base=268;
            shape(c,[[668,base-86],[708,base-126],[1108,base-126],[1148,base-86]],shade(c,0,base-126,0,base-86,'#6a7ce0','#35439c'),INK,2.5);
            c.strokeStyle='rgba(14,16,56,.4)';c.lineWidth=2;for(let x=714;x<1108;x+=17){c.beginPath();c.moveTo(x,base-125);c.lineTo(x-3,base-87);c.stroke();}
            box(c,668,base-86,480,90,shade(c,0,base-86,0,base,'#a8364a','#c24b46','#8a2c48'),INK,2.5);
            c.fillStyle='#e8c9c4';for(const y of [base-88,base-48,base-14])c.fillRect(666,y,484,5);
            for(let x=786;x<1040;x+=26)for(const y of [base-79,base-39]){
                c.fillStyle='#e8c9c4';c.fillRect(x-1,y-2,17,28);c.fillStyle='#ffd45c';c.fillRect(x+2,y+1,11,22);c.fillStyle='#7a3340';c.fillRect(x+7,y+1,2,22);
            }
            shape(c,[[858,base-86],[858,base-116],[908,base-148],[958,base-116],[958,base-86]],'#c24b46',INK,2.5);
            shape(c,[[852,base-114],[908,base-151],[964,base-114],[956,base-110],[908,base-141],[860,base-110]],'#e8c9c4',INK,1.5);
            for(const x of [880,901,922]){c.fillStyle='#e8c9c4';c.fillRect(x-1,base-111,17,26);c.fillStyle='#ffd45c';c.fillRect(x+2,base-108,11,21);}
            stationDome(c,722,base);stationDome(c,1094,base);
            // Viaduct: arches under a concrete deck, behind the platform roof.
            box(c,-4,VIADUCT,WIDE+8,40,'#39448f',INK);
            c.fillStyle='#8d9ae0';c.fillRect(0,VIADUCT+1,WIDE,3);
            // The roof over the platform: ribbed sheet, gutter and steel edge.
            shape(c,[[0,302],[0,285],[WIDE,285],[WIDE,302]],shade(c,0,285,0,302,'#4f60c4','#333f96','#232a6c'),INK,2.5);
            for(let x=0;x<WIDE;x+=18){
                c.fillStyle='rgba(150,170,255,.35)';c.fillRect(x+3,286,4,15);c.fillStyle='rgba(12,14,60,.5)';c.fillRect(x+12,286,4,15);
            }
            for(let i=0;i<46;i++){c.fillStyle=rnd()<.5?'rgba(120,58,60,.6)':'rgba(16,18,66,.45)';c.fillRect(rnd()*WIDE,287+rnd()*11,5+rnd()*18,2+rnd()*3);}
            for(const x of [430,1210]){box(c,x,268,96,24,'#5b69bc',INK);c.fillStyle='#97a6f0';c.fillRect(x+1,269,94,3);c.fillStyle='#1c2260';for(let i=0;i<7;i++)c.fillRect(x+8+i*12,275,7,12);}
            box(c,-4,300,WIDE+8,18,shade(c,0,300,0,318,'#6474d8','#3f4cb0','#272f80'),INK,2);
            c.fillStyle='#a3b4ff';c.fillRect(0,302,WIDE,2);c.fillStyle='#20276e';c.fillRect(0,312,WIDE,2);
            for(let x=10;x<WIDE;x+=46){disc(c,x,308,2.6,INK);disc(c,x-.6,307.3,1.6,'#8d9cf0');}
            for(let i=0;i<30;i++){c.fillStyle='rgba(134,66,58,.65)';c.fillRect(rnd()*WIDE,303+rnd()*11,3+rnd()*12,2);}
        });
        // The ribs, braces and bolts cut off by the picture run on up to the steel edge.
        const rows=Math.round(2.4*h/TALL),wide=picture.naturalWidth??picture.width;
        for(let y=0;y<rows;y++)c.drawImage(picture,0,y,wide,1,0,h-1-y,w,1);
    },
    animate(c,v){
        const f=frame(c,v),{t,u}=f;
        // The screen on the tower: colour blocks sweep past a big number.
        if(f.sees(1416,118,138,82)){
            const slide=Math.floor(t/150)%3,p=(t%150)/150,x=f.X(1419),y=f.Y(121),w=132*u,h=76*u;
            c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
            c.fillStyle=['#e0246c','#0f8f8c','#f0a020'][slide];c.fillRect(x,y,w,h);
            c.fillStyle=['#ff7ab0','#4fe0d0','#ffe070'][slide];
            for(let i=-1;i<5;i++){const bx=x+((i+p*2%1)*40)*u;c.beginPath();c.moveTo(bx,y+h);c.lineTo(bx+18*u,y+h);c.lineTo(bx+48*u,y);c.lineTo(bx+30*u,y);c.fill();}
            const word=lamps('tokyo-ad-'+slide,['LIVE','TKD 03','GO!'][slide],'#ffffff',{size:16,pitch:2});
            f.put(word,1485-word.width/2,159-word.height/2);c.restore();
        }
        for(const [x,y,n] of [[203,-10,0],[494,32,30],[1338,22,55],[1481,2,80]])if((t+n)%100<50&&f.sees(x-14,y-14,28,28)){glow(c,f.X(x),f.Y(y),14*u,'#ff3a50',.9);disc(c,f.X(x),f.Y(y),2.5*u,'#ffb0a8');}
        // Trains take turns in each direction, with a short gap between them.
        const train=part('tokyo-train',1290,66,drawTrain,TOKYO_LOOK),run=WIDE+1290+60,leg=520,turn=Math.floor(t/leg),p=wrap(t,leg)/leg;
        const x=turn%2?WIDE+30-p*run:-1320+p*run;
        f.put(train,x,VIADUCT-62);
        if(f.sees(x-90,VIADUCT-62,1470,66))for(const [end,side] of [[x-2,-1],[x+1292,1]])if((side>0)===(turn%2===0))glow(c,f.X(end),f.Y(VIADUCT-22),80*u,'#ffe9a0',.55);
        f.layer(part('tokyo-front',WIDE,150,drawWires,TOKYO_LOOK),0,VIADUCT-138);
    }
};
function drawTrain(c,w){
    const cars=4,len=w/cars;
    for(let i=0;i<cars;i++){
        const x=i*len,first=i===0,last=i===cars-1,l=x+(first?2:3),r=x+len-(last?2:3);
        box(c,x+60,1,len-120,8,'#5a659e',INK);
        // Silver body; the two end cars slope to a cab.
        shape(c,[[l+(first?16:0),8],[r-(last?16:0),8],[r,last?34:8],[r,58],[l,58],[l,first?34:8]],shade(c,0,8,0,58,'#c9cff4','#9aa3d8','#6c75b4'),INK,2.5);
        c.fillStyle='#eef0ff';c.fillRect(l+18,10,len-42,2);
        c.fillStyle='#0c8f8a';c.fillRect(l+(first?10:1),14,r-l-(first||last?11:2),6);c.fillRect(l+1,46,r-l-2,6);
        c.fillStyle='#39c8bc';c.fillRect(l+(first?10:1),14,r-l-(first||last?11:2),1.5);
        const from=l+(first?44:12),to=r-(last?44:12),bays=5,bay=(to-from)/bays;
        for(let b=0;b<bays;b++){
            const bx=from+b*bay;
            if(b%2){box(c,bx+8,22,bay-16,35,'#b4bbea',INK,1.5);c.fillStyle=INK;c.fillRect(bx+bay/2-1,22,2,35);
                for(const q of [bx+13,bx+bay/2+4])box(c,q,26,bay/2-17,14,'#ffd45c',INK,1.5);}
            else{box(c,bx+2,24,bay-4,18,'#ffd45c',INK,2);c.fillStyle='#fff2b0';c.fillRect(bx+4,26,bay-8,4);
                c.fillStyle='#8a6a3a';for(let q=bx+9;q<bx+bay-10;q+=13){c.fillRect(q,34,6,7);c.fillRect(q+1,30,4,4);}}
        }
        for(const [on,side] of [[first,1],[last,-1]])if(on){
            const e=side>0?l:r;
            shape(c,[[e+side*18,12],[e+side*34,12],[e+side*34,32],[e+side*5,32]],'#1c2a6a',INK,2);
            c.fillStyle='#7fa4ff';c.fillRect(Math.min(e+side*22,e+side*30),15,8,4);
            disc(c,e+side*7,42,4,'#fff6d0');
        }
        c.fillStyle='#1a1f52';c.fillRect(l+4,58,r-l-8,6);
        if(!last)box(c,x+len-4,14,8,44,'#262c66',INK,1.5);
    }
}
// Masts, wires and the near wall of the viaduct: in front of the trains.
function drawWires(c,w){
    c.strokeStyle=INK;c.lineWidth=2;
    for(const [y,sag] of [[34,12],[56,0]]){c.beginPath();for(let x=-60;x<w+260;x+=260){c.moveTo(x,y);c.quadraticCurveTo(x+130,y+sag*2,x+260,y);}c.stroke();}
    c.lineWidth=1.5;c.beginPath();for(let x=-60;x<w+260;x+=260)for(let i=1;i<8;i++){const p=i/8;c.moveTo(x+260*p,34+48*p*(1-p));c.lineTo(x+260*p,56);}c.stroke();
    for(const x of [60,610,1200,1766]){
        box(c,x-5,6,10,130,shade(c,x-5,0,x+5,0,'#8290e4','#3a469c'),INK);
        shape(c,[[x+5,22],[x+64,30],[x+64,34],[x+5,30]],'#5564c0',INK,1.5);shape(c,[[x+5,58],[x+62,34],[x+64,38],[x+5,66]],'#4a58b4',INK,1.5);
        box(c,x+50,34,6,20,'#d8dcff',INK,1.5);
    }
    box(c,-4,130,w+8,20,shade(c,0,130,0,150,'#6573c8','#404c9e'),INK);
    c.fillStyle='#a6b4ff';c.fillRect(0,131,w,2);c.fillStyle='rgba(14,16,56,.5)';for(let x=30;x<w;x+=74)c.fillRect(x,133,2,17);
}

// ------------------------------------------------------------ Night Rooftop
// The tops of the great neon towers behind the skyline, and two airships that
// carry their signs across the night. The picture's own upper sky is empty, and
// it fills half the screen on a super jump, so the towers stand down over the
// seam: front() draws them on top of the picture and they sink into the city's
// lit haze before they reach the painted roofs.
const NIGHT=STAGE_PAINTERS['night-rooftop'].finish,DARK='#07050f',CITY_DEEP=480;
function tower(c,rnd,x,top,w,color,rim,lit){
    c.fillStyle=color;c.fillRect(x,top,w,CITY_DEEP-top);
    c.fillStyle='rgba(5,3,14,.4)';c.fillRect(x+w*.7,top,w*.3,CITY_DEEP-top);
    c.fillStyle=rim;c.fillRect(x,top,3,CITY_DEEP-top);
    for(let y=top+10;y<CITY_DEEP-20;y+=11)for(let i=x+8;i<x+w-7;i+=9)if(rnd()<lit){
        c.globalAlpha=.45+rnd()*.55;c.fillStyle=rnd()<.25?'#ff9fd2':rnd()<.3?'#ffd27a':'#7fe8ff';c.fillRect(i,y,4,5);
    }
    c.globalAlpha=1;
}
function neon(c,color,width,trace){
    c.save();c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.shadowColor=color;c.shadowBlur=12;c.beginPath();trace();c.stroke();c.shadowBlur=0;
    c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=width*.35;c.stroke();c.restore();
}
function drawCity(c){
    const rnd=random(52),line=(color,width,...points)=>neon(c,color,width,()=>points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)));
    // City light behind the towers, so their dark shapes stand out.
    c.fillStyle=shade(c,0,120,0,CITY_DEEP,'rgba(72,34,112,0)',[.35,'rgba(72,34,112,.62)'],[.75,'rgba(122,46,120,.72)'],[1,'rgba(122,46,120,.72)']);c.fillRect(0,120,WIDE,CITY_DEEP);
    // Far towers, pale with distance.
    for(const [x,top,w] of [[20,236,78],[96,268,60],[356,214,66],[618,250,74],[706,286,50],[1030,232,60],[1218,262,56],[1500,246,58],[1724,206,82]]){
        tower(c,rnd,x,top,w,'#43296f','#7a52b8',.2);c.fillStyle='#43296f';c.fillRect(x+w*.3,top-16,w*.4,16);c.fillRect(x+w*.5-1,top-44,3,30);
    }
    // Stepped tower with a spire and gold crown.
    for(const [x,y,w] of [[142,276,166],[166,226,118],[192,184,66]]){
        tower(c,rnd,x,y,w,'#170e2e','#9a62d8',.34);line('#ffb84f',3,[x+1,y],[x+w-1,y]);
    }
    shape(c,[[194,182],[225,128],[256,182]],'#2c1a50','#9a62d8',2.5);c.fillStyle='#ffcf6a';for(let i=0;i<4;i++)c.fillRect(203+i*13,170,6,8);
    c.fillStyle='#9a62d8';c.fillRect(224,104,3,26);
    // The neon tower: three great letters down its face, "skyscraper".
    tower(c,rnd,464,170,136,'#120b24','#ff4fa3',.28);c.fillStyle='#120b24';c.fillRect(500,156,64,14);
    box(c,490,184,84,206,'#0a0614','#2a1840',3);neon(c,'#ff4fa3',4,()=>c.rect(495,189,74,196));
    // Twin towers and the lit bridge between them.
    for(const [x,side] of [[762,762],[936,1032]]){
        tower(c,rnd,x,178,96,'#170f30','#4a7ac8',.38);c.fillStyle='#170f30';c.fillRect(x+44,140,6,38);
        line('#4ff0ff',3.5,[x+1,178],[x+95,178]);line('#4ff0ff',3.5,[side,178],[side,430]);
    }
    box(c,858,250,78,30,'#1c1438',DARK);c.fillStyle='#ffd27a';for(let x=864;x<932;x+=11)c.fillRect(x,259,7,11);
    line('#ff4fa3',3,[858,250],[936,250]);shape(c,[[858,280],[936,280],[897,306]],null,'#5a3a90',4);
    // A round fight-club sign on the tower beside them.
    tower(c,rnd,1092,206,112,'#140c28','#ff6b4f',.3);disc(c,1148,268,50,'#0a0614');
    neon(c,'#ff5a4a',5,()=>c.arc(1148,268,46,0,TAU));
    c.save();c.font=HEAVY.replace('16px','52px');c.textAlign='center';c.textBaseline='middle';c.shadowColor='#ffd24f';c.shadowBlur=12;c.fillStyle='#ffe08a';c.fillText('拳',1148,271);c.restore();
    // Slanted glass tower, edged in light.
    c.save();c.beginPath();c.moveTo(1562,CITY_DEEP);c.lineTo(1562,238);c.lineTo(1706,154);c.lineTo(1706,CITY_DEEP);c.closePath();c.clip();
    tower(c,rnd,1562,154,144,'#150d2a','#4a7ac8',.38);c.restore();
    line('#ffb84f',4,[1563,440],[1563,238],[1705,155],[1705,440]);
    // Haze takes the feet of the towers, and is itself gone above the painted roofs.
    c.fillStyle=shade(c,0,330,0,440,'rgba(70,32,96,0)','rgba(70,32,96,.9)');c.fillRect(0,330,WIDE,150);
    c.globalCompositeOperation='destination-out';
    c.fillStyle=shade(c,0,392,0,458,'rgba(0,0,0,0)','#000');c.fillRect(0,392,WIDE,CITY_DEEP);
    // The painted moon keeps its place in the open sky.
    const g=c.createRadialGradient(1344,403,34,1344,403,120);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(1224,283,240,197);
    c.globalCompositeOperation='source-over';
}
const rooftop={
    *steps(c,w,h){
        yield* paintWide(c,w,h,NIGHT,c=>{
            const rnd=random(52);
            c.fillStyle=shade(c,0,0,0,TALL,[0,'#1a1140'],[.4,'#24144a'],[.75,'#120c2c'],[.95,'#070919'],[1,'#060818']);c.fillRect(0,0,WIDE,TALL);
            for(let i=0;i<150;i++){c.globalAlpha=.3+rnd()*.6;c.fillStyle=rnd()<.2?'#ffd9f2':'#e6ecff';const s=rnd()<.2?2:1;c.fillRect(rnd()*WIDE,rnd()*316,s,s);}
            c.globalAlpha=1;
        // The moon hangs just under the seam; its light reaches up here.
        },c=>glow(c,w*.74,h+92,170,'rgba(190,200,255,.35)'));
    },
    // A ceiling of cloud, only met on the very highest jumps.
    animate(c,v){
        const f=frame(c,v),drift=wrap(f.t*.22,WIDE),bank=part('night-bank',WIDE,84,c=>{
            cloudBank(c,WIDE,30,36,17,'#33225e','#7463bc','#2a1a50');
            c.globalCompositeOperation='destination-out';c.fillStyle=shade(c,0,30,0,72,'rgba(0,0,0,0)','#000');c.fillRect(0,30,WIDE,54);
        },NIGHT);
        f.layer(bank,-drift,18);f.layer(bank,WIDE-drift,18);
    },
    front(c,v){
        const f=frame(c,v,true),{t,u}=f;
        // Nothing of it shows from the floor.
        if(f.Y(458)<=0)return;
        f.layer(part('night-city',WIDE,CITY_DEEP,drawCity,NIGHT));
        // The great letters, one tube failing now and then.
        const sign=part('night-sign',90,220,c=>{
            c.font=HEAVY.replace('16px','56px');c.textAlign='center';c.textBaseline='middle';
            ['摩','天','楼'].forEach((s,i)=>{c.shadowColor='#4ff0ff';c.shadowBlur=14;c.fillStyle='#4ff0ff';c.fillText(s,45,46+i*63);c.shadowBlur=0;c.fillStyle='#d8fcff';c.globalAlpha=.6;c.fillText(s,45,46+i*63);c.globalAlpha=1;});
        });
        if(t%310>9||t%4<2)f.put(sign,487,178);
        for(const [x,y,n] of [[225,104,0],[809,140,40],[983,140,70],[1060,188,20],[1765,162,60]])if((t+n)%96<48&&f.sees(x-16,y-16,32,32)){glow(c,f.X(x),f.Y(y),16*u,'#ff2a4a',.95);disc(c,f.X(x),f.Y(y),2.4*u,'#ffb0b8');}
        // Searchlights from the streets hunt for the ships.
        for(const [x,n] of [[400,0],[1240,2.2],[1520,4]]){
            const lean=Math.sin(t*.009+n)*190,X=f.X(x),X2=f.X(x+lean),y=f.Y(420),y2=f.Y(60);
            if(Math.max(X,X2)<-60||Math.min(X,X2)>c.canvas.width+60||y<=0)continue;
            c.save();c.globalCompositeOperation='lighter';c.fillStyle=shade(c,0,y,0,y2,'rgba(150,170,255,0)',[.2,'rgba(150,170,255,.34)'],'rgba(150,170,255,0)');
            c.beginPath();c.moveTo(X-7*u,y);c.lineTo(X+7*u,y);c.lineTo(X2+30*u,y2);c.lineTo(X2-30*u,y2);c.fill();c.restore();
        }
        // A far airship going the other way, then the great one in front.
        const far=part('night-ship-far',210,96,c=>{c.scale(.42,.42);drawShip(c,'#6a58a8','#3a2866');},NIGHT),lap=WIDE+700;
        f.put(far,WIDE+100-wrap(t*.55+900,lap),176+Math.sin(t*.011)*3);
        const ship=part('night-ship',500,226,c=>drawShip(c,'#8478c4','#3a2458'),NIGHT);
        for(const [offset,text,color] of [[620,'MYTHS v LEGENDS   ','#ffd24f'],[620+lap,'FIGHT TONIGHT   ','#4ff0ff']]){
            const x=wrap(t*1.15+offset,lap*2)-600,y=196+Math.sin(t*.013+offset)*5;
            if(!f.sees(x,y,500,226))continue;
            f.put(ship,x,y);
            const strip=lamps('night-text-'+color,text,color,{size:14,pitch:3}),shift=wrap(t*1.2,strip.width);
            c.save();c.beginPath();c.rect(f.X(x+124),f.Y(y+46),232*u,48*u);c.clip();
            for(let at=-shift;at<240;at+=strip.width)f.put(strip,x+124+at,y+47);
            c.restore();
            if(t%80<40)for(const [dx,dy,hue] of [[8,70,'#ff3a50'],[492,70,'#6affc0']])glow(c,f.X(x+dx),f.Y(y+dy),18*u,hue,.9);
        }
    }
};
// Heaped cloud that joins up with itself at both ends, so it can drift for ever.
function cloudBank(c,w,y,size,seed,body,rim,low){
    const rnd=random(seed),puffs=[];
    for(let x=0;x<w;){const r=size*(.55+rnd()*.6);puffs.push([x,y+size*.4-rnd()*size*.35,r]);x+=r*(.75+rnd()*.45);}
    const all=puffs.flatMap(([x,py,r])=>[[x,py,r],[x-w,py,r],[x+w,py,r]]);
    for(const [grow,dx,dy,color] of [[2.5,0,0,DARK],[0,0,0,rim],[-1,2,4,body]])for(const [x,py,r] of all)if(x>-90&&x<w+90)disc(c,x+dx,py+dy,Math.max(1,r+grow),color);
    c.fillStyle=low;for(const [x,py,r] of all)if(x>-90&&x<w+90){c.beginPath();c.ellipse(x+5,py+r*.62,r*.95,r*.5,0,0,TAU);c.fill();}
}
function drawShip(c,light,low){
    const cx=250,cy=70,rx=236,ry=62;
    // Tail fins first, then the hull in long panels, lit from above by the moon.
    for(const s of [-1,1])shape(c,[[78,cy+s*30],[14,cy+s*74],[2,cy+s*70],[24,cy+s*8]],low,DARK,3);
    c.save();c.beginPath();c.moveTo(14,cy);c.bezierCurveTo(60,cy-ry*1.15,320,cy-ry*1.25,cx+rx,cy);c.bezierCurveTo(320,cy+ry*1.25,60,cy+ry*1.15,14,cy);c.closePath();
    c.fillStyle=shade(c,0,cy-ry,0,cy+ry,light,[.3,light],[.55,low],[.85,'#241436'],[1,'#8a3a6c']);c.fill();c.clip();
    c.strokeStyle='rgba(10,6,24,.4)';c.lineWidth=2;for(const k of [-.62,-.24,.24,.62]){c.beginPath();c.ellipse(cx-10,cy+k*4,rx+4,Math.abs(k)*ry,0,k<0?Math.PI:0,k<0?TAU:Math.PI);c.stroke();}
    for(const x of [70,150,250,350,420]){c.beginPath();c.ellipse(x,cy,12,ry,0,-Math.PI/2,Math.PI/2,x<cx);c.stroke();}
    c.fillStyle='rgba(230,226,255,.55)';c.beginPath();c.ellipse(270,cy-44,130,5,-.02,0,TAU);c.fill();
    c.restore();
    c.strokeStyle=DARK;c.lineWidth=3;c.beginPath();c.moveTo(14,cy);c.bezierCurveTo(60,cy-ry*1.15,320,cy-ry*1.25,cx+rx,cy);c.bezierCurveTo(320,cy+ry*1.25,60,cy+ry*1.15,14,cy);c.closePath();c.stroke();
    shape(c,[[70,cy-5],[8,cy-9],[2,cy],[8,cy+9],[70,cy+5]],light,DARK,2.5);
    // Sign board, gondola and engines.
    box(c,118,42,244,56,'#08060e','#2c2050',5);
    c.fillStyle='rgba(120,110,180,.18)';for(let x=124;x<356;x+=3)for(let y=47;y<94;y+=3)c.fillRect(x,y,2,2);
    shape(c,[[180,122],[322,122],[306,148],[194,148]],shade(c,0,122,0,148,low,'#1c1230'),DARK,3);
    c.fillStyle='#ffd98a';for(let x=200;x<300;x+=16)c.fillRect(x,130,10,8);
    for(const x of [150,340]){box(c,x-2,116,6,14,low,DARK);box(c,x-16,126,34,14,'#4a3870',DARK,2.5);}
}

// -------------------------------------------------------- Underground Arena
// Over the beams: a full upper stand, two extractor fans with the works lights
// behind them, and the great board swinging on its chains.
const PIT=STAGE_PAINTERS['underground-arena'].finish,SOOT='#08070a';
function lattice(c,x,w,top,base){
    c.fillStyle='#141016';c.fillRect(x,top,w,base-top);
    c.fillStyle=SOOT;c.fillRect(x+7,top,w-14,base-top);
    c.strokeStyle='#2c2830';c.lineWidth=5;c.beginPath();for(let y=top-10;y<base;y+=34){c.moveTo(x+4,y);c.lineTo(x+w-4,y+17);c.lineTo(x+4,y+34);}c.stroke();
    c.fillStyle='#3c343c';c.fillRect(x,top,5,base-top);c.fillStyle='#8a4a34';c.fillRect(x,top,1.5,base-top);c.fillStyle='#1b171d';c.fillRect(x+w-6,top,6,base-top);
}
function crowd(c,w,h,seed,body,edge){
    const rnd=random(seed);
    for(let x=-8;x<w+10;x+=19+rnd()*7){
        const tall=h*(.6+rnd()*.24),r=6.6,top=h-tall;
        c.fillStyle=body;c.beginPath();c.moveTo(x-13,h);c.lineTo(x-12,top+20);c.quadraticCurveTo(x,top+8,x+12,top+20);c.lineTo(x+13,h);c.fill();
        disc(c,x,top+6,r,body);
        const arm=rnd();
        if(arm<.42)for(const s of arm<.16?[-1,1]:[arm<.3?-1:1]){c.strokeStyle=body;c.lineWidth=5;c.beginPath();c.moveTo(x+s*10,top+22);c.lineTo(x+s*(13+rnd()*4),top-3-rnd()*7);c.stroke();}
        c.strokeStyle=edge;c.lineWidth=1.5;c.beginPath();c.arc(x,top+6,r-.8,Math.PI*1.05,Math.PI*1.75);c.stroke();
        c.beginPath();c.moveTo(x-12.5,top+30);c.lineTo(x-11.5,top+21);c.quadraticCurveTo(x-9,top+17,x-6,top+15.5);c.stroke();
    }
}
const FANS=[[322,166],[1494,166]],FAN=78;
const arena={
    *steps(c,w,h){
        yield* paintWide(c,w,h,PIT,c=>{
            const rnd=random(83);
            c.fillStyle=shade(c,0,0,0,TALL,'#120e14','#251a20','#38202a','#1c1418');c.fillRect(0,0,WIDE,TALL);
            // Concrete bays, stained, with the roof ribs running over them.
            for(let x=8;x<WIDE;x+=150){
                c.fillStyle='rgba(255,220,210,.035)';c.fillRect(x+3,54,144,150);c.fillStyle='rgba(0,0,0,.45)';c.fillRect(x,54,3,150);
                c.fillStyle=shade(c,0,54,0,170,'rgba(150,70,40,.28)','rgba(150,70,40,0)');c.fillRect(x+20+rnd()*90,54,12+rnd()*22,116);
            }
            // Light spilling out round the fans.
            for(const [x,y] of FANS){
                const g=c.createRadialGradient(x,y,40,x,y,250);g.addColorStop(0,'rgba(255,150,60,.5)');g.addColorStop(1,'rgba(255,120,50,0)');c.fillStyle=g;c.fillRect(x-250,0,500,TALL);
                box(c,x-98,y-98,196,196,'#1b161b',SOOT,5);c.strokeStyle='#4a3a3c';c.lineWidth=3;c.strokeRect(x-92,y-92,184,184);
                for(const [dx,dy] of [[-82,-82],[82,-82],[-82,82],[82,82]]){disc(c,x+dx,y+dy,6,SOOT);disc(c,x+dx-1,y+dy-1,3.5,'#6a5450');}
                disc(c,x,y,FAN+8,SOOT);c.strokeStyle='#7a4a34';c.lineWidth=3;c.beginPath();c.arc(x,y,FAN+6,0,TAU);c.stroke();
                const heat=c.createRadialGradient(x,y,6,x,y,FAN);heat.addColorStop(0,'#fff0b8');heat.addColorStop(.4,'#ffbe58');heat.addColorStop(1,'#c4501e');disc(c,x,y,FAN,heat);
            }
            glow(c,908,170,330,'rgba(255,40,60,.5)',.55);
            // Roof girder with its rows of bolts.
            box(c,-4,-4,WIDE+8,34,'#0e0b10',SOOT,3);c.fillStyle='#3a323a';c.fillRect(0,26,WIDE,3);
            c.strokeStyle='#241e26';c.lineWidth=7;c.beginPath();for(let x=0;x<WIDE;x+=96){c.moveTo(x,60);c.lineTo(x+48,30);c.lineTo(x+96,60);}c.stroke();
            box(c,-4,56,WIDE+8,12,'#17121a',SOOT);c.fillStyle='#4a3c40';c.fillRect(0,57,WIDE,2);
            for(const x of [96,520,1258,1684])lattice(c,x,38,28,312);
            // The picture's top beam is this dark; it closes the heights off below.
            c.fillStyle='#0b0a0e';c.fillRect(0,310,WIDE,10);
        });
    },
    animate(c,v){
        const f=frame(c,v),{t,u}=f;
        // Blades turning in front of the light.
        const blades=part('pit-fan',160,160,c=>{
            c.translate(80,80);
            for(let i=0;i<5;i++){c.rotate(TAU/5);shape(c,[[-9,-10],[-26,-FAN+10],[-6,-FAN+2],[22,-FAN+7],[13,-12]],shade(c,-26,0,22,0,'#4a3230','#151015'),SOOT,3);}
            disc(c,0,0,19,SOOT);disc(c,0,0,15,'#4a3a3a');disc(c,-3,-3,6,'#8a6a5a');
        },PIT),guard=part('pit-guard',176,176,c=>{
            c.strokeStyle=SOOT;c.lineWidth=3;for(const r of [32,56]){c.beginPath();c.arc(88,88,r,0,TAU);c.stroke();}
            c.lineWidth=4;for(const a of [.25,.75]){c.beginPath();for(const s of [-1,1])c.lineTo(88+Math.cos(a*Math.PI)*86*s,88+Math.sin(a*Math.PI)*86*s);c.stroke();}
        });
        FANS.forEach(([x,y],i)=>{
            if(!f.sees(x-90,y-90,180,180))return;
            c.save();c.translate(f.X(x),f.Y(y));c.rotate((i?-1:1)*t*.035);c.drawImage(blades,-80*u,-80*u,160*u,160*u);c.restore();
            f.put(guard,x-88,y-88);
        });
        // The upper stand: two rows of people bouncing out of step, then its rail.
        const back=part('pit-crowd-back',WIDE,66,(c,w,h)=>crowd(c,w,h,14,'#3a2229','#b04a4c'),PIT),near=part('pit-crowd-near',WIDE,72,(c,w,h)=>crowd(c,w,h,27,'#120c11','#ff8a5a'),PIT);
        f.layer(back,0,196-Math.abs(Math.sin(t*.075))*5);
        f.layer(near,0,208-Math.abs(Math.sin(t*.075+1.3))*6);
        for(let i=0;i<5;i++){
            const n=Math.floor(t/9)*7+i*131,h=wrap(Math.sin(n*127.1)*43758.5,1),x=wrap(Math.sin(n*31.7)*9631.3,1)*WIDE;
            if(h<.4&&f.sees(x-16,214,32,32)){glow(c,f.X(x),f.Y(224+h*30),16*u,'#ffffff',.9);disc(c,f.X(x),f.Y(224+h*30),2*u,'#fff');}
        }
        f.layer(part('pit-rail',WIDE,52,c=>{
            box(c,-4,4,WIDE+8,44,shade(c,0,4,0,48,'#6a2028','#34101a','#1c0a10'),SOOT,3);
            c.fillStyle='#ff4a50';c.fillRect(0,5,WIDE,3);c.fillStyle='rgba(255,170,150,.35)';c.fillRect(0,9,WIDE,1.5);
            c.fillStyle='rgba(0,0,0,.5)';for(let x=0;x<WIDE;x+=96)c.fillRect(x,10,2.5,38);
            c.font=HEAVY.replace('16px','23px');c.textAlign='center';c.textBaseline='middle';
            for(let x=212;x<WIDE;x+=348){c.fillStyle='#12080c';c.fillRect(x-86,15,172,27);c.fillStyle='#e8b64a';c.fillText('KNOCK OUT',x,29);}
        },PIT),0,264);
        // Lamps on long flexes, swinging over the rail.
        const lamp=part('pit-lamp',64,40,c=>{c.fillStyle='#ffe9a8';c.beginPath();c.arc(32,24,12,0,TAU);c.fill();shape(c,[[24,4],[40,4],[46,14],[60,26],[4,26],[18,14]],'#3a2c30',SOOT,3);c.fillStyle='#8a5a48';c.fillRect(12,20,12,3);},PIT);
        [[628,150],[1188,150],[60,130],[1756,130]].forEach(([x,drop],i)=>{
            const a=Math.sin(t*.028+i*1.4)*.13,ex=x-Math.sin(a)*drop,ey=30+Math.cos(a)*drop;
            if(!f.sees(ex-110,0,220,TALL))return;
            glow(c,f.X(ex),f.Y(ey+24),100*u,'rgba(255,200,120,.6)',.7);
            c.save();c.translate(f.X(x),f.Y(30));c.rotate(a);c.fillStyle=SOOT;c.fillRect(-1.5*u,0,3*u,drop*u);c.drawImage(lamp,-32*u,(drop-4)*u,64*u,40*u);c.restore();
        });
        // The great board, a slow heavy swing from the roof.
        if(f.sees(660,0,496,TALL)){
            const swing=Math.sin(t*.021)*.022,board=part('pit-board',440,302,drawBoard,PIT);
            c.save();c.translate(f.X(908),f.Y(-60));c.rotate(swing);
            c.drawImage(board,-220*u,40*u,440*u,302*u);
            const beat=Math.floor(t/110)%2,word=lamps('pit-word-'+beat,beat?'FIGHT!':'K.O.',beat?'#ffb83a':'#ff3f3a',{size:beat?20:26,pitch:4,dot:3});
            if(t%110>8||t%4<2){c.drawImage(word,-word.width/2*u,(234-word.height/2)*u,word.width*u,word.height*u);glow(c,0,232*u,190*u,beat?'#ff9a2a':'#ff2a2a',.22);}
            // Lamps chase round its frame.
            for(let i=0;i<22;i++){const side=i<11,x=(side?i:21-i)*36-180,y=side?163:305;disc(c,x*u,y*u,3.6*u,(Math.floor(t/7)+i)%3?'#5a2a20':'#ffe08a');}
            c.restore();
        }
    }
};
function drawBoard(c){
    // Chains to the roof, link by link.
    for(const x of [64,376])for(let y=0;y<116;y+=15){c.strokeStyle=SOOT;c.lineWidth=7;c.beginPath();c.ellipse(x,y+7,y%2?4:7,10,0,0,TAU);c.stroke();c.strokeStyle='#8a7068';c.lineWidth=3;c.stroke();}
    c.translate(0,32);
    shape(c,[[24,82],[416,82],[436,102],[436,232],[416,252],[24,252],[4,232],[4,102]],shade(c,0,82,0,252,'#5a464a','#2c2228','#1a1318'),SOOT,5);
    c.fillStyle='#96786c';c.fillRect(26,85,388,3);
    box(c,30,106,380,120,'#140406',SOOT,5);
    c.fillStyle='rgba(255,60,40,.15)';for(let x=34;x<406;x+=4)for(let y=110;y<222;y+=4)c.fillRect(x,y,3,3);
    for(const [x,y] of [[16,104],[424,104],[16,230],[424,230]]){disc(c,x,y,5,SOOT);disc(c,x-1,y-1,3,'#96786c');}
}

// ------------------------------------------------------------- Sunset Ruins
// Over the colonnade the rest of the temple city is still in the air: islands
// of rock that rise and sink, the lost head of the statue, a turning sun ring.
const LIGHT='#f2c08e',WARM='#c48d70',DUSK='#7a5560',SHADE='#4f3a4c',NOTCH='#2c1c3a';
const stoneOf=(c,x,w)=>shade(c,x,0,x+w,0,[0,LIGHT],[.25,WARM],[.7,DUSK],[1,SHADE]);
function slab(c,x,y,w,h,line=1.5){box(c,x,y,w,h,stoneOf(c,x,w),NOTCH,line);}
function pillar(c,x,base,h,w=20,broken=0){
    slab(c,x-w/2-4,base-7,w+8,7);
    const top=base-h;c.beginPath();c.moveTo(x-w/2,base-7);c.lineTo(x-w/2,top+(broken?8:0));
    if(broken){c.lineTo(x-w/6,top-6);c.lineTo(x+w/8,top+7);c.lineTo(x+w/2,top-2);}else c.lineTo(x+w/2,top);
    c.lineTo(x+w/2,base-7);c.closePath();c.fillStyle=stoneOf(c,x-w/2,w);c.fill();c.strokeStyle=NOTCH;c.lineWidth=1.5;c.stroke();
    c.fillStyle='rgba(60,35,50,.35)';for(let i=x-w*.18;i<x+w/2-2;i+=w/4.5)c.fillRect(i,top+10,1.6,h-18);
    if(!broken)slab(c,x-w/2-5,top-7,w+10,8);
}
// A floating rock: flat grass on top, broken faces below, lit from the left and
// warmed underneath by the low sun.
function island(c,cx,top,wide,deep,seed){
    const rnd=random(seed),n=Math.max(7,Math.round(wide/44)),low=[];
    for(let i=0;i<=n;i++){const p=i/n*2-1;low.push([cx+p*wide/2,top+8+deep*Math.pow(1-Math.abs(p),.8)*(i%2?1:.68)*(.82+rnd()*.3)]);}
    const outline=[[cx-wide/2,top],...low,[cx+wide/2,top]];
    shape(c,outline,'#5a3f66',NOTCH,4);
    for(let i=0;i<n;i++){
        const [x0,y0]=low[i],[x1,y1]=low[i+1],p=(i+.5)/n,face=y1>y0;
        shape(c,[[x0,top+4],[x1,top+4],[x1,y1],[x0,y0]],face?(p<.5?'#b0705f':'#7c5268'):(p<.45?'#74506e':'#45305a'));
        // A chipped ledge across each face.
        const at=.35+rnd()*.25,m0=top+4+(y0-top)*at,m1=top+4+(y1-top)*at;
        shape(c,[[x0,top+4],[x1,top+4],[x1,m1],[(x0+x1)/2,Math.max(m0,m1)+7],[x0,m0]],face?(p<.5?'#d9977a':'#96667a'):(p<.45?'#8c6078':'#573c68'));
        c.strokeStyle='rgba(255,150,110,.55)';c.lineWidth=2.5;c.beginPath();c.moveTo(x0,y0-1.5);c.lineTo(x1,y1-1.5);c.stroke();
    }
    shape(c,outline,null,NOTCH,2.5);
    // Turf hanging over the edge.
    const turf=[[cx-wide/2-6,top+4],[cx-wide/2+4,top-5],[cx+wide/2-4,top-5],[cx+wide/2+6,top+4]];
    for(let x=cx+wide/2;x>cx-wide/2;x-=13)turf.push([x,top+6+rnd()*4],[x-6,top+11+rnd()*9]);
    shape(c,turf,'#4f6b2e',NOTCH,2);c.fillStyle='#8da24a';c.fillRect(cx-wide/2+4,top-4,wide-8,3.5);
}
function cypress(c,x,base,h){
    shape(c,[[x-9,base-8],[x-10,base-h*.45],[x,base-h],[x+10,base-h*.45],[x+9,base-8],[x,base]],'#33482c',NOTCH,2);
    shape(c,[[x-7,base-10],[x-8,base-h*.45],[x-1,base-h*.93],[x-1,base-12]],'#7d8a3e');
}
function drawTemple(c){
    const top=154;
    island(c,300,top,560,116,8);
    // Steps, seven columns, beam and a pediment with one corner gone.
    slab(c,112,top-8,376,9);slab(c,124,top-16,352,9);
    c.fillStyle='#4c3360';c.fillRect(150,top-88,268,72);c.fillStyle='#ffb46a';c.fillRect(282,top-58,34,42);c.fillStyle='#ffe2a0';c.fillRect(289,top-52,20,36);
    [142,194,246,350,402].forEach(x=>pillar(c,x,top-15,64,19));pillar(c,454,top-15,40,19,1);
    slab(c,122,top-100,306,15,2);c.fillStyle='rgba(60,35,50,.4)';for(let x=132;x<420;x+=17)c.fillRect(x,top-96,5,8);
    shape(c,[[114,top-100],[300,top-150],[352,top-137],[362,top-120],[384,top-126],[430,top-100]],shade(c,114,0,430,0,LIGHT,WARM,DUSK),NOTCH,2.5);
    shape(c,[[168,top-105],[298,top-139],[342,top-128],[350,top-105]],'#8a5c64',NOTCH,1.5);
    disc(c,270,top-116,10,'#e8b64a');disc(c,270,top-116,5.5,'#8a5c64');
    // Fallen blocks and trees either side.
    pillar(c,524,top-3,48,20,1);slab(c,482,top-16,30,13);cypress(c,64,top-3,82);cypress(c,90,top-3,58);cypress(c,556,top-3,60);
}
function drawHead(c){
    // The head the headless statue below lost: a crested helmet, cheeks and all.
    island(c,170,232,316,50,21);
    const x=170,y=140,face=shade(c,x-70,0,x+72,0,LIGHT,[.3,'#d39c79'],[.65,'#8d6266'],[1,SHADE]);
    // Crest, a fan of cut stone.
    c.beginPath();c.arc(x,y-24,106,Math.PI*1.03,Math.PI*1.97);c.arc(x,y-24,62,Math.PI*1.97,Math.PI*1.03,true);c.closePath();
    c.fillStyle=shade(c,x-106,0,x+106,0,'#d86a58','#9c3a4c','#542848');c.fill();c.strokeStyle=NOTCH;c.lineWidth=3;c.stroke();
    c.lineWidth=2.5;for(let i=1;i<13;i++){const a=Math.PI*(1.03+.94*i/13);c.beginPath();c.moveTo(x+Math.cos(a)*64,y-24+Math.sin(a)*64);c.lineTo(x+Math.cos(a)*104,y-24+Math.sin(a)*104);c.stroke();}
    // Neck, then the helmet with its narrow opening.
    shape(c,[[x-40,232],[x-34,y+58],[x+34,y+58],[x+46,232]],SHADE,NOTCH,3);
    c.beginPath();c.moveTo(x-10,y+88);c.lineTo(x-56,y+66);c.bezierCurveTo(x-76,y+10,x-80,y-88,x,y-94);c.bezierCurveTo(x+80,y-88,x+76,y+10,x+56,y+66);c.lineTo(x+10,y+88);c.lineTo(x+8,y+16);c.lineTo(x-8,y+16);c.closePath();
    c.fillStyle=face;c.fill();c.strokeStyle=NOTCH;c.lineWidth=3.5;c.stroke();
    shape(c,[[x-9,y+18],[x+9,y+18],[x+12,y+82],[x-12,y+82]],NOTCH);
    for(const s of [-1,1]){
        c.beginPath();c.moveTo(x+s*10,y+2);c.quadraticCurveTo(x+s*32,y-20,x+s*56,y-8);c.quadraticCurveTo(x+s*40,y+15,x+s*10,y+14);c.closePath();c.fillStyle=NOTCH;c.fill();
        c.strokeStyle=s<0?'#ffe0b0':'#b07c74';c.lineWidth=3;c.beginPath();c.moveTo(x+s*9,y-9);c.quadraticCurveTo(x+s*32,y-31,x+s*62,y-15);c.stroke();
    }
    shape(c,[[x-7,y-28],[x+7,y-28],[x+8,y+24],[x,y+31],[x-8,y+24]],face,NOTCH,2);
    c.fillStyle='#ffe0b0';c.fillRect(x-5,y-26,3,46);
    c.strokeStyle='rgba(44,28,58,.7)';c.lineWidth=2.5;c.beginPath();c.moveTo(x+24,y-88);c.lineTo(x+34,y-62);c.lineTo(x+22,y-46);c.lineTo(x+36,y-30);c.stroke();
    c.strokeStyle='rgba(44,28,58,.45)';c.beginPath();c.moveTo(x-52,y+60);c.quadraticCurveTo(x-64,y+20,x-62,y-10);c.stroke();
    c.fillStyle='#5f7a36';for(const [dx,dy,r] of [[-46,72,9],[-34,80,11],[-54,60,7],[40,78,10],[52,70,7]])disc(c,x+dx,y+dy,r,dx<0?'#6d8a3a':'#4f6b2e');
}
function drawRing(c){
    // A stone wheel with the sun at its hub: everything on it is round.
    c.translate(100,100);
    c.beginPath();c.arc(0,0,95,0,TAU);c.arc(0,0,68,0,TAU,true);c.fillStyle=shade(c,-95,-40,95,40,LIGHT,WARM,DUSK,SHADE);c.fill();c.strokeStyle=NOTCH;c.lineWidth=3.5;c.stroke();
    c.lineWidth=2;c.beginPath();c.arc(0,0,87,0,TAU);c.stroke();
    for(let i=0;i<12;i++){const a=i*TAU/12;c.strokeStyle=NOTCH;c.lineWidth=2;c.beginPath();c.moveTo(Math.cos(a)*68,Math.sin(a)*68);c.lineTo(Math.cos(a)*87,Math.sin(a)*87);c.stroke();
        disc(c,Math.cos(a+TAU/24)*77,Math.sin(a+TAU/24)*77,4.5,i%3?'#5b4250':'#ffd27a');}
    for(let i=0;i<8;i++){c.save();c.rotate(i*TAU/8);shape(c,i%2?[[-5,-26],[0,-50],[5,-26]]:[[-7,-24],[-4,-70],[4,-70],[7,-24]],i%2?'#e8b64a':WARM,NOTCH,2);c.restore();}
    disc(c,0,0,30,NOTCH);disc(c,0,0,27,'#e8b64a');disc(c,0,0,17,'#fff0b8');
}
const ruins={
    *steps(c,w,h){
        yield* paintWide(c,w,h,{},c=>{
        const rnd=random(19);
        c.fillStyle=shade(c,0,0,0,TALL,[0,'#4c2f68'],[.32,'#3a2f6c'],[.7,'#252c60'],[1,'#1f2a58']);c.fillRect(0,0,WIDE,TALL);
        for(let i=0;i<70;i++){c.globalAlpha=.35+rnd()*.5;c.fillStyle='#ffe8d0';const s=rnd()<.25?2:1;c.fillRect(rnd()*WIDE,rnd()*300,s,s);}c.globalAlpha=1;
        // Long clouds, lit from under like the ones below them.
        for(const [x,y,cw,ch] of [[150,64,250,15],[60,206,210,12],[560,36,300,14],[640,236,190,9],[1010,26,240,13],[1230,120,260,14],[1180,254,210,9],[1660,44,270,15],[1740,226,220,12],[420,290,280,12],[1500,284,250,11]]){
            c.fillStyle=shade(c,0,y-ch,0,y+ch,[0,'rgba(110,64,120,.75)'],[.6,'rgba(232,124,118,.8)'],[1,'rgba(255,196,146,.9)']);
            for(const [dx,dy,s] of [[0,0,1],[-cw*.34,-ch*.7,.5],[cw*.3,-ch*.6,.55]]){c.beginPath();c.ellipse(x+dx,y+dy,cw*s,ch*s,0,0,TAU);c.fill();}
        }
        // Far islands, already in the evening haze.
        for(const [x,y,iw,id] of [[596,150,120,48],[1216,176,130,52],[1716,118,110,44],[30,132,120,46]]){
            shape(c,[[x-iw/2,y],[x+iw/2,y],[x+iw*.3,y+id*.5],[x+iw*.08,y+id],[x-iw*.16,y+id*.55],[x-iw*.3,y+id*.62]],'#6b4a78');
            shape(c,[[x-iw/2,y],[x-iw*.02,y],[x-iw*.16,y+id*.55],[x-iw*.3,y+id*.62]],'#96607c');
            c.fillStyle='#7c547e';for(let i=0;i<4;i++)c.fillRect(x-24+i*14,y-26,6,26);c.fillRect(x-30,y-32,60,7);
        }
        // The sun's halo from the picture reaches past the seam.
        },c=>glow(c,w*.6,h+259,420,'rgba(255,190,110,.55)'));
    },
    // Drawn over the picture's empty sky, so the islands hang where a super jump
    // carries the fighters and not behind the life bars.
    front(c,v){
        const f=frame(c,v,true,58),{t,u}=f,rise=(n,size)=>Math.sin(t*.016+n)*size;
        if(f.Y(TALL+20)<=0)return;
        // The sun ring turns over a broken arch island on the right.
        const ring=part('ruins-ring',200,200,drawRing,{}),ry=148+rise(2,6);
        if(f.sees(1368,ry-110,220,320)){
            glow(c,f.X(1478),f.Y(ry),150*u,'rgba(255,170,90,.5)',.7);
            f.put(part('ruins-ring-rock',330,110,c=>{island(c,165,32,300,50,33);pillar(c,48,29,24,20,1);cypress(c,284,29,30);slab(c,120,14,90,16);slab(c,132,4,66,11);},{}),1313,ry+94);
            c.save();c.translate(f.X(1478),f.Y(ry));c.rotate(t*.006);c.drawImage(ring,-100*u,-100*u,200*u,200*u);c.restore();
        }
        // The head on the left, its eyes alight as the sun goes.
        const hy=36+rise(0,6);
        f.put(part('ruins-head',340,312,drawHead,{}),156,hy);
        if(f.sees(156,hy,340,312))for(const s of [-1,1]){glow(c,f.X(326+s*30),f.Y(hy+141),(24+4*Math.sin(t*.05))*u,'#ff9a3a',.85);c.fillStyle='#ffe6a0';c.fillRect(f.X(326+s*30-7),f.Y(hy+139),14*u,4*u);}
        // Birds circle the temple: the far half of the ring goes behind it.
        const temple=part('ruins-temple',600,328,drawTemple,{}),ty=46+rise(4.2,7);
        const birds=near=>{for(let i=0;i<9;i++){
            const a=t*.012+i*.42+(i%3)*.12;if((Math.sin(a)>0)!==near)continue;
            const x=890+Math.cos(a)*(330+i%3*22),y=ty+124+Math.sin(a)*46-i%2*16,s=(near?1.35:.85)*u,flap=Math.sin(t*.28+i*1.7)*7;
            if(!f.sees(x-20,y-20,40,40))continue;
            const X=f.X(x),Y=f.Y(y);c.fillStyle=near?'#2c1a34':'#5c4068';c.beginPath();c.moveTo(X-13*s,Y-flap*s);c.quadraticCurveTo(X-5*s,Y-3*s,X,Y);c.quadraticCurveTo(X+5*s,Y-3*s,X+13*s,Y-flap*s);c.quadraticCurveTo(X+5*s,Y+3*s,X,Y+4*s);c.quadraticCurveTo(X-5*s,Y+3*s,X-13*s,Y-flap*s);c.fill();
        }};
        birds(false);
        f.put(temple,590,ty);
        // Water runs off the temple's edge and is gone to mist before the seam.
        if(f.sees(630,ty+154,40,200)){
            const x=f.X(646),y=f.Y(ty+152),end=f.Y(306);
            c.fillStyle=shade(c,0,y,0,end,'rgba(255,240,230,.95)',[.6,'rgba(190,160,205,.7)'],[1,'rgba(150,120,180,0)']);c.fillRect(x-8*u,y,16*u,end-y);
            c.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<8;i++){const p=wrap(t*.012+i*.29,1);c.globalAlpha=1-p;c.fillRect(x+(i%4*4-7)*u,y+(end-y)*p*.85,2*u,12*u);}c.globalAlpha=1;
        }
        birds(true);
        // Broken drums and blocks hang between the islands, each at its own pace.
        const block=part('ruins-block',70,64,c=>{c.translate(35,32);c.rotate(-.22);slab(c,-24,-15,48,30,2.5);c.fillStyle='rgba(60,35,50,.45)';for(const x of [-10,3,15])c.fillRect(x,-13,2.5,26);},{});
        for(const [x,y,s,n] of [[540,196,1,1],[566,66,.6,3],[1262,72,.8,5],[1242,222,.6,.5],[1700,196,1,2.6],[100,60,.75,4]])f.put(block,x,y+rise(n*1.9,9),70*s,64*s);
    }
};

export const CITY_HEIGHTS={'tokyo-station':tokyo,'night-rooftop':rooftop,'underground-arena':arena,'sunset-ruins':ruins};
// `steps` paints a little at a time, for menus; `paint` does it all at once.
for(const entry of Object.values(CITY_HEIGHTS))entry.paint=(...args)=>{for(const _ of entry.steps(...args));};
