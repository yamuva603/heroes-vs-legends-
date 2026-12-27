// Full-power supers: the cut-in that slams across the screen while the fight
// is frozen, the burst behind the last hit, and the damage total after it.
// Drawing only. The engine writes state.cinema = {side,move,name,color,at,
// length} and freezes both fighters for `length` ticks (core/engine.mjs);
// core/fx.mjs decides when each part shows.
import {UI,hudText} from './hud-style.mjs';
import {PIXEL,carve,drawBolt,drawShards,inked,keptStone,placeStone} from './stone.mjs';

// Fighters whose close-up art exists as assets/supers/<id>.png: head and
// shoulders, facing right, transparent background. Everyone else uses their
// portrait. To add one, drop the picture in and put the fighter's id here;
// the offline build follows this list too.
export const CLOSE_UPS=[];
export const closeUpOf=id=>CLOSE_UPS.includes(id)?'assets/supers/'+id+'.png':'assets/portraits/'+id+'.png';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease=t=>1-(1-clamp(t,0,1))**3;
const TOP=138,TALL=228,SLANT=54;
// Where the eyes sit in each portrait, as a share of its height.
const EYES={guy:.42,'pulseforge-reactor':.44,'vera-strike':.42,'synth-dual-saber':.42,overload:.43};

// Splits a name into at most two lines of similar length.
export function nameLines(name){
    const words=name.toUpperCase().split(' ');
    if(words.length<2)return words;
    let cut=1;const width=list=>list.join(' ').length;
    for(let i=2;i<words.length;i++)
        if(Math.max(width(words.slice(0,i)),width(words.slice(i)))<Math.max(width(words.slice(0,cut)),width(words.slice(cut))))cut=i;
    return [words.slice(0,cut).join(' '),words.slice(cut).join(' ')];
}

// t: ticks since the super began.
export function drawCutIn(c,{W,H,t,length,side,name,color,image,closeUp,id,calm=matchMedia('(prefers-reduced-motion: reduce)').matches}){
    if(t<0||t>length+8)return;
    // Drawn for Player 1 and mirrored for Player 2; only the text stays put.
    const open=ease(t/5),shut=clamp((t-length+3)/9,0,1),tall=TALL*open*(1-shut),mid=TOP+TALL/2,top=mid-tall/2;
    if(tall<2)return;
    c.save();
    c.globalAlpha=.5*open*(1-shut);c.fillStyle=UI.ink;c.fillRect(0,0,W,H);c.globalAlpha=1;
    if(t<18&&!calm)for(let i=0;i<5;i++){
        const x=W*(.1+i*.2);
        drawBolt(c,x,mid,x+(i-2)*90,i%2?-8:H+8,{tick:t,seed:i+5,width:3});
    }
    c.save();if(side){c.translate(W,0);c.scale(-1,1);}
    const band=(x0,x1,y0,h)=>{c.beginPath();c.moveTo(x0+SLANT*(1-(y0-TOP)/TALL),y0);c.lineTo(x1+SLANT*(1-(y0-TOP)/TALL),y0);
        c.lineTo(x1+SLANT*(1-(y0+h-TOP)/TALL),y0+h);c.lineTo(x0+SLANT*(1-(y0+h-TOP)/TALL),y0+h);c.closePath();};
    c.fillStyle=UI.ink;c.fillRect(0,top-8,W,tall+16);
    c.fillStyle=color;c.fillRect(0,top-4,W,tall+8);
    c.save();c.beginPath();c.rect(0,top,W,tall);c.clip();
    c.fillStyle=inked(color,.72);c.fillRect(0,top,W,tall);
    // Streaks rushing the way the fighter faces.
    for(let i=0;i<26;i++){
        const h=PIXEL*(1+i%3),w=120+i*37%210,y=top+(i*67)%Math.max(1,tall),x=((i*173+t*(26+i%5*9))%(W+w*2))-w;
        c.fillStyle=inked(color,i%4?.52:.2);c.fillRect(Math.round(x),Math.round(y/PIXEL)*PIXEL,w,h);
    }
    // The face lands past its mark, settles, and keeps drifting forward.
    const land=ease(t/8),over=t<14?Math.sin(clamp((t-7)/7,0,1)*Math.PI)*16:0,px=-560*(1-land)+over+t*.5,size=closeUp?520:Math.ceil(W*.5+SLANT+40);
    if(image){
        c.save();
        if(!closeUp){band(-SLANT*2,W*.5+px*.6,TOP,TALL);c.clip();}
        c.imageSmoothingEnabled=image.width>=size;
        c.drawImage(image,px-26,closeUp?TOP-90:TOP+TALL*.52-size*(EYES[id]??.34),size,size);
        c.restore();
        if(!closeUp){c.fillStyle=UI.ink;band(W*.5+px*.6,W*.5+px*.6+10,TOP,TALL);c.fill();c.fillStyle=UI.bone;band(W*.5+px*.6+2,W*.5+px*.6+6,TOP,TALL);c.fill();}
    }
    c.restore();c.restore();
    // The name hits two ticks after the face, big, then snaps to size.
    const lines=nameLines(name),slam=clamp((t-7)/5,0,1);
    if(slam>0&&!shut){
        const widest=Math.max(...lines.map(line=>line.length)),fit=clamp(Math.floor((W*.42)/(widest*.8)/10)*10,30,70);
        const x=side?W*.25:W*.77,jolt=t>11&&t<20?Math.round(Math.sin(t*2.4)*(20-t)*.6):0;
        c.translate(x,mid+jolt);c.scale(3-2*slam,3-2*slam);c.globalAlpha=slam;
        lines.forEach((line,i)=>hudText(c,line,0,(i-(lines.length-1)/2)*fit*1.05+fit*.36,{size:fit,color:i===lines.length-1?UI.gold:UI.bone,align:'center'}));
    }
    c.restore();
    if(t<3&&!calm){c.save();c.globalAlpha=.45*(1-t/3);c.fillStyle=UI.bone;c.fillRect(0,0,W,H);c.restore();}
}

