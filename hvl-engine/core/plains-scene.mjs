// The Fractured Plains: the title painting as a place to fight in.
//
// The painting is cut into planes, and each plane keeps its own distance.
// `near` is how much of the camera's movement a plane takes: 0 is the sky, 1
// is the line the fighters stand on, more is between them and the camera.
// Zooming works the same way, so moving in on a fight walks the camera into
// the scene instead of enlarging a picture. The plaza is a real floor in
// perspective: every row of it slides at the speed of its own distance.
//
// Over the painting the plains go on in pieces: land torn loose with its ruins
// still standing, and the broken seal that holds the planet's core. A super
// jump carries the camera up among them.
//
// Drawing only. It reads the match state and never changes it.
import {ROOF} from './stage-heights.mjs';
import {PIXEL} from './retro-look.mjs';
import {hash as roll,mist,outlined,random,underside} from './heights-wild.mjs';

export const PLAINS_ART='assets/fractured-plains.png';
// Screen pixels per stage pixel when two fighters stand face to face.
export const REST_ZOOM=1.5;
// The eye is this far above the floor, in screen pixels at rest.
export const EYE=150;
// The plaza, by nearness: its broken back edge and the bottom of the screen.
export const PLAZA=[.7,1.95];
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hash=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x);};

// Where the camera is for a plane: its scale and how far it has slid.
export function planeAt(near,zoom,offset){
    const scale=1+(zoom/REST_ZOOM-1)*near;
    return {scale,slide:-offset*REST_ZOOM*near*scale};
}
// The horizon sinks a little as fighters rise, and the floor sinks more.
export function horizonOf(floor,ground,zoom){
    const rise=floor-ground;
    return ground-EYE*(1+(zoom/REST_ZOOM-1)*.45)+rise;
}

const canvasOf=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.ceil(w),height:Math.ceil(h)});
// A canvas that is read back lives in main memory and is sent to the graphics
// chip again whenever it is drawn. Pictures drawn every frame are kept plain.
const plain=canvas=>{const out=canvasOf(canvas.width,canvas.height);out.getContext('2d').drawImage(canvas,0,0);return out;};
const pen=canvas=>{const c=canvas.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;return c;};
// The painting is made of 3-pixel blocks, so every cut follows them.
function cut(image,box,outline,keep){
    const [x,y,w,h]=box,out=canvasOf(w,h),c=pen(out);
    c.drawImage(image,x,y,w,h,0,0,w,h);
    if(outline){
        const mask=canvasOf(Math.ceil(w/3),Math.ceil(h/3)),m=pen(mask);
        m.scale(1/3,1/3);m.translate(-x,-y);m.beginPath();
        for(const p of outline)m.lineTo(...p);
        m.closePath();m.fill();
        const data=m.getImageData(0,0,mask.width,mask.height);
        for(let i=3;i<data.data.length;i+=4)data.data[i]=data.data[i]>127?255:0;
        m.setTransform(1,0,0,1,0,0);m.putImageData(data,0,0);
        c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0,mask.width*3,mask.height*3);
        c.globalCompositeOperation='source-over';
    }
    if(keep){
        const data=c.getImageData(0,0,out.width,out.height),d=data.data;
        for(let i=0;i<d.length;i+=4)if(d[i+3]&&!keep(d[i],d[i+1],d[i+2],x+i/4%out.width,y+Math.floor(i/4/out.width)))d[i+3]=0;
        c.putImageData(data,0,0);
    }
    return out;
}
// Copy a stretch of a picture, mirrored, so it carries on without a seam.
function mirrored(c,source,sx,sy,w,h,x,y){c.save();c.translate(x+w,y);c.scale(-1,1);c.drawImage(source,sx,sy,w,h,0,0,w,h);c.restore();}

// Lay `patch` over a picture from row y down, broken up block by block over the
// first `soft` rows so that no line shows where it starts.
function dissolve(c,patch,x,y,soft){
    const w=patch.width,h=patch.height;
    for(let by=0;by<soft;by+=3)for(let bx=0;bx<w;bx+=3)if(ragged(bx+x,by+y)<by/soft)c.drawImage(patch,bx,by,3,3,x+bx,y+by,3,3);
    c.drawImage(patch,0,soft,w,h-soft,x,y+soft,w,h-soft);
}
function flipped(image,x,y,w,h){const out=canvasOf(w,h);mirrored(pen(out),image,x,y,w,h,0,0);return out;}

// Clumps rather than single specks, 0 to 1.
const ragged=(x,y)=>clamp((noise(x/16,y/7)-.5)*1.7+.5,.02,.98);

function paintSky(image){
    const W=2160,H=570,out=canvasOf(W,H),c=pen(out),at=144;
    c.drawImage(image,0,0,1672,H,at,0,1672,H);
    // Open sky where the traveller and the pillars stand in the painting.
    dissolve(c,flipped(image,470,168,330,H-168),at+140,168,57);
    c.drawImage(image,470,300,6,H-300,at+470,300,6,H-300);
    const clear=canvasOf(117,H-303),q=pen(clear);
    for(const x of [0,54,108]){const turn=x===54;if(turn)q.drawImage(image,1501,303,54,H-303,x,0,54,H-303);else mirrored(q,image,1501,303,54,H-303,x,0);}
    dissolve(c,clear,at+1555,303,39);
    // Low cloud where the ruins break the horizon: they stand on their own plane.
    dissolve(c,flipped(image,690,456,492,H-456),at+1180,456,36);
    mirrored(c,out,at+156,0,300,H,0,0);
    for(const [x,turn] of [[1816,true],[1980,false],[2144,true]]){
        if(turn)mirrored(c,out,1652,0,164,H,x,0);else c.drawImage(out,1652,0,164,H,x,0,164,H);
    }
    // Those copies bring the small moon along. There is only one.
    for(const x of [1980,2144]){
        mirrored(c,image,1596,50,66,102,x-66,50);c.drawImage(image,1596,50,66,102,x,50,66,102);
    }
    return {canvas:out,anchor:[at+1010,556],scale:.57,near:.05};
}
// The light inside the broken planet, on its own so that it can pulse.
function paintCore(image){
    return cut(image,[1150,0,410,500],null,(r,g,b,x,y)=>b>165&&b>r*1.16&&g>70&&x-y*.02>1150);
}

