// Heights for the open stages: Frozen Lake, Tidal Utopia and Ember Gate.
// Fractured Plains draws its own in core/plains-scene.mjs.
// Contract: docs/ARCADE_MOTION.md.
//
// Every picture here ends at the top in open sky, so what is above starts with
// a shelf of cloud or a floating island: the camera breaks through it and
// comes out in another place. Everything is laid out in stage pixels, y
// negative going up from the seam, so circles come out as circles. Pictures
// whose sky and hills slide at their own rates carry on doing so up here.
import {brushSteps} from './paint-finish.mjs';
import {lakeDepth} from './stage-painters.mjs';
import {gateOffsets} from './ember-gate.mjs';

const TALL=320,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const hash=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x);};
export function random(seed){
    let a=seed>>>0;
    return ()=>{a=a+0x6d2b79f5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
}
const canvasOf=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.ceil(w),height:Math.ceil(h)});
const pen=canvas=>canvas.getContext('2d',{willReadFrequently:true});

// ------------------------------------------------------------- the finish
// The same light ordered dither and palette steps as pixelate() in
// stage-painters.mjs, through a table so that whole skies stay cheap.
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const tables=new Map();
function finish(...args){const steps=finishSteps(...args);for(;;){const {done,value}=steps.next();if(done)return value;}}
function* finishSteps(source,levels=22,grain=4){
    let table=tables.get(levels);
    if(!table){
        const step=255/(levels-1);table=new Uint8ClampedArray(16*272);
        for(let b=0;b<16;b++)for(let v=0;v<272;v++)table[b*272+v]=Math.round((v-8)/step+((BAYER[b]+.5)/16-.5)*.55)*step;
        tables.set(levels,table);
    }
    const w=source.width,h=source.height,image=pen(source).getImageData(0,0,w,h),d=image.data,out=canvasOf(w,h);
    yield* brushSteps(image,{seam:w>900?'bottom':null});
    let seed=5;
    for(let y=0,i=0;y<h;y++){if(y%60===0)yield;for(let x=0;x<w;x++,i+=4){
        if(!d[i+3])continue;
        seed=Math.imul(seed,1664525)+1013904223|0;
        const at=((y&3)*4+(x&3))*272+8+Math.round(((seed>>>16)/65536-.5)*grain);
        d[i]=table[at+d[i]];d[i+1]=table[at+d[i+1]];d[i+2]=table[at+d[i+2]];
    }}
    out.getContext('2d').putImageData(image,0,0);
    return out;
}
// A dark line all round a finished shape, so it reads at a glance.
export function outlined(source,color,width=2){
    const w=source.width,h=source.height,line=canvasOf(w,h),l=pen(line),out=canvasOf(w,h),c=pen(out);
    l.drawImage(source,0,0);l.globalCompositeOperation='source-in';l.fillStyle=color;l.fillRect(0,0,w,h);
    for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]])c.drawImage(line,Math.round(x*width),Math.round(y*width));
    c.drawImage(source,0,0);
    return out;
}
export function sheet(w,h,draw){const canvas=canvasOf(w,h);draw(pen(canvas),w,h);return canvas;}
export function poly(c,color,points){
    c.fillStyle=color;c.beginPath();
    for(const [x,y] of points)c.lineTo(Math.round(x),Math.round(y));
    c.closePath();c.fill();
}
const box=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));};
const ball=(c,color,x,y,r,ry=r)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,ry,0,0,TAU);c.fill();};
function wire(c,color,width,points){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(const p of points)c.lineTo(...p);
    c.stroke();
}
function fade(c,x0,y0,x1,y1,...stops){
    const g=c.createLinearGradient(x0,y0,x1,y1);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
    return g;
}
function halo(c,x,y,r,color,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}