// Dark, with lines bursting from the blow. s: seconds since, of `time`.
export function drawBurst(c,{W,H,x,y,s,time,color,lines=34,dark=.82,seed=0}){
    if(s<0||s>time)return;
    const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
    const fade=1-s/time,reach=Math.hypot(W,H);
    c.save();c.globalAlpha=fade*dark;c.fillStyle='#04060f';c.fillRect(-20,-20,W+40,H+40);
    c.globalCompositeOperation='lighter';c.fillStyle=color;
    for(let i=0;i<lines;i++){
        const angle=(i+hash(i*7+seed)*.8)/lines*Math.PI*2,near=60+hash(i*13+seed)*70+s*260,wide=.006+hash(i*5)*.016;
        c.globalAlpha=fade*(.2+hash(i*3)*.35);c.beginPath();
        c.moveTo(x+Math.cos(angle)*near,y+Math.sin(angle)*near);
        c.lineTo(x+Math.cos(angle-wide)*reach,y+Math.sin(angle-wide)*reach);
        c.lineTo(x+Math.cos(angle+wide)*reach,y+Math.sin(angle+wide)*reach);c.closePath();c.fill();
    }
    c.restore();
}

// The slab with everything the super took off, counting up. t: seconds.
export const TOTAL_SECONDS=1.7;
export function drawTotal(c,{W,t,side,damage,name,low=false,time=TOTAL_SECONDS}){
    if(t<0||t>time)return;
    const w=300,h=100,slam=clamp(t/.11,0,1),leave=clamp((t-time+.2)/.2,0,1);
    const x=low?(W-w)/2:side?W-w-24:24,y=low?292:134,count=Math.round(damage*ease((t-.08)/.38));
    c.save();c.globalAlpha=slam*(1-leave);
    const jolt=t>.11&&t<.35?Math.round(Math.sin(t*95)*(1-t/.35)*4)*PIXEL:0;
    c.translate(x+w/2,y+h/2+jolt);c.scale(2-slam,2-slam);c.translate(-x-w/2,-y-h/2);
    placeStone(c,keptStone('super total',()=>carve(w/PIXEL,h/PIXEL,(bx,by)=>bx>by*.25+1&&bx<w/PIXEL-by*.25-1?1:0,{seed:97,crack:2,wear:3})),x,y);
    hudText(c,name.toUpperCase(),x+w/2,y+22,{size:10,align:'center'});
    hudText(c,String(count),x+w/2,y+68,{size:50,color:UI.gold,align:'center'});
    hudText(c,'DAMAGE',x+w/2,y+88,{size:10,align:'center'});
    c.restore();
    if(t<.8)drawShards(c,x+20,y+h-10,w-40,t-.11,31);
}