const FAR=[[420,570],[483,567],[483,536],[504,535],[504,563],[561,556],[594,547],[596,541],[618,541],[620,546],[700,564],[764,571],
    [800,570],[830,568],[874,582],[905,583],[990,583],[1045,573],[1080,587],[1080,573],[1116,565],[1154,574],[1204,582],[1205,583],[1206,572],[1228,572],
    [1262,571],[1264,556],[1280,538],[1304,536],[1311,508],[1318,487],[1340,477],[1388,476],[1404,478],[1404,490],[1450,494],[1450,505],
    [1508,512],[1512,525],[1537,526],[1543,542],[1565,545],[1565,740],[420,740]];
function paintFar(image){
    const W=1500,H=280,out=canvasOf(W,H),c=pen(out),y=460;
    const piece=cut(image,[462,y,1098,H],FAR);
    // The banner stands nearer than this. Sand from beside it fills the gap.
    const p=pen(piece);p.drawImage(piece,210,212,76,68,125,212,76,68);
    // The arches in front of that hill have a plane of their own too.
    p.drawImage(piece,923,128,110,152,1033,128,65,152);p.drawImage(piece,718,186,162,94,876,186,222,94);
    c.drawImage(piece,200,0);
    mirrored(c,piece,0,0,202,H,0,0);
    mirrored(c,piece,896,0,202,H,1298,0);
    return {canvas:out,anchor:[750,100],scale:.72,near:.15};
}

const NEAR=[[690,742],[760,752],[800,758],[1000,774],[1100,783],[1130,785],[1131,810],[1150,812],[1152,745],[1158,735],[1200,734],[1206,746],[1204,806],[1228,806],
    [1232,783],[1264,777],[1288,774],[1291,758],[1312,756],[1340,766],[1345,702],[1360,695],[1362,674],[1392,668],[1440,658],[1492,640],[1518,648],
    [1512,606],[1530,597],[1578,602],[1581,628],[1578,700],[1582,780],[1582,900],[690,900]];
function paintNear(image){
    const W=2500,H=310,out=canvasOf(W,H),c=pen(out),y=592;
    const piece=cut(image,[690,y,892,H],NEAR);
    // Without the small banner in front of the arches.
    const p=pen(piece);p.drawImage(piece,560,196,46,112,682,196,46,112);
    const plain=canvasOf(440,H);pen(plain).drawImage(piece,0,0,440,H,0,0,440,H);
    const x=800;
    c.drawImage(plain,0,0,440,H,-80,0,440,H);
    mirrored(c,plain,0,0,440,H,360,0);
    // The join on the right is broken up block by block instead of a line.
    c.drawImage(piece,x,0);
    mirrored(c,plain,0,0,440,H,x+862,0);
    for(let by=0;by<H;by+=3)for(let bx=0;bx<30;bx+=3)if(ragged(bx,by)>bx/30)c.drawImage(piece,862+bx,by,3,3,x+862+bx,by,3,3);
    c.drawImage(plain,0,0,440,H,x+1302,0,440,H);
    return {canvas:out,anchor:[1250,270],scale:.8,near:.36};
}

// A standing banner, cloth and pole apart, so that the wind can have it.
function paintBanner(image){
    const box=[1590,440,82,460],x=box[0],y=box[1];
    const cloth=cut(image,box,[[1610,500],[1662,477],[1652,600],[1640,700],[1634,706],[1620,697],[1602,733],[1596,722],[1604,640],[1609,560]],
        (r,g,b)=>r+g+b<190||b>r*1.18||r>150&&b>150&&g<200&&b>g);
    const pole=cut(image,box,[[1664,440],[1672,440],[1672,560],[1654,650],[1632,896],[1608,896],[1622,790],[1642,650],[1660,500],[1596,518],[1594,504]],
        (r,g,b)=>r+g+b<235);
    return {cloth:plain(cloth),pole:plain(pole),foot:[1620-x,892-y],w:box[2],h:box[3]};
}
function paintRock(image){
    return plain(cut(image,[522,794,480,147],[[524,800],[525,850],[560,806],[590,797],[668,794],[690,818],[686,862],[672,880],[672,905],[718,899],[742,919],[788,911],
        [816,924],[898,901],[950,911],[1000,938],[1000,941],[522,941]]));
}
// A column of the ruined arcade, big enough to stand beside the fighters.
function paintColumn(image){
    return plain(cut(image,[1500,592,92,222],[[1512,606],[1530,597],[1578,602],[1581,628],[1576,640],[1578,700],[1584,776],[1574,800],[1524,806],[1522,760],[1524,640],[1513,630]]));
}

// ------------------------------------------------------------------ plaza
// Worn flagstones in the painting's own colours: rose where the sun lies on
// them, plum in the joints, sand blown over the lot.
const STONE=[[94,62,92],[122,76,98],[150,92,102],[176,108,104],[200,126,108]],JOINT=[36,22,42],LIP=[240,164,118],
    SAND=[[214,128,104],[240,150,108],[255,176,122]],RUNE=[70,44,96];
