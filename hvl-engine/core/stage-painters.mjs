// Stages drawn in code. A stage whose backdrop names a painter instead of an
// image gets its backdrop painted once into a canvas the size of a painted
// backdrop, so the renderer frames, zooms and scrolls it exactly like Tokyo
// Station's picture. Each painter can also add a moving layer every frame
// (lights, crowd, rain, dust), behind and in front of the fighters, drawn in
// backdrop pixels through view.at().
//
// Painters are pure canvas drawing with a seeded random source, so a stage
// looks the same on every load. Nothing here touches the DOM until a backdrop
// is first painted, so the module also loads under Node.

// Backdrop size in drawing pixels: the stage width plus its bleed on both
// sides, and a height that keeps the picture close to its true shape at the
// usual zoom.
export const PAINTED_HEIGHT=600;
import {paintLodge,lakePanic} from './lake-lodge.mjs';
import {emberGate} from './ember-gate.mjs';
import {brushSteps,NIGHT} from './paint-finish.mjs';

// Older Studio saves have the painter but no lighting. Only fill missing
// lighting settings on the original backdrop, preserving custom maps.
export function restoreStageLighting(stages,defaults){
    for(const stage of stages){
        const painter=stage.backdrop?.painter,scene=stage.backdrop?.scene;
        if(!painter&&!scene)continue;
        const bundled=defaults.find(s=>s.id===stage.id&&s.backdrop?.painter===painter&&s.backdrop?.scene===scene);
        if(!bundled?.ambience)continue;
        stage.ambience={...structuredClone(bundled.ambience),...stage.ambience};
    }
}
export function paintedSize(stage){
    return [Math.round(stage.width+2*(stage.backdrop?.bleed??0)),PAINTED_HEIGHT];
}