const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
// Smooth noise from a small table, 0 to 1.
const FIELD=Float32Array.from({length:4096},(_,i)=>hash(i,7));
export function mist(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,s=u*u*(3-2*u),t=v*v*(3-2*v);
    const p=(b&63)*64,q=(b+1&63)*64,l=a&63,r=a+1&63;
    return (FIELD[p+l]*(1-s)+FIELD[p+r]*s)*(1-t)+(FIELD[q+l]*(1-s)+FIELD[q+r]*s)*t;
}
// Heaped cloud: every lobe [x,y,r] is round above and flat below. The whole
// heap is laid down once per tone, each time smaller and further towards the
// light, which leaves clean scalloped bands of shade instead of a blur.
export function heap(c,lobes,tones,[lx,ly],{reach=.34,shrink=.34,belly=.34}={}){
    tones.forEach((tone,i)=>{
        const s=i/(tones.length-1||1),size=1-s*shrink;
        c.fillStyle=tone;c.beginPath();
        for(const [x,y,r] of lobes){
            const px=x+lx*r*reach*s,py=y+ly*r*reach*s,q=r*size;
            c.moveTo(px-q,py);c.ellipse(px,py,q,q,0,Math.PI,TAU);c.ellipse(px,py,q,q*belly*(1-s*.5),0,0,Math.PI);
        }
        c.fill();
    });
}
// Lobes for a long shelf of cloud: large heaps, each with a crown of small ones.
function shelf(rnd,from,to,floor,rise,big=58){
    const lobes=[];
    for(let x=from;x<to;){
        const r=big*(.6+rnd()*.7),y=floor-r*.34-rnd()*5-rise(x)*rnd();
        lobes.push([x,y,r],[x+r,floor-r*.2-rnd()*5,r*.56],[x-r*.78,floor-r*.2,r*.5]);
        for(let i=0;i<4;i++){const a=-2.75+i*.66+rnd()*.35,s=r*(.3+rnd()*.22);lobes.push([x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.8,s]);}
        x+=r*(1.3+rnd()*.7);
    }
    return lobes;
}
// A mountain of broken snow faces: one side in the light, one in shade.
function peak(c,rnd,x,top,base,left,right,{snow,snowLow,shade,shadeDeep,rock,rockLit}){
    const tall=base-top,rows=Math.max(6,Math.round(tall/15)),L=[],R=[],M=[];
    for(let i=0;i<=rows;i++){
        const u=i/rows,y=top+tall*u,step=i&&i<rows?1:0;
        L.push([x-left*Math.pow(u,1.15)+(rnd()-.5)*15*step,y+(rnd()-.5)*7*step]);
        R.push([x+right*Math.pow(u,1.15)+(rnd()-.5)*15*step,y+(rnd()-.5)*7*step]);
        M.push([x+(right-left)*.2*u+(i%2?1:-1)*(3+u*8)*step+(rnd()-.5)*8*step,y+4*step]);
    }
    poly(c,shade,[...L,...M.slice().reverse()]);
    poly(c,snow,[...R,...M.slice().reverse()]);
    const mix=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u];
    for(let i=1;i<rows;i++){
        // Spurs run down from the ridge and catch the light in turn.
        const next=Math.min(rows,i+2),far=Math.min(rows,i+3),u=.35+rnd()*.35;
        if(i%2){
            poly(c,snowLow,[M[i],mix(M[next],R[next],u),mix(M[far],R[far],u*.6),M[next]]);
            poly(c,shadeDeep,[M[i],mix(M[next],L[next],u),mix(M[far],L[far],u*.8),M[next]]);
        }else{
            poly(c,snowLow,[mix(M[i],R[i],.55),R[next],mix(M[next],R[next],.55)]);
            poly(c,shadeDeep,[mix(M[i],L[i],.5),mix(M[far],L[far],.86),mix(M[next],L[next],.42)]);
        }
        // Bare rock where the face is too steep for snow.
        if(i>1){
            const v=.2+rnd()*.5,p=mix(M[i],R[i],v),q=mix(M[next],R[next],v+.1);
            poly(c,rockLit,[p,[p[0]+7+rnd()*8,p[1]+7],[q[0]+4,q[1]],[q[0]-8,q[1]-9]]);
            poly(c,rock,[p,[q[0]+1,q[1]-2],[q[0]-8,q[1]-9]]);
            const s=.25+rnd()*.5,a=mix(M[i],L[i],s),b=mix(M[next],L[next],s+.12);
            poly(c,rock,[a,[a[0]-9,a[1]+5],[b[0]-3,b[1]+4],[b[0]+7,b[1]-7]]);
        }
    }
    // A cap of clean snow over the very top.
    poly(c,snow,[L[0],mix(L[0],L[2],.8),mix(M[1],L[1],.35),M[2],R[1]]);
}
// The broken underside of land that hangs in the air: shards, deepest in the
// middle, each with a lit face and a shaded one.
export function underside(c,rnd,x0,x1,y,deep,colors,light=-1,shards=9){
    const [lit,mid,dark,edge]=colors,wide=(x1-x0)/shards,order=Array.from({length:shards},(_,i)=>i).sort((a,b)=>Math.abs(b-(shards-1)/2)-Math.abs(a-(shards-1)/2));
    for(const i of order){
        const u=(i+.5)/shards*2-1,x=x0+(i+.5)*wide,h=deep*(1-Math.pow(Math.abs(u),1.5)*.8)*(.72+rnd()*.42),half=wide*(.72+rnd()*.3);
        const l=Math.max(x0,x-half),r=Math.min(x1,x+half),tip=[x+(rnd()-.5)*wide*.6-u*wide*.7,y+h],m=[x+light*half*-.12,y],bend=[m[0]+(tip[0]-m[0])*.45+light*wide*.12,y+h*.45];
        const a=[l+(tip[0]-l)*.3,y+h*.38],b=[r+(tip[0]-r)*.28,y+h*.42];
        poly(c,edge,[[l-2,y],[r+2,y],[b[0]+3,b[1]],[tip[0],tip[1]+4],[a[0]-3,a[1]]]);
        poly(c,light<0?lit:dark,[[l,y],m,bend,tip,a]);
        poly(c,light<0?dark:lit,[[r,y],m,bend,tip,b]);
        poly(c,mid,[m,[m[0]-light*half*.42,y],[bend[0]-light*wide*.14,bend[1]+6],bend]);
        // Ledges.
        for(let j=1;j<4;j++){const v=j/4.6,w=(1-v)*half*.55,yy=y+h*v+rnd()*5,xx=x+(tip[0]-x)*v+light*w*.5;poly(c,j%2?edge:mid,[[xx-w*.7,yy],[xx+w*.6,yy-3],[xx+w*.3,yy+3]]);}
    }
}

// What has been painted for each stage, kept with the size it was painted for.
const built={};
// Lays a layer over the middle of the heights, moved sideways by `shift`.
function lay(c,view,layer,shift){
    const [x,y]=view.at(view.w/2-layer.width/2,0),k=view.k;
    c.drawImage(layer,x+shift*k,y-layer.height*k,layer.width*k,layer.height*k+1);
}
// Draws a moving thing about its own middle.
function put(c,view,image,x,y,{scale=1,flip=1,turn=0,alpha=1,shift=0}={}){
    const [ox,oy]=view.at(0,0),k=view.k,sx=ox+(x+shift)*k,sy=oy+y*k,reach=Math.hypot(image.width,image.height)*.5*k*scale;
    if(sx<-reach||sx>view.W+reach||sy<-reach||sy>(view.H??540)+reach)return false;
    c.save();c.globalAlpha=alpha;c.translate(sx,sy);if(turn)c.rotate(turn);c.scale(k*scale*flip,k*scale);
    c.drawImage(image,-image.width/2,-image.height/2);c.restore();
    return true;
}
// A shuttle: out and back between -1 and 1, slowing at both ends. `face` goes
// smoothly through 0 as it turns round.
export function shuttle(tick,period,phase=0){
    const a=(tick/period+phase)*TAU;
    return {at:Math.sin(a),face:clamp(Math.cos(a)*5,-1,1)};
}
function stars(c,rnd,w,count,colors,quiet=1){
    for(let i=0;i<count;i++){
        const x=rnd()*w,y=-rnd()*TALL,s=rnd()<.1?2:1;
        c.globalAlpha=(.35+rnd()*.65)*quiet;box(c,colors[i%colors.length],x,y,s,s);
        if(i%29===0){c.globalAlpha=.8*quiet;box(c,colors[0],x-3,y,7,1);box(c,colors[0],x,y-3,1,7);}
    }
    c.globalAlpha=1;
}
// One canvas in stage pixels whose bottom edge is the seam.
const layer=(w,draw,tall=TALL)=>sheet(w,tall,c=>{c.translate(0,tall);draw(c);});
// An outlined piece `x0` to `x1` of such a layer, on a canvas of its own size.
function piece(c,x0,x1,tall,color,width,draw){
    c.drawImage(outlined(layer(x1-x0,s=>{s.translate(-x0,0);draw(s);},tall),color,width),x0,-tall);
}