export const DEPTH=430;
// How far behind (or in front of) the fighters a nearness lies.
export const depthOf=near=>DEPTH*(1/near-1);
function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,s=u*u*(3-2*u),t=v*v*(3-2*v);
    return (hash(a,b)*(1-s)+hash(a+1,b)*s)*(1-t)+(hash(a,b+1)*(1-s)+hash(a+1,b+1)*s)*t;
}
const drift=(x,y)=>noise(x/150,y/70)*.6+noise(x/46+9,y/22)*.28+noise(x/15,y/9+4)*.12;
// The rune on the banners, cut into the middle of the floor. Distance to it.
export function runeAt(x,y){
    const r=Math.hypot(x,y),ring=Math.min(Math.abs(r-150),Math.abs(r-168)*1.6);
    const stem=Math.hypot(x,Math.max(0,Math.abs(y-4)-86)),bowl=y>-8?Math.abs(Math.hypot(x,y+8)-56):Math.min(Math.hypot(Math.abs(x)-56,Math.max(0,-y-64)));
    return Math.min(ring,stem-3,bowl-2);
}
const ROWS=300,BAND=20,STEP=2;
function openPlaza(){
    const w=3900/STEP;
    return {canvas:canvasOf(w,ROWS),glow:canvasOf(w,ROWS),rows:ROWS,w,step:STEP};
}
function paintPlaza({canvas,glow,rows,w,step},start){
    const c=canvas.getContext('2d'),g=glow.getContext('2d'),count=Math.min(BAND,rows-start);
    const image=c.createImageData(w,count),light=g.createImageData(w,count),d=image.data,l=light.data;
    const TW=132,TD=74;
    for(let row=start;row<start+count;row++){
        const near=PLAZA[0]+(PLAZA[1]-PLAZA[0])*(row+.5)/rows,deep=depthOf(near),px=step/(REST_ZOOM*near);
        const span=depthOf(near)-depthOf(near+(PLAZA[1]-PLAZA[0])/rows);
        for(let i=0;i<w;i++){
            const x=(i-w/2)*px,o=((row-start)*w+i)*4;
            const line=Math.floor((deep+900)/TD),across=(x+4000+(line%2)*TW*.5+hash(line)*30),tile=Math.floor(across/TW);
            const fx=across-tile*TW,fy=deep+900-line*TD,id=hash(tile,line);
            // Edges wander, and some stones have lost a corner.
            const wear=(noise(x/11,deep/9)-.5)*5+(id>.78?Math.max(0,20-Math.hypot(Math.min(fx,TW-fx),Math.min(fy,TD-fy)))*.7:0);
            const left=fx-wear,right=TW-fx-wear,back=TD-fy-wear*.7,front=fy-wear*.7;
            const gap=1.7,edge=Math.min(left,right,back/1.1,front/1.1);
            const s=drift(x,deep)+(near<.78?(.78-near)*2.6:0)+Math.max(0,Math.abs(x)-620)/900;
            let color;
            if(s>.6)color=SAND[s>.7?2:s>.64?1:0];
            else if(edge<gap||id>.93&&Math.abs((fx-TW/2)*.5+(noise(x/14,line)-.5)*30-(fy-TD/2))<1.4)color=JOINT;
            else{
                const rune=Math.hypot(x,deep)<180?runeAt(x,-deep):99;
                if(rune<4.2){color=rune<2.6?RUNE:JOINT;if(rune<4.2){l[o]=176;l[o+1]=112;l[o+2]=255;l[o+3]=255;}}
                else if(right<gap+2.6||back<gap+Math.max(2.2,span*1.2))color=LIP;
                else{
                    const tone=1.6+id*1.9+(noise(x/24,deep/10)-.5)*2.4-(left<9?1:0);
                    color=STONE[clamp(Math.round(tone),0,4)];
                    if(noise(x/5+50,deep/4)>.86)color=STONE[1];
                }
            }
            // The sun is low on the right; the near stones fall into shade.
            const shade=1.04-Math.max(0,near-1.05)*.42;
            d[o]=color[0]*shade;d[o+1]=color[1]*shade;d[o+2]=color[2]*(.35+.65*shade);d[o+3]=255;
            // The back edge is broken: missing stones show the desert beyond.
            if(near<.74+hash(Math.floor((x+4000)/38),7)*.035)d[o+3]=near<.705+hash(Math.floor((x+4000)/38),7)*.035?0:255;
        }
    }
    c.putImageData(image,0,start);g.putImageData(light,0,start);
}

// ------------------------------------------------------------- the layout
// What stands on the plaza and in front of it: [kind, stage x, nearness, size, flip].
const THINGS=[
    ['column',-60,.735,1.5,0],['banner',250,.76,.62,0],['column',420,.735,.95,1],['banner',1010,.76,.62,0],
    ['column',1210,.735,1.25,0],['column',1330,.735,.7,1],['banner',1560,.76,.62,0],['column',1690,.735,1.6,1]];
const FRONT=[['rock',10,1.5,1.05,0],['rock',1550,1.5,1.05,1]];