function random(seed){
    let a=seed>>>0;
    return ()=>{a=a+0x6d2b79f5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
}
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function gradient(c,x0,y0,x1,y1,stops){
    const g=c.createLinearGradient(x0,y0,x1,y1);
    for(const [at,color] of stops)g.addColorStop(at,color);
    return g;
}
function glow(c,x,y,r,color,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.restore();
}
// A small fire: tongues of flame that flicker every few ticks, with a glow.
function flames(c,x,y,k,t,seed,size=1){
    glow(c,x,y-12*k*size,95*k*size,'rgba(255,140,50,.6)',.45+.15*Math.sin(t*.3+seed));
    for(let f=0;f<7;f++){
        const flick=hash(Math.floor(t/3)+f*13+seed*50),h=(20+flick*24)*k*size,fx=x+(f-3)*5*k*size;
        c.fillStyle=f%3===0?'#fff0b0':f%2?'#ffb02a':'#ff5a1a';
        c.beginPath();c.moveTo(fx-6*k*size,y);c.quadraticCurveTo(fx+(flick-.5)*10*k,y-h*.6,fx+(flick-.5)*6*k,y-h);
        c.quadraticCurveTo(fx+4*k*size,y-h*.5,fx+6*k*size,y);c.closePath();c.fill();
    }
    for(let s=0;s<4;s++){
        const life=((t*.8+s*17+seed*9)%60)/60;
        c.globalAlpha=1-life;c.fillStyle='#ffcf6a';
        c.fillRect(x+Math.sin(life*7+s)*10*k,y-(16+life*90)*k*size,2,2);c.globalAlpha=1;
    }
}
// A floor that recedes: seams across, and lines fanning out from the middle.
function floorLines(c,W,H,F,color,alpha,across=7,fan=30){
    c.save();c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=1;c.beginPath();
    for(let i=1;i<=across;i++){const y=F+(H-F)*Math.pow(i/across,1.6);c.moveTo(0,y);c.lineTo(W,y);}
    for(let i=-fan;i<=fan;i++){const x=W/2+i*W/fan/2;c.moveTo(W/2+(x-W/2)*.55,F);c.lineTo(W/2+(x-W/2)*1.6,H);}
    c.stroke();c.restore();
}

// ---------------------------------------------------------------- Rooftop
// A wet city rooftop at night: neon skyline, water tank, stair shed, string
// lights; rain, blinking antennas and flickering signs move.
const SIGN_FONT='900 16px "Arial Black","Segoe UI Black",system-ui,sans-serif';
const rooftop={
    finish:{levels:24,grain:3,strokes:NIGHT},
    paint(c,W,H,F){
        const rnd=random(41);
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#060818'],[.42,'#171037'],[.78,'#45204f'],[1,'#7c3463']]);
        c.fillRect(0,0,W,F);
        for(let i=0;i<150;i++){
            c.globalAlpha=.25+rnd()*.6;c.fillStyle=rnd()<.2?'#ffd9f2':'#e6ecff';
            c.fillRect(rnd()*W,rnd()*F*.42,rnd()<.15?2:1,rnd()<.15?2:1);
        }
        c.globalAlpha=1;
        const moon=[W*.74,92];
        glow(c,...moon,170,'rgba(190,200,255,.35)');
        c.fillStyle='#eef1ff';c.beginPath();c.arc(...moon,34,0,Math.PI*2);c.fill();
        c.fillStyle='rgba(150,160,210,.35)';
        for(const [dx,dy,r] of [[-10,-8,7],[9,6,5],[-4,12,4],[12,-12,3]]){c.beginPath();c.arc(moon[0]+dx,moon[1]+dy,r,0,Math.PI*2);c.fill();}
        const antennas=[],signs=[];
        // A landmark lattice tower far off behind the city.
        const tower=[W*.8,F-30];
        {
            const [tx,ty]=tower,top=ty-390;
            c.strokeStyle='#4a1d38';c.lineWidth=3;c.beginPath();
            c.moveTo(tx-50,ty);c.lineTo(tx-4,top);c.moveTo(tx+50,ty);c.lineTo(tx+4,top);
            for(let i=0;i<15;i++){
                const y0=ty-i*26,y1=ty-(i+1)*26,w0=50-46*i/15,w1=50-46*(i+1)/15;
                c.moveTo(tx-w0,y0);c.lineTo(tx+w1,y1);c.moveTo(tx+w0,y0);c.lineTo(tx-w1,y1);
            }
            c.stroke();
            c.strokeStyle='rgba(255,120,150,.35)';c.lineWidth=4;
            for(const y of [ty-120,ty-220,ty-300]){const w=50-46*(ty-y)/390;c.beginPath();c.moveTo(tx-w,y);c.lineTo(tx+w,y);c.stroke();}
            c.fillStyle='#3a1630';c.fillRect(tx-26,ty-246,52,18);c.fillRect(tx-14,ty-330,28,10);
            c.fillStyle='#ffcf86';for(let x=tx-22;x<tx+22;x+=6)c.fillRect(x,ty-240,3,4);
            c.strokeStyle='#4a1d38';c.lineWidth=2;c.beginPath();c.moveTo(tx,top);c.lineTo(tx,top-70);c.stroke();
            glow(c,tx,ty-238,60,'rgba(255,150,120,.4)',.5);
        }
        // Three rows of buildings, far to near, each darker and taller.
        [[F-120,90,190,'#2b1f4d',.10,'#a98cff'],[F-80,140,290,'#1b1434',.22,'#ffd27a'],[F-40,180,330,'#110c22',.3,'#7fe8ff']]
        .forEach(([base,min,max,color,lit,window],row)=>{
            for(let x=-30;x<W+30;){
                const w=46+rnd()*74,h=min+rnd()*(max-min),top=base-h;
                c.fillStyle=color;c.fillRect(x,top,w,F-top);
                if(rnd()<.35){c.fillRect(x+w*.2,top-12,w*.6,12);}
                for(let wy=top+10;wy<F-10;wy+=11)for(let wx=x+6;wx<x+w-6;wx+=9){
                    if(rnd()<lit){
                        // Rooms light up along a floor, and most floors are dark: the
                        // blocks read as buildings, not as specks behind the fighters.
                        const glowing=.2+rnd()*.34,pink=rnd()<.25;
                        if(hash(Math.round(x)*.37+wy*1.9+row)>.36)continue;
                        c.globalAlpha=glowing;c.fillStyle=pink?'#ff9fd2':window;c.fillRect(wx,wy,4,5);
                        if(wx+15<x+w)c.fillRect(wx+9,wy,4,5);
                    }
                }
                c.globalAlpha=1;
                if(rnd()<.3){
                    const ax=x+w*(.3+rnd()*.4),ah=18+rnd()*36;
                    c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(ax,top);c.lineTo(ax,top-ah);c.stroke();
                    antennas.push([ax,top-ah,rnd()*90]);
                }
                if(row===1&&rnd()<.28)signs.push([x+w/2,top+30+rnd()*50]);
                x+=w+2+rnd()*8;
            }
        });
        const words=['RAMEN','HOTEL','BAR','24H','KARAOKE','神'];
        const colors=['#ff4fa3','#4ff0ff','#ffd24f','#9a6bff','#ff6b4f'];
        c.textAlign='center';c.textBaseline='middle';
        signs.forEach((sign,i)=>{
            const color=colors[i%colors.length],text=words[i%words.length];
            // The lettering is drawn in animate(), over the pixel finish, so it stays readable.
            c.font=SIGN_FONT;
            const w=c.measureText(text).width+18;
            sign.push(color,text,w);
            c.fillStyle='rgba(10,6,20,.85)';c.fillRect(sign[0]-w/2,sign[1]-14,w,28);
            c.save();c.shadowColor=color;c.shadowBlur=14;c.strokeStyle=color;c.lineWidth=2;
            c.strokeRect(sign[0]-w/2+2,sign[1]-12,w-4,24);c.restore();
            glow(c,sign[0],sign[1],70,color,.35);
        });
        // An elevated railway crosses the middle distance; trains run on it.
        const track=F-136;
        c.fillStyle='#0d0918';
        for(let x=40;x<W;x+=160){c.fillRect(x,track+8,12,F-40-track);c.fillRect(x-8,track+8,28,6);}
        c.fillStyle='#150f24';c.fillRect(0,track,W,10);
        c.fillStyle='#24193a';c.fillRect(0,track,W,2);
        c.fillStyle='#ff4fa3';for(let x=20;x<W;x+=80){c.globalAlpha=.6;c.fillRect(x,track+4,3,3);}c.globalAlpha=1;
        // Haze where the city meets the roof.
        c.fillStyle=gradient(c,0,F-170,0,F,[[0,'rgba(140,60,140,0)'],[1,'rgba(160,70,130,.45)']]);
        c.fillRect(0,F-170,W,170);
        // Water tank on stilts.
        const tank=[230,F-178];
        c.strokeStyle='#120e1c';c.lineWidth=5;
        for(const dx of [-36,-12,12,36]){c.beginPath();c.moveTo(tank[0]+dx,tank[1]+86);c.lineTo(tank[0]+dx*1.2,F-30);c.stroke();}
        c.lineWidth=2;c.beginPath();c.moveTo(tank[0]-40,F-80);c.lineTo(tank[0]+40,F-50);c.moveTo(tank[0]+40,F-80);c.lineTo(tank[0]-40,F-50);c.stroke();
        c.fillStyle=gradient(c,tank[0]-48,0,tank[0]+48,0,[[0,'#3a2a3a'],[.4,'#5a4150'],[1,'#22182a']]);
        c.fillRect(tank[0]-48,tank[1],96,88);
        c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=1;
        for(let i=-40;i<48;i+=9){c.beginPath();c.moveTo(tank[0]+i,tank[1]);c.lineTo(tank[0]+i,tank[1]+88);c.stroke();}
        c.fillStyle='#1c1424';c.fillRect(tank[0]-50,tank[1]+22,100,4);c.fillRect(tank[0]-50,tank[1]+62,100,4);
        c.fillStyle='#2a1e30';c.beginPath();c.moveTo(tank[0]-54,tank[1]);c.lineTo(tank[0],tank[1]-38);c.lineTo(tank[0]+54,tank[1]);c.closePath();c.fill();
        c.fillStyle='rgba(255,120,200,.25)';c.fillRect(tank[0]+30,tank[1],18,88);
        // Stair shed with a lit doorway and a wall lamp.
        const shed=[W-330,F-150,170,150];
        c.fillStyle=gradient(c,shed[0],0,shed[0]+shed[2],0,[[0,'#2c2436'],[1,'#191422']]);c.fillRect(...shed);
        c.fillStyle='#120d18';c.fillRect(shed[0]-8,shed[1]-10,shed[2]+16,12);
        c.fillStyle=gradient(c,0,shed[1]+40,0,F,[[0,'#ffcf86'],[1,'#a8602e']]);c.fillRect(shed[0]+40,shed[1]+40,46,shed[3]-40);
        c.fillStyle='#3a2e44';c.fillRect(shed[0]+40,shed[1]+40,16,shed[3]-40);
        glow(c,shed[0]+120,shed[1]+34,90,'rgba(255,200,120,.7)',.8);
        c.fillStyle='#ffe2a8';c.fillRect(shed[0]+114,shed[1]+28,12,9);
        // Air conditioners.
        for(const ax of [560,1230]){
            c.fillStyle='#4a4458';c.fillRect(ax,F-92,110,62);c.fillStyle='#2e2a3a';c.fillRect(ax,F-92,110,8);
            c.strokeStyle='#1f1b28';c.lineWidth=3;c.beginPath();c.arc(ax+38,F-58,20,0,Math.PI*2);c.stroke();
            c.lineWidth=1;for(let r=6;r<20;r+=5){c.beginPath();c.arc(ax+38,F-58,r,0,Math.PI*2);c.stroke();}
            for(let i=0;i<6;i++)c.fillRect(ax+70,F-80+i*7,30,2);
            c.fillStyle='rgba(255,90,170,.18)';c.fillRect(ax,F-92,8,62);
        }
        // String lights from the tank to the shed.
        const bulbs=[];
        const a=[tank[0]+48,tank[1]+10],b=[shed[0],shed[1]+8];
        for(let seg=0;seg<3;seg++){
            const x0=a[0]+(b[0]-a[0])*seg/3,x1=a[0]+(b[0]-a[0])*(seg+1)/3,y0=a[1]+(b[1]-a[1])*seg/3,y1=a[1]+(b[1]-a[1])*(seg+1)/3;
            c.strokeStyle='#0d0a14';c.lineWidth=1.5;c.beginPath();
            for(let t=0;t<=1.001;t+=.02){const x=x0+(x1-x0)*t,y=y0+(y1-y0)*t+Math.sin(Math.PI*t)*46;t?c.lineTo(x,y):c.moveTo(x,y);}
            c.stroke();
            for(let t=.04;t<1;t+=.08){const x=x0+(x1-x0)*t,y=y0+(y1-y0)*t+Math.sin(Math.PI*t)*46+5;bulbs.push([x,y]);
                c.fillStyle='#ffe7b0';c.beginPath();c.arc(x,y,2.6,0,Math.PI*2);c.fill();glow(c,x,y,14,'rgba(255,200,120,.8)',.6);}
        }
        // Rooftop billboard on steel legs; its screen is lit in animate().
        const board=[330,F-272,240,96];
        c.fillStyle='#120e1a';
        for(const dx of [30,116,202]){c.fillRect(board[0]+dx,board[1]+board[3],8,F-34-board[1]-board[3]);}
        c.strokeStyle='#120e1a';c.lineWidth=3;c.beginPath();
        c.moveTo(board[0]+34,board[1]+board[3]+10);c.lineTo(board[0]+120,F-40);c.moveTo(board[0]+120,board[1]+board[3]+10);c.lineTo(board[0]+206,F-40);c.stroke();
        c.fillStyle='#1d1728';c.fillRect(board[0]-8,board[1]-8,board[2]+16,board[3]+16);
        c.fillStyle='#05040a';c.fillRect(...board);
        c.fillStyle='#2c2238';for(let x=board[0];x<board[0]+board[2];x+=30)c.fillRect(x,board[1]-14,4,6);
        // Railing and parapet at the back of the roof.
        c.fillStyle='#16121f';
        for(let x=6;x<W;x+=58)c.fillRect(x,F-74,4,42);
        c.fillRect(0,F-76,W,4);c.fillRect(0,F-54,W,2);
        c.fillStyle=gradient(c,0,F-34,0,F,[[0,'#3a3248'],[1,'#231d2e']]);c.fillRect(0,F-34,W,34);
        c.fillStyle='#5a4c6c';c.fillRect(0,F-34,W,3);
        c.fillStyle='#2a2236';c.fillRect(0,F-18,W,5);
        // Roof surface: wet concrete with neon reflections.
        c.fillStyle=gradient(c,0,F,0,H,[[0,'#2b2438'],[1,'#141019']]);c.fillRect(0,F,W,H-F);
        floorLines(c,W,H,F,'#4b3d5e',.55);
        signs.forEach(([x,,color])=>{c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.22;
            c.fillStyle=gradient(c,0,F,0,H,[[0,color],[1,'rgba(0,0,0,0)']]);c.fillRect(x-14,F,28,H-F);c.restore();});
        for(let i=0;i<9;i++){
            const px=rnd()*W,py=F+12+rnd()*(H-F-20),pw=40+rnd()*90;
            c.save();c.globalAlpha=.35;c.fillStyle=gradient(c,0,py-5,0,py+5,[[0,'#6a4f8c'],[1,'#1b1626']]);
            c.beginPath();c.ellipse(px,py,pw,5+rnd()*4,0,0,Math.PI*2);c.fill();c.restore();
        }
        c.fillStyle='rgba(255,140,220,.5)';c.fillRect(0,F,W,2);
        // A faded helipad painted on the roof.
        {
            const cx=W/2,cy=F+(H-F)*.55;
            c.save();c.globalAlpha=.3;c.strokeStyle='#e6c25a';c.lineWidth=6;
            c.beginPath();c.ellipse(cx,cy,250,(H-F)*.36,0,0,Math.PI*2);c.stroke();
            c.lineWidth=2;c.beginPath();c.ellipse(cx,cy,226,(H-F)*.31,0,0,Math.PI*2);c.stroke();
            c.fillStyle='#e6c25a';c.globalAlpha=.24;
            c.fillRect(cx-70,cy-20,18,40);c.fillRect(cx+52,cy-20,18,40);c.fillRect(cx-70,cy-5,140,10);
            c.restore();
        }
        // Two vending machines glowing by the stair shed.
        const vending=[[W-460,F-118,'#b8323c'],[W-404,F-118,'#e9ecf2']];
        for(const [vx,vy,body] of vending){
            c.fillStyle=body;c.fillRect(vx,vy,52,118);
            c.fillStyle='rgba(0,0,0,.25)';c.fillRect(vx+44,vy,8,118);
            c.fillStyle='#cfe8ff';c.fillRect(vx+5,vy+8,36,56);
            const cans=['#ff4a5a','#4ab0ff','#ffd24a','#6aff9a','#ff8ad8','#ffffff'];
            for(let row=0;row<4;row++)for(let col=0;col<5;col++){c.fillStyle=cans[(row*5+col*3)%cans.length];c.fillRect(vx+7+col*7,vy+11+row*14,5,9);}
            c.fillStyle='#1b1622';c.fillRect(vx+5,vy+72,36,8);c.fillRect(vx+8,vy+92,30,16);
            c.fillStyle='#ff4a4a';c.fillRect(vx+34,vy+74,4,4);
        }
        // Crates by the water tank, a satellite dish on the shed, pipes.
        for(const [x,y,w] of [[92,F-46,46],[138,F-46,46],[110,F-88,42],[40,F-36,36]]){
            c.fillStyle='#4a3428';c.fillRect(x,y,w,y===F-36?36:42);
            c.strokeStyle='#2a1c16';c.lineWidth=2;c.strokeRect(x+2,y+2,w-4,(y===F-36?36:42)-4);
            c.beginPath();c.moveTo(x+2,y+2);c.lineTo(x+w-2,(y===F-36?y+34:y+40));c.stroke();
        }
        {
            const dx=shed[0]+132,dy=shed[1]-12;
            c.fillStyle='#120d18';c.fillRect(dx-2,dy-4,5,16);
            c.fillStyle='#6a6278';c.beginPath();c.ellipse(dx,dy-14,22,10,-.5,0,Math.PI*2);c.fill();
            c.fillStyle='#3e384a';c.beginPath();c.ellipse(dx+3,dy-12,16,6,-.5,0,Math.PI*2);c.fill();
            c.strokeStyle='#120d18';c.lineWidth=2;c.beginPath();c.moveTo(dx,dy-14);c.lineTo(dx+14,dy-30);c.stroke();
        }
        c.fillStyle=gradient(c,0,F-30,0,F-20,[[0,'#5a4c66'],[1,'#2a2236']]);c.fillRect(0,F-30,W*.18,8);
        c.fillRect(W*.5,F-28,W*.12,6);
        for(const x of [70,190,W*.5+40,W*.5+150]){c.fillStyle='#1c1626';c.fillRect(x,F-32,8,12);}
        const vents=[[650,F-92],[1320,F-92]];
        return {antennas,signs,bulbs,board,vents,W,F,tower,track,vending,shed};
    },
    animate(c,v,front,data){
        const t=v.state.tick;
        if(!front){
            data.antennas.forEach(([x,y,phase])=>{
                if((t+phase)%90<45){const [sx,sy]=v.at(x,y);glow(c,sx,sy,10*v.k,'rgba(255,40,40,.9)');c.fillStyle='#ff5a5a';c.fillRect(sx-1,sy-1,3,3);}
            });
            data.signs.forEach(([x,y,color,text,w],i)=>{
                const [sx,sy]=v.at(x,y),k=v.k;
                // One sign stutters now and then, the rest breathe.
                if(i%4===1&&hash(Math.floor(t/4)+i)<.12){c.fillStyle='rgba(8,4,16,.75)';c.fillRect(sx-w/2*k,sy-14*k,w*k,28*k);return;}
                glow(c,sx,sy,60*k,color,.12+.08*Math.sin(t*.05+i));
                c.save();c.font=SIGN_FONT.replace(/\d+px/,Math.round(16*k)+'px');c.textAlign='center';c.textBaseline='middle';
                c.shadowColor=color;c.shadowBlur=8*k;c.fillStyle='#fff3fb';c.fillText(text,sx,sy+1*k);c.restore();
            });
            data.bulbs.forEach(([x,y],i)=>{if(hash(i+Math.floor(t/20))<.08)return;const [sx,sy]=v.at(x,y);glow(c,sx,sy,7*v.k,'rgba(255,220,150,.9)',.5);});
            // The tower blinks and its deck lights shimmer.
            {
                const [tx,ty]=v.at(data.tower[0],data.tower[1]-460);
                if(t%70<35){glow(c,tx,ty,12*v.k,'rgba(255,40,40,.95)');c.fillStyle='#ff6a6a';c.fillRect(tx-1,ty-1,3,3);}
                const [dx,dy]=v.at(data.tower[0],data.tower[1]-238);
                glow(c,dx,dy,30*v.k,'rgba(255,200,140,.6)',.25+.15*Math.sin(t*.05));
            }
            // A train rolls along the elevated track every so often.
            {
                const period=1100,run=t%period,len=560,x=data.W+80-run*3.4;
                if(x>-len-40){
                    const k=v.k;
                    // Behind the water tank, the billboard legs and the stair shed.
                    c.save();c.beginPath();
                    for(const [a,b] of [[-200,174],[286,356],[576,data.shed[0]-10],[data.shed[0]+data.shed[2]+10,data.W+200]]){const [sa]=v.at(a,0),[sb]=v.at(b,0);c.rect(sa,0,sb-sa,v.H);}
                    c.clip();
                    for(let car=0;car<4;car++){
                        const cx=x+car*142;if(cx>data.W+40)continue;
                        const [sx,sy]=v.at(cx,data.track-30),[ex]=v.at(cx+136,data.track);
                        c.fillStyle='#2a2244';c.fillRect(sx,sy,ex-sx,30*k);
                        c.fillStyle='#4ff0ff';c.fillRect(sx,sy+22*k,ex-sx,2*k);
                        for(let w=0;w<8;w++){c.fillStyle=hash(car*9+w)<.8?'#ffe9a8':'#4a3a60';c.fillRect(sx+(6+w*16)*k,sy+6*k,10*k,9*k);}
                    }
                    const [hx,hy]=v.at(x,data.track-16);
                    glow(c,hx,hy,40*k,'rgba(255,255,220,.8)');
                    c.restore();
                }
            }
            // Vending machines hum: their fronts glow and flicker.
            data.vending.forEach(([vx,vy],i)=>{
                const [x,y]=v.at(vx+23,vy+40),k=v.k;
                if(hash(Math.floor(t/5)+i*31)<.04)return;
                glow(c,x,y,70*k,'rgba(190,230,255,.7)',.3);
                const [fx,fy]=v.at(vx+23,data.F+20);glow(c,fx,fy,60*k,'rgba(190,230,255,.6)',.2);
            });
            // Clouds drift past the moon.
            for(let i=0;i<4;i++){
                const x=((hash(i+3)*data.W+t*(.06+.03*i))%(data.W+700))-350,y=40+i*26;
                const [cx,cy]=v.at(x,y),k=v.k;
                c.fillStyle=i%2?'rgba(40,24,70,.35)':'rgba(70,40,95,.28)';
                for(let j=0;j<5;j++){c.beginPath();c.ellipse(cx+(j-2)*60*k,cy+Math.sin(j*1.7)*6*k,(90-Math.abs(j-2)*18)*k,(16-Math.abs(j-2)*3)*k,0,0,Math.PI*2);c.fill();}
            }
            // Searchlights sweeping the sky from the city.
            c.save();c.globalCompositeOperation='lighter';
            [[data.W*.18,data.F-90],[data.W*.62,data.F-120],[data.W*.9,data.F-80]].forEach(([bx,by],i)=>{
                const [x,y]=v.at(bx,by),angle=-Math.PI/2+Math.sin(t*.006+i*2.1)*.55,len=700*v.k,spread=.045;
                const g=c.createLinearGradient(x,y,x+Math.cos(angle)*len,y+Math.sin(angle)*len);
                g.addColorStop(0,'rgba(200,190,255,.16)');g.addColorStop(1,'rgba(200,190,255,0)');c.fillStyle=g;
                c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(angle-spread)*len,y+Math.sin(angle-spread)*len);
                c.lineTo(x+Math.cos(angle+spread)*len,y+Math.sin(angle+spread)*len);c.closePath();c.fill();
            });
            c.restore();
            // Distant lightning now and then: the sky flickers and a bolt forks down.
            const storm=t%840;
            if(storm<12&&storm%5<3){
                const seed=Math.floor(t/840);
                c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(170,150,255,.13)';
                const [,skyBottom]=v.at(0,data.F-150);c.fillRect(0,0,v.W,skyBottom);
                c.strokeStyle='rgba(235,230,255,.85)';c.lineWidth=2;c.beginPath();
                let [bx,by]=v.at(data.W*(.15+hash(seed)*.7),0);c.moveTo(bx,by);
                for(let s=1;s<9;s++){bx+=(hash(seed*9+s)-.5)*40*v.k;by+=skyBottom/12;c.lineTo(bx,by);}
                c.stroke();c.restore();
            }
            // An airship drifts across with a scrolling light strip.
            {
                const period=2600,p=(t%period)/period,[x,y]=v.at(-260+p*(data.W+520),150+Math.sin(t*.01)*4),k=v.k;
                c.fillStyle='#1a1428';c.beginPath();c.ellipse(x,y,95*k,26*k,0,0,Math.PI*2);c.fill();
                c.fillStyle='#2a2140';c.beginPath();c.ellipse(x,y-6*k,88*k,14*k,0,0,Math.PI*2);c.fill();
                c.fillStyle='#120e1c';c.fillRect(x-22*k,y+22*k,44*k,10*k);
                c.beginPath();c.moveTo(x+80*k,y);c.lineTo(x+108*k,y-22*k);c.lineTo(x+108*k,y+22*k);c.closePath();c.fill();
                const colors=['#ff4fa3','#4ff0ff','#ffd24f'];
                for(let i=0;i<14;i++){
                    const lit=Math.floor(t/6+i)%7<4;
                    c.fillStyle=lit?colors[Math.floor(t/90)%3]:'#2a1f3a';c.fillRect(x+(-63+i*9)*k,y+2*k,6*k,5*k);
                }
                glow(c,x,y,70*k,colors[Math.floor(t/90)%3],.12);
                if(t%50<25){c.fillStyle='#ff4a4a';c.fillRect(x-96*k,y-2*k,3,3);}else{c.fillStyle='#5aff7a';c.fillRect(x+104*k,y-2*k,3,3);}
            }
            // The billboard cycles through ads.
            {
                const [bx,by,bw,bh]=data.board,[x,y]=v.at(bx,by),[x2,y2]=v.at(bx+bw,by+bh);
                const ads=[['FRACTURED','PLAINS','#ffb02a'],['FIGHT','TONIGHT','#ff4fa3'],['PULSE','ENERGY','#4ff0ff'],['RAMEN','24 H','#ffd24f']];
                const slot=Math.floor(t/200),ad=ads[slot%ads.length],fade=Math.min(1,(t%200)/12);
                c.fillStyle='#0a0714';c.fillRect(x,y,x2-x,y2-y);
                c.save();c.globalAlpha=fade;
                const g=c.createLinearGradient(x,y,x2,y2);g.addColorStop(0,ad[2]);g.addColorStop(1,'#2a1438');
                c.globalAlpha=.45*fade;c.fillStyle=g;c.fillRect(x,y,x2-x,y2-y);c.globalAlpha=fade;
                c.fillStyle=ad[2];c.textAlign='center';c.textBaseline='middle';
                c.font=`italic 900 ${Math.round((y2-y)*.34)}px "Arial Black",Impact,sans-serif`;
                c.fillText(ad[0],(x+x2)/2,y+(y2-y)*.32,(x2-x)*.92);c.fillText(ad[1],(x+x2)/2,y+(y2-y)*.72,(x2-x)*.92);
                c.fillStyle='rgba(0,0,0,.25)';for(let sy=y;sy<y2;sy+=3)c.fillRect(x,sy,x2-x,1);
                c.restore();
                glow(c,(x+x2)/2,(y+y2)/2,(x2-x)*.7,ad[2],.12);
            }
            // Steam from the air conditioners.
            data.vents.forEach(([vx,vy],n)=>{
                for(let i=0;i<6;i++){
                    const life=((t*.6+i*22+n*40)%130)/130;
                    const [x,y]=v.at(vx+Math.sin(life*5+i)*10+life*30,vy-life*120),r=(6+life*26)*v.k;
                    c.fillStyle=`rgba(210,200,230,${(.22*(1-life)).toFixed(3)})`;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
                }
            });
            return;
        }
        // Light rain in front of everything, with splashes on the roof.
        c.save();c.strokeStyle='rgba(190,210,255,.22)';c.lineWidth=1;c.beginPath();
        for(let i=0;i<70;i++){
            const speed=9+hash(i)*5,x0=hash(i*3)*(v.W+120),y=((t*speed+hash(i*7)*1000)%(v.H+60))-30,x=(x0-t*2.2)%(v.W+120);
            const xx=x<0?x+v.W+120:x;c.moveTo(xx,y);c.lineTo(xx-3,y+13);
        }
        c.stroke();c.fillStyle='rgba(200,220,255,.35)';
        for(let i=0;i<14;i++){const life=(t+i*7)%14;if(life>5)continue;
            const x=hash(i*13+Math.floor((t+i*7)/14))*v.W,y=v.floor+6+hash(i*5+Math.floor((t+i*7)/14))*(v.H-v.floor-10);
            c.globalAlpha=.4*(1-life/5);c.beginPath();c.ellipse(x,y,2+life*1.6,1+life*.4,0,0,Math.PI*2);c.fill();}
        c.restore();
    },
};

