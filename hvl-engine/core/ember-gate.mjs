// Ember Gate. Paint the valley, temple ridge and bridge once. Only the
// layers' relative positions, the lantern light and the leaves move.
const TAU=Math.PI*2;
function seed(){
    let n=1977;
    return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
}
function rect(c,col,x,y,w,h){
    c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
}
function poly(c,col,...points){
    c.beginPath();c.fillStyle=col;
    for(let i=0;i<points.length;i+=2)c.lineTo(Math.round(points[i]),Math.round(points[i+1]));
    c.closePath();c.fill();
}
function line(c,col,w,...points){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
}
function disk(c,col,x,y,w,h=w){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill();
}
function glow(c,color,x,y,r){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(c,g,x-r,y-r,r*2,r*2);
}
function grad(c,y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
}
function roof(c,x,y,r){
    const h=r*.27;
    const edge=[x-r,y-h*.42,x-r*.84,y-h*.12,x-r*.58,y-h*.19,x-r*.24,y-h,
        x+r*.24,y-h,x+r*.58,y-h*.19,x+r*.84,y-h*.12,x+r,y-h*.42,
        x+r*.88,y+1,x+r*.58,y+h*.24,x-r*.58,y+h*.24,x-r*.88,y+1];
    poly(c,'#152034',...edge);
    line(c,'#758195',1.7,...edge.slice(0,16));
    for(let i=-9;i<=9;i++){
        const a=i/10;
        line(c,'#354361',1,x+a*r*.24,y-h+1,x+a*r*.61,y-2);
    }
    line(c,'#e59663',1.3,x-r*.86,y-1,x-r*.58,y+h*.16,x+r*.58,y+h*.16,x+r*.86,y-1);
    for(const s of [-1,1])disk(c,'#ffcc86',x+s*r*.9,y,1.7);
}
function pagoda(c,x,y,s,floors){
    c.save();c.translate(x,y);c.scale(s,s);
    for(let j=0;j<floors;j++){
        const r=96-j*8,b=-j*42;
        rect(c,'#281e33',-r*.51,b-42,r*1.02,47);
        rect(c,'#8c3936',-r*.5,b-27,r,22);
        for(let n=-4;n<=4;n++){
            rect(c,'#ff9950',n*r*.104-3,b-23,6,14);
            rect(c,'#ffdd91',n*r*.104-2,b-22,3,9);
            rect(c,'#623236',n*r*.104-3,b-17,6,2);
        }
        for(const side of [-1,1])rect(c,'#c76b48',side*r*.51,b-35,3,29);
        rect(c,'#1d1929',-r*.71,b-6,1.42*r,6);
        rect(c,'#bc5840',-r*.69,b-12,r*1.38,2);
        for(let i=-7;i<=7;i++)rect(c,'#4c2430',i*r*.09,b-12,2,10);
        roof(c,0,b-37,r);
    }
    const top=-floors*42-7;
    rect(c,'#1c2338',-2,top-58,4,60);
    for(let i=0;i<9;i++)disk(c,i%2?'#ba754e':'#202236',0,top-i*5,10-i*.75,2);
    disk(c,'#efbc78',0,top-55,3);
    c.restore();
}
function valley(c,W,F,rnd){
    rect(c,grad(c,0,F,'#071229','#183557','#37587a','#b77373','#e29066'),0,0,W,F);
    for(let i=0;i<420;i++)rect(c,'#d7f8ff99',rnd()*W,rnd()*250,1+rnd(),1);
    const mx=W/2-92,my=204;
    glow(c,'#ffbd8899',mx,my,182);
    disk(c,'#ffd398',mx,my,64);disk(c,'#ffebc2',mx,my,61);
    for(let i=0;i<92;i++){
        const x=rnd()*W,y=140+rnd()*210,w=25+rnd()*164;
        for(let j=0;j<5;j++)disk(c,i%3?'#fab19622':'#3c497633',x+rnd()*w*.5,y+rnd()*12,w*rnd(),1+rnd()*5);
    }
    for(let layer=0;layer<3;layer++){
        let noise=0;
        for(let x=0;x<W;x+=2){
            noise=noise*.86+rnd()*9-4.5;
            const y=285+layer*54+Math.sin(x*.011+layer*4)*36+Math.sin(x*.029+layer)*11+noise;
            rect(c,['#475478','#324167','#202d4c'][layer],x,y,2,F-y);
            if(layer&&rnd()<.48){
                const h=rnd()*30;
                poly(c,layer===1?'#324167':'#202d4c',x-4,y+6,x,y-h,x+4,y+6);
            }
        }
        rect(c,grad(c,300+layer*40,108,'#de9a8a00','#e5988777'),0,300+layer*40,W,110);
    }
}
function canopy(c,rnd,x,y,w,h,shade){
    const colors=shade?['#160f20','#2d1425','#511a27','#86282c']:['#41182b','#892234','#bb372c','#e86031','#ffab4a'];
    for(let j=0;j<48;j++){
        const u=rnd()*2-1,bx=x+u*w,by=y+(rnd()*2-1)*h*Math.sqrt(1-u*u);
        for(let i=0;i<96;i++){
            const dx=rnd()*2-1,dy=(rnd()*2-1)*Math.sqrt(1-dx*dx);
            const col=colors[Math.floor(Math.max(0,Math.min(.99,.36-dy*.39+rnd()*.28))*colors.length)];
            rect(c,col,bx+dx*33,by+dy*18,2+rnd()*8,2+rnd()*4);
        }
    }
}
function ridge(c,W,F,rnd){
    for(let i=0;i<30;i++){
        const x=i*64,y=410+Math.sin(i*1.45)*17+rnd()*34;
        rect(c,'#24243a',x-46,y,92,F-y);
        for(let n=0;n<8;n++)rect(c,rnd()<.6?'#ec8351':'#863e3e',x-38+n*10,y+6,5,9);
        roof(c,x,y,64);
    }
    pagoda(c,W/2+87,425,.87,5);
    pagoda(c,W/2-371,421,.56,3);
    pagoda(c,W/2+510,422,.62,4);
    for(let x=0;x<W+50;x+=95)canopy(c,rnd,x,F-41+rnd()*16,76,39,false);
    rect(c,grad(c,164,F-164,'#56759c16','#5374a352','#464e78bb'),0,164,W,F-164);
}
function lamp(c,x,y){
    line(c,'#1a121d',3,x,y-88,x,y+58);
    rect(c,'#bc682c',x-2,y+42,4,19);
    rect(c,'#ffb14c',x-1,y+43,1,16);
    glow(c,'#ff550056',x,y,91);
    disk(c,'#391521',x,y,23,40);
    disk(c,'#d93419',x,y,21,37);
    disk(c,'#ff9034',x,y,18,35);
    disk(c,'#ffdb74',x,y,13,33);
    disk(c,'#fff2bc',x,y,8,30);
    for(let j=-6;j<=6;j++){
        const w=21*Math.sqrt(1-(j/7)**2);
        rect(c,'#9c321a88',x-w,y+j*5,2*w,1);
    }
    for(const d of [-1,1]){
        rect(c,'#251629',x-11,y+d*36-4,22,8);
        rect(c,'#dfa648',x-9,y+d*36,18,2);
    }
}
function* bridge(c,W,H,F,rnd,lamps){
    const mid=W/2;
    // Maple branches and vermilion gate frame the opening onto the valley.
    for(const d of [-1,1]){
        c.save();c.translate(mid,0);c.scale(d,1);
        for(const x of [492,765]){
            line(c,'#201527',32,x,F,x-35,290,x+35,128);
            for(let i=0;i<8;i++){
                const ax=x-218+rnd()*390,ay=110+rnd()*155;
                line(c,'#26172a',5+rnd()*11,x-30,325,x-62,ay+50,ax,ay);
                canopy(c,rnd,ax,ay,104,48,i%3===0);
                if(i%2)yield;
            }
        }
        const x=286;
        rect(c,'#221729',x-26,75,52,F-75);
        rect(c,'#852231',x-22,75,41,F-75);
        rect(c,'#bc3a29',x-22,75,14,F-75);
        rect(c,'#ea6633',x-21,75,3,F-75);
        for(let j=0;j<50;j++)rect(c,'#3c17283d',x-18+rnd()*37,165+rnd()*276,1,rnd()*34);
        for(const [y,h] of [[183,16],[F-82,76]]){
            rect(c,'#181826',x-28,y,56,h);
            rect(c,'#ba6a32',x-28,y,56,3);
            rect(c,'#6e3b31',x-28,y+h-6,56,2);
            for(let j=-2;j<=2;j++)disk(c,'#f4ad58',x+j*10,y+8,1.6);
        }
        c.restore();
    }
    rect(c,'#291b29',mid-360,88,720,69);
    rect(c,'#ae3225',mid-356,113,712,34);
    rect(c,'#f77937',mid-354,110,708,5);
    rect(c,'#66202d',mid-355,134,710,10);
    for(let n=-13;n<=13;n++)rect(c,'#e69043',mid+n*25,121,3,3);
    for(let i=-260;i<260;i++){
        const y=201-49*(i/260)**2;
        rect(c,'#301a24',mid+i,y,1,7);
        rect(c,i%5?'#ab6130':'#ffbd68',mid+i,y,1,3);
        if(i%76===0){
            poly(c,'#efe0bb',mid+i-4,y+6,mid+i+5,y+6,mid+i,y+21,mid+i+6,y+19,mid+i-2,y+34,mid+i-4,y+17);
        }
    }
    for(const x of lamps)lamp(c,x,F-256);
    // Rail at waist height for people standing a step behind the playable lane.
    for(let x=0;x<W;x+=34){
        rect(c,'#241729',x,F-91,9,91);
        rect(c,'#ac392b',x,F-91,4,91);
    }
    for(const y of [F-94,F-69,F-23]){
        rect(c,'#171427',0,y,W,14);rect(c,'#7c242b',0,y+2,W,7);
        rect(c,'#d46237',0,y,W,2);
    }
    for(let x=mid-800;x<W;x+=160){
        rect(c,'#23182a',x-10,F-107,20,107);rect(c,'#ad3325',x-8,F-95,7,88);
        rect(c,'#151726',x-14,F-109,28,11);
        disk(c,'#392738',x,F-115,11,9);disk(c,'#c18140',x-3,F-118,6,4);
    }
    // Staggered lacquered boards, copper nails and broken reflections.
    const depth=H-F;
    rect(c,grad(c,F,depth,'#412434','#433147','#1c1b31'),0,F,W,depth);
    for(let j=0;j<6;j++){
        const y=F+depth*(j/6)**1.35,h=depth*((j+1)/6)**1.35-(y-F);
        rect(c,'#0e1426',0,y,W,1.5);rect(c,'#b2736066',0,y+2,W,1);
        for(let x=-100+j%2*120;x<W;x+=240){
            const a=(x-mid)*.0008;
            line(c,'#181423',2,x,y,x+a*h,y+h);
            for(const d of [-6,6])rect(c,'#d39167aa',x+d,y+4,2,1);
        }
        for(let n=0;n<340;n++)rect(c,n%2?'#bd807327':'#100c222e',rnd()*W,y+rnd()*h,3+rnd()*64,1);
    }
    for(const x of lamps){
        glow(c,'#e44e2c59',x,F,138);
        for(let j=0;j<175;j++){
            const w=rnd()*30,u=(rnd()-.5)*(40+rnd()*112);
            rect(c,j%4?'#ec713834':'#ffbc6361',x+u-w/2,F+rnd()*depth,w,1);
        }
    }
    for(let n=0;n<178;n++){
        const x=rnd()*W,y=F+rnd()**3*depth;
        rect(c,'#110e20a1',x-2,y+1,8,2);
        rect(c,n%4?'#a43927':'#ed7631',x,y-1,5,2);
    }
}
export function gateOffsets(view,width){
    const pan=(view.W/2-view.at(width/2,0)[0])/view.k;
    return [Math.round(pan*.84),Math.round(pan*.5),Math.round(-pan*.44)];
}
function compose(data,far,hill){
    if(data.far===far&&data.hill===hill)return;
    const {overlay,sky,ridge,deck}=data,c=overlay.getContext('2d');
    // The distant art extends past both camera stops.
    c.drawImage(sky,far-data.pad,0);
    c.drawImage(ridge,hill-data.pad,0);
    c.drawImage(deck,0,0);
    data.far=far;data.hill=hill;
}
export const emberGate={
    *paint(c,W,H,F){
        const rnd=seed(),pad=Math.ceil(W*.34);
        function layer(w,paint){
            const src=document.createElement('canvas');
            src.width=w;src.height=H;
            paint(src.getContext('2d'));return src;
        }
        const lamps=[-695,-450,-226,226,450,695].map(x=>W/2+x);
        const data={W,F,pad,lamps,overlay:c.canvas};
        data.sky=layer(W+2*pad,g=>valley(g,W+2*pad,F,rnd));yield;
        data.ridge=layer(W+2*pad,g=>ridge(g,W+2*pad,F,rnd));yield;
        let deck;data.deck=layer(W,g=>{deck=bridge(g,W,H,F,rnd,lamps);});yield* deck;
        compose(data,0,0);
        return data;
    },
    behind(c,v,front,data){
        const [far,hill]=gateOffsets(v,data.W);
        compose(data,far,hill);
        v.overlay(c);
    },
    animate(c,v,front,data){
        const t=v.state.tick,k=v.k;
        if(!front){
            for(const x of data.lamps){
                const [px,py]=v.at(x,data.F-256);
                c.globalAlpha=.7+.1*Math.sin(t*.08+x)+.08*Math.sin(t*.14);
                glow(c,'#ff832965',px,py,96*k);
            }
            c.globalAlpha=1;
        }
        const shift=front?gateOffsets(v,data.W)[2]:0;
        for(let i=front?0:1;i<52;i+=2){
            const phase=(i*.618+t*(.0011+i%4*.00022))%1;
            const u=((i*331-phase*290+Math.sin(phase*14+i)*45+data.W)%data.W);
            const [x,y]=v.at(u+shift,phase*(data.F+74));
            const size=(front?4:2)*k;
            c.save();c.translate(x,y);c.rotate(i+phase*11);
            c.scale(size*(.3+.7*Math.abs(Math.cos(phase*18+i))),size);
            c.fillStyle=i%3?'#cd4626':'#ffac45';
            c.fillRect(-1,-.5,2,1);c.fillRect(-.5,-1,1,1.6);
            c.restore();
        }
        if(!front)return;
        // Leaves close to the lens, kept below the fight line.
        for(let i=0;i<15;i++){
            const [x]=v.at(i*171-300+shift,0);
            if(x< -150||x>v.W+150)continue;
            for(let j=0;j<24;j++){
                const y=v.H-14-Math.sin(j*.63+i)*10-Math.cos(i*7+j)*14;
                disk(c,j%4?'#180e20':'#491528',x+j*6,y,14,9);
            }
        }
    }
};
