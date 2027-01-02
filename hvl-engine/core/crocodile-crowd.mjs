// Tokyo Station's commuters are crocodiles. They keep the clothes, bags and
// poses of the audience sheet; this swaps in a crocodile's head, scaly hands
// and a tail. A stage asks for them with audience.species:'crocodile'.
export const CELL_W=120,CELL_H=160;

// Dark to light hide, then the pale throat. One per outfit, so a crowd varies.
export const HIDES=[
    ['#173a2a','#2f6b3f','#57994f','#d9d99a'],['#26351f','#566b2c','#8b9b43','#e6dca0'],
    ['#123c3d','#27736a','#4fa58c','#d5e6b4'],['#2a3320','#46603a','#74895a','#ded3a4'],
    ['#143220','#23573a','#3f8450','#c9d48e'],['#3b3620','#77693a','#a89a58','#efe3b4'],
    ['#1b3f22','#3b7f34','#76b04a','#ecec9e'],['#1c3340','#36617a','#5f93a6','#d8e2c4'],
];
const INK='#101820';

// For each cel: where the neck meets the collar, how wide the mouth is open,
// how far the tail has swung, the old head to remove, and hands to keep in front.
export const CELS=[
    [{neck:[63,43],open:0,sway:0,clear:[[50,16,78,39]]},{neck:[73,54],open:.5,sway:5,clear:[[59,26,88,50]]},
     {neck:[66,48],open:1,sway:-6,clear:[[54,22,80,44]]},{neck:[57,45],open:.75,sway:2,clear:[[42,18,70,41]],hands:[61,43,84,60]}],
    [{neck:[64,41],open:0,sway:0,bow:true,clear:[[42,14,79,37],[42,37,51,47]]},{neck:[69,52],open:.85,sway:5,bow:true,clear:[[45,24,78,48],[45,48,51,56],[78,24,86,38]],hands:[78,38,88,60]},
     {neck:[62,41],open:.2,sway:-3,bow:true,clear:[[36,14,74,38],[36,38,43,48]],hands:[66,38,81,54]},{neck:[62,41],open:.7,sway:3,bow:true,clear:[[38,14,75,36],[47,36,52,42]]}],
    [{neck:[62,36],open:0,sway:-4,band:true,clear:[[44,8,76,32]]},{neck:[66,35],open:0,sway:1,band:true,clear:[[50,8,80,31]]},
     {neck:[70,36],open:0,sway:4,band:true,clear:[[52,8,85,32]]},{neck:[69,35],open:0,sway:-1,band:true,clear:[[52,8,84,31]]}],
];

function shape(c,color,points,ink=true){
    c.beginPath();points.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();
    if(ink){c.strokeStyle=INK;c.lineWidth=2;c.lineJoin='round';c.stroke();}
    c.fillStyle=color;c.fill();
}
const dot=(c,color,x,y,w,h=w)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};

function tail(c,cel,[dark,base,light,pale]){
    // Behind the legs, from under the coat to a tip that curls off the floor.
    const [x]=cel.neck,s=cel.sway,path=[];
    for(let i=0;i<=12;i++){
        const u=i/12,v=1-u;
        path.push([v*v*(x-3)+2*v*u*(x-20)+u*u*(16+s),v*v*88+2*v*u*158+u*u*(126-Math.abs(s)),10*(1-u)+1.5]);
    }
    const upper=path.map(([a,b,w])=>[a-w*.75,b-w*.65]),lower=path.map(([a,b,w])=>[a+w*.75,b+w*.65]);
    for(let i=2;i<12;i++){const [a,b]=upper[i],w=path[i][2];shape(c,dark,[[a+3,b-1],[a-2-w*.3,b-3-w*.25],[a-3,b+3]]);}
    shape(c,base,[...upper,...lower.toReversed()]);
    shape(c,pale,[...path.map(([a,b,w])=>[a+w*.35,b+w*.3]),...lower.toReversed()],false);
    for(let i=1;i<12;i+=2)dot(c,light,Math.round(upper[i][0]+2),Math.round(upper[i][1]+2),3,2);
}