// ------------------------------------------------------------ Frozen Lake
// Through the snow cloud: two great summits in the moonlight with a cable car
// between them, under the aurora.
const WIDE=1520;   // as much of these as the camera can ever see
const ICE={snow:'#e6f0fc',snowLow:'#b9d0ec',shade:'#6d92c4',shadeDeep:'#496fa3',rock:'#1c3a62',rockLit:'#3a608f'};
const FAR_ICE={snow:'#8fb0d9',snowLow:'#6f94c2',shade:'#3e6599',shadeDeep:'#31568a',rock:'#1f4070',rockLit:'#34598c'};
// The wire between the two stations: ends and sag, in stage pixels from the middle.
const WIRE=[[-252,-176],[262,-196],46];
export function wireAt(u){
    const [[x0,y0],[x1,y1],sag]=WIRE;
    return [x0+(x1-x0)*u,y0+(y1-y0)*u+Math.sin(u*Math.PI)*sag];
}
function* buildLake(w){
    const wide=WIDE,mid=wide/2,rnd=random(612);
    const sky=yield* finishSteps(layer(wide,c=>{
        box(c,fade(c,0,-TALL,0,0,'#030a1f','#040d25','#06122e'),0,-TALL,wide,TALL+1);
        stars(c,rnd,wide,190,['#ffffff','#cfe4ff']);
        // The moon in the picture lights the air up here as well.
        const mx=mid+w*.16,my=118/1.1111;
        c.save();c.translate(mx,my);c.scale(1,.9);halo(c,0,0,230,'rgba(200,225,255,.55)',.9);c.restore();
    }));
    const hills=yield* finishSteps(layer(wide,c=>{
        const g=random(77);
        for(const [x,top,l,r] of [[-560,-150,190,170],[-60,-122,190,200],[60,-140,150,180],[560,-168,200,200],[860,-130,170,190],[-860,-128,180,190]])
            peak(c,g,mid+x,top,20,l,r,FAR_ICE);
        box(c,fade(c,0,-170,0,0,'#5d8fce00','#5d8fce66'),0,-170,wide,170);
        c.clearRect(0,-14,wide,20);   // the cloud closes over their feet
    },180));
    const summits=yield* finishSteps(layer(wide,c=>{
        piece(c,0,wide,TALL,'#0c2347',2,g=>{
            const r=random(9);
            peak(g,r,mid-330,-262,14,250,200,ICE);
            peak(g,r,mid+372,-282,14,215,270,ICE);
            peak(g,r,mid-770,-196,14,190,190,ICE);
            peak(g,r,mid+850,-206,14,190,200,ICE);
        });
        // Stations: a timber house on a stone ledge, with the wheel the wire runs over.
        for(const [i,side] of [[0,1],[1,-1]]){
            const [x,y]=WIRE[i],s=mid+x,back=-side;
            poly(c,'#0c2347',[[s-34,y+44],[s+34,y+44],[s+20+back*14,y+70],[s-20+back*14,y+66]]);
            box(c,'#25456f',s-30,y+40,60,10);box(c,'#dfeafa',s-33,y+37,66,5);
            const h=s+back*12;
            box(c,'#1a1c30',h-19,y+4,38,36);box(c,'#6b3a34',h-17,y+6,34,32);
            for(let j=0;j<4;j++)box(c,'#4a2830',h-17,y+13+j*7,34,2);
            box(c,'#8d4c3c',h+11,y+6,6,32);
            box(c,'#2a1a26',h-12,y+15,22,13);box(c,'#ffd27a',h-11,y+16,9,11);box(c,'#ffd27a',h,y+16,9,11);
            poly(c,'#0c2347',[[h-28,y+9],[h,y-15],[h+28,y+9]]);poly(c,'#f2f7ff',[[h-26,y+6],[h,y-14],[h+26,y+6],[h+18,y+7],[h,y-4],[h-18,y+7]]);
            box(c,'#12294d',s+side*9-3,y-12,6,52);
            ball(c,'#0c2347',s+side*12,y,10);ball(c,'#9db9dd',s+side*12,y,7);ball(c,'#25456f',s+side*12,y,3);
        }
        c.clearRect(0,-24,wide,30);
        wire(c,'#0a1c3c',3,Array.from({length:41},(_,i)=>{const [x,y]=wireAt(i/40);return [mid+x,y];}));
        wire(c,'#7f9fca',1,Array.from({length:41},(_,i)=>{const [x,y]=wireAt(i/40);return [mid+x,y-1];}));
    }));
    const cloud=yield* finishSteps(layer(wide,c=>{
        const g=random(31),tones=['#29507f','#3b679c','#5f8cc0','#93b8e0','#cfe2f7','#f2f8ff'];
        heap(c,shelf(g,-40,wide+40,-14,x=>Math.abs(x-mid)*.07,30),tones.slice(0,3),[.55,-.8]);
        heap(c,shelf(g,-60,wide+60,-4,x=>Math.max(0,Math.abs(x-mid)-170)*.07,30),['#2c5589','#5b87bd','#a9c8ea','#eaf3fe'],[.5,-.86]);
    },150));
    // The cabin.
    const cabin=yield* finishSteps(outlined(sheet(118,124,c=>{
        const x=59;
        box(c,'#24385a',x-3,14,6,38);box(c,'#24385a',x-20,10,40,6);
        for(const d of [-14,14]){ball(c,'#0d1d38',x+d,9,6);ball(c,'#b9cfec',x+d,9,3);}
        box(c,'#24385a',x-22,46,44,6);
        c.fillStyle='#a32a30';c.beginPath();c.roundRect(12,54,94,58,10);c.fill();
        c.fillStyle='#d8433a';c.beginPath();c.roundRect(20,54,86,54,10);c.fill();
        box(c,'#f07a4c',101,64,4,36);box(c,'#6d1c2a',14,99,90,8);box(c,'#f3e3c6',14,94,90,4);
        for(const [a,w] of [[19,22],[45,28],[77,22]]){
            box(c,'#3a1626',a-2,63,w+4,28);box(c,'#ffc766',a,65,w,24);box(c,'#ffe9ae',a,65,w,10);
            poly(c,'#fff6d6',[[a+w*.55,65],[a+w*.8,65],[a+w*.45,89],[a+w*.2,89]]);
        }
        // Someone looking out.
        ball(c,'#3a1c2c',59,78,5);box(c,'#3a1c2c',52,82,14,7);
        c.fillStyle='#f4f9ff';c.beginPath();c.roundRect(9,48,100,11,6);c.fill();box(c,'#b4cdeb',13,57,40,3);
    }),'#0c1a36',2));
    return {w,mid,sky,hills,summits,cloud,cabin};
}
// The car crosses, waits at the station and comes back.
export function carAt(tick){
    const run=((tick+610)%1500)/750,u=clamp((run%1-.06)/.88,0,1),e=u*u*(3-2*u);
    return run<1?e:1-e;
}
// Two ribbons across the whole sky, each with a bright hem and a long fading
// top: [hem to top colours, height of the hem, strength]. They are worked out
// on a small sheet, a column for every 6 stage pixels and a row for every 3,
// and blown up in one go: cheap, and in clean blocks.
const RIBBONS=[[['#9ffbe0','#4fd8c8','#2f8fc0','#3a56b8'].map(rgb),-164,.95],[['#b8ecff','#62b4f0','#4a78d8','#5a4cc0'].map(rgb),-216,.75]];
const COL=6,ROW=3;
let curtain=null;
function aurora(c,view,shift){
    const [ox,oy]=view.at(0,0),k=view.k,t=view.state.tick,from=Math.floor((-ox/k-shift)/COL)*COL,count=Math.ceil(view.W/k/COL)+2,rows=Math.ceil(TALL/ROW);
    if(oy<=0)return;
    if(curtain?.width!==count)curtain=canvasOf(count,rows);
    const g=curtain.getContext('2d'),image=g.createImageData(count,rows),d=image.data;
    for(let i=3;i<d.length;i+=4)d[i]=255;   // black adds no light
    RIBBONS.forEach(([colors,height,strength],band)=>{
        for(let i=0;i<count;i++){
            const x=from+i*COL,hem=height+Math.sin(x*.0065+t*.009+band*2.4)*30+Math.sin(x*.0171-t*.013+band)*11;
            const light=clamp(.5+.32*Math.sin(x*.031+t*.021+band*3)+.18*Math.sin(x*.0083-t*.017),.12,1)*strength;
            const tall=112+34*Math.sin(x*.012+t*.007+band*4),low=Math.round((hem+TALL)/ROW),high=Math.max(0,Math.round((hem-tall+TALL)/ROW));
            for(let y=Math.min(rows,low)-1;y>=high;y--){
                const u=(low-y)*ROW/tall,q=colors[clamp(Math.floor(u*4),0,3)],a=light*(u<.05?.55:Math.round(Math.pow(Math.max(0,1-u),1.5)*8)/8*.72),o=(y*count+i)*4;
                d[o]+=q[0]*a;d[o+1]+=q[1]*a;d[o+2]+=q[2]*a;
            }
        }
    });
    g.putImageData(image,0,0);
    c.save();c.globalCompositeOperation='lighter';c.imageSmoothingEnabled=false;
    c.drawImage(curtain,ox+(from+shift)*k,oy-TALL*k,count*COL*k,TALL*k);c.restore();
}
function drawLake(c,view){
    const art=built['frozen-lake'];if(!art)return;
    const t=view.state.tick,{sky,peaks}=lakeDepth(view,view.w),mid=art.w/2,near=Math.round(peaks*.6);
    lay(c,view,art.sky,sky);
    aurora(c,view,sky);
    lay(c,view,art.hills,Math.round((sky+peaks)/2));
    lay(c,view,art.summits,peaks);
    const [x,y]=wireAt(.13+carAt(t)*.74),sway=Math.sin(t*.045)*.035;
    const hx=mid+x+Math.sin(sway)*-53,hy=y+Math.cos(sway)*53;
    put(c,view,art.cabin,hx,hy,{shift:peaks,turn:sway});
    if(view.k){const [ox,oy]=view.at(0,0);halo(c,ox+(hx+peaks)*view.k,oy+(hy+16)*view.k,86*view.k,'rgba(255,190,100,.5)',.32);}
    lay(c,view,art.cloud,near);
}