// ---------------------------------------------------------------- Arena
// An underground fight club: steel beams, hanging cage lamps, a crowd behind
// a chain-link fence, a red FIGHT NIGHT sign and a padded barrier. The crowd is
// the stage's audience (Tokyo Station's people); lamps sway and smoke drifts.
const arena={
    finish:{levels:24,grain:3,strokes:NIGHT},
    paint(c,W,H,F){
        const rnd=random(77);
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#0b0a0e'],[.5,'#1b171d'],[1,'#2a2224']]);c.fillRect(0,0,W,F);
        // Concrete wall panels with rust.
        for(let x=0;x<W;x+=160){
            c.fillStyle=`rgba(255,255,255,${(.015+rnd()*.03).toFixed(3)})`;c.fillRect(x+2,70,156,F-260);
            c.fillStyle='rgba(0,0,0,.5)';c.fillRect(x,70,2,F-260);
            if(rnd()<.6){c.fillStyle=gradient(c,0,90,0,F-200,[[0,'rgba(120,60,30,.25)'],[1,'rgba(120,60,30,0)']]);c.fillRect(x+20+rnd()*100,90,10+rnd()*20,F-300);}
        }
        // Graffiti: loose painted strokes.
        for(const [x,color] of [[150,'#3fd0c4'],[W-260,'#e0d14a'],[W*.62,'#d14ad0']]){
            c.save();c.globalAlpha=.4;c.strokeStyle=color;c.lineWidth=7;c.lineCap='round';c.beginPath();
            let px=x,py=200+rnd()*40;c.moveTo(px,py);
            for(let i=0;i<7;i++){px+=12+rnd()*18;py+=(rnd()-.5)*50;c.quadraticCurveTo(px-8,py-30*(i%2?1:-1),px,py);}
            c.stroke();c.restore();
        }
        // Red neon sign.
        c.textAlign='center';c.textBaseline='middle';c.font='bold 34px system-ui,sans-serif';
        // Low enough to clear the round markers under the timer.
        const sign=[W/2,176];
        c.fillStyle='#120608';c.fillRect(sign[0]-170,sign[1]-30,340,60);
        c.save();c.shadowColor='#ff2a3a';c.shadowBlur=22;c.fillStyle='#ffd6da';c.fillText('FIGHT  NIGHT',...sign);
        c.strokeStyle='#ff3a4a';c.lineWidth=3;c.strokeRect(sign[0]-162,sign[1]-24,324,48);c.restore();
        glow(c,...sign,260,'rgba(255,40,60,.55)',.6);
        // Bleachers rising behind the fence.
        const tiers=[F-60,F-115,F-170,F-225];
        tiers.forEach((y,i)=>{c.fillStyle=['#2a2226','#241d21','#1e181c','#19141a'][i];c.fillRect(0,y,W,58);c.fillStyle='rgba(255,255,255,.05)';c.fillRect(0,y,W,3);});
        // Steel beams and trusses overhead.
        c.fillStyle='#08070a';c.fillRect(0,18,W,26);c.fillRect(0,0,W,10);
        c.strokeStyle='#08070a';c.lineWidth=6;c.beginPath();
        for(let x=0;x<W;x+=120){c.moveTo(x,44);c.lineTo(x+60,10);c.lineTo(x+120,44);}
        c.stroke();
        c.fillStyle='#2c2830';for(let x=8;x<W;x+=24)c.fillRect(x,28,3,3);
        // Pipes along the wall.
        c.fillStyle=gradient(c,0,56,0,72,[[0,'#3c3438'],[.5,'#5a4c4e'],[1,'#221c20']]);c.fillRect(0,56,W,14);
        c.fillStyle='#1a1418';for(let x=60;x<W;x+=210)c.fillRect(x,52,10,22);
        // Lamps: cables and shades; the light itself moves.
        const lamps=[];
        // The inner pair hangs under the middle of the odds and purse boards.
        for(const x of [W/2-660,W/2-300,W/2+300,W/2+660]){
            lamps.push([x,150]);
            c.strokeStyle='#050405';c.lineWidth=2;c.beginPath();c.moveTo(x,44);c.lineTo(x,138);c.stroke();
        }
        // Odds and purse boards hang from the beams; their numbers change in animate().
        // Close enough to the middle that their numbers are on screen at the start.
        const boards=[[W/2-420,66,240,64,'ODDS'],[W/2+180,66,240,64,'PURSE']];
        for(const [x,y,w,h,label] of boards){
            c.strokeStyle='#050405';c.lineWidth=2;c.beginPath();c.moveTo(x+20,44);c.lineTo(x+20,y);c.moveTo(x+w-20,44);c.lineTo(x+w-20,y);c.stroke();
            c.fillStyle='#0c0a0e';c.fillRect(x-6,y-6,w+12,h+12);c.fillStyle='#1a0606';c.fillRect(x,y,w,h);
            c.fillStyle='#ffb02a';c.font='bold 13px system-ui,sans-serif';c.textAlign='left';c.textBaseline='top';c.fillText(label,x+8,y+5);
            c.fillStyle='rgba(255,60,40,.12)';for(let dx=0;dx<w;dx+=4)for(let dy=22;dy<h-4;dy+=4)c.fillRect(x+dx+1,y+dy,2,2);
        }
        // Cloth banners hanging at the edges.
        [[70,'#7a1018','鬼','#f2e6d0'],[200,'#22324a','KO','#e8b64a'],[W-200,'#22324a','#1','#e8b64a'],[W-70,'#7a1018','拳','#f2e6d0']].forEach(([x,color,text,ink])=>{
            c.fillStyle=color;c.beginPath();c.moveTo(x-28,44);c.lineTo(x+28,44);c.lineTo(x+28,206);c.lineTo(x,192);c.lineTo(x-28,206);c.closePath();c.fill();
            c.fillStyle='rgba(255,255,255,.08)';c.fillRect(x-28,44,6,160);
            c.fillStyle=ink;c.globalAlpha=.6;c.fillRect(x-24,52,48,3);c.fillRect(x-24,176,48,3);c.globalAlpha=1;
            c.fillStyle=ink;c.font='bold 34px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,118);
            c.fillStyle='#08070a';c.fillRect(x-32,42,64,6);
        });
        // Speaker stacks at either end of the barrier.
        for(const x of [16,W-126]){
            for(let i=0;i<3;i++){
                const y=F-42-(i+1)*52;
                c.fillStyle='#16131a';c.fillRect(x,y,110,50);c.strokeStyle='#2c2830';c.lineWidth=2;c.strokeRect(x+3,y+3,104,44);
                for(const cx of [x+30,x+80]){c.fillStyle='#08070a';c.beginPath();c.arc(cx,y+25,17,0,Math.PI*2);c.fill();
                    c.fillStyle='#2c2830';c.beginPath();c.arc(cx,y+25,6,0,Math.PI*2);c.fill();}
            }
        }
        // Colored bulbs strung between the beams.
        const bulbs=[];
        for(let seg=0;seg<6;seg++){
            const x0=seg*W/6,x1=(seg+1)*W/6;
            c.strokeStyle='#050405';c.lineWidth=1.5;c.beginPath();
            for(let s=0;s<=20;s++){const p=s/20,x=x0+(x1-x0)*p,y=46+Math.sin(Math.PI*p)*34;s?c.lineTo(x,y):c.moveTo(x,y);}
            c.stroke();
            for(let s=1;s<10;s++){const p=s/10,x=x0+(x1-x0)*p,y=50+Math.sin(Math.PI*p)*34;bulbs.push([x,y,s%4]);
                c.fillStyle=['#ff5a6a','#ffd24f','#4ff0ff','#9aff6a'][s%4];c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();}
        }
        // Concrete floor with a painted ring and stains.
        c.fillStyle=gradient(c,0,F,0,H,[[0,'#3a312c'],[1,'#1c1714']]);c.fillRect(0,F,W,H-F);
        floorLines(c,W,H,F,'#2a2320',.45,5,18);
        for(let i=0;i<10;i++){c.fillStyle='rgba(10,8,6,.35)';c.beginPath();c.ellipse(rnd()*W,F+10+rnd()*(H-F-14),20+rnd()*60,4+rnd()*6,0,0,Math.PI*2);c.fill();}
        c.save();c.strokeStyle='rgba(200,40,50,.55)';c.lineWidth=4;c.beginPath();c.ellipse(W/2,F+(H-F)*.55,W*.3,(H-F)*.42,0,0,Math.PI*2);c.stroke();
        c.strokeStyle='rgba(230,220,200,.25)';c.lineWidth=2;c.beginPath();c.ellipse(W/2,F+(H-F)*.55,W*.3-10,(H-F)*.42-4,0,0,Math.PI*2);c.stroke();c.restore();
        c.fillStyle='rgba(255,90,90,.35)';c.fillRect(0,F,W,2);
        // Padded barrier between the crowd and the floor. The crowd is the
        // stage's audience (the same people as Tokyo Station), standing behind it.
        c.fillStyle=gradient(c,0,F-42,0,F,[[0,'#4a1c22'],[1,'#200b10']]);c.fillRect(0,F-42,W,42);
        c.fillStyle='rgba(255,255,255,.12)';c.fillRect(0,F-42,W,2);
        c.fillStyle='rgba(0,0,0,.45)';for(let x=0;x<W;x+=96)c.fillRect(x,F-42,2,42);
        // A painted emblem in the middle of the ring.
        c.save();c.translate(W/2,F+(H-F)*.55);c.scale(1,.3);
        c.fillStyle='rgba(200,40,50,.16)';c.beginPath();c.arc(0,0,150,0,Math.PI*2);c.fill();
        c.fillStyle='rgba(235,220,200,.13)';c.font='bold 220px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('鬼',0,10);
        c.restore();
        // Splatters on the floor.
        for(let i=0;i<14;i++){
            const x=W*.2+rnd()*W*.6,y=F+20+rnd()*(H-F-30);
            c.fillStyle=rnd()<.5?'rgba(120,20,24,.35)':'rgba(220,210,190,.12)';
            for(let d=0;d<5;d++){c.beginPath();c.ellipse(x+(rnd()-.5)*30,y+(rnd()-.5)*6,3+rnd()*9,1+rnd()*3,0,0,Math.PI*2);c.fill();}
        }
        // Burning oil drums and a stack of tyres.
        const barrels=[[170,F+30],[W-170,F+30]];
        for(const [x,y] of barrels){
            c.fillStyle=gradient(c,x-28,0,x+28,0,[[0,'#2a1c18'],[.35,'#6a3a28'],[1,'#1a1210']]);c.fillRect(x-28,y-72,56,72);
            c.fillStyle='#120c0a';c.fillRect(x-30,y-74,60,6);c.fillRect(x-29,y-48,58,4);c.fillRect(x-29,y-22,58,4);
            c.fillStyle='rgba(255,140,60,.25)';c.fillRect(x-28,y-72,8,72);
        }
        for(let i=0;i<4;i++){
            const x=290,y=F+30-i*15;
            c.fillStyle='#0e0c0e';c.beginPath();c.ellipse(x,y,40,11,0,0,Math.PI*2);c.fill();
            c.strokeStyle='#2a262a';c.lineWidth=2;c.beginPath();c.ellipse(x,y-2,36,8,0,Math.PI,0);c.stroke();
        }
        return {lamps,sign,W,F,boards,bulbs,barrels};
    },
    // The fence sits in front of the crowd, so it is painted on its own.
    overlay(c,W,H,F){
        c.save();c.strokeStyle='rgba(150,150,160,.33)';c.lineWidth=1;c.beginPath();
        const top=F-250,bottom=F-6;
        for(let x=-260;x<W+260;x+=13){c.moveTo(x,bottom);c.lineTo(x+(bottom-top),top);c.moveTo(x,bottom);c.lineTo(x-(bottom-top),top);}
        c.stroke();
        c.fillStyle='#16131a';
        for(let x=0;x<W;x+=180)c.fillRect(x,top,6,bottom-top);
        c.fillRect(0,top,W,5);c.fillRect(0,bottom-4,W,5);
        c.restore();
    },
    // The far crowd on the top bleachers, under the audience: silhouettes that
    // bob, pump their fists and wave lights, harder after a hit.
    behind(c,v,front,data){
        const t=v.state.tick,hype=data.hype??0;
        for(const [row,base] of [[0,data.F-222],[1,data.F-168]]){
            for(let i=0;i<data.W/26;i++){
                const n=i+row*97,bx=i*26+hash(n)*10+(row?13:0),jump=Math.max(0,Math.sin(t*.25+n))*(2+hype*7);
                const [x,y]=v.at(bx,base-jump),k=v.k,tall=(28+hash(n*3)*10)*k,body=row?'#1a1218':'#130d12';
                c.fillStyle=body;
                c.beginPath();c.moveTo(x-10*k,y);c.lineTo(x-9*k,y-tall+12*k);c.quadraticCurveTo(x,y-tall+6*k,x+9*k,y-tall+12*k);c.lineTo(x+10*k,y);c.closePath();c.fill();
                c.beginPath();c.arc(x,y-tall+3*k,5.5*k,0,Math.PI*2);c.fill();
                if(hash(n*7)<.35+hype*.4){
                    const up=Math.sin(t*.3+n)>0?15:10,side=hash(n)<.5?-1:1;
                    c.fillRect(x+side*7*k-1.5*k,y-tall-up*k+12*k,3.5*k,up*k);
                    c.beginPath();c.arc(x+side*7*k,y-tall-up*k+11*k,2.5*k,0,Math.PI*2);c.fill();
                }
                if(hash(n*11)<.07){c.fillStyle=Math.floor(t/20+n)%2?'#ff5a6a':'#ffd24f';c.fillRect(x-12*k,y-tall-6*k,3*k,7*k);}
                c.fillStyle='rgba(255,70,90,.22)';c.fillRect(x-10*k,y-tall+12*k,2*k,tall-12*k);
                c.beginPath();c.arc(x-2*k,y-tall+2*k,3*k,Math.PI,Math.PI*1.5);c.fill();
            }
        }
    },
    animate(c,v,front,data){
        const t=v.state.tick;
        if(front){
            // Smoke drifting through the lights.
            for(let i=0;i<5;i++){
                const x=((hash(i)*v.W+t*(.15+hash(i*3)*.25))%(v.W+400))-200,y=v.H*(.25+hash(i*5)*.4);
                const g=c.createRadialGradient(x,y,0,x,y,220);g.addColorStop(0,'rgba(200,190,200,.06)');g.addColorStop(1,'rgba(200,190,200,0)');
                c.fillStyle=g;c.fillRect(x-220,y-220,440,440);
            }
            return;
        }
        // Hits fire up the place: hype rises on a hit and settles again.
        if(v.state.events?.some(e=>e.kind==='hit'||e.kind==='ground-impact'))data.hype=1;
        data.hype=Math.max(0,(data.hype??0)*.985);
        // Camera flashes in the crowd, more of them when the hype is up.
        for(let i=0;i<3+Math.round(data.hype*6);i++){
            const slot=Math.floor(t/7)+i*31;if(hash(slot)>.22+data.hype*.3)continue;
            const [x,y]=v.at(hash(slot*3)*data.W,data.F-240+hash(slot*5)*90);
            glow(c,x,y,14*v.k,'rgba(255,255,255,.95)');c.fillStyle='#fff';c.fillRect(x-1,y-1,3,3);
        }
        // The audience is drawn by the renderer before this; the fence goes over it.
        v.overlay(c);
        // Fire in the drums.
        data.barrels.forEach(([bx,by],i)=>{const [x,y]=v.at(bx,by-74);flames(c,x,y,v.k,t,i+3);});
        // The boards flip their numbers.
        data.boards.forEach(([bx,by,bw,bh],i)=>{
            const [x,y]=v.at(bx+bw/2,by+bh*.62),k=v.k,n=Math.floor(t/90)+i*7;
            const text=i?'$'+(1000*(10+Math.floor(hash(n)*89))).toLocaleString('en-US'):(1+Math.floor(hash(n)*8))+' : '+(1+Math.floor(hash(n*3)*4));
            c.save();c.fillStyle=t%90<6?'#ffd27a':'#ff3a2a';c.shadowColor='#ff3a2a';c.shadowBlur=8;
            c.font=`bold ${Math.round(28*k)}px ui-monospace,monospace`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y);c.restore();
        });
        // Bulbs twinkle in a chase.
        data.bulbs.forEach(([bx,by,color],i)=>{
            if((Math.floor(t/8)+i)%4)return;
            const [x,y]=v.at(bx,by);glow(c,x,y,10*v.k,['rgba(255,90,106,.9)','rgba(255,210,79,.9)','rgba(79,240,255,.9)','rgba(154,255,106,.9)'][color],.7);
        });
        // When the place is hyped, cash rains down over the crowd.
        if(data.hype>.25){
            for(let i=0;i<26;i++){
                const fall=(t*1.6+hash(i)*600)%600,[x,y]=v.at(hash(i*3)*data.W+Math.sin(t*.05+i)*20,fall-40),k=v.k;
                if(y>v.floor-40)continue;
                const flip=Math.abs(Math.sin(t*.12+i));
                c.globalAlpha=Math.min(1,data.hype*1.5);c.fillStyle=i%5?'#7fc46a':'#b8e6a0';c.fillRect(x,y,12*k,6*k*flip+1);
            }
            c.globalAlpha=1;
        }
        // A spotlight roams the floor.
        {
            const sx=data.W/2+Math.sin(t*.009)*data.W*.28,[x,y]=v.at(sx,data.F+40),k=v.k;
            c.save();c.globalCompositeOperation='lighter';
            const g=c.createRadialGradient(x,y,0,x,y,140*k);g.addColorStop(0,'rgba(255,240,210,.2)');g.addColorStop(1,'rgba(255,240,210,0)');
            c.fillStyle=g;c.beginPath();c.ellipse(x,y,160*k,34*k,0,0,Math.PI*2);c.fill();c.restore();
        }
        // Sparks drip from a lamp now and then.
        data.lamps.forEach(([lx,ly],i)=>{
            const cycle=(t+i*190)%420;if(cycle>40)return;
            for(let s=0;s<6;s++){
                const life=cycle/40,[x,y]=v.at(lx+(hash(s+i*7)-.5)*40*life,ly+10+life*life*260+s*6);
                c.fillStyle=s%2?'#ffd27a':'#ff8a3a';c.globalAlpha=1-life;c.fillRect(x,y,2,2);
            }
            c.globalAlpha=1;
        });
        // Lamps swing a little and throw light down onto the floor.
        data.lamps.forEach(([lx,ly],i)=>{
            const swing=Math.sin(t*.018+i*1.7)*6;
            const [x,y]=v.at(lx+swing,ly),k=v.k;
            c.save();c.globalCompositeOperation='lighter';
            const cone=c.createLinearGradient(0,y,0,v.floor);cone.addColorStop(0,'rgba(255,220,160,.22)');cone.addColorStop(1,'rgba(255,220,160,0)');
            c.fillStyle=cone;c.beginPath();c.moveTo(x-12*k,y);c.lineTo(x+12*k,y);c.lineTo(x+150*k+swing*3,v.floor+30);c.lineTo(x-150*k+swing*3,v.floor+30);c.closePath();c.fill();
            c.restore();
            glow(c,x,v.floor+8,150*k,'rgba(255,210,150,.25)');
            c.fillStyle='#1c181a';c.beginPath();c.moveTo(x-20*k,y);c.lineTo(x+20*k,y);c.lineTo(x+10*k,y-14*k);c.lineTo(x-10*k,y-14*k);c.closePath();c.fill();
            glow(c,x,y+2*k,24*k,'rgba(255,230,180,.95)');
        });
        const [sx,sy]=v.at(...data.sign);
        if(hash(Math.floor(t/6))<.07){c.fillStyle='rgba(10,4,6,.6)';c.fillRect(sx-170*v.k,sy-30*v.k,340*v.k,60*v.k);}
    },
};