// ------------------------------------------------------------ the heights
// Art up here is drawn at a third of its size and blown up, so that it has the
// painting's own 3-pixel blocks, and is held to a short list of its colours.
const hex=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
function blocks(w,h,colors,draw){
    const small=canvasOf(w/3,h/3),s=pen(small),list=colors.map(hex),known=new Map();
    s.scale(1/3,1/3);draw(s,small);
    const image=s.getImageData(0,0,small.width,small.height),d=image.data;
    for(let i=0;i<d.length;i+=4){
        if(d[i+3]<128){d[i+3]=0;continue;}
        const key=(d[i]>>2)<<12|(d[i+1]>>2)<<6|d[i+2]>>2;
        let best=known.get(key);
        if(!best){
            let near=1e9;
            for(const q of list){const gap=(q[0]-d[i])**2+(q[1]-d[i+1])**2+(q[2]-d[i+2])**2;if(gap<near){near=gap;best=q;}}
            known.set(key,best);
        }
        d[i]=best[0];d[i+1]=best[1];d[i+2]=best[2];d[i+3]=255;
    }
    s.setTransform(1,0,0,1,0,0);s.putImageData(image,0,0);
    const out=canvasOf(w,h),c=pen(out);c.imageSmoothingEnabled=false;c.drawImage(small,0,0,small.width*3,small.height*3);
    return out;
}
// A finished piece, moved to where drawing it every frame is cheapest.
function still(canvas){const out=canvasOf(canvas.width,canvas.height);out.getContext('2d').drawImage(canvas,0,0);return out;}
// How far the open sky goes on above the painting, in its own pixels: the
// whole of ROOF at the closest zoom, and some to spare.
const OPEN=Math.ceil((ROOF*REST_ZOOM+190)/.57/3)*3;
const NIGHT=['#0a0f26','#0d132d','#101634','#151c3d','#1b2044','#232757','#2f2f6c'];
function paintOpen(){
    const {canvas}=built.sky,W=canvas.width,top=canvas.getContext('2d').getImageData(0,1,W,1).data;
    const small=canvasOf(W/3,OPEN/3),w=small.width,h=small.height,s=pen(small),image=s.createImageData(w,h),d=image.data,night=NIGHT.map(hex);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        // Violet dust in one broad band, leaning over the planet.
        const lean=(x-400)*.34+(h-y)-150,band=Math.exp(-lean*lean/5200),n=mist(x/34,y/15)*.62+mist(x/11+7,y/6)*.38;
        const glow=Math.max(0,1-Math.hypot((x-400)/210,(h-y+60)/130)),rest=Math.min(1,(h-y)/34),tone=1.38+(band*Math.max(0,n-.3)*7+(((x+y*2)%4)-1.5)*.11)*rest+glow*2;
        const q=night[clamp(Math.floor(tone),0,5)],o=(y*w+x)*4;d[o]=q[0];d[o+1]=q[1];d[o+2]=q[2];d[o+3]=255;
    }
    // The last rows take the painting's own colours, block by block.
    for(let y=h-9;y<h;y++)for(let x=0;x<w;x++){
        const i=x*12,o=(y*w+x)*4;
        if(top[i]<30&&hash(x,y)<(y-h+10)/10){d[o]=top[i];d[o+1]=top[i+1];d[o+2]=top[i+2];}
    }
    s.putImageData(image,0,0);
    const rnd=random(88);
    for(let i=0;i<210;i++){
        const x=Math.floor(rnd()*w),y=Math.floor(rnd()*h);s.fillStyle=['#8f8fd0','#c9b8f0','#ffffff','#5d5fa8'][i%4];s.fillRect(x,y,1,1);
        if(i%26===0){s.fillStyle='#8a7fd8';s.fillRect(x-2,y,5,1);s.fillRect(x,y-2,1,5);s.fillStyle='#ffffff';s.fillRect(x-1,y,3,1);s.fillRect(x,y-1,1,3);}
    }
    // The planet's crown, which the painting cuts off by a few pixels.
    s.fillStyle='#ece0f2';s.fillRect(430,h-1,36,1);s.fillStyle='#f7f0fa';s.fillRect(437,h-2,23,1);
    const out=canvasOf(W,OPEN),c=pen(out);c.imageSmoothingEnabled=false;c.drawImage(small,0,0,W,OPEN);
    return {canvas:out,near:.05,scale:.57,anchor:[built.sky.anchor[0],OPEN+built.sky.anchor[1]]};
}
function paintFold(){
    const {canvas}=built.sky,W=canvas.width,c=pen(built.open.canvas);
    // Clouds that run off the top fold over and thin out, lower than they came.
    const deep=186,tall=108,from=canvas.getContext('2d').getImageData(0,0,W,deep),f=from.data,up=c.getImageData(0,OPEN-tall,W,tall),u=up.data;
    for(let by=0;by<tall;by+=3)for(let bx=0;bx<W;bx+=3){
        if(bx>1000&&bx<1700||mist(bx/42,by/20+5)*.75+mist(bx/13,by/9)*.25<by/tall*1.05-.12)continue;
        const i=((Math.floor(by/tall*deep/3)*3+1)*W+bx+1)*4;
        if(f[i]<96||!(f[i-12]>95)&&!(f[i+12]>95))continue;   // a lone block is a star
        for(let y=0;y<3;y++)for(let x=0;x<3;x++){const o=((tall-3-by+y)*W+bx+x)*4;u[o]=f[i];u[o+1]=f[i+1];u[o+2]=f[i+2];}
    }
    c.putImageData(up,0,OPEN-tall);
    // From here on it is only looked at.
    built.open.canvas=still(c.canvas);
}
// Torn land, with the sun low on its right.
const EARTH=['#c56f62','#7a4560','#43274a','#24152c'];
const LAND=[...EARTH,'#fdb889','#fc9c73','#c56f62','#7a4560','#6a4568','#36203c'];
function torn(w,h,x0,x1,y,deep,shards,seed,top){
    const rock=blocks(w,h,LAND,c=>{
        underside(c,random(seed),x0,x1,y,deep,EARTH,1,shards);
        // A lip of sand hangs over the break.
        const r=random(seed+1);c.fillStyle='#fc9c73';c.beginPath();c.moveTo(x0-6,y-6);c.lineTo(x1+6,y-6);
        for(let x=x1+6;x>x0-6;x-=12)c.lineTo(x,y+4+r()*13);
        c.closePath();c.fill();
        c.fillStyle='#c56f62';for(let x=x0;x<x1-20;x+=26+r()*30)c.fillRect(x,y+3+r()*3,16+r()*14,3);
    }),all=canvasOf(w,h),c=pen(all);
    c.imageSmoothingEnabled=false;c.drawImage(rock,0,0);top(c);
    return still(outlined(all,'#1a1030',3));
}
function paintArcade(){
    const land=built.near.canvas;
    // The arcade, still standing on the dune it was built on.
    return torn(570,480,42,528,232,190,7,23,c=>{
        c.save();c.beginPath();
        for(const p of [[36,0],[540,0],[534,232],[500,241],[420,236],[330,244],[200,237],[110,243],[48,233]])c.lineTo(...p);
        c.closePath();c.clip();c.drawImage(land,1180,0,440,225,30,16,440,225);
        // More dune, and a fallen drum, where the pillar's far side was.
        c.drawImage(land,1210,150,110,74,440,166,110,74);
        c.restore();
        // The arches were painted against dunes. Now there is only sky in them.
        for(const [x,y,w,h] of [[342,100,68,86],[424,88,48,80]]){
            const image=c.getImageData(x,y,w,h),d=image.data;
            for(let i=0;i<d.length;i+=4)if(d[i]>196&&d[i+1]>112)d[i+3]=0;
            c.putImageData(image,x,y);
        }
    });
}
function paintWatch(){
    const {near,column}=built,land=near.canvas;
    return torn(330,480,30,300,252,170,4,34,c=>{
        c.drawImage(column,0,0,92,215,52,46,92,215);
        c.save();c.translate(262,0);c.scale(-1,1);c.drawImage(column,0,120,92,95,0,162,92,95);c.restore();
        c.drawImage(land,820,170,250,60,36,204,250,54);
    });
}
function paintCrumbs(){
    // Loose rocks, each a few flat faces; they turn as they drift.
    return [[150,120,3],[108,96,8],[84,66,15]].map(([w,h,seed])=>still(outlined(blocks(w,h,LAND,c=>{
        const r=random(seed),n=9,edge=Array.from({length:n},(_,i)=>{const a=i/n*TAU-.3+r()*.4,q=.74+r()*.24;return [w/2+Math.cos(a)*w*.48*q,h/2+Math.sin(a)*h*.48*q];});
        const face=(color,...points)=>{c.fillStyle=color;c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fill();};
        // A dark block, its top in the sun, one side half lit, and a crack.
        const a=[w*.36,h*.44],b=[w*.66,h*.38],d=[w*.55,h*.68];
        face('#43274a',...edge);face('#7a4560',edge[0],edge[1],edge[2],d,b);face('#c56f62',b,edge[7],edge[8],edge[0]);
        face('#fc9c73',edge[5],edge[6],edge[7],b,a);face('#fdb889',edge[6],edge[7],[w*.6,h*.3]);face('#9c5a66',a,b,d);
        c.strokeStyle='#24152c';c.lineWidth=3;c.beginPath();c.moveTo(...a);c.lineTo(w*.45,h*.6);c.lineTo(w*.38,h*.8);c.stroke();
    }),'#1a1030',3)));
}
// The seal: a ring of carved stone broken in six, a finer one inside it, and
// the violet heart that both were made to hold.
const SEAL=480;
function paintSeal(){
    const ring=(inner,outer,gaps,seed,color)=>{
        const n=SEAL/3,small=canvasOf(n,n),s=pen(small),image=s.createImageData(n,n),d=image.data,tone=color.map(hex);
        for(let y=0;y<n;y++)for(let x=0;x<n;x++){
            const dx=(x+.5)*3-SEAL/2,dy=(y+.5)*3-SEAL/2,a=(Math.atan2(dy,dx)/TAU+1)%1,part=Math.floor(a*gaps),u=a*gaps-part;
            // Each piece has slipped a little out of true.
            const r=Math.hypot(dx,dy)-(roll(part,seed)-.4)*13,wear=(mist(x/3+seed,y/3)-.5)*9,arc=Math.min(u,1-u)/gaps*TAU*r;
            if(r<inner+Math.max(0,wear)||r>outer-Math.max(0,-wear)||arc<9+roll(part,seed+4)*12+wear*1.5)continue;
            const v=(r-inner)/(outer-inner),mark=(a*gaps*3)%1,notch=arc>24&&(Math.abs(v-.56)<.07&&mark>.14&&mark<.86||Math.abs(mark-.5)<.05&&v>.3&&v<.8);
            const q=tone[v<.1?0:notch?1:v>.86?5:arc<24?2:(mist(x/2.2,y/2.2+seed)>.6?3:4)-(v<.26?1:0)],o=(y*n+x)*4;
            d[o]=q[0];d[o+1]=q[1];d[o+2]=q[2];d[o+3]=255;
        }
        s.putImageData(image,0,0);
        const out=canvasOf(SEAL,SEAL),c=pen(out);c.imageSmoothingEnabled=false;c.drawImage(small,0,0,SEAL,SEAL);
        return still(outlined(out,'#160d2c',3));
    };
    const heart=still(outlined(blocks(180,270,['#ffffff','#d9ccff','#a98cff','#7a5cff','#4a35b8','#2a1f78'],c=>{
        const shard=(x,y,w,h,lean)=>{
            const t=[x+lean,y-h/2],b=[x-lean,y+h/2],l=[x-w/2,y-h*.12],r=[x+w/2,y-h*.06],m=[x+w*.08,y+h*.02];
            for(const [color,...p] of [['#7a5cff',t,l,m],['#d9ccff',t,m,r],['#4a35b8',l,b,m],['#a98cff',m,b,r]]){c.fillStyle=color;c.beginPath();for(const q of p)c.lineTo(...q);c.closePath();c.fill();}
            c.fillStyle='#ffffff';c.beginPath();c.moveTo(...t);c.lineTo(m[0]+w*.1,m[1]-h*.1);c.lineTo(m[0]+w*.22,m[1]-h*.16);c.closePath();c.fill();
        };
        shard(46,158,44,128,-12);shard(136,148,42,112,14);shard(90,135,78,250,0);
    }),'#1c1050',3));
    return {outer:ring(172,222,6,2,['#b38cff','#a98cff','#36203c','#4d2c4c','#6a3f5c','#fc9c73']),
        inner:ring(116,136,4,9,['#d9ccff','#a98cff','#36203c','#4d2c4c','#6a3f5c','#e58a68']),heart};
}