function head(c,cel,[dark,base,light,pale]){
    const open=cel.open;
    c.save();c.translate(...cel.neck);
    // Neck, with a paler throat tucked into the collar.
    shape(c,base,[[-9,5],[-11,-8],[8,-8],[8,3],[2,7]]);
    shape(c,pale,[[1,6],[3,-6],[8,-6],[8,3]],false);
    // Lower jaw, hinged at the cheek.
    c.save();c.translate(2,-7);c.rotate(open*.42);
    if(open>.1)shape(c,'#7d2438',[[-1,-3],[31,-2],[31,2],[2,3]]);
    shape(c,pale,[[-4,0],[34,0],[36,2],[33,5],[8,7],[-5,5]]);
    dot(c,base,-3,4,34,1);
    if(open>.1){c.fillStyle='#fffbe8';for(let i=0;i<6;i++){c.beginPath();c.moveTo(8+i*4,0);c.lineTo(10+i*4,-4);c.lineTo(12+i*4,0);c.fill();}
        shape(c,'#d8606c',[[4,-1],[20,-3],[24,-1],[20,1],[4,1]],false);}
    c.restore();
    // Skull and long upper jaw, which lifts a little when shouting.
    c.save();c.translate(-2,-9);c.rotate(-open*.24);
    for(const [a,b] of [[-13,2],[-13,-5],[-9,-12]])shape(c,dark,[[a+4,b-3],[a-4,b-2],[a+3,b+4]]);
    c.fillStyle='#fffbe8';
    for(let i=0;i<8;i++){c.beginPath();c.moveTo(9+i*4,1);c.lineTo(11+i*4,5+(i%3===1?1:0));c.lineTo(13+i*4,1);c.fill();}
    shape(c,base,[[-10,5],[-12,-4],[-9,-12],[-1,-15],[8,-13],[15,-7],[31,-5],[36,-8],[41,-6],[43,-1],[40,2],[8,2],[1,6]]);
    shape(c,light,[[-7,-10],[-1,-13],[7,-12],[14,-6],[31,-4],[36,-6],[30,-2],[12,-3],[4,-7]],false);
    shape(c,dark,[[-9,4],[-10,-3],[-4,0],[8,1],[1,5]],false);
    for(const [a,b] of [[-6,-5],[-3,-9],[-1,-3],[15,-1],[21,-2],[27,-1]])dot(c,dark,a,b,2);
    dot(c,INK,38,-6,2,2);
    // The eye sits up on its own bump, as a crocodile's does.
    shape(c,base,[[-1,-12],[1,-19],[6,-20],[11,-17],[12,-11]]);
    dot(c,'#ffe45c',3,-17,7,5);dot(c,INK,6,-17,2,5);dot(c,'#ffffff',4,-16,1,1);
    if(open<.4)dot(c,dark,3,-18,8,2);else dot(c,light,3,-19,7,1);
    if(cel.bow){
        shape(c,'#e8486f',[[-6,-15],[-14,-21],[-14,-11]]);shape(c,'#e8486f',[[-6,-15],[1,-22],[2,-13]]);
        dot(c,'#ffb3c4',-12,-17,3,2);dot(c,'#b52a50',-8,-17,4,4);
    }
    if(cel.band){
        // Headphones for the walk to the platform.
        c.strokeStyle=INK;c.lineWidth=5;c.beginPath();c.arc(-4,-6,12,-2.5,-.75);c.stroke();
        c.strokeStyle='#e9eef5';c.lineWidth=2.5;c.stroke();
        shape(c,'#e9eef5',[[-9,-7],[-2,-8],[-1,1],[-8,2]]);dot(c,'#ef5b4c',-6,-5,3,4);
    }
    c.restore();c.restore();
}

// `sheet` is an audience sheet already dressed for one look, `original` the
// untouched picture, which still tells skin from clothes. Returns a new canvas.
export function crocodileSheet(sheet,original,look,isSkin){
    const w=original.naturalWidth??original.width,h=original.naturalHeight??original.height;
    const canvas=(width=w,height=h)=>Object.assign(document.createElement('canvas'),{width,height});
    const out=canvas(),c=out.getContext('2d',{willReadFrequently:true}),hide=HIDES[look%HIDES.length];
    const raw=canvas().getContext('2d',{willReadFrequently:true});raw.drawImage(original,0,0);
    const from=raw.getImageData(0,0,w,h).data;
    c.drawImage(sheet,0,0);
    const image=c.getImageData(0,0,w,h),d=image.data;
    const tones=hide.slice(0,3).map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
    for(let i=0;i<d.length;i+=4){
        const row=Math.floor(i/4/w/CELL_H),y=Math.floor(i/4/w)%CELL_H;
        // Hands and ankles only: cream blouses and sneakers are close to skin too.
        const high=Math.max(from[i],from[i+1],from[i+2]),low=Math.min(from[i],from[i+1],from[i+2]);
        if(from[i+3]<16||high-low<68||row===2&&y>125||!isSkin(from[i],from[i+1],from[i+2],row))continue;
        const light=(from[i]+from[i+1]+from[i+2])/3,tone=tones[light<120?0:light<172?1:2];
        [d[i],d[i+1],d[i+2]]=tone;
    }
    c.putImageData(image,0,0);
    const dressed=canvas();dressed.getContext('2d').drawImage(out,0,0);
    CELS.forEach((cels,row)=>cels.forEach((cel,col)=>{
        const X=col*CELL_W,Y=row*CELL_H;
        for(const [x0,y0,x1,y1] of cel.clear)c.clearRect(X+x0,Y+y0,x1-x0,y1-y0);
        c.save();c.beginPath();c.rect(X,Y,CELL_W,CELL_H);c.clip();c.translate(X,Y);
        const back=canvas(CELL_W,CELL_H);tail(back.getContext('2d'),cel,hide);
        c.globalCompositeOperation='destination-over';c.drawImage(back,0,0);
        c.globalCompositeOperation='source-over';head(c,cel,hide);
        if(cel.hands){const [x0,y0,x1,y1]=cel.hands;c.drawImage(dressed,X+x0,Y+y0,x1-x0,y1-y0,x0,y0,x1-x0,y1-y0);}
        c.restore();
    }));
    // A canvas that is read back is slow to draw from every frame.
    const kept=canvas();kept.getContext('2d').drawImage(out,0,0);
    return kept;
}