// ---------------------------------------------------------------- Ruins
// Ancient ruins at sunset: a low sun, burning clouds, far mountains and a hill
// temple, broken columns, an arch and a statue; god rays and birds move.
const ruins={
    paint(c,W,H,F){
        const rnd=random(9);
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#1f2a58'],[.3,'#5a4579'],[.6,'#c9657a'],[.82,'#f39a5e'],[1,'#ffd08a']]);c.fillRect(0,0,W,F);
        const sun=[W*.6,F-245];
        glow(c,...sun,420,'rgba(255,190,110,.55)');
        glow(c,...sun,140,'rgba(255,235,180,.8)');
        c.fillStyle='#fff3cf';c.beginPath();c.arc(...sun,52,0,Math.PI*2);c.fill();
        // Long lit clouds.
        for(let i=0;i<14;i++){
            const x=rnd()*W,y=40+rnd()*(F*.5),w=120+rnd()*260,h=8+rnd()*14;
            c.fillStyle=gradient(c,0,y-h,0,y+h,[[0,'rgba(120,70,120,.55)'],[.6,'rgba(255,150,120,.55)'],[1,'rgba(255,200,150,.7)']]);
            c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
        }
        // Far mountains in two hazy layers, with a temple on a hill.
        [[F-150,'#6b4a78',70],[F-100,'#4c3360',55]].forEach(([base,color,amp],layer)=>{
            c.fillStyle=color;c.beginPath();c.moveTo(0,F);
            for(let x=0;x<=W;x+=40){const y=base-amp*(.4+.6*Math.abs(Math.sin(x*.004+layer*2)))-rnd()*18;c.lineTo(x,y);}
            c.lineTo(W,F);c.closePath();c.fill();
        });
        const hill=[W*.78,F-150];
        c.fillStyle='#3e2a52';c.beginPath();c.ellipse(hill[0],F-60,220,110,0,Math.PI,0);c.fill();
        c.fillStyle='#4a335f';c.fillRect(hill[0]-60,hill[1]-12,120,10);
        for(let i=0;i<7;i++)c.fillRect(hill[0]-54+i*17,hill[1]-48,7,36);
        c.beginPath();c.moveTo(hill[0]-66,hill[1]-48);c.lineTo(hill[0],hill[1]-74);c.lineTo(hill[0]+66,hill[1]-48);c.closePath();c.fill();
        c.fillStyle=gradient(c,0,F-200,0,F,[[0,'rgba(255,180,120,0)'],[1,'rgba(255,170,110,.5)']]);c.fillRect(0,F-200,W,200);
        // A waterfall spills off a cliff behind the arena floor.
        // Clear of the last column (x 692-732), so it reads as falling water and
        // not a white strip stuck to the stone.
        const fall=[772,F-262,24,F-96];
        // Seen through the colonnade: a far cliff in the mountains' colours.
        c.fillStyle='#4c3360';c.beginPath();c.moveTo(600,F-90);c.lineTo(640,F-190);c.lineTo(690,F-262);c.lineTo(770,F-276);c.lineTo(820,F-220);c.lineTo(880,F-90);c.closePath();c.fill();
        c.fillStyle='#6b4a78';c.beginPath();c.moveTo(690,F-262);c.lineTo(770,F-276);c.lineTo(764,F-262);c.lineTo(700,F-254);c.closePath();c.fill();
        c.fillStyle='rgba(255,170,120,.25)';c.beginPath();c.moveTo(640,F-190);c.lineTo(690,F-262);c.lineTo(700,F-254);c.lineTo(652,F-186);c.closePath();c.fill();
        c.fillStyle=gradient(c,fall[0],0,fall[0]+fall[2],0,[[0,'#8d76a6'],[.5,'#dcbfd0'],[1,'#8d76a6']]);c.fillRect(fall[0],fall[1],fall[2],fall[3]-fall[1]);
        c.fillStyle='rgba(226,196,212,.4)';c.beginPath();c.ellipse(fall[0]+12,fall[3],46,11,0,0,Math.PI*2);c.fill();
        // Columns, lit from the sun.
        const stone=(x,y,w,h)=>{
            // The side toward the sun is the lit one.
            const [near,far]=x+w/2<sun[0]?[x+w,x]:[x,x+w];
            c.fillStyle=gradient(c,near,0,far,0,[[0,'#f2c08e'],[.25,'#c48d70'],[.7,'#7a5560'],[1,'#4f3a4c']]);c.fillRect(x,y,w,h);
            c.fillStyle='rgba(60,35,50,.25)';for(let fx=w*.3;fx<w-3;fx+=w/6)c.fillRect(near<far?x+fx:x+w-fx-1.5,y,1.5,h);
        };
        const column=(x,base,h,w,broken)=>{
            stone(x-w/2-6,base-12,w+12,12);
            stone(x-w/2,base-h,w,h-12);
            if(broken){
                c.fillStyle='#d7a07c';c.beginPath();c.moveTo(x-w/2,base-h);
                for(let i=0;i<=5;i++)c.lineTo(x-w/2+w*i/5,base-h-(i%2?14:2)-rnd()*10);
                c.lineTo(x+w/2,base-h);c.closePath();c.fill();
            }else stone(x-w/2-8,base-h-14,w+16,14);
            // Long evening shadow on the ground.
            c.save();c.globalAlpha=.28;c.fillStyle='#2a1830';c.beginPath();
            const fall=(x<sun[0]?-1:1)*h*.9;
            c.moveTo(x-w/2,base);c.lineTo(x+w/2,base);c.lineTo(x+w/2+fall,base+18);c.lineTo(x-w/2+fall,base+18);c.closePath();c.fill();c.restore();
        };
        const base=F-26;
        const colonnade=[];
        // The colonnade stops short of the middle, so the fighters stand against open
        // sky and the far hills rather than in front of a column.
        for(let i=0;i<8;i++)colonnade.push(110+i*86);
        colonnade.forEach((x,i)=>column(x,base,[250,262,170,262,240,120,262,262,200][i%9],40,[2,5,8].includes(i%9)));
        stone(colonnade[0]-30,base-262-34,colonnade[4]-colonnade[0]+60,22);
        stone(colonnade[6]-30,base-262-34,colonnade[7]-colonnade[6]+60,22);
        // Arch on the right.
        const arch=[W*.72,base];
        c.save();c.fillStyle=gradient(c,arch[0]-120,0,arch[0]+120,0,[[0,'#e9b88a'],[.5,'#9c6c64'],[1,'#56404e']]);
        c.beginPath();c.moveTo(arch[0]-120,arch[1]);c.lineTo(arch[0]-120,arch[1]-220);c.lineTo(arch[0]+120,arch[1]-220);c.lineTo(arch[0]+120,arch[1]);
        c.lineTo(arch[0]+70,arch[1]);c.lineTo(arch[0]+70,arch[1]-120);c.arc(arch[0],arch[1]-120,70,0,Math.PI,true);c.lineTo(arch[0]-70,arch[1]);c.closePath();c.fill();
        c.strokeStyle='rgba(60,35,50,.35)';c.lineWidth=1;
        for(let y=arch[1]-200;y<arch[1];y+=26){c.beginPath();c.moveTo(arch[0]-120,y);c.lineTo(arch[0]-72,y);c.moveTo(arch[0]+72,y);c.lineTo(arch[0]+120,y);c.stroke();}
        c.fillStyle='#d9a581';c.beginPath();c.moveTo(arch[0]+20,arch[1]-220);for(let i=0;i<=6;i++)c.lineTo(arch[0]+20+i*17,arch[1]-232+(i%2?-14:0));c.lineTo(arch[0]+120,arch[1]-220);c.fill();
        c.restore();
        // Statue on a plinth, its head long gone.
        const statue=[W*.9,base];
        stone(statue[0]-40,statue[1]-70,80,70);
        c.fillStyle=gradient(c,statue[0]-30,0,statue[0]+30,0,[[0,'#f0c294'],[1,'#5b4250']]);
        c.beginPath();c.moveTo(statue[0]-18,statue[1]-70);c.lineTo(statue[0]-24,statue[1]-160);c.lineTo(statue[0]-34,statue[1]-200);
        c.lineTo(statue[0]-12,statue[1]-215);c.lineTo(statue[0]+14,statue[1]-215);c.lineTo(statue[0]+40,statue[1]-180);c.lineTo(statue[0]+28,statue[1]-176);
        c.lineTo(statue[0]+20,statue[1]-150);c.lineTo(statue[0]+20,statue[1]-70);c.closePath();c.fill();
        // Ivy climbing some of the columns.
        for(const i of [0,3,4,7]){
            const x=colonnade[i],top=base-[250,262,170,262,240,120,262,262,200][i%9]+20;
            for(let y=base-10;y>top;y-=5){
                const dx=Math.sin(y*.08+i)*12;
                c.fillStyle=rnd()<.5?'#4f6b2e':'#6d8a3a';c.beginPath();c.arc(x+dx,y,3+rnd()*3,0,Math.PI*2);c.fill();
                if(rnd()<.3){c.fillStyle='#3a5222';c.beginPath();c.arc(x+dx+(rnd()-.5)*16,y+4,3,0,Math.PI*2);c.fill();}
            }
        }
        // Braziers: stone bowls on pedestals; their fire burns in animate().
        const braziers=[[1170,base],[1530,base]];
        for(const [x,y] of braziers){
            stone(x-12,y-64,24,64);stone(x-20,y-10,40,10);
            c.fillStyle=gradient(c,x-30,0,x+30,0,[[0,'#d9a07a'],[1,'#5a3e4c']]);
            c.beginPath();c.moveTo(x-32,y-70);c.lineTo(x+32,y-70);c.lineTo(x+20,y-86+28);c.lineTo(x-20,y-86+28);c.closePath();c.fill();
            c.fillStyle='#2a1820';c.fillRect(x-30,y-74,60,5);
        }
        // Ground: worn flagstones, rubble, grass.
        c.fillStyle=gradient(c,0,F-30,0,H,[[0,'#a9775e'],[.4,'#7a5050'],[1,'#3e2834']]);c.fillRect(0,F-30,W,H-F+30);
        floorLines(c,W,H,F,'#4a2e38',.5,6,24);
        c.strokeStyle='rgba(40,20,30,.5)';c.lineWidth=1;
        for(let i=0;i<26;i++){const x=rnd()*W,y=F+rnd()*(H-F);c.beginPath();c.moveTo(x,y);c.lineTo(x+8+rnd()*20,y+(rnd()-.5)*8);c.lineTo(x+20+rnd()*20,y+(rnd()-.5)*8);c.stroke();}
        for(const [x,len] of [[W*.58,90],[W*.12,60]]){stone(x,F-22,len,20);c.fillStyle='rgba(60,35,50,.4)';c.beginPath();c.ellipse(x+len,F-12,6,10,0,0,Math.PI*2);c.fill();}
        for(let i=0;i<60;i++){
            const x=rnd()*W,y=F-26+rnd()*(H-F+20),h=6+rnd()*12;
            c.strokeStyle=rnd()<.5?'#6b7a3a':'#8a8a42';
            // Worn away where people fight.
            if(y>F-4&&y<H-14)c.strokeStyle='#0000';c.lineWidth=1.4;c.beginPath();
            for(let b=-2;b<=2;b++){c.moveTo(x+b*2,y);c.lineTo(x+b*3+(rnd()-.5)*3,y-h);}
            c.stroke();
        }
        c.fillStyle='rgba(255,210,150,.55)';c.fillRect(0,F,W,2);
        // A fallen statue head half sunk in the ground.
        {
            const [hx,hy]=[360,F+46];
            c.fillStyle=gradient(c,hx-70,0,hx+70,0,[[0,'#f0c294'],[.5,'#b8846c'],[1,'#5b4250']]);
            c.beginPath();c.ellipse(hx,hy,70,54,-.25,Math.PI*.95,Math.PI*2.05);c.fill();
            c.fillStyle='#7a5560';c.beginPath();c.ellipse(hx+20,hy-22,9,5,-.25,0,Math.PI*2);c.fill();
            c.strokeStyle='rgba(60,35,50,.6)';c.lineWidth=2;
            c.beginPath();c.moveTo(hx-28,hy-30);c.quadraticCurveTo(hx-16,hy-36,hx-4,hy-32);c.stroke();
            c.beginPath();c.moveTo(hx+30,hy-40);c.lineTo(hx+38,hy-24);c.lineTo(hx+30,hy-18);c.stroke();
            c.beginPath();c.moveTo(hx-50,hy-14);c.lineTo(hx-30,hy-4);c.lineTo(hx-38,hy+4);c.stroke();
            c.fillStyle='rgba(60,35,50,.35)';c.beginPath();c.ellipse(hx+10,hy+4,84,10,0,0,Math.PI*2);c.fill();
        }
        // Clay urns by the braziers and flowers along the old wall line.
        for(const [x,y,s] of [[1220,F-26,1],[1250,F-26,.7],[1480,F-26,.9]]){
            c.fillStyle=gradient(c,x-16*s,0,x+16*s,0,[[0,'#d48a5a'],[1,'#6a3a30']]);
            c.beginPath();c.ellipse(x,y-22*s,17*s,22*s,0,0,Math.PI*2);c.fill();
            c.fillRect(x-8*s,y-48*s,16*s,8*s);c.fillStyle='#3a2028';c.fillRect(x-9*s,y-50*s,18*s,3*s);
        }
        const flowers=[];
        for(let i=0;i<40;i++){
            const x=rnd()*W,y=F-26+rnd()*14;
            c.fillStyle='#4f6b2e';c.beginPath();c.ellipse(x,y,10+rnd()*8,6,0,0,Math.PI*2);c.fill();
            for(let f=0;f<4;f++){c.fillStyle=['#ff8ab0','#ffd24f','#ffffff','#c88aff'][(i+f)%4];c.fillRect(x+(rnd()-.5)*18,y-3-rnd()*6,3,3);}
            if(i%8===0)flowers.push([x,y]);
        }
        const banners=[[colonnade[0]+48,base-274],[colonnade[2]+48,base-274],[colonnade[6]+48,base-274]];
        return {sun,braziers,banners,W,F,fall,flowers};
    },
    animate(c,v,front,data){
        const t=v.state.tick;
        if(!front){
            const [sx,sy]=v.at(...data.sun);
            c.save();c.globalCompositeOperation='lighter';
            for(let i=0;i<7;i++){
                const angle=-.2+i*.32+Math.sin(t*.006+i)*.03,len=v.W*.9,spread=.05+hash(i)*.05;
                c.globalAlpha=.05+.03*Math.sin(t*.02+i*1.3);
                const g=c.createLinearGradient(sx,sy,sx+Math.cos(angle)*len,sy+Math.sin(angle)*len);
                g.addColorStop(0,'rgba(255,220,150,1)');g.addColorStop(1,'rgba(255,220,150,0)');c.fillStyle=g;
                c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+Math.cos(angle-spread)*len,sy+Math.sin(angle-spread)*len);
                c.lineTo(sx+Math.cos(angle+spread)*len,sy+Math.sin(angle+spread)*len);c.closePath();c.fill();
            }
            c.restore();
            // Lit clouds drift slowly across the sky.
            for(let i=0;i<5;i++){
                const x=((hash(i*5+1)*data.W+t*(.04+.02*(i%3)))%(data.W+600))-300,y=60+hash(i*2)*150;
                const [cx,cy]=v.at(x,y),k=v.k;
                c.fillStyle='rgba(255,170,140,.22)';c.beginPath();c.ellipse(cx,cy,(110+hash(i)*80)*k,(9+hash(i*3)*6)*k,0,0,Math.PI*2);c.fill();
                c.fillStyle='rgba(255,220,170,.18)';c.beginPath();c.ellipse(cx+10*k,cy+4*k,(80+hash(i)*50)*k,4*k,0,0,Math.PI*2);c.fill();
            }
            // Banners hang between the columns and flutter in the wind.
            for(const [bx,by] of data.banners){
                const k=v.k,len=120,w=34,pts=[];
                for(let s=0;s<=10;s++){const d=s/10,wave=Math.sin(t*.07-d*4+bx)*7*d+Math.sin(t*.023)*4*d;pts.push([d,wave]);}
                c.fillStyle='#8c1f2c';c.beginPath();
                pts.forEach(([d,wave],s)=>{const [x,y]=v.at(bx-w/2+wave,by+d*len);s?c.lineTo(x,y):c.moveTo(x,y);});
                for(let s=pts.length-1;s>=0;s--){const [d,wave]=pts[s];const [x,y]=v.at(bx+w/2+wave,by+d*len+(s===pts.length-1?-10:0));c.lineTo(x,y);}
                c.closePath();c.fill();
                c.fillStyle='rgba(255,190,140,.3)';const [hx,hy]=v.at(bx-w/2+pts[3][1],by);c.fillRect(hx,hy,4*k,len*k*.9);
                const [ex,ey]=v.at(bx+pts[4][1],by+len*.38);
                c.fillStyle='#e8b64a';c.beginPath();c.arc(ex,ey,8*k,0,Math.PI*2);c.fill();
                c.fillStyle='#8c1f2c';c.beginPath();c.arc(ex,ey,4*k,0,Math.PI*2);c.fill();
                const [rx,ry]=v.at(bx-w/2-4,by-4),[rx2]=v.at(bx+w/2+4,by);c.fillStyle='#3a2430';c.fillRect(rx,ry,rx2-rx,4*k);
            }
            // Brazier fire.
            data.braziers.forEach(([bx,by],i)=>{
                const [x,y]=v.at(bx,by-74),k=v.k;
                glow(c,x,y-10*k,110*k,'rgba(255,150,60,.55)',.5+.15*Math.sin(t*.3+i));
                for(let f=0;f<7;f++){
                    const flick=hash(Math.floor(t/3)+f*13+i*50),h=(22+flick*26)*k,fx=x+(f-3)*6*k;
                    c.fillStyle=f%3===0?'#fff0b0':f%2?'#ffb02a':'#ff5a1a';
                    c.beginPath();c.moveTo(fx-6*k,y);c.quadraticCurveTo(fx+(flick-.5)*10*k,y-h*.6,fx+(flick-.5)*6*k,y-h);c.quadraticCurveTo(fx+4*k,y-h*.5,fx+6*k,y);c.closePath();c.fill();
                }
                for(let s=0;s<4;s++){
                    const life=((t*.8+s*17+i*9)%60)/60,[sx,sy]=v.at(bx+Math.sin(life*7+s)*12,by-90-life*110);
                    c.globalAlpha=1-life;c.fillStyle='#ffcf6a';c.fillRect(sx,sy,2,2);c.globalAlpha=1;
                }
            });
            // The waterfall runs and mists at its foot.
            {
                const [fx,top,fw,bottom]=data.fall,k=v.k;
                for(let s=0;s<9;s++){
                    const p=((t*2.2+s*37)%(bottom-top))/(bottom-top),[x,y]=v.at(fx+3+s*3,top+p*(bottom-top));
                    c.fillStyle='rgba(255,255,255,.75)';c.fillRect(x,y,2*k,10*k);
                }
                for(let m=0;m<5;m++){
                    const life=((t*.5+m*20)%100)/100,[x,y]=v.at(fx+15+Math.sin(m*2+life*3)*30*life,bottom-life*26);
                    c.fillStyle=`rgba(235,240,255,${(.3*(1-life)).toFixed(3)})`;c.beginPath();c.arc(x,y,(8+life*22)*k,0,Math.PI*2);c.fill();
                }
            }
            // Sky lanterns drift up into the sunset.
            for(let i=0;i<9;i++){
                const period=2200+hash(i)*900,p=((t+hash(i*5)*period)%period)/period;
                const [x,y]=v.at(hash(i*7)*data.W+Math.sin(t*.01+i)*24+p*60,data.F-60-p*(data.F-20)),k=v.k*(.6+hash(i*3)*.5);
                c.globalAlpha=Math.min(1,(1-p)*3,p*10);
                glow(c,x,y,22*k,'rgba(255,170,70,.9)',.6);
                c.fillStyle='#ffcf7a';c.fillRect(x-4*k,y-6*k,8*k,11*k);c.fillStyle='#ff8a3a';c.fillRect(x-4*k,y+3*k,8*k,2*k);
                c.globalAlpha=1;
            }
            // Butterflies over the flowers.
            data.flowers.forEach(([fx,fy],i)=>{
                const [x,y]=v.at(fx+Math.sin(t*.02+i*3)*40,fy-30+Math.sin(t*.05+i)*14),k=v.k,wing=Math.abs(Math.sin(t*.4+i))*5*k+1;
                c.fillStyle=['#ffd24f','#ff8ab0','#8ad8ff'][i%3];
                c.fillRect(x-wing,y-2*k,wing,4*k);c.fillRect(x+1,y-2*k,wing,4*k);c.fillStyle='#2a1820';c.fillRect(x,y-2*k,1.5,5*k);
            });
            // A few birds crossing the sky.
            c.strokeStyle='rgba(40,20,40,.8)';c.lineWidth=1.5;
            for(let i=0;i<5;i++){
                const period=1500+hash(i)*900,p=((t+hash(i*3)*period)%period)/period;
                const x=-40+p*(v.W+80),y=v.floor*(.18+hash(i*7)*.25)+Math.sin(p*20+i)*6,flap=Math.sin(t*.3+i*2)*3;
                c.beginPath();c.moveTo(x-6,y-flap);c.quadraticCurveTo(x-2,y-2,x,y);c.quadraticCurveTo(x+2,y-2,x+6,y-flap);c.stroke();
            }
        }
    },
};