let built=null;
const PARTS=[['sky',paintSky],['core',paintCore],['far',paintFar],['near',paintNear],['banner',paintBanner],['rock',paintRock],['column',paintColumn],
    ['plaza',openPlaza],...Array.from({length:ROWS/BAND},(_,i)=>[null,()=>paintPlaza(built.plaza,i*BAND)]),
    ['open',paintOpen],[null,paintFold],['arcade',paintArcade],['watch',paintWatch],['crumbs',paintCrumbs],['seal',paintSeal]];
// One short step of the painting work, so a menu can do it between frames.
// True while there is more to do.
export function preparePlains(image){
    // The menus and the fight load the picture separately. One set of cuts does.
    if(built?.source!==image.src)built={source:image.src,parts:0};
    if(built.parts>=PARTS.length)return false;
    const [name,paint]=PARTS[built.parts++],made=paint(image);
    if(name)built[name]=made;
    return built.parts<PARTS.length;
}
export function buildPlains(image){while(preparePlains(image));return built;}

// The planet's core breathes, and now and then it surges.
export function surge(tick){
    const beat=tick%560,strike=beat<46?(1-beat/46)*(beat%9<5?1:.55):0;
    return Math.min(1,.28+.14*Math.sin(tick*.045)+strike*.7);
}
// Gusts cross the plains; a heavy blow or a landing makes one of its own.
export function gustAt(x,tick,shock=0){
    return .55+.45*Math.sin(tick*.021-x*.0021)+.25*Math.sin(tick*.05-x*.006)+shock*1.6;
}

