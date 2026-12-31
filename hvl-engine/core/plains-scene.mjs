// The Fractured Plains: the title painting as a place to fight in.
//
// The painting is cut into planes, and each plane keeps its own distance.
// `near` is how much of the camera's movement a plane takes: 0 is the sky, 1
// is the line the fighters stand on, more is between them and the camera.
// Zooming works the same way, so moving in on a fight walks the camera into
// the scene instead of enlarging a picture. The plaza is a real floor in
// perspective: every row of it slides at the speed of its own distance.
//
// Drawing only. It reads the match state and never changes it.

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
    return ground-EYE*(1+(zoom/REST_ZOOM-1)*.45)+rise*.3;
}

const canvasOf=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.ceil(w),height:Math.ceil(h)});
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
    return {cloth,pole,foot:[1620-x,892-y],w:box[2],h:box[3]};
}
function paintRock(image){
    return cut(image,[522,794,480,147],[[524,800],[525,850],[560,806],[590,797],[668,794],[690,818],[686,862],[672,880],[672,905],[718,899],[742,919],[788,911],
        [816,924],[898,901],[950,911],[1000,938],[1000,941],[522,941]]);
}
// A column of the ruined arcade, big enough to stand beside the fighters.
function paintColumn(image){
    return cut(image,[1500,592,92,222],[[1512,606],[1530,597],[1578,602],[1581,628],[1576,640],[1578,700],[1584,776],[1574,800],[1524,806],[1522,760],[1524,640],[1513,630]]);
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

let built=null;
const PARTS=[['sky',paintSky],['core',paintCore],['far',paintFar],['near',paintNear],['banner',paintBanner],['rock',paintRock],['column',paintColumn],
    ['plaza',openPlaza],...Array.from({length:ROWS/BAND},(_,i)=>[null,()=>paintPlaza(built.plaza,i*BAND)])];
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
        const sky=plane(art.sky),low=sky.y+(art.sky.canvas.height-9)*sky.k;
        // Carry the last of the sky down behind the dips in the far dunes.
        c.drawImage(art.sky.canvas,0,art.sky.canvas.height-9,art.sky.canvas.width,3,sky.x,low,art.sky.canvas.width*sky.k,60);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=pulse;
        c.drawImage(art.core,sky.x+(144+1150)*sky.k,sky.y,art.core.width*sky.k,art.core.height*sky.k);
        const cx=sky.x+(144+1245)*sky.k,cy=sky.y+230*sky.k,g=c.createRadialGradient(cx,cy,0,cx,cy,250*sky.k);
        g.addColorStop(0,'#7a5cff');g.addColorStop(1,'#7a5cff00');c.globalAlpha=pulse*.3;c.fillStyle=g;c.fillRect(0,0,W,H);
        c.restore();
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

// Thicker air with distance, in the colour of the light there.
function air(c,W,top,bottom,color,alpha){
    const g=c.createLinearGradient(0,top,0,bottom);
    g.addColorStop(0,color+'00');g.addColorStop(.8,color);g.addColorStop(1,color+'00');
    c.save();c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(0,top,W,bottom-top);c.restore();
}

function paintFloor(c,{W,H,floor,zoom,camera,stage},plaza,horizon,pulse,shock){
    const {rows,w,step}=plaza,span=floor-horizon,offset=camera-stage.width/2;
    const first=Math.max(0,Math.floor(horizon+span*PLAZA[0])),[from,to]=PLAZA,part=REST_ZOOM/(zoom*step);
    const strip=(canvas,y)=>{
        const near=(y+.5-horizon)/span,row=clamp(Math.floor((near-from)/(to-from)*rows),0,rows-1);
        const sw=W*part,sx=w/2+offset*REST_ZOOM*near/step-sw/2;
        c.drawImage(canvas,sx,row,sw,1,0,y,W,1);
    };
    for(let y=first;y<H;y++)strip(plaza.canvas,y);
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,.02+pulse*.2+shock*.5);
    for(let y=Math.max(first,Math.floor(horizon+span*.7));y<Math.min(H,horizon+span*1.75);y++)strip(plaza.glow,y);
    c.restore();
}

function stand(c,view,art,[kind,x,near,size,flip],horizon,offset,shock){
    const {W,H,floor,zoom,stage,state}=view,k=zoom*near*size;
    const sx=W/2+(x-stage.width/2-offset)*zoom*near,sy=horizon+(floor-horizon)*near;
    if(sx<-420*size-260||sx>W+420*size+260)return;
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
    // Row by row: still at the crossbar, loose at the hem.
    for(let y=36;y<300;y+=3){
        const loose=(y-36)/264,wave=Math.round((Math.sin(y*.035-tick*.13+x)*9*loose-loose*loose*26*gust)/3)*3;
        c.drawImage(cloth,0,y,w,3,at+wave*k,top+y*k,w*k,3*k+.6);
    }
}
// Sand running low over the stones, ahead of the wind.
function sand(c,view,horizon,offset,[from,to],count,alpha){
    const {W,floor,zoom,state,stage}=view;
    c.save();c.fillStyle='#ffc890';
    for(let i=0;i<count;i++){
        const near=from+(to-from)*hash(i,3),speed=1.6+hash(i,5)*1.7,range=2100;
        const x=stage.width+260-(hash(i,8)*range+state.tick*speed)%range,y=horizon+(floor-horizon)*near;
        const sx=W/2+(x-stage.width/2-offset)*zoom*near,long=(70+hash(i,9)*110)*zoom*near;
        if(sx>W||sx+long<0)continue;
        for(let s=0;s<9;s++){
            const u=s/9,lift=Math.sin(u*6+state.tick*.05+i)*3*near;
            c.globalAlpha=alpha*Math.sin(u*Math.PI)*(.6+.4*hash(i,s));
            c.fillRect(Math.round(sx+u*long),Math.round(y+lift+hash(i,s+20)*7),Math.ceil(long/9*.8),2);
        }
    }
    c.restore();
}