// ---------------------------------------------------------- Cherry blossom
// The title screen's scene: a spring evening in a temple garden. A snow-capped
// mountain under a pink dusk sky, a pagoda on the far hill, a red torii gate
// over a stone path, a pond with an arched red bridge, stone lanterns, and big
// cherry trees in full bloom framing both sides. Petals fall in front (menu.mjs
// draws them; animate() adds them on a stage too).
const cherry={
    paint(c,W,H,F){
        const rnd=random(88);
        // Dusk sky: violet above, rose and peach at the horizon.
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#2a2150'],[.35,'#6b3f7a'],[.62,'#d27a98'],[.82,'#f5b69a'],[1,'#ffd9b0']]);
        c.fillRect(0,0,W,H);
        for(let i=0;i<120;i++){c.globalAlpha=.25+rnd()*.6;c.fillStyle='#fff3fb';c.fillRect(rnd()*W,rnd()*F*.4,2,2);}
        c.globalAlpha=1;
        // A low sun behind the mountain, and soft bands of cloud.
        glow(c,W*.56,F-200,260,'rgba(255,220,170,.9)',.8);
        c.fillStyle='#fff1d6';c.beginPath();c.arc(W*.56,F-200,46,0,Math.PI*2);c.fill();
        for(const [y,x,w,a] of [[110,200,520,.35],[150,W-760,600,.3],[210,W*.3,700,.22],[60,W*.6,420,.25]]){
            c.fillStyle=`rgba(255,214,226,${a})`;c.beginPath();c.ellipse(x+w/2,y,w/2,14,0,0,Math.PI*2);c.fill();
            c.fillStyle=`rgba(255,240,230,${a*.8})`;c.beginPath();c.ellipse(x+w/2-40,y-6,w/3,7,0,0,Math.PI*2);c.fill();
        }
        // The mountain, with a snow cap and a lit western face.
        const peak=[W*.3,F-330],mx=peak[0];
        c.fillStyle=gradient(c,0,peak[1],0,F-60,[[0,'#6c5a9a'],[1,'#8e6fa6']]);
        c.beginPath();c.moveTo(mx-620,F-60);c.lineTo(peak[0]-70,peak[1]+16);c.lineTo(peak[0]+70,peak[1]+16);c.lineTo(mx+620,F-60);c.closePath();c.fill();
        c.fillStyle='#f4eefc';c.beginPath();c.moveTo(peak[0]-70,peak[1]+16);c.lineTo(peak[0]+70,peak[1]+16);c.lineTo(peak[0]+128,peak[1]+92);
        for(let i=0;i<=8;i++)c.lineTo(peak[0]+128-i*32,peak[1]+92+(i%2?22:4));c.closePath();c.fill();
        c.fillStyle='rgba(255,190,200,.25)';c.beginPath();c.moveTo(peak[0]-70,peak[1]+16);c.lineTo(peak[0],peak[1]+16);c.lineTo(peak[0]-40,F-60);c.lineTo(mx-620,F-60);c.closePath();c.fill();
        // Far hills in layers of haze.
        const hills=(base,amp,color,seed)=>{c.fillStyle=color;c.beginPath();c.moveTo(0,F);
            for(let x=0;x<=W;x+=24)c.lineTo(x,base-amp*(.5+.5*Math.sin(x/170+seed))*(.6+.4*Math.sin(x/53+seed*3)));c.lineTo(W,F);c.closePath();c.fill();};
        hills(F-90,60,'#9a6f9e',1);hills(F-50,46,'#7d5a8a',4);
        // Pagoda on the far right hill.
        const px=W*.68,pb=F-112;
        c.fillStyle='#4a2f55';c.fillRect(px-3,pb-188,6,30);
        for(let t=0;t<5;t++){
            const y=pb-t*34,w=86-t*13;
            c.fillStyle='#4a2f55';c.fillRect(px-w*.36,y-24,w*.72,24);
            c.fillStyle='#3a2445';c.beginPath();c.moveTo(px-w*.6,y-22);c.quadraticCurveTo(px-w*.5,y-36,px,y-38);c.quadraticCurveTo(px+w*.5,y-36,px+w*.6,y-22);c.closePath();c.fill();
            c.fillStyle='rgba(255,190,120,.7)';c.fillRect(px-6,y-16,4,6);c.fillRect(px+3,y-16,4,6);
        }
        // Pond with the sky in it, and a red arched bridge.
        const pond=[W*.5-360,F-34,720,40];
        c.fillStyle=gradient(c,0,pond[1],0,pond[1]+pond[3],[[0,'#f2b0a8'],[.5,'#b77aa0'],[1,'#5b3f6e']]);
        c.beginPath();c.ellipse(W*.5,pond[1]+18,pond[2]/2,26,0,0,Math.PI*2);c.fill();
        c.fillStyle='rgba(255,240,220,.6)';c.fillRect(W*.5-30,pond[1]+8,60,3);c.fillRect(W*.5-18,pond[1]+16,36,2);
        const bx=W*.5+150,by=F-20;
        c.strokeStyle='#c8322e';c.lineWidth=9;c.beginPath();c.moveTo(bx-110,by);c.quadraticCurveTo(bx,by-70,bx+110,by);c.stroke();
        c.lineWidth=4;c.beginPath();c.moveTo(bx-104,by-22);c.quadraticCurveTo(bx,by-92,bx+104,by-22);c.stroke();
        for(let i=-4;i<=4;i++){const x=bx+i*24,t=(x-bx)/110,y0=by-70*(1-t*t)*.5-2;c.lineWidth=3;c.beginPath();c.moveTo(x,y0-18);c.lineTo(x,y0+4);c.stroke();}
        // Ground: a grassy bank under pink drifts of fallen petals, a stone path.
        c.fillStyle=gradient(c,0,F-14,0,H,[[0,'#5e7a4e'],[.3,'#3f5a3c'],[1,'#22301f']]);
        c.beginPath();c.moveTo(0,F-10);for(let x=0;x<=W;x+=40)c.lineTo(x,F-10-Math.sin(x/90)*4);c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.fill();
        c.fillStyle=gradient(c,0,F,0,H,[[0,'#c9b6a8'],[1,'#7b6a66']]);
        c.beginPath();c.moveTo(W*.5-80,F);c.lineTo(W*.5+80,F);c.lineTo(W*.5+330,H);c.lineTo(W*.5-330,H);c.closePath();c.fill();
        for(let r=0;r<7;r++){const y=F+(H-F)*Math.pow((r+1)/8,1.3),half=80+250*(y-F)/(H-F);
            c.strokeStyle='rgba(70,50,60,.45)';c.lineWidth=2;c.beginPath();c.moveTo(W*.5-half,y);c.lineTo(W*.5+half,y);c.stroke();
            for(let s=-3;s<=3;s++){c.beginPath();c.moveTo(W*.5+s*half/3.5+(r%2)*half/7,y);c.lineTo(W*.5+s*half/3.5+(r%2)*half/7,y-(H-F)/9);c.stroke();}}
        for(let i=0;i<700;i++){const x=rnd()*W,y=F-6+Math.pow(rnd(),1.4)*(H-F+6);
            c.fillStyle=['#ffd0de','#f7a8c4','#ffe6ee','#e88aae'][i%4];c.globalAlpha=.55+rnd()*.45;c.fillRect(x,y,3+rnd()*3,2+rnd()*2);}
        c.globalAlpha=1;
        // Red torii gate over the path.
        const gx=W*.5,gb=F-6,gh=250,gw=300;
        c.fillStyle='#b92a26';
        c.fillRect(gx-gw*.36,gb-gh,22,gh);c.fillRect(gx+gw*.36-22,gb-gh,22,gh);
        c.fillRect(gx-gw*.46,gb-gh+40,gw*.92,16);
        c.fillStyle='#2a1a1e';c.fillRect(gx-gw*.36-4,gb-20,30,20);c.fillRect(gx+gw*.36-26,gb-20,30,20);
        c.beginPath();c.moveTo(gx-gw*.6,gb-gh-6);c.quadraticCurveTo(gx,gb-gh+14,gx+gw*.6,gb-gh-6);c.lineTo(gx+gw*.56,gb-gh+12);c.quadraticCurveTo(gx,gb-gh+28,gx-gw*.56,gb-gh+12);c.closePath();c.fill();
        c.fillStyle='#d4382f';c.beginPath();c.moveTo(gx-gw*.52,gb-gh+12);c.quadraticCurveTo(gx,gb-gh+28,gx+gw*.52,gb-gh+12);c.lineTo(gx+gw*.5,gb-gh+26);c.quadraticCurveTo(gx,gb-gh+40,gx-gw*.5,gb-gh+26);c.closePath();c.fill();
        c.fillStyle='#2a1a1e';c.fillRect(gx-16,gb-gh+22,32,36);c.fillStyle='#e8c060';c.fillRect(gx-11,gb-gh+28,22,24);
        c.fillStyle='rgba(255,255,255,.12)';c.fillRect(gx-gw*.36+3,gb-gh,5,gh);c.fillRect(gx+gw*.36-19,gb-gh,5,gh);
        // Stone lanterns either side of the path.
        const lanterns=[[W*.5-240,F+40],[W*.5+240,F+40]];
        for(const [x,b] of lanterns){
            c.fillStyle='#8d8590';c.fillRect(x-26,b-12,52,12);c.fillRect(x-9,b-62,18,50);c.fillRect(x-22,b-74,44,12);
            c.fillStyle='#6f6873';c.fillRect(x-17,b-108,34,34);
            c.fillStyle='#ffcf7a';c.fillRect(x-9,b-100,18,18);
            c.fillStyle='#7c747f';c.beginPath();c.moveTo(x-36,b-108);c.quadraticCurveTo(x,b-136,x+36,b-108);c.closePath();c.fill();
            c.fillStyle='#8d8590';c.beginPath();c.arc(x,b-136,7,0,Math.PI*2);c.fill();
        }
        // The cherry trees: dark trunks and branches, then layered blossom.
        const trees=[[70,1,1.02],[W-80,-1,1.06],[330,1,.6],[W-330,-1,.58]];
        const blossom=(x,y,r,seed)=>{
            const g=random(seed);
            for(let i=0;i<Math.round(r*1.3);i++){
                const a=g()*Math.PI*2,d=Math.sqrt(g())*r,bx=x+Math.cos(a)*d*1.25,by=y+Math.sin(a)*d*.8,s=8+g()*16;
                const shade=by>y+r*.25?0:by<y-r*.3?2:1;
                c.fillStyle=['#d0688f','#ef9cbc','#ffd2e2'][shade];c.globalAlpha=.85;
                c.beginPath();c.arc(bx,by,s,0,Math.PI*2);c.fill();
            }
            c.globalAlpha=1;
            for(let i=0;i<Math.round(r*.4);i++){c.fillStyle='#fff3f7';c.fillRect(x+(g()-.5)*r*2.2,y-r*.6+g()*r*.6,3,3);}
        };
        for(const [i,[tx,dir,s]] of trees.entries()){
            const base=i<2?H-10:F+10,top=base-430*s;
            c.strokeStyle='#3a2228';c.lineCap='round';
            c.lineWidth=34*s;c.beginPath();c.moveTo(tx,base);c.quadraticCurveTo(tx+dir*30*s,base-200*s,tx+dir*10*s,top+80*s);c.stroke();
            const limbs=[[top+120*s,180,-60],[top+170*s,-120,-80],[top+90*s,260,-150],[top+60*s,70,-170],[top+210*s,300,-40]];
            for(const [ly,lx,lh] of limbs){
                c.lineWidth=12*s;c.beginPath();c.moveTo(tx+dir*12*s,ly);c.quadraticCurveTo(tx+dir*lx*.5*s,ly+lh*.2*s,tx+dir*lx*s,ly+lh*s);c.stroke();
            }
            for(const [k,[ly,lx,lh]] of limbs.entries())blossom(tx+dir*lx*s,ly+lh*s,95*s,i*40+k);
            blossom(tx+dir*20*s,top+40*s,140*s,i*40+9);
            c.lineCap='butt';
        }
        return {lanterns,F};
    },
    animate(c,v,front,data){
        const t=v.state.tick,k=v.k;
        if(!front){
            for(const [i,[x,b]] of data.lanterns.entries()){const [sx,sy]=v.at(x,b-91);glow(c,sx,sy,60*k,'rgba(255,190,110,.8)',.5+.2*Math.sin(t*.07+i*2));}
            return;
        }
        drawPetals(c,v.W??c.canvas.width,v.H??c.canvas.height,t*16.7,k*3);
    },
};
// Falling cherry petals: little two-tone ovals that drift, sway and spin.
export function drawPetals(c,W,H,now,scale=1,count=70){
    for(let i=0;i<count;i++){
        const speed=.018+hash(i)*.03,drift=.012+hash(i+50)*.02;
        const y=((now*speed+hash(i+9)*(H+40))%(H+40))-20;
        const x=((hash(i+3)*W+now*drift+Math.sin(now/900+i)*24)%(W+40))-20;
        const spin=now/(260+hash(i+7)*400)+i,w=(3+hash(i+11)*3)*scale,h=w*.55*Math.abs(Math.cos(spin));
        c.save();c.translate(x,y);c.rotate(spin*.7);
        c.fillStyle=i%3?'#ffc4d8':'#ff9ec0';c.globalAlpha=.85;
        c.beginPath();c.ellipse(0,0,w,Math.max(.6,h),0,0,Math.PI*2);c.fill();
        c.fillStyle='#fff0f6';c.globalAlpha=.7;c.beginPath();c.ellipse(-w*.3,0,w*.4,Math.max(.4,h*.5),0,0,Math.PI*2);c.fill();
        c.restore();
    }
    c.globalAlpha=1;
}