const PLAINS={
    art:PLAINS_ART,prepare:preparePlains,
    // Everything behind the fighters.
    back(c,view,shock=0){
        const {W,H,stage,floor,zoom,camera,state}=view,art=buildPlains(view.cache(PLAINS_ART)),t=state.tick;
        const offset=camera-stage.width/2,horizon=horizonOf(floor,stage.ground,zoom),pulse=surge(t);
        c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
        const plane=(layer,lift=0)=>{
            const {scale,slide}=planeAt(layer.near,zoom,offset),k=layer.scale*scale;
            const x=W/2+slide-layer.anchor[0]*k,y=horizon+lift-layer.anchor[1]*k;
            c.drawImage(layer.canvas,x,y,layer.canvas.width*k,layer.canvas.height*k);
            return {x,y,k};
        };
        // Nothing below the screen is drawn: up high the floor is long gone.
        const sky=horizon-art.sky.anchor[1]*art.sky.scale<H+40?plane(art.sky):null;
        heights(c,view,art,horizon,offset,pulse,plane);
        if(!sky){c.restore();return;}
        const low=sky.y+(art.sky.canvas.height-9)*sky.k;
        // Carry the last of the sky down behind the dips in the far dunes.
        c.drawImage(art.sky.canvas,0,art.sky.canvas.height-9,art.sky.canvas.width,3,sky.x,low,art.sky.canvas.width*sky.k,60);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=pulse;
        c.drawImage(art.core,sky.x+(144+1150)*sky.k,sky.y,art.core.width*sky.k,art.core.height*sky.k);
        const cx=sky.x+(144+1245)*sky.k,cy=sky.y+230*sky.k,g=c.createRadialGradient(cx,cy,0,cx,cy,250*sky.k);
        g.addColorStop(0,'#7a5cff');g.addColorStop(1,'#7a5cff00');c.globalAlpha=pulse*.3;c.fillStyle=g;c.fillRect(0,0,W,H);
        c.restore();
        if(horizon-120>H){c.restore();return;}
        plane(art.far);
        air(c,W,horizon-70,horizon+26,'#b47aa8',.34);
        const row=near=>horizon+(floor-horizon)*near;
        plane(art.near,row(.76)-horizon);
        air(c,W,horizon-120,row(.8),'#e09a86',.2);
        paintFloor(c,view,art.plaza,horizon,pulse,shock);
        for(const thing of THINGS)stand(c,view,art,thing,horizon,offset,shock);
        sand(c,view,horizon,offset,[.78,.95],9,.3);
        c.restore();
    },
    // Between the fighters and the camera.
    front(c,view,shock=0){
        const {stage,floor,zoom,camera,cache}=view,art=buildPlains(cache(PLAINS_ART));
        const offset=camera-stage.width/2,horizon=horizonOf(floor,stage.ground,zoom);
        c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
        sand(c,view,horizon,offset,[1.02,1.7],12,.34+shock*.3);
        for(const thing of FRONT)stand(c,view,art,thing,horizon,offset,shock);
        c.restore();
    },
};

// Scenes by name, for a stage's backdrop.scene.
export const SCENES={'fractured-plains':PLAINS};
export const sceneOf=stage=>Object.hasOwn(SCENES,stage?.backdrop?.scene??'')?SCENES[stage.backdrop.scene]:null;