// --------------------------------------------------------- Tidal Utopia
// The upper city: a great island in the air with terraces, a glass dome and
// falls that turn to mist, and an airship going round it.
const MARBLE=['#fbfdff','#e4edf6','#bcd0e4','#8fb0d0'],DOME=['#7fbdf0','#3f86d6','#2f6fc0','#1d4f96'],GOLD=['#ffe9a0','#e8c25a','#b0842e'],INK='#24528c';
const CLIFF=['#dbe5ef','#a9bccf','#7389a5','#4a6284'];
function dome(c,x,y,r,spire=1){
    ball(c,DOME[2],x,y,r);
    c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();
    ball(c,DOME[3],x+r*.45,y+r*.1,r*1.02);ball(c,DOME[2],x-r*.12,y,r*.98);ball(c,DOME[1],x-r*.28,y-r*.1,r*.74);ball(c,DOME[0],x-r*.42,y-r*.36,r*.3);
    c.restore();
    c.clearRect(x-r-1,y+1,r*2+2,r+2);
    box(c,GOLD[1],x-r-2,y-2,r*2+4,4);box(c,GOLD[0],x-r-2,y-2,r,2);
    if(spire){const h=r*1.05+6;box(c,GOLD[2],x,y-r-h,2,h);box(c,GOLD[0],x-1,y-r-h,2,h);ball(c,GOLD[1],x,y-r-3,3.2);ball(c,GOLD[0],x,y-r-h*.55,2.4);}
}
function tower(c,x,base,w,h,rows=3){
    box(c,MARBLE[1],x-w/2,base-h,w,h);box(c,MARBLE[0],x-w/2,base-h,w*.4,h);box(c,MARBLE[2],x+w*.22,base-h,w*.28,h);
    dome(c,x,base-h,w*.56);
    box(c,MARBLE[1],x-w*.5,base-h+2,w,1);
    for(let i=0;i<rows;i++){
        const y=base-h+14+i*(h-18)/rows;
        for(const d of [-.2,.16]){box(c,INK,x+d*w-2,y,4,10);c.fillStyle=INK;c.beginPath();c.arc(x+d*w,y,2,Math.PI,0);c.fill();}
        box(c,MARBLE[2],x-w/2,y+15,w,2);
    }
}
// A colonnade with a railing on its roof.
function arcade(c,x0,x1,base,h){
    box(c,MARBLE[2],x0,base-h,x1-x0,h);
    for(let x=x0+5;x<x1-12;x+=17){
        c.fillStyle='#3a6ba6';c.beginPath();c.arc(x+7,base-h+17,5.5,Math.PI,0);c.fill();box(c,'#3a6ba6',x+1.5,base-h+17,11,h-17);
        box(c,'#2c568c',x+7,base-h+17,5,h-17);
        box(c,MARBLE[0],x-4,base-h+8,5,h-8);
    }
    box(c,MARBLE[0],x0-4,base-h,x1-x0+8,6);box(c,MARBLE[3],x0-4,base-h+6,x1-x0+8,2);
    for(let x=x0-2;x<x1+2;x+=7)box(c,MARBLE[0],x,base-h-7,3,7);
    box(c,MARBLE[0],x0-4,base-h-9,x1-x0+8,3);
}
function trees(c,rnd,x0,x1,y,size=9){
    for(let x=x0;x<x1;x+=size*(.8+rnd()*.7)){
        const r=size*(.7+rnd()*.6);
        ball(c,'#2f7f54',x,y-r*.7,r);ball(c,'#58ac58',x-r*.25,y-r*.95,r*.68);ball(c,'#97d873',x-r*.4,y-r*1.2,r*.32);
    }
}
function glassDome(c,x,y,r){
    ball(c,'#a9dcf6',x,y,r);
    c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();
    ball(c,'#6fb8e8',x+r*.5,y+r*.2,r*1.02);ball(c,'#a9dcf6',x-r*.18,y,r*.94);
    // A garden inside.
    trees(c,random(6),x-r,x+r,y+3,13);
    poly(c,'#e9f9ff',[[x-r*.72,y-r*.5],[x-r*.42,y-r*.8],[x-r*.55,y],[x-r*.85,y]]);
    c.strokeStyle='#f6fbff';c.lineWidth=2.5;
    for(const q of [.32,.72]){c.beginPath();c.ellipse(x,y,r*q,r,0,0,TAU);c.stroke();}
    for(const q of [.36,.7]){c.beginPath();c.moveTo(x-r,y-r*q);c.lineTo(x+r,y-r*q);c.stroke();}
    c.restore();
    c.strokeStyle=GOLD[1];c.lineWidth=3;c.beginPath();c.arc(x,y,r,Math.PI,0);c.stroke();
    c.clearRect(x-r-3,y+1,r*2+6,r+3);
    box(c,GOLD[1],x-r-4,y-3,r*2+8,5);box(c,GOLD[0],x-r-4,y-3,r,2);
    box(c,GOLD[1],x-1,y-r-22,3,22);ball(c,GOLD[0],x,y-r-20,4);
}
// Water over the edge, whole at the lip and broken into mist at the foot.
function fall(c,x,y,w,h){
    for(let i=0;i<h;i+=2){
        const u=i/h,wide=w*(1+u*.5);
        for(let j=0;j<wide;j+=2){
            const n=mist((x+j)/4,i/22+x);
            if(n<u*u*1.05-.04)continue;
            box(c,n>.62?'#ffffff':n>.36?'#e2f2ff':'#a9d6f6',x-wide/2+j,y+i,2,2);
        }
    }
}
const ISLE={x:1062,y:-96,half:262};
function* buildUtopia(w){
    const isle=layer(w,c=>{
        const g=random(17),{x,y,half}=ISLE,from=x-half-20,to=x+half+20;
        piece(c,from,to,TALL,INK,1,s=>{
            // Back row first, then the terraces in front of it.
            tower(s,x-128,y-30,30,86,4);tower(s,x-86,y-40,24,64,2);tower(s,x+154,y-28,32,72,3);tower(s,x+112,y-34,22,56,2);
            tower(s,x-20,y-62,52,84,3);tower(s,x-62,y-56,24,62,2);tower(s,x+26,y-56,24,54,2);
            arcade(s,x-104,x+64,y-28,32);
            arcade(s,x-168,x+130,y,30);
            glassDome(s,x+186,y-2,46);
            trees(s,g,x-half+8,x-172,y+1,12);trees(s,g,x-30,x+60,y+2,7);trees(s,g,x+118,x+146,y+1,11);
        });
        piece(c,from,to,130,'#2b4a72',1,s=>{
            underside(s,g,x-half+6,x+half-6,y+8,76,CLIFF,-1,11);
            poly(s,'#3f9a58',[[x-half,y],[x+half,y],[x+half-8,y+13],[x+half*.5,y+16],[x,y+13],[x-half*.6,y+17],[x-half+8,y+12]]);
            box(s,'#8fd670',x-half,y-2,half*2,5);
            for(let i=0;i<34;i++){const q=x-half+10+g()*(half*2-24);poly(s,i%2?'#5cb562':'#3f9a58',[[q,y+8],[q+9,y+8],[q+4,y+18+g()*8]]);}
        });
    });
    const clouds=['#8fbfe8','#b4d8f5','#d9ecfb','#f3faff','#ffffff'];
    const base=layer(w,c=>{
        box(c,fade(c,0,-TALL,0,0,'#1558b0','#2169c2','#2f7fd6'),0,-TALL,w,TALL+1);
        c.save();c.translate(w*.2,90/1.1111);c.scale(1,.9);halo(c,0,0,240,'rgba(255,255,240,.8)',.9);c.restore();
        // Great towers of cloud behind everything.
        const g=random(23),far=[];
        for(const [x,y,s] of [[250,-120,1],[1560,-150,.9]])for(let i=0;i<11;i++)far.push([x+(g()-.5)*300*s,y+Math.abs(g()-.5)*90+22,(34+g()*42)*s]);
        far.push([250,-176,60],[190,-150,58],[310,-146,54],[1560,-206,56],[1500,-176,50],[1625,-170,54]);
        for(const [x,y,r] of far.slice(-6))for(let i=0;i<4;i++){const a=-2.7+i*.62+g()*.3;far.push([x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.8,r*(.28+g()*.2)]);}
        heap(c,far,['#5fa3e2','#7db8ec','#a3d0f4','#c4e2fa'],[-.6,-.75]);
        // A small isle further off.
        const small=sheet(300,190,s=>{
            tower(s,120,86,22,40,2);tower(s,150,86,30,54,2);tower(s,182,86,18,32,1);arcade(s,96,204,88,18);
            underside(s,random(3),70,232,92,62,CLIFF,-1,7);box(s,'#76c66b',66,86,170,8);box(s,'#a9e08a',66,85,170,3);
        });
        c.drawImage(outlined(small,'#3f74ad',1),470,-246);
        c.drawImage(isle,0,-TALL);
        for(const f of FALLS)fall(c,...f);
        heap(c,shelf(random(41),-40,560,-10,x=>30+Math.max(0,300-Math.abs(x-250))*.12,50),clouds,[-.6,-.78]);
        heap(c,shelf(random(44),1420,w+60,-10,()=>34,46),clouds,[-.6,-.78]);
        heap(c,shelf(random(8),ISLE.x-220,ISLE.x+220,-4,()=>4,24),clouds,[-.6,-.78]);
    });
    const ship=yield* finishSteps(outlined(sheet(330,150,c=>{
        // Hull of a white airship with blue panels and gold ribs, nose to the right.
        const hull=(color,x,y,rx,ry)=>ball(c,color,x,y,rx,ry);
        poly(c,DOME[3],[[52,58],[6,18],[4,60],[42,66]]);poly(c,DOME[1],[[52,58],[14,24],[12,56],[42,62]]);
        poly(c,DOME[3],[[50,70],[8,108],[4,74],[42,66]]);
        hull(DOME[3],172,62,146,45);
        c.save();c.beginPath();c.ellipse(172,62,146,45,0,0,TAU);c.clip();
        hull(DOME[2],168,54,146,44);hull(DOME[1],160,42,132,34);hull(DOME[0],146,30,92,13);
        box(c,MARBLE[1],0,64,330,14);box(c,MARBLE[2],0,75,330,4);box(c,GOLD[1],0,61,330,3);
        c.strokeStyle='#e8c25a';c.lineWidth=2;for(const r of [40,85,122]){c.beginPath();c.ellipse(172,62,r,46,0,0,TAU);c.stroke();}
        c.restore();
        ball(c,GOLD[2],314,62,8,14);ball(c,GOLD[1],312,60,7,12);
        poly(c,DOME[2],[[70,54],[20,58],[20,66],[70,68]]);
        // Gondola with lit windows.
        for(const x of [122,150,196,220])box(c,INK,x,102,2,12);
        c.fillStyle=MARBLE[2];c.beginPath();c.roundRect(108,111,128,25,[4,4,12,12]);c.fill();
        c.fillStyle=MARBLE[0];c.beginPath();c.roundRect(108,111,128,17,[4,4,8,8]);c.fill();
        box(c,GOLD[1],106,110,132,3);
        for(let x=116;x<228;x+=13){box(c,INK,x,116,9,8);box(c,'#bfe8ff',x+1,117,4,6);}
        box(c,INK,84,104,26,4);ball(c,GOLD[2],84,106,7,6);
    }),INK,2));
    const flat=yield* finishSteps(base);
    // Birds: wings up, level and down.
    const birds=[-1,-.35,.3,.75].map(flap=>finish(outlined(sheet(74,54,c=>{
        const y=27;
        poly(c,'#cfe0f0',[[37,y-2],[24,y+flap*13-4],[4,y+flap*20],[20,y+flap*9+4],[35,y+4]]);
        poly(c,'#ffffff',[[39,y-3],[50,y+flap*13-5],[70,y+flap*20-2],[55,y+flap*9+3],[41,y+4]]);
        poly(c,'#4d6f93',[[4,y+flap*20],[13,y+flap*15],[16,y+flap*13+3]]);poly(c,'#4d6f93',[[70,y+flap*20-2],[61,y+flap*15-2],[58,y+flap*13+2]]);
        poly(c,'#f4f9ff',[[26,y+2],[36,y-4],[48,y-3],[54,y],[46,y+4],[34,y+5]]);poly(c,GOLD[1],[[53,y-1],[60,y+1],[53,y+2]]);
    }),INK,1)));
    return {w,base:flat,ship,birds};
}
const FALLS=[[ISLE.x-150,-86,20,72],[ISLE.x+96,-86,26,78],[ISLE.x+246,-92,11,58]];
function drawUtopia(c,view){
    const art=built['tidal-utopia'];if(!art)return;
    const t=view.state.tick,[ox,oy]=view.at(0,0),k=view.k;
    // Streaks run down the falls.
    c.save();c.fillStyle='#ffffff';
    for(const [x,y,w,h] of FALLS)for(let i=0;i<9;i++){
        const u=((t*2.1+i*h/9*1.9+x)%h)/h,sx=ox+(x-w*.42+hash(i,x)*w*.8)*k;
        if(sx<-9||sx>view.W)continue;
        c.globalAlpha=(1-u)*.9;c.fillRect(sx,oy+(y+u*h)*k,2*k,(9+u*8)*k);
    }
    c.restore();
    const go=shuttle(t,2600,.03),x=art.w/2-70+go.at*470,y=-146+Math.sin(t*.016)*7,flip=Math.abs(go.face)<.24?(go.face<0?-.24:.24):go.face;
    if(put(c,view,art.ship,x,y,{flip,turn:Math.sin(t*.012)*.02})){
        const px=ox+(x-(165-80)*flip)*k,py=oy+(y+31)*k,r=(5+17*Math.abs(Math.sin(t*.7)))*k;
        c.save();c.fillStyle='#24528c';c.fillRect(px-2*k,py-r,3*k,r*2);c.restore();
    }
    // A skein of birds, the leader in front.
    for(let i=0;i<7;i++){
        const row=Math.ceil(i/2),side=i%2?-1:1,lead=((t*1.25+700)%(art.w+500))-250;
        const beat=Math.floor(t/7+i*1.3)%6,frame=[0,1,2,3,2,1][beat];
        put(c,view,art.birds[frame],lead-row*46,-62-Math.sin(t*.02)*10+side*row*17+Math.sin(t*.05+i)*3,{scale:i?.62:.8});
    }
}