// ------------------------------------------------------------ Frozen Lake
// A moonlit frozen lake in the mountains, all blues and whites: a big pale
// moon, a faint aurora, snow-capped peaks, a far shore of snowy pines with a
// little shrine, and the lake itself as the floor — clear ice with cracks,
// snow drifts and the moon's reflection. Snow falls in front and behind,
// the aurora ripples, and the ice glints.
// Camera travel in backdrop coordinates. The centre of the play area is
// also the centre of the image, including the camera bleed on either end.
export function lakeDepth(view,width){
    const pan=(view.W/2-view.at(width/2,0)[0])/view.k;
    return {sky:Math.round(pan*.88),peaks:Math.round(pan*.58),bank:Math.round(-pan*.38)};
}

function lakeLayers(data,sky,peaks){
    const {W,F,overlay}=data,ctx=overlay.getContext('2d');
    if(data.skyX===sky&&data.peakX===peaks)return;
    data.skyX=sky;data.peakX=peaks;
    ctx.drawImage(data.sky,sky,0);
    // Extend the outermost strip of sky into the camera bleed.
    if(sky)ctx.drawImage(data.sky,sky>0?0:W-1,0,1,F,sky>0?0:W+sky,0,Math.abs(sky),F);
    ctx.drawImage(data.peaks,peaks,0);
    ctx.drawImage(data.shore,0,0);
    ctx.fillStyle='rgba(255,255,255,.35)';
    for(let i=0;i<14;i++){
        const w=(40-i*2)*(1+(i%3)*.2);
        ctx.fillRect(data.moon[0]+sky-w/2,F-6+i*7,w,3);
    }
}