// A small picture of a scene for menus, or null until its art has loaded.
export function sceneThumbnail(stage,cache,width=320){
    const scene=sceneOf(stage);
    if(!scene||typeof document==='undefined'||!cache(scene.art))return null;
    const W=960,H=540,full=canvasOf(W,H),small=canvasOf(width,width*H/W),floor=stage.ground;
    const view={W,H,state:{tick:300,fighters:[],events:[]},stage,floor,zoom:1.1,camera:stage.width/2,cache};
    const c=full.getContext('2d');scene.back(c,view);scene.front(c,view);
    small.getContext('2d').drawImage(full,0,0,small.width,small.height);
    return small.toDataURL('image/png');
}

// What hangs over the plains: [kind, screen x from the middle, height over the
// horizon, nearness, size, flip], as seen at the resting zoom.
const ALOFT=[['watch',-640,520,.3,.62,0],['watch',610,560,.26,.66,1],['arcade',-318,452,.36,.74,0],['arcade',900,430,.36,.6,1],
    ['arcade',250,742,.17,.4,1],['watch',-250,716,.2,.44,0],['watch',-900,690,.17,.4,0]];
const HEART=[196,520,.12];
export const sealAt=tick=>({outer:tick*.0021,inner:-tick*.0052,lift:Math.sin(tick*.017)*7});
function heights(c,view,art,horizon,offset,pulse,plane){
    const {W,H,zoom,state}=view,t=state.tick,open=horizon-art.sky.anchor[1]*art.sky.scale;
    // At rest all of this is over the top of the screen.
    if(open<-60)return;
    if(open>-3){
        const {y}=plane(art.open);
        if(y>0){c.fillStyle=NIGHT[1];c.fillRect(0,0,W,Math.ceil(y)+1);}
    }
    const spot=(x,high,near,bob=0)=>{const {scale,slide}=planeAt(near,zoom,offset);return [W/2+slide+x*scale,horizon-high*scale+bob,scale];};
    const put=(image,[x,y,k],size,{turn=0,flip=1,ax=.5,ay=.5,alpha=1}={})=>{
        const s=size*k,reach=Math.hypot(image.width,image.height)*s;
        if(x<-reach||x>W+reach||y<-reach||y>H+reach)return;
        c.save();c.globalAlpha=alpha;c.translate(x,y);if(turn)c.rotate(turn);c.scale(s*flip,s);c.drawImage(image,-image.width*ax,-image.height*ay);c.restore();
    };
    const {outer,inner,lift}=sealAt(t),heart=spot(HEART[0],HEART[1],HEART[2],lift),[hx,hy,hk]=heart;
    // Rocks ride a wide belt round the seal, half of them behind it.
    const belt=front=>{
        for(let i=0;i<11;i++){
            const a=i*TAU/11+hash(i,2)*.4+t*.0016,deep=Math.sin(a);
            if(deep>0!==front)continue;
            const size=(.34+hash(i,6)*.42)*(1+deep*.3);
            put(art.crumbs[i%3],[hx+Math.cos(a)*(330+hash(i,5)*60)*hk,hy+(deep*66+Math.cos(a)*46+Math.sin(t*.013+i)*5)*hk,hk],size,{turn:t*.004*(i%2?1:-1)*(1+hash(i))+i,alpha:front?1:.8});
        }
    };
    belt(false);
    if(hy>-260&&hy<H+260){
        c.save();c.globalCompositeOperation='lighter';
        const g=c.createRadialGradient(hx,hy,0,hx,hy,250*hk);g.addColorStop(0,'#7a5cff');g.addColorStop(.45,'#4a35b866');g.addColorStop(1,'#2a1f7800');
        c.globalAlpha=.5+pulse*.5;c.fillStyle=g;c.fillRect(hx-250*hk,hy-250*hk,500*hk,500*hk);c.restore();
        put(art.seal.outer,heart,.66,{turn:outer});put(art.seal.inner,heart,.66,{turn:inner});put(art.seal.heart,heart,.62);
        c.save();c.globalCompositeOperation='lighter';put(art.seal.heart,heart,.62,{alpha:pulse*.7});c.restore();
        // Sparks between the heart and its ring, now here, now there.
        for(let i=0;i<3;i++){
            const beat=Math.floor(t/5)+i*17,a=roll(Math.floor(t/20)+i*7,3)*TAU;
            if(roll(beat,i)<.45)continue;
            bolt(c,[hx+Math.cos(a)*30*hk,hy+Math.sin(a)*52*hk],[hx+Math.cos(a)*122*hk,hy+Math.sin(a)*122*hk],beat,8*hk,1.6);
        }
    }
    const isles=ALOFT.map(([kind,x,high,near,size,flip],i)=>({kind,size,flip,at:spot(x,high,near,Math.sin(t*.011+i*2.1)*5)}));
    // When the core surges it reaches for the land that was torn from it.
    const beat=t%560;
    if(beat<46&&beat%9<6)isles.forEach(({at:[x,y,k]},i)=>{if(x>-60&&x<W+60)bolt(c,[hx,hy],[x+(x<hx?70:-70)*k,y-30*k],Math.floor(t/3)+i*31,26*hk,2.6);});
    for(const {kind,size,flip,at} of isles){
        const image=art[kind],turned=flip?-1:1,tall=kind==='arcade'?232:252;
        put(image,at,size,{flip:turned,ay:tall/image.height});
        if(kind==='watch'&&at[0]>-200&&at[0]<W+200){c.save();c.translate(at[0]+turned*(222-165)*size*at[2],at[1]-26*size*at[2]);flag(c,art.banner,size*at[2]*.62,size*900,t,0);c.restore();}
    }
    belt(true);
}
// A crooked line of light, white inside violet.
function bolt(c,[x0,y0],[x1,y1],seed,wild,width){
    const n=9,points=Array.from({length:n+1},(_,i)=>{const u=i/n,s=Math.sin(u*Math.PI)*wild*2;return [x0+(x1-x0)*u+(roll(seed,i)-.5)*s,y0+(y1-y0)*u+(roll(seed,i+40)-.5)*s];});
    c.save();c.lineJoin='miter';
    for(const [color,w] of [['#7a5cff',width*2.6],['#b9a4ff',width*1.5],['#ffffff',width*.7]]){c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(const p of points)c.lineTo(...p);c.stroke();}
    c.restore();
}