// ------------------------------------------------------------ Ember Gate
// Over the clouds the crown of a giant pagoda stands in lantern light, with
// paper lanterns going up past it and a carp kite swimming round.
const TILE=['#0f1829','#1b2840','#2d3d5c','#7e8ca6'],WALL=['#4c2430','#8c3936','#c1543f'],LIT=['#ff9950','#ffdd91','#fff3c4'];
// A tiled roof with lifted corners. (x,y) is the middle of its eaves.
function eaves(c,x,y,r,h){
    const top=r*.34,curve=u=>y-h*.34*Math.pow(Math.abs(u),3.2);   // the eaves lift at the corners
    const under=[],upper=[];
    for(let i=-20;i<=20;i++){const u=i/20;under.push([x+u*r,curve(u)+7]);upper.push([x+u*r,curve(u)]);}
    const slope=v=>{const q=1-v;return top+(r-top)*Math.pow(q,1.7);};   // hollow slope, v 0 at the eaves
    const left=[],right=[];
    for(let i=0;i<=8;i++){const v=i/8,w=slope(v),yy=y-h*.34*Math.pow(1-v,3)-(h-h*.0)*v;left.push([x-w,yy]);right.push([x+w,yy]);}
    // Warm boards underneath, lit by the windows.
    poly(c,'#6a2f34',[[x-r*.93,y+3],[x+r*.93,y+3],[x+r*.66,y+15],[x-r*.66,y+15]]);
    for(let i=-9;i<=9;i++)box(c,i%2?'#e07b48':'#8c3936',x+i*r*.088-2,y+5,4,8);
    poly(c,TILE[1],[...upper,...right,...left.slice().reverse()]);
    // The moon is on the left: that slope is paler.
    poly(c,TILE[2],[[x-r,curve(-1)],...left,[x-top*.1,y-h],[x-r*.3,y]]);
    for(let i=-12;i<=12;i++){
        const u=i/12,pts=[];
        for(let j=0;j<=6;j++){const v=j/6;pts.push([x+u*slope(v),y-h*.34*Math.pow(Math.abs(u),3.2)*(1-v)-h*v]);}
        wire(c,i<-1?'#50658c':i<5?TILE[0]:'#0b1220',i%4?1.4:2.2,pts);
    }
    for(const v of [.24,.5,.75])wire(c,TILE[0],1,Array.from({length:21},(_,i)=>{const u=i/10-1;return [x+u*slope(v),y-h*.34*Math.pow(Math.abs(u),3.2)*(1-v)-h*v];}));
    poly(c,'#e59663',[...upper.map(([a,b])=>[a,b+1]),...under.map(([a,b])=>[a,b-1]).reverse()]);
    poly(c,TILE[0],[...upper.map(([a,b])=>[a,b-1]),...upper.map(([a,b])=>[a,b+3]).reverse()]);
    wire(c,TILE[3],2,left);wire(c,'#3a4a68',2,right);
    box(c,TILE[3],x-top-5,y-h-5,top*2+10,3);box(c,TILE[0],x-top-5,y-h-2,top*2+10,5);
    for(const s of [-1,1]){
        const ex=x+s*(r-2),ey=curve(1);
        poly(c,'#efbc78',[[ex-s*7,ey+3],[ex+s*4,ey-9],[ex+s*3,ey+3]]);
        wire(c,'#23182a',1.5,[[ex-s*5,ey+5],[ex-s*5,ey+13]]);
        ball(c,'#d93419',ex-s*5,ey+19,5,7);ball(c,'#ffdb74',ex-s*6,ey+19,3,5);
    }
}
function storey(c,x,y,r,h){
    box(c,WALL[1],x-r,y-h,r*2,h);box(c,WALL[0],x+r*.62,y-h,r*.38,h);box(c,WALL[2],x-r,y-h,5,h);
    const n=Math.max(3,Math.round(r/15)),gap=r*2/n;
    for(let i=0;i<n;i++){
        const a=x-r+i*gap+5,w=gap-9;
        box(c,'#2a1626',a-2,y-h+7,w+4,h-15);box(c,LIT[0],a,y-h+9,w,h-19);box(c,LIT[1],a,y-h+9,w,(h-19)*.62);box(c,LIT[2],a+w*.25,y-h+12,w*.4,(h-19)*.3);
        box(c,'#5a2830',a+w/2-1,y-h+9,2,h-19);box(c,'#5a2830',a,y-h+9+(h-19)*.5,w,2);
        box(c,'#d2664a',a-6,y-h,3,h);
    }
    // Railed gallery.
    box(c,'#23182a',x-r-14,y-9,r*2+28,10);box(c,'#d46237',x-r-14,y-11,r*2+28,3);
    for(let i=x-r-12;i<x+r+12;i+=9)box(c,'#ac392b',i,y-9,3,8);
}
function crown(c,x,y,tiers){
    for(const [r,h,roof] of tiers){storey(c,x,y,r*.6,h);y-=h;eaves(c,x,y+4,r,roof);y-=roof-2;}
    box(c,'#1c2338',x-3,y-64,6,66);
    for(let i=0;i<8;i++){ball(c,'#202236',x,y-6-i*6,13-i*1.2,3.2);ball(c,'#d08a52',x-1,y-7-i*6,11-i*1.1,1.6);}
    ball(c,'#efbc78',x,y-60,5);ball(c,'#fff0c4',x-1,y-61,2.4);
}
function* buildGate(w){
    const wide=WIDE,mid=wide/2;
    const sky=yield* finishSteps(layer(wide,c=>{
        box(c,fade(c,0,-TALL,0,0,'#040a1b','#050d20','#071229'),0,-TALL,wide,TALL+1);
        stars(c,random(303),wide,240,['#d7f8ff','#ffe9cf'],.62);
        // Long lit streamers of high cloud.
        const g=random(12);
        for(let i=0;i<7;i++){
            const x=g()*wide,y=-196-g()*110,l=150+g()*200;
            for(let j=0;j<5;j++)ball(c,j%2?'#2b3a5c66':'#1a294c88',x+j*l*.2,y+Math.sin(j*2+i)*5,l*.2,3+g()*4);
        }
    }));
    const temple=yield* finishSteps(layer(wide,c=>{
        piece(c,mid-640,mid-370,210,'#0b1022',2,s=>crown(s,mid-505,-2,[[122,34,30],[100,28,30]]));
        piece(c,mid+500,mid+760,210,'#0b1022',2,s=>crown(s,mid+640,-2,[[118,34,32],[100,30,30]]));
        box(c,fade(c,0,-190,0,0,'#46507c00','#5c4a7088'),0,-200,wide,200);
        for(const y of [-70,-150])halo(c,mid+96,y,190,'rgba(255,120,50,.42)',.5);
        piece(c,mid-126,mid+318,TALL,'#0b1022',2,s=>crown(s,mid+96,34,[[214,46,42],[176,40,40],[138,34,38]]));
        c.clearRect(0,-12,wide,20);
    }));
    const bank=yield* finishSteps(layer(wide,c=>{
        // Dark heaps with a bright rim where the lamps and the moon catch them:
        // the light tone goes down first and the body covers it from below.
        const g=random(52),rim={reach:.17,shrink:.06};
        heap(c,shelf(g,-40,wide+40,-14,x=>Math.abs(x-mid-96)*.055,32),['#a8646a','#6d4a6c','#35335a'],[.4,.95],rim);
        heap(c,shelf(g,-60,wide+60,-4,x=>Math.max(0,Math.abs(x-mid-96)-170)*.06,34),['#f0a070','#a8627a','#4c3f69','#2f2d56'],[.4,.95],rim);
        heap(c,shelf(g,-60,wide+60,-3,()=>0,17),['#c9786a','#70507a','#252548'],[.4,.95],rim);
    },170));
    const lantern=yield* finishSteps(outlined(sheet(46,60,c=>{
        poly(c,'#d9571f',[[7,8],[39,8],[35,50],[11,50]]);poly(c,'#ff9034',[[9,14],[37,14],[34,50],[12,50]]);poly(c,'#ffcf6a',[[12,24],[34,24],[32,50],[14,50]]);
        poly(c,'#fff2bc',[[16,34],[30,34],[29,50],[17,50]]);box(c,'#8a2f22',22,8,2,42);box(c,'#8a2f22',8,8,30,3);box(c,'#6e2420',11,49,24,4);
        poly(c,'#b8401f',[[7,8],[12,2],[34,2],[39,8]]);
    }),'#2a1020',2));
    // The carp, nose to the right. It is drawn in slices so that it swims.
    const carp=yield* finishSteps(outlined(sheet(270,96,c=>{
        const y=48,back=u=>y-6-26*Math.pow(Math.sin(Math.PI*clamp(u*.86+.1,0,1)),.75),belly=u=>y+6+24*Math.pow(Math.sin(Math.PI*clamp(u*.86+.1,0,1)),.75);
        poly(c,'#c02c26',[[66,y],[8,8],[30,44],[6,88]]);poly(c,'#f2643a',[[62,y],[20,20],[36,44]]);poly(c,'#ffd27a',[[14,14],[24,26],[34,42],[28,40]]);
        const body=[],under=[];for(let i=0;i<=30;i++){const u=i/30;body.push([50+u*205,back(u)]);under.push([50+u*205,belly(u)]);}
        poly(c,'#d8382c',[...body,...under.reverse()]);
        c.save();c.beginPath();for(const p of [...body,...under])c.lineTo(...p);c.closePath();c.clip();
        poly(c,'#fff0d8',[[40,y+12],[262,y+10],[262,96],[40,96]]);
        for(let col=0;col<10;col++)for(let r=0;r<6;r++){
            const px=66+col*15+(r%2)*7,py=y-27+r*10;
            ball(c,r>3?'#e8b27a':'#8f1f24',px,py,9);ball(c,r>3?'#fff0d8':r<2?'#f4703e':'#dd4230',px-2.5,py-1,7.6);
        }
        poly(c,'#fff0d8',[[214,0],[270,0],[270,96],[208,96],[222,60],[222,34]]);
        poly(c,'#e8462f',[[222,0],[262,30],[262,40],[230,36]]);
        wire(c,'#7c1a22',4,[[212,14],[222,34],[222,60],[210,84]]);
        c.restore();
        ball(c,'#2a1020',236,40,9);ball(c,'#ffe9a8',236,40,7);ball(c,'#140a18',238,40,4);
        poly(c,'#c02c26',[[160,12],[140,2],[112,6],[104,20]]);poly(c,'#ffd27a',[[152,12],[138,6],[118,9],[114,17]]);
        poly(c,'#f2643a',[[176,72],[150,94],[134,90],[156,70]]);
        c.strokeStyle='#8a5a34';c.lineWidth=3;c.beginPath();c.arc(256,49,9,-1.3,1.3);c.stroke();
    }),'#1a0c1c',2));
    return {w,sky,temple,bank,lantern,carp};
}
export function carpAt(tick){
    const go=shuttle(tick,1500,.93);
    return {x:-40+go.at*330,y:-106+Math.sin(tick*.0105+1)*26,face:go.face};
}
function swim(c,view,image,x,y,face,t,shift,scale){
    const [ox,oy]=view.at(0,0),k=view.k*scale,flip=Math.abs(face)<.3?(face<0?-.3:.3):face,step=7,cx=ox+(x+shift)*view.k,cy=oy+y*view.k,half=image.width/2*k;
    if(cx<-half*1.2||cx>view.W+half*1.2||cy<-120||cy>view.H+120)return;
    // The line and two ribbons that hold it.
    c.save();c.translate(cx,cy);c.scale(k*flip,k);
    const bend=u=>Math.sin(u*4.4+t*.075)*(1-u)*(1-u)*20+Math.sin(t*.03)*3;
    for(let i=0;i<image.width;i+=step)c.drawImage(image,i,0,step,image.height,i-image.width/2,bend(i/image.width)-image.height/2,step+.7,image.height);
    c.restore();
}
function drawGate(c,view){
    const art=built['ember-gate'];if(!art)return;
    const t=view.state.tick,[far,hill]=gateOffsets(view,view.w),mid=art.w/2,near=Math.round(hill*.55),[ox,oy]=view.at(0,0),k=view.k;
    lay(c,view,art.sky,far);
    // Lanterns rise out of the cloud and grow small; the big ones are close.
    const rise=(from,to,shift,size)=>{
        for(let i=from;i<to;i++){
            const life=((t*(.00105+hash(i,4)*.0005)+hash(i,1))%1),x=mid-660+(i*.618%1)*1320+Math.sin(t*.011+i*2)*14,y=-16-life*310;
            const s=size*(.75+hash(i,6)*.5),glow=.8+.2*Math.sin(t*.13+i*5);
            const sx=ox+(x+shift)*k;if(sx<-90||sx>view.W+90)continue;
            halo(c,sx,oy+(y+8)*k,44*s*k,'rgba(255,130,50,.6)',.6*glow);
            put(c,view,art.lantern,x,y,{shift,scale:s,turn:Math.sin(t*.024+i)*.09});
        }
    };
    rise(0,9,Math.round((far+hill)/2),.5);
    lay(c,view,art.temple,hill);
    // The windows breathe.
    halo(c,ox+(mid+96+hill)*k,oy-90*k,230*k,'rgba(255,130,60,.4)',.2+.09*Math.sin(t*.05)+.03*Math.sin(t*.31));
    rise(9,15,near,.95);
    const fish=carpAt(t);
    swim(c,view,art.carp,mid+fish.x,fish.y,fish.face,t,near,.92);
    lay(c,view,art.bank,near);
}

// ------------------------------------------------------------------------
const place=(id,build,draw)=>({
    paint(...args){for(const _ of this.steps(...args));},
    // The same, a little at a time.
    *steps(c,w,h){
        if(built[id]?.w!==w)built[id]=yield* build(w);
        // The still picture is the first moment, seen from the middle.
        const view={W:w,H:h,w,h,k:1,state:{tick:0},at:(x,y)=>[x,h+y*h/TALL]};
        c.save();c.scale(1,h/TALL);
        const flat={...view,H:TALL,at:(x,y)=>[x,TALL+y]};
        // Layers are only as wide as the camera can see; the sky reaches the ends.
        if(built[id].base)c.drawImage(built[id].base,0,0);else{c.drawImage(built[id].sky,0,0,w,TALL);draw(c,flat);}
        c.restore();
    },
    animate(c,view){
        if(built[id]?.w!==view.w)return;
        c.save();draw(c,view);c.restore();
    },
});
export const WILD_HEIGHTS={
    'frozen-lake':place('frozen-lake',buildLake,drawLake),
    'tidal-utopia':place('tidal-utopia',buildUtopia,drawUtopia),
    'ember-gate':place('ember-gate',buildGate,drawGate),
};