const frozen={
    *paint(c,W,H,F){
        const rnd=random(31);
        const takeLayer=function*(){
            const layer=yield* pixelateSteps(c.canvas);
            c.clearRect(0,0,W,H);
            return layer;
        };
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#06122e'],[.45,'#123a6e'],[.8,'#3f74ad'],[1,'#a9c9ea']]);
        c.fillRect(0,0,W,H);
        for(let i=0;i<240;i++){const s=rnd()<.12?2:1;c.globalAlpha=.35+rnd()*.65;c.fillStyle='#ffffff';c.fillRect(rnd()*W,rnd()*F*.55,s,s);}
        c.globalAlpha=1;
        const moon=[W*.66,118];
        glow(c,moon[0],moon[1],230,'rgba(200,225,255,.55)',.9);
        c.fillStyle='#f4f8ff';c.beginPath();c.arc(moon[0],moon[1],54,0,Math.PI*2);c.fill();
        c.fillStyle='rgba(170,195,230,.45)';
        for(const [dx,dy,r] of [[-16,-10,11],[14,8,8],[-4,20,6],[20,-18,5]]){c.beginPath();c.arc(moon[0]+dx,moon[1]+dy,r,0,Math.PI*2);c.fill();}
        const sky=yield* takeLayer();
        // Split the ridges into broken faces. Use a separate seed so painting
        // more snow never moves the trees, the pier or the animated lights.
        function shape(color,pts){
            c.fillStyle=color;c.beginPath();
            for(const [x,y] of pts)c.lineTo(Math.round(x),Math.round(y));
            c.closePath();c.fill();
        }
        const range=(base,peaks,color,snow,seed)=>{
            const g=random(seed),span=W/peaks;
            for(let i=0;i<=peaks;i++){
                const x=i*span+(g()-.5)*70,y=base-85-g()*125;
                const ridge=[];
                for(let j=-32;j<=32;j++){
                    const u=j/32;
                    ridge.push([x+span*.94*u,y+Math.abs(u)*(148+g()*20)+Math.sin(j*.7)*5+g()*6]);
                }
                shape(color,[[ridge[0][0],F],...ridge,[ridge.at(-1)[0],F]]);
                for(let j=0;j<64;j++){
                    const [a,b]=ridge[j],side=j<32?-1:1;
                    const depth=14+g()*62,dx=side*depth*(.2+g()*.65);
                    shape(side===1?'#a9c4eb42':'#0d214436',[ridge[j],ridge[j+1],[a+dx,b+depth]]);
                    if(Math.abs(j-32)>7+g()*10)continue;
                    const d=3+g()*29;
                    shape(side===1?snow:'#87a8d2',[ridge[j],ridge[j+1],[a+d*.38*side,b+d],[a+2,b+6]]);
                }
            }
        };
        range(F-120,9,'#3d628f','#dde9f7',4);
        range(F-60,7,'#24466f','#c9daef',9);
        // Blue air between the mountains and the tree line.
        c.fillStyle=gradient(c,0,F-225,0,F-74,[[0,'#94c8ff00'],[1,'#95c5ee75']]);
        c.fillRect(0,F-225,W,225);
        const peaks=yield* takeLayer();
        // Far shore: snowy pines and a timber lodge.
        const branch=random(83);
        const pine=(x,base,h,dark,snow)=>{
            c.fillStyle=dark;c.fillRect(x-2,base-h,4,h);
            for(let t=11;t>=0;t--)for(const side of [-1,1]){
                const y=base-h+t*h*.067,w=side*h*(.025+t*.019)*(.74+branch()*.48);
                const tip=y+h*(.08+branch()*.08);
                shape(dark,[[x,y-4],[x+w*.62,tip-7],[x+w,tip],[x+w*.47,tip-1],[x+w*.6,tip+3],[x,tip]]);
                shape(side>0?'#7798c5':'#45668e',[[x,y],[x+w,tip],[x+w*.55,tip-3],[x+w*.33,tip-2]]);
                shape(side>0?snow:'#9fbbe0',[[x,y-3],[x+w*.54,tip-9],[x+w,tip-2],[x+w*.52,tip-5],[x+w*.34,tip-4]]);
            }
        };
        const shore=F-38;
        for(let x=0;x<W;x+=4){
            const top=shore-88-24*Math.sin(x/85)-branch()*38;
            shape('#254467',[[x-9,shore],[x,top],[x+13,shore]]);
        }
        c.fillStyle='#e8f1fb';c.beginPath();c.moveTo(0,shore+8);for(let x=0;x<=W;x+=30)c.lineTo(x,shore-Math.sin(x/70)*5-4);c.lineTo(W,F);c.lineTo(0,F);c.closePath();c.fill();
        for(let i=0;i<70;i++){const x=i*W/70+(rnd()-.5)*20,h=60+rnd()*70;if(x>W*.36&&x<W*.46)continue;pine(x,shore+4,h,i%3?'#14304f':'#1b3b5e','#eaf2fc');}
        const hut=[W*.41,shore];
        paintLodge(c,...hut);
        // The lake: clear blue ice from the far shore to the front edge.
        c.fillStyle=gradient(c,0,F-14,0,H,[[0,'#bcd6f0'],[.25,'#8fb6de'],[.7,'#5f8fc4'],[1,'#3a6aa3']]);
        c.fillRect(0,F-14,W,H-F+14);
        // Broken shoreline reflections, with the fire carried into the ice.
        for(let i=0;i<1500;i++){
            const x=branch()*W,depth=branch()**2;
            const fire=Math.abs(x-hut[0])<120*(1-depth*.7);
            c.fillStyle=fire?'#ff985e42':i%3?'#22497524':'#ecf8ff59';
            c.fillRect(x,F-14+depth*88,2+branch()*(fire?38:22),1);
        }
        // The moon's reflection travels with the sky in lakeLayers.
        c.fillStyle='rgba(20,48,79,.18)';c.fillRect(0,F-14,W,10);
        // Cracks in the ice.
        c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1.5;
        for(let i=0;i<16;i++){let x=rnd()*W,y=F+rnd()*(H-F);c.beginPath();c.moveTo(x,y);
            for(let s=0;s<5;s++){x+=(rnd()-.5)*90;y+=(rnd()-.3)*24;c.lineTo(x,Math.min(H,Math.max(F,y)));}c.stroke();}
        c.strokeStyle='rgba(30,70,120,.35)';c.lineWidth=1;
        for(let i=0;i<10;i++){const x=rnd()*W,y=F+rnd()*(H-F);c.beginPath();c.moveTo(x,y);c.lineTo(x+40+rnd()*60,y+(rnd()-.5)*16);c.stroke();}
        // Snow drifts along the front edges and at both ends.
        c.fillStyle='#f2f7fd';
        for(const [x,w,h] of [[0,300,46],[W-320,320,52],[W*.3,180,16],[W*.62,140,14]]){c.beginPath();c.ellipse(x+w/2,H-4,w/2,h,0,Math.PI,0);c.fill();}
        c.fillStyle='rgba(180,205,235,.6)';
        for(const [x,w] of [[0,300],[W-320,320]]){c.beginPath();c.ellipse(x+w/2,H-2,w/2.2,10,0,Math.PI,0);c.fill();}
        // Frozen reeds poking through the snow at both ends.
        c.strokeStyle='#9bb7d6';c.lineWidth=2;
        for(let i=0;i<26;i++){const x=i<13?20+i*18:W-260+(i-13)*18,h=26+rnd()*30;c.beginPath();c.moveTo(x,H-30);c.quadraticCurveTo(x+6,H-30-h*.6,x+(rnd()-.5)*14,H-30-h);c.stroke();}
        // A frozen wooden pier on the left, with a stone lantern at its end.
        const pier=[150,F+20];
        c.fillStyle='#4a5f7e';c.fillRect(pier[0]-120,pier[1]-6,240,12);
        for(let i=0;i<5;i++)c.fillRect(pier[0]-110+i*55,pier[1]+6,8,26);
        c.fillStyle='#eef4fb';c.fillRect(pier[0]-120,pier[1]-10,240,5);
        const lantern=[pier[0]+90,pier[1]-6];
        c.fillStyle='#8a9ab3';c.fillRect(lantern[0]-14,lantern[1]-8,28,8);c.fillRect(lantern[0]-6,lantern[1]-44,12,36);
        c.fillStyle='#6f7f99';c.fillRect(lantern[0]-12,lantern[1]-70,24,24);
        c.fillStyle='#ffe1a8';c.fillRect(lantern[0]-6,lantern[1]-64,12,12);
        c.fillStyle='#eef4fb';c.beginPath();c.moveTo(lantern[0]-26,lantern[1]-70);c.quadraticCurveTo(lantern[0],lantern[1]-92,lantern[0]+26,lantern[1]-70);c.closePath();c.fill();
        const data={W,F,moon,hut,lantern,sky,peaks,shore:yield* takeLayer(),overlay:c.canvas};
        lakeLayers(data,0,0);
        return data;
    },
    behind(c,v,front,data){
        const {sky,peaks}=lakeDepth(v,data.W);
        lakeLayers(data,sky,peaks);
        v.overlay(c);
        return false;
    },
    animate(c,v,front,data){
        const t=v.state.tick,k=v.k;
        if(!front){
            // Aurora: pale blue-white ribbons rippling across the upper sky.
            c.save();c.globalCompositeOperation='lighter';
            for(let band=0;band<3;band++){
                c.beginPath();
                for(let s=0;s<=40;s++){const x=s/40*data.W,y=70+band*34+Math.sin(s*.45+t*.012+band)*22+Math.sin(s*.17-t*.007)*14;
                    const [px,py]=v.at(x,y);s?c.lineTo(px,py):c.moveTo(px,py);}
                for(let s=40;s>=0;s--){const x=s/40*data.W,y=70+band*34+Math.sin(s*.45+t*.012+band)*22+Math.sin(s*.17-t*.007)*14+46;
                    const [px,py]=v.at(x,y);c.lineTo(px,py);}
                c.closePath();c.globalAlpha=.06+.03*Math.sin(t*.02+band);c.fillStyle=band===1?'#bfe6ff':'#8fd0ff';c.fill();
            }
            c.restore();
            // A shooting star now and then.
            const cycle=t%720;
            if(cycle<36){const p=cycle/36,[x,y]=v.at(300+p*500,40+p*90);c.strokeStyle='rgba(255,255,255,'+(1-p).toFixed(2)+')';c.lineWidth=2*k;
                c.beginPath();c.moveTo(x,y);c.lineTo(x-60*k,y-12*k);c.stroke();}
            lakePanic(c,v,data);
            const [lx,ly]=v.at(data.lantern[0],data.lantern[1]-58);glow(c,lx,ly,55*k,'rgba(255,220,160,.7)',.5+.12*Math.sin(t*.09));
            // Glints across the ice.
            for(let i=0;i<14;i++){
                const life=(t*.9+i*37)%110;if(life>18)continue;
                const [gx,gy]=v.at(hash(i*7+Math.floor(t/110))*data.W,data.F+hash(i*3+Math.floor(t/110))*80),a=1-Math.abs(life-9)/9,r=(3+a*5)*k;
                c.fillStyle='rgba(255,255,255,'+a.toFixed(2)+')';c.fillRect(gx-r,gy-.6*k,r*2,1.2*k);c.fillRect(gx-.6*k,gy-r,1.2*k,r*2);
            }
            // Distant snow, small and slow.
            drawSnow(c,v.W,v.H??c.canvas.height,t,1*k,70,.35,3);
            return;
        }
        // Wind drives loose snow along the ice, across the boot line.
        for(let i=0;i<12;i++){
            const phase=(t/240+hash(81+i))%1;
            const [x,y]=v.at(hash(22+i)*data.W+phase*235-117,data.F+19+hash(i*7)*30);
            const w=(70+hash(i)*95)*k;
            c.save();c.translate(x,y);c.scale(1,.084);
            glow(c,0,0,w,'rgba(204,231,255,.24)',Math.sin(phase*Math.PI));c.restore();
        }
        // Low snowbanks and reed heads pass the camera faster than the ice.
        const {bank}=lakeDepth(v,data.W);
        for(let i=0;i<10;i++){
            const [x]=v.at(i*243-166+bank+hash(i+71)*86,0);
            if(x< -170||x>v.W+170)continue;
            const base=v.H-6,h=16+hash(i+13)*19;
            c.fillStyle='#152b4a';c.beginPath();c.ellipse(x,base+8,110*k,h,0,Math.PI,Math.PI*2);c.fill();
            c.fillStyle='#6384ae';c.beginPath();c.ellipse(x-9,base+2,80*k,h*.86,0,Math.PI,Math.PI*2);c.fill();
            for(let j=0;j<3+hash(i+44)*7;j++){
                const n=i*17+j,dx=hash(n)*48-24;
                const top=base-h-12-hash(n+14)*26;
                c.strokeStyle='#172b44';c.lineWidth=3;c.beginPath();c.moveTo(x+dx,base);
                c.quadraticCurveTo(x+dx,top+10,x+dx*1.5+6,top);c.stroke();
                if(j%3===0){c.fillStyle='#233751';c.fillRect(x+dx*1.5+3,top-8,6,12);}
            }
        }
        // Near snow drifts across in front of the fighters.
        drawSnow(c,v.W,v.H??c.canvas.height,t,2.2*k,46,.8,11);
    },
};
// Snowflakes in screen space: they fall, sway and wrap around.
function drawSnow(c,W,H,t,size,count,alpha,seed){
    c.fillStyle='#ffffff';
    for(let i=0;i<count;i++){
        const speed=.4+hash(i+seed)*.7,y=((t*speed+hash(i*3+seed)*(H+20))%(H+20))-10;
        const x=((hash(i*5+seed)*W+Math.sin(t*.02+i)*18+t*.15)%(W+20))-10;
        c.globalAlpha=alpha*(.6+.4*hash(i*9+seed));c.fillRect(x,y,size,size);
    }
    c.globalAlpha=1;
}