// Thicker air with distance, in the colour of the light there.
function air(c,W,top,bottom,color,alpha){
    const g=c.createLinearGradient(0,top,0,bottom);
    g.addColorStop(0,color+'00');g.addColorStop(.8,color);g.addColorStop(1,color+'00');
    c.save();c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(0,top,W,bottom-top);c.restore();
}

function paintFloor(c,{W,H,floor,zoom,camera,stage},plaza,horizon,pulse,shock){
    const {rows,w,step}=plaza,span=floor-horizon,offset=camera-stage.width/2;
    if(horizon+span*PLAZA[0]>=H)return;
    const block=y=>Math.floor(y/PIXEL)*PIXEL,first=Math.max(0,block(horizon+span*PLAZA[0])),[from,to]=PLAZA,part=REST_ZOOM/(zoom*step);
    const strip=(canvas,y)=>{
        const near=(y+PIXEL/2-horizon)/span,row=clamp(Math.floor((near-from)/(to-from)*rows),0,rows-1);
        const sw=W*part,sx=w/2+offset*REST_ZOOM*near/step-sw/2;
        c.drawImage(canvas,sx,row,sw,1,0,y,W,PIXEL);
    };
    // One strip for each row of blocks in the finished picture (retro-look.mjs).
    for(let y=first;y<H;y+=PIXEL)strip(plaza.canvas,y);
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,.02+pulse*.2+shock*.5);
    for(let y=Math.max(first,block(horizon+span*.7));y<Math.min(H,horizon+span*1.75);y+=PIXEL)strip(plaza.glow,y);
    c.restore();
}

function stand(c,view,art,[kind,x,near,size,flip],horizon,offset,shock){
    const {W,H,floor,zoom,stage,state}=view,k=zoom*near*size;
    const sx=W/2+(x-stage.width/2-offset)*zoom*near,sy=horizon+(floor-horizon)*near;
    if(sx<-420*size-260||sx>W+420*size+260||kind!=='rock'&&sy-(kind==='banner'?470:230)*k>H)return;
    c.save();c.translate(sx,sy);c.scale(flip?-1:1,1);
    if(kind==='rock'){
        // Out of the sun and close to the lens: dark, so the eye passes it.
        const s=k*.62;c.drawImage(art.rock,-240*s,H-sy-60*s,480*s,147*s);
    }else{
        shade(c,flip?-1:1,(kind==='banner'?13:46)*k,kind==='banner'?90*k:150*k);
        if(kind==='column')c.drawImage(art.column,-48*k*.82,-208*k*.82,92*k*.82,222*k*.82);
        else flag(c,art.banner,k,x,state.tick,shock);
    }
    c.restore();
}
// Shadows lie to the left of everything, away from the low sun.
function shade(c,dir,width,length){
    c.save();c.scale(dir,1);c.globalAlpha=.5;c.fillStyle='#2c1a3a';
    c.beginPath();c.moveTo(-width*.7,-3);c.lineTo(width*.7,-3);c.lineTo(width*.3-length,13);c.lineTo(-width*.9-length,13);c.closePath();c.fill();c.restore();
}
function flag(c,{cloth,pole,foot,w,h},k,x,tick,shock){
    const at=-foot[0]*k,top=-foot[1]*k,gust=gustAt(x,tick,shock);
    c.drawImage(pole,at,top,w*k,h*k);
    // Row by row: still at the crossbar, loose at the hem. Rows that have
    // swung equally far go down together.
    const waveAt=y=>{const loose=(y-36)/264;return Math.round((Math.sin(y*.035-tick*.13+x)*9*loose-loose*loose*26*gust)/3)*3;};
    for(let y=36;y<300;){
        const wave=waveAt(y);let end=y+3;
        while(end<300&&waveAt(end)===wave)end+=3;
        c.drawImage(cloth,0,y,w,end-y,at+wave*k,top+y*k,w*k,(end-y)*k+.6);y=end;
    }
}
// Sand running low over the stones, ahead of the wind.
function sand(c,view,horizon,offset,[from,to],count,alpha){
    const {W,H,floor,zoom,state,stage}=view;
    c.save();c.fillStyle='#ffc890';
    for(let i=0;i<count;i++){
        const near=from+(to-from)*hash(i,3),speed=1.6+hash(i,5)*1.7,range=2100;
        const x=stage.width+260-(hash(i,8)*range+state.tick*speed)%range,y=horizon+(floor-horizon)*near;
        const sx=W/2+(x-stage.width/2-offset)*zoom*near,long=(70+hash(i,9)*110)*zoom*near;
        if(sx>W||sx+long<0||y>H+20)continue;
        for(let s=0;s<9;s++){
            const u=s/9,lift=Math.sin(u*6+state.tick*.05+i)*3*near;
            c.globalAlpha=alpha*Math.sin(u*Math.PI)*(.6+.4*hash(i,s));
            c.fillRect(Math.round(sx+u*long),Math.round(y+lift+hash(i,s+20)*7),Math.ceil(long/9*.8),2);
        }
    }
    c.restore();
}