// --------------------------------------------------------- Tidal Utopia
// A white-and-blue city on the sea in bright daylight: marble towers with
// blue domes and gold spires on the islands, floating isles pouring
// waterfalls, and a marble plaza to fight on behind a balustrade. Out on the
// water dolphins, mantas, flying fish and a far-off whale leap in and out
// with splashes, fountains play at both ends of the plaza, and gulls wheel.
const utopia={
    paint(c,W,H,F){
        const rnd=random(57);
        c.fillStyle=gradient(c,0,0,0,F,[[0,'#2f7fd6'],[.5,'#7fbef0'],[.8,'#d4ecff'],[1,'#ffffff']]);
        c.fillRect(0,0,W,H);
        glow(c,W*.2,90,240,'rgba(255,255,240,.8)',.9);
        c.fillStyle='#fffdf0';c.beginPath();c.arc(W*.2,90,40,0,Math.PI*2);c.fill();
        for(const [x,y,w] of [[260,150,260],[820,90,320],[1320,160,280],[1600,70,220],[60,60,180]]){
            c.fillStyle='rgba(255,255,255,.9)';
            for(let b=0;b<5;b++){c.beginPath();c.ellipse(x+b*w/5,y-(b%2)*12,w/4,24-(b%2)*6,0,0,Math.PI*2);c.fill();}
            c.fillStyle='rgba(200,225,250,.7)';c.fillRect(x-w/8,y+10,w*1.1,8);
        }
        // The sea, from the horizon to the plaza's balustrade.
        const horizon=F-212,sea=F-40;
        c.fillStyle=gradient(c,0,horizon,0,sea,[[0,'#9fd6f2'],[.3,'#3aa0d8'],[1,'#1667b3']]);
        c.fillRect(0,horizon,W,sea-horizon+40);
        c.strokeStyle='rgba(225,243,255,.4)';c.lineWidth=2;
        for(let i=0;i<60;i++){const y=horizon+8+Math.pow(rnd(),1.6)*(sea-horizon),x=rnd()*W,w=20+rnd()*60*(y-horizon)/(sea-horizon);if(i%2)continue;c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.stroke();}
        // Island cities: white towers, blue domes, gold spires, arches.
        const island=(cx,w,seed)=>{
            const g=random(seed),base=horizon+18;
            c.fillStyle='#e9f0f7';c.beginPath();c.ellipse(cx,base,w/2,16,0,Math.PI,0);c.fill();
            c.fillStyle='#cfdce9';c.fillRect(cx-w/2,base,w,6);
            for(let i=0;i<9;i++){
                const x=cx-w*.42+i*w*.105+(g()-.5)*10,h=40+g()*110,tw=14+g()*16;
                c.fillStyle=i%2?'#f7fbff':'#e4edf6';c.fillRect(x-tw/2,base-h,tw,h);
                c.fillStyle='#bcd0e4';for(let r=1;r<h/16;r++)c.fillRect(x-tw/4,base-h+r*16,tw/2,5);
                c.fillStyle='#2f6fc0';c.beginPath();c.arc(x,base-h,tw*.55,Math.PI,0);c.fill();
                c.fillStyle='#e8c25a';c.fillRect(x-1,base-h-tw*.55-16,2,16);c.beginPath();c.arc(x,base-h-tw*.55-17,3,0,Math.PI*2);c.fill();
            }
            c.strokeStyle='#f7fbff';c.lineWidth=5;
            for(let a=0;a<3;a++){const x=cx-w*.25+a*w*.25;c.beginPath();c.arc(x,base-6,16,Math.PI,0);c.stroke();}
        };
        // The middle of the sea stays open behind the fighters.
        island(W*.12,300,3);island(W*.84,360,7);
        // Floating isles with waterfalls pouring into the sea.
        const falls=[];
        for(const [x,y,w] of [[W*.33,120,150],[W*.68,96,180]]){
            c.fillStyle='#8a9db3';c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x+w/2,y);c.lineTo(x+w*.2,y+60);c.lineTo(x,y+84);c.lineTo(x-w*.25,y+50);c.closePath();c.fill();
            c.fillStyle='#76c66b';c.fillRect(x-w/2,y-8,w,10);
            c.fillStyle='#f7fbff';c.fillRect(x-30,y-58,22,50);c.fillRect(x+6,y-40,30,32);
            c.fillStyle='#2f6fc0';c.beginPath();c.arc(x-19,y-58,13,Math.PI,0);c.fill();c.beginPath();c.arc(x+21,y-40,16,Math.PI,0);c.fill();
            falls.push([x+w*.32,y+4,horizon+20]);
            c.fillStyle=gradient(c,0,y,0,horizon+20,[[0,'rgba(255,255,255,.95)'],[1,'rgba(220,240,255,.7)']]);c.fillRect(x+w*.32-7,y+4,14,horizon+20-y-4);
        }
        // A faint rainbow over the left waterfall.
        c.save();c.globalAlpha=.22;c.lineWidth=6;
        ['#ff6b6b','#ffd36b','#7be07b','#6bb8ff','#b36bff'].forEach((col,i)=>{c.strokeStyle=col;c.beginPath();c.arc(W*.33+50,horizon+30,150-i*6,Math.PI*1.05,Math.PI*1.95);c.stroke();});
        c.restore();
        // The balustrade at the back of the plaza.
        c.fillStyle='#f4f8fc';c.fillRect(0,sea-6,W,12);
        // Shade between the posts, near enough to them in tone to stay quiet.
        c.fillStyle='#a9c6e2';c.fillRect(0,sea+6,W,28);
        for(let x=10;x<W;x+=26){c.fillStyle='#e2ebf4';c.fillRect(x,sea+6,12,30);c.fillStyle='#f7fbff';c.fillRect(x+2,sea+8,4,26);}
        c.fillStyle='#d4e0ec';c.fillRect(0,sea+34,W,8);
        // The marble plaza: white slabs with blue inlay and a mosaic disc.
        c.fillStyle=gradient(c,0,F-2,0,H,[[0,'#f6f9fc'],[1,'#c9d8e8']]);c.fillRect(0,F-2,W,H-F+2);
        c.fillStyle='#e6eef7';c.fillRect(0,F-8,W,8);
        floorLines(c,W,H,F,'#9fb7d2',.45,6,26);
        c.save();c.translate(W/2,F+44);c.scale(1,.24);
        for(const [r,col] of [[230,'#2f6fc0'],[214,'#f6f9fc'],[190,'#5fa8e6'],[150,'#f6f9fc'],[130,'#2f6fc0']]){c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();}
        c.strokeStyle='#ffffff';c.lineWidth=8;for(let i=0;i<8;i++){c.beginPath();c.arc(Math.cos(i*Math.PI/4)*170,Math.sin(i*Math.PI/4)*170,22,0,Math.PI);c.stroke();}
        c.restore();
        // Fountains at both ends: a basin and a pillar (the water moves).
        const fountains=[[150,F+46],[W-150,F+46]];
        for(const [x,b] of fountains){
            c.fillStyle='#e2ebf4';c.beginPath();c.ellipse(x,b,92,20,0,0,Math.PI*2);c.fill();
            c.fillStyle='#4aa3e0';c.beginPath();c.ellipse(x,b-4,78,13,0,0,Math.PI*2);c.fill();
            c.fillStyle='#f4f8fc';c.fillRect(x-10,b-70,20,64);c.fillStyle='#e8c25a';c.fillRect(x-14,b-76,28,8);
        }
        return {W,F,horizon,sea,falls,fountains};
    },
    animate(c,v,front,data){
        const t=v.state.tick,k=v.k;
        if(front)return false;
        // Waterfalls stream and foam where they land.
        for(const [x,top,bottom] of data.falls){
            for(let i=0;i<6;i++){const y=top+((t*3+i*23)%(bottom-top)),[px,py]=v.at(x-5+i*2,y);c.fillStyle='rgba(255,255,255,.8)';c.fillRect(px,py,1.5*k,10*k);}
            const [fx,fy]=v.at(x,bottom);c.fillStyle='rgba(255,255,255,.6)';c.beginPath();c.ellipse(fx,fy,(26+Math.sin(t*.2)*4)*k,6*k,0,0,Math.PI*2);c.fill();
        }
        // Gulls wheel over the sea.
        for(let i=0;i<5;i++){
            const x=((t*(.5+i*.08)+i*400)%(data.W+200))-100,y=70+i*26+Math.sin(t*.03+i)*12,[gx,gy]=v.at(x,y),flap=Math.sin(t*.25+i)*4*k;
            c.strokeStyle='#ffffff';c.lineWidth=2*k;c.beginPath();c.moveTo(gx-8*k,gy-flap);c.quadraticCurveTo(gx-3*k,gy-4*k,gx,gy);c.quadraticCurveTo(gx+3*k,gy-4*k,gx+8*k,gy-flap);c.stroke();
        }
        // Sea creatures leap out of the water and dive back in. Each is clipped
        // at its waterline, so it rises out of the sea and slips back under
        // rather than appearing on top of it; spray trails behind in the air.
        const aboveWater=(waterY,draw)=>{
            const [,wy]=v.at(0,waterY);
            c.save();c.beginPath();c.rect(-1e4,-1e4,3e4,wy+1e4);c.clip();draw();c.restore();
        };
        const leap=(x0,span,height,period,offset,draw,waterY,dir=1,size=1.8,turn=true)=>{
            const phase=((t+offset)%period)/period,air=.34;
            if(phase>air)return;
            const p=phase/air,x=x0+dir*span*p,y=waterY+10-Math.sin(Math.PI*p)*(height+10);
            const slope=-(height+10)*Math.PI*Math.cos(Math.PI*p)/span,angle=Math.atan2(slope,1);
            const [sx,sy]=v.at(x,y),[ex,wy]=v.at(x0,waterY),[lx]=v.at(x0+dir*span,waterY);
            if(p<.2)splash(c,ex,wy,k*size*.7,1-p/.2);
            if(p>.8)splash(c,lx,wy,k*size*.7,(p-.8)/.2);
            aboveWater(waterY,()=>{
                // Spray falling off the body.
                c.fillStyle='rgba(255,255,255,.8)';
                for(let d=0;d<4;d++){const back=(d+1)*7*size*k,[dx,dy]=[sx-dir*back,sy+back*.3*Math.abs(slope)+d*2*k];c.fillRect(dx,dy,1.8*k,1.8*k);}
                c.save();c.translate(sx,sy);
                if(turn){c.rotate(angle*dir);if(dir<0)c.scale(-1,1);}else c.rotate(angle*.25*dir);
                draw(c,k*size,p);c.restore();
            });
        };
        const dolphin=(c,k)=>{
            // Side view, head to the right: grey-blue back, pale belly.
            c.fillStyle='#4d6f93';c.beginPath();
            c.moveTo(34*k,1*k);c.quadraticCurveTo(28*k,-3*k,22*k,-5*k);c.quadraticCurveTo(18*k,-11*k,6*k,-10*k);
            c.quadraticCurveTo(-14*k,-9*k,-28*k,-2*k);c.lineTo(-34*k,0);c.lineTo(-28*k,2*k);
            c.quadraticCurveTo(-12*k,8*k,8*k,8*k);c.quadraticCurveTo(24*k,7*k,34*k,1*k);c.fill();
            c.fillStyle='#e4eef7';c.beginPath();c.moveTo(31*k,2*k);c.quadraticCurveTo(16*k,8*k,-2*k,7*k);c.quadraticCurveTo(-14*k,6*k,-22*k,3*k);
            c.quadraticCurveTo(-6*k,3*k,8*k,3*k);c.quadraticCurveTo(22*k,2*k,31*k,2*k);c.fill();
            c.fillStyle='#3d5d80';
            c.beginPath();c.moveTo(0,-9*k);c.quadraticCurveTo(-6*k,-20*k,-13*k,-21*k);c.quadraticCurveTo(-9*k,-14*k,-10*k,-8*k);c.closePath();c.fill();
            c.beginPath();c.moveTo(12*k,6*k);c.quadraticCurveTo(6*k,13*k,2*k,15*k);c.quadraticCurveTo(4*k,9*k,5*k,6*k);c.closePath();c.fill();
            c.beginPath();c.moveTo(-32*k,0);c.quadraticCurveTo(-40*k,-4*k,-45*k,-10*k);c.quadraticCurveTo(-41*k,-1*k,-38*k,0);
            c.quadraticCurveTo(-41*k,1*k,-45*k,10*k);c.quadraticCurveTo(-40*k,4*k,-32*k,0);c.fill();
            c.fillStyle='#0d1f33';c.beginPath();c.arc(20*k,-3.5*k,1.4*k,0,Math.PI*2);c.fill();
            c.strokeStyle='rgba(13,31,51,.5)';c.lineWidth=1*k;c.beginPath();c.moveTo(34*k,1*k);c.quadraticCurveTo(28*k,2*k,24*k,1*k);c.stroke();
        };
        const manta=(c,k,p)=>{
            // Seen from the front as it leaps, wings beating.
            const flap=Math.sin(p*Math.PI*6)*8*k;
            c.fillStyle='#22476f';c.beginPath();c.moveTo(0,-6*k);
            c.quadraticCurveTo(-20*k,-10*k,-46*k,-4*k-flap);c.quadraticCurveTo(-26*k,4*k,-8*k,8*k);
            c.lineTo(8*k,8*k);c.quadraticCurveTo(26*k,4*k,46*k,-4*k-flap);c.quadraticCurveTo(20*k,-10*k,0,-6*k);c.fill();
            c.fillStyle='#e9f1f8';c.beginPath();c.ellipse(0,3*k,11*k,5*k,0,0,Math.PI*2);c.fill();
            c.fillStyle='#22476f';c.beginPath();c.moveTo(-6*k,-5*k);c.lineTo(-9*k,-13*k);c.lineTo(-3*k,-6*k);c.closePath();c.fill();
            c.beginPath();c.moveTo(6*k,-5*k);c.lineTo(9*k,-13*k);c.lineTo(3*k,-6*k);c.closePath();c.fill();
            c.strokeStyle='#22476f';c.lineWidth=1.5*k;c.beginPath();c.moveTo(0,8*k);c.quadraticCurveTo(3*k,18*k,-2*k,28*k);c.stroke();
        };
        const flyingFish=(c,k,p)=>{
            // Silver body with big glassy wing fins spread to glide.
            const beat=Math.sin(p*Math.PI*10)*2*k;
            c.fillStyle='rgba(190,230,255,.75)';
            c.beginPath();c.moveTo(3*k,-1*k);c.lineTo(-7*k,-11*k-beat);c.lineTo(-3*k,-1*k);c.closePath();c.fill();
            c.beginPath();c.moveTo(3*k,1*k);c.lineTo(-6*k,9*k+beat);c.lineTo(-3*k,1*k);c.closePath();c.fill();
            c.fillStyle='#7fa9cf';c.beginPath();c.moveTo(10*k,0);c.quadraticCurveTo(4*k,-3.5*k,-8*k,-1*k);c.lineTo(-8*k,1*k);c.quadraticCurveTo(4*k,3*k,10*k,0);c.fill();
            c.fillStyle='#e8f4ff';c.fillRect(-6*k,0,14*k,1.2*k);
            c.fillStyle='#7fa9cf';c.beginPath();c.moveTo(-8*k,0);c.lineTo(-14*k,-5*k);c.lineTo(-11*k,0);c.lineTo(-15*k,4*k);c.closePath();c.fill();
            c.fillStyle='#0d1f33';c.fillRect(6*k,-1*k,1.2*k,1.2*k);
        };
        const sea=data.sea-6,far=data.horizon+40;
        // A humpback breaches far out: it rises nearly upright, rolls, and
        // falls back in a tall splash.
        const whaleCycle=t%900;
        if(whaleCycle<140){
            const p=whaleCycle/140,rise=Math.sin(Math.PI*Math.min(1,p*1.25)),wx=data.W*.76;
            const [px,py]=v.at(wx+p*30,far+34-rise*80),[,wy]=v.at(0,far+34),s=k*1.3;
            aboveWater(far+34,()=>{
                c.save();c.translate(px,py);c.rotate(-1.35+p*1.9);
                c.fillStyle='#34557a';c.beginPath();c.moveTo(52*s,0);c.quadraticCurveTo(40*s,-14*s,0,-15*s);c.quadraticCurveTo(-40*s,-12*s,-60*s,-2*s);
                c.lineTo(-60*s,3*s);c.quadraticCurveTo(-30*s,14*s,10*s,14*s);c.quadraticCurveTo(44*s,12*s,52*s,0);c.fill();
                c.fillStyle='#e3edf6';c.beginPath();c.moveTo(48*s,4*s);c.quadraticCurveTo(20*s,14*s,-20*s,9*s);c.quadraticCurveTo(10*s,6*s,48*s,4*s);c.fill();
                c.strokeStyle='rgba(52,85,122,.6)';c.lineWidth=1.2*s;for(let g=0;g<4;g++){c.beginPath();c.moveTo(40*s,5*s+g*2*s);c.lineTo(10*s,9*s+g*1.5*s);c.stroke();}
                c.fillStyle='#e3edf6';c.beginPath();c.moveTo(16*s,8*s);c.quadraticCurveTo(0,30*s,-18*s,40*s);c.quadraticCurveTo(-4*s,24*s,6*s,8*s);c.closePath();c.fill();
                c.fillStyle='#34557a';c.beginPath();c.moveTo(-58*s,0);c.lineTo(-74*s,-14*s);c.lineTo(-68*s,0);c.lineTo(-74*s,14*s);c.closePath();c.fill();
                c.fillStyle='#0d1f33';c.beginPath();c.arc(36*s,-2*s,1.6*s,0,Math.PI*2);c.fill();
                c.restore();
            });
            const [sx]=v.at(wx,far+34);splash(c,sx,wy,k*2.4,p<.2?1-p/.2:p>.62?Math.min(1,(p-.62)/.2):.25);
        }
        // A pod of three dolphins leaping in turn, another going the other way.
        leap(300,230,96,280,0,dolphin,sea,1);
        leap(350,230,86,280,26,dolphin,sea,1);
        leap(400,230,78,280,52,dolphin,sea,1);
        leap(1500,250,100,320,140,dolphin,sea,-1);
        leap(1060,160,70,460,220,manta,sea-18,-1,1.6,false);
        for(let i=0;i<6;i++)leap(640+i*26,190,40,340,260+i*7,flyingFish,sea-8,1,1.7);
        // Fountain jets rise and fall.
        for(const [i,[x,b]] of data.fountains.entries()){
            for(let j=0;j<10;j++){
                const life=((t*1.6+j*9+i*30)%60)/60,side=(j%2?1:-1)*(10+j*4),px=x+side*life,py=b-76-Math.sin(Math.PI*life)*60+life*40;
                const [dx,dy]=v.at(px,py);c.fillStyle='rgba(220,240,255,.9)';c.fillRect(dx,dy,2.5*k,2.5*k);
            }
        }
    },
};
// White water where a creature breaks the surface: a ring and droplets.
function splash(c,x,y,k,amount){
    c.strokeStyle='rgba(255,255,255,'+(.7*amount).toFixed(2)+')';c.lineWidth=2*k;
    c.beginPath();c.ellipse(x,y,(10+20*(1-amount))*k,(3+4*(1-amount))*k,0,0,Math.PI*2);c.stroke();
    c.fillStyle='rgba(255,255,255,'+(.9*amount).toFixed(2)+')';
    for(let i=0;i<7;i++){const a=Math.PI*(.15+.7*i/6),r=(6+16*(1-amount))*k;c.fillRect(x+Math.cos(a)*r,y-Math.sin(a)*r*1.4,2.5*k,2.5*k);}
}

export const STAGE_PAINTERS={'night-rooftop':rooftop,'underground-arena':arena,'sunset-ruins':ruins,'cherry-blossom':cherry,'frozen-lake':frozen,'tidal-utopia':utopia,'ember-gate':emberGate};
// The title screen's own scene, painted like a stage but not in the stage list.
// The scene behind the title and every menu screen.
export const TITLE_SCENE={id:'tidal-utopia',name:'Tidal Utopia',width:1560,backdrop:{painter:'tidal-utopia',floor:.84,bleed:128}};

// Retain native detail at sprite scale. Light ordered dithering breaks up
// shading bands without a coarse checkerboard behind the fighters.
export const PIXEL_SIZE=1,PALETTE_LEVELS=22;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
// Dark stages can ask for finer shading and less grain (painter.finish), so
// their night tones band smoothly instead of breaking into a dot pattern.
function* pixelateSteps(src,size=PIXEL_SIZE,levels=PALETTE_LEVELS,crispAlpha=false,grainAmount=4,strokes){
    const w=Math.ceil(src.width/size),h=Math.ceil(src.height/size);
    const small=document.createElement('canvas');small.width=w;small.height=h;
    const sx=small.getContext('2d',{willReadFrequently:true});
    sx.imageSmoothingEnabled=true;sx.imageSmoothingQuality='high';sx.drawImage(src,0,0,w,h);yield;
    const image=sx.getImageData(0,0,w,h),d=image.data,step=255/(levels-1),grain=random(5);
    yield* brushSteps(image,{...strokes,seam:'top',floor:Math.round(h*.84)});
    for(let y=0;y<h;y++){if(y%60===0)yield;for(let x=0;x<w;x++){
        const i=(y*w+x)*4,dither=((BAYER[(y&3)*4+(x&3)]+.5)/16-.5)*.55,noise=(grain()-.5)*grainAmount;
        for(let ch=0;ch<3;ch++)d[i+ch]=Math.round((d[i+ch]+noise)/step+dither)*step;
        if(crispAlpha)d[i+3]=d[i+3]>110?255:0;
    }}
    sx.putImageData(image,0,0);yield;
    const out=document.createElement('canvas');out.width=src.width;out.height=src.height;
    const ox=out.getContext('2d');ox.imageSmoothingEnabled=false;ox.drawImage(small,0,0,w*size,h*size);
    return out;
}

// Paints a stage's backdrop (and overlay, if its painter has one) once per
// stage and painter; returns null without a document or for an unknown painter.
const painted=new Map();
export function paintedBackdrop(stage){
    while(paintAhead(stage));
    return painted.get(keyOf(stage))??null;
}
// Paints a little more of a stage's backdrop; false once there is nothing left
// to do. Menus call it between frames, so nobody waits for a whole map.
const painting=new Map();
export function paintAhead(stage){
    if(!STAGE_PAINTERS[stage?.backdrop?.painter]||typeof document==='undefined')return false;
    const key=keyOf(stage);if(painted.has(key))return false;
    if(!painting.has(key))painting.set(key,backdropSteps(stage,key));
    if(!painting.get(key).next().done)return true;
    painting.delete(key);return false;
}
const keyOf=stage=>{
    const name=stage?.backdrop?.painter;if(!STAGE_PAINTERS[name])return null;
    const [W,H]=paintedSize(stage);return [stage.id,name,W,H,Math.round(H*stage.backdrop.floor)].join(':');
};
function* backdropSteps(stage,key){
    const name=stage?.backdrop?.painter,painter=STAGE_PAINTERS[name];
    const [W,H]=paintedSize(stage),F=Math.round(H*stage.backdrop.floor);
    {
        const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
        const work=painter.paint(canvas.getContext('2d'),W,H,F),data=(typeof work?.next==='function'?yield* work:work)??{};
        yield;
        let overlay=null;
        if(painter.overlay){overlay=document.createElement('canvas');overlay.width=W;overlay.height=H;painter.overlay(overlay.getContext('2d'),W,H,F);}
        const {levels=PALETTE_LEVELS,grain=4,strokes}=painter.finish??{};
        // Keep a fixed centre view for menus and a moving full-resolution
        // overlay for the fight. Its layers were already palette reduced.
        if(data.overlay){
            const still=document.createElement('canvas');still.width=W;still.height=H;
            still.getContext('2d').drawImage(canvas,0,0);
            painted.set(key,{canvas:still,overlay:data.overlay,data,painter});
        }else {
            const picture=yield* pixelateSteps(canvas,PIXEL_SIZE,levels,false,grain,strokes);
            painted.set(key,{canvas:picture,overlay:overlay&&(yield* pixelateSteps(overlay,PIXEL_SIZE,levels,true,grain,strokes)),data,painter});
        }
    }
}
// A small picture of a painted stage for menus.
export function paintedThumbnail(stage,width=320){
    const art=paintedBackdrop(stage);if(!art)return null;
    const t=document.createElement('canvas');t.width=width;t.height=Math.round(width*art.canvas.height/art.canvas.width);
    const x=t.getContext('2d');x.drawImage(art.canvas,0,0,t.width,t.height);if(art.overlay&&!art.data.overlay)x.drawImage(art.overlay,0,0,t.width,t.height);
    return t.toDataURL('image/png');
}
