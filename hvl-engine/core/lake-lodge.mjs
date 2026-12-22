// All measurements are relative to the lodge doorstep in backdrop pixels.
const tau=2*Math.PI;
const rect=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
function shape(c,color,...pts){
    c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fill();
}
function light(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,'#ff661000');
    rect(c,g,x-r,y-r,2*r,2*r);
}
export function paintLodge(c,x,y){
    c.save();c.translate(x,y);
    const timber='#231c32',snow='#eef7ff';
    rect(c,'#7187a7',-167,-5,334,10);
    rect(c,timber,-143,-103,286,100);
    for(let j=0;j<12;j++){
        rect(c,j%2?'#603439':'#77413a',-146,-100+j*8,292,6);
        rect(c,'#b26846',-146,-100+j*8,292,1);
    }
    rect(c,'#38415c',93,-147,24,64);
    for(let j=0;j<7;j++)rect(c,'#616781',93,-146+j*8,22,5);
    rect(c,snow,89,-151,31,6);
    shape(c,'#202438',-164,-82,-118,-141,119,-141,164,-82);
    shape(c,'#899bbc',-166,-89,-119,-144,120,-144,165,-89);
    shape(c,snow,-166,-93,-118,-144,116,-144,144,-107,58,-113,9,-101,-75,-108);
    rect(c,timber,-165,-89,330,9);
    for(let i=-150;i<=150;i+=19)rect(c,'#b3cde0',i,-89,4,8+Math.abs(i%14));
    shape(c,timber,-84,-78,0,-174,84,-78);
    shape(c,'#84423a',-64,-80,0,-155,64,-80);
    for(const s of [-1,1]){
        shape(c,snow,0,-181,s*93,-78,s*79,-78,0,-164);
        shape(c,'#402332',0,-160,s*68,-80,s*57,-80,0,-145);
    }
    for(const u of [-133,-50,43,125])rect(c,timber,u,-84,10,82);
    const windows=[[-112,-72,45,47],[65,-72,45,47],[-21,-123,42,35]];
    for(const [u,v,w,h] of windows){
        rect(c,timber,u-5,v-5,w+10,h+10);
        rect(c,'#ff862a',u,v,w,h);rect(c,'#ffe295',u,v+9,w,h-9);
        rect(c,timber,u+w/2-2,v,4,h);rect(c,timber,u,v+h/2,w,4);
        rect(c,snow,u-7,v+h+2,w+14,4);
    }
    rect(c,timber,-24,-64,48,64);rect(c,'#cf5730',-16,-58,33,54);
    rect(c,'#ffe09a',-11,-51,22,22);rect(c,timber,-2,-51,4,22);
    for(const s of [-1,1]){
        for(let i=0;i<8;i++)rect(c,timber,s*(38+i*15),-27,5,25);
        rect(c,timber,s<0?-151:32,-29,119,6);rect(c,snow,s<0?-151:32,-32,119,4);
    }
    for(let i=0;i<3;i++)rect(c,i%2?'#75859a':snow,-32-i*6,-7+i*5,64+12*i,5);
    c.restore();
}

function blaze(c,x,y,w,h,t){
    const lean=Math.sin(t*.14+x)*w*.3;
    for(let i=0;i<8;i++){
        const u=(i-3.5)/4,b=x+u*w,H=h*(1-.48*Math.abs(u))*(.81+.21*Math.sin(i*8+t*.21)+.14*Math.cos(i+t*.34));
        for(let j=0;j<3;j++){
            const a=w*(.32-.07*j),v=H*(1-j*.3),d=lean+Math.sin(i+t*.24)*9+v*.17;
            shape(c,['#ec3c15','#ff9220','#fff1a4'][j],b-a,y,b-a*.8,y-v*.36,b+d*.4-a*.5,y-v*.62,b+d,y-v,
                b+d*.46+a*.5,y-v*.6,b+a,y-v*.31,b+a,y);
        }
    }
}

const coats=['#9a3742','#116772','#524276','#bf6a31','#355997'];
function bystander(c,x,y,i,t,panic){
    const phase=i*2.31+t*.14,dir=x<0?-1:1;
    const crouch=i%3===1?panic*13:0,hop=i%3===2?panic*9:0;
    c.save();c.translate(x+dir*panic*6,y-hop);c.scale(dir,1);
    const dark='#152139',skin=['#eabcd0','#9a5845','#ffbd88','#bd7954'][i%4];
    const limb=(x1,y1,x2,y2,color,w)=>{
        c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    };
    const coat=coats[i%5];
    for(const s of [-1,1]){
        limb(s*5,-24+crouch*.5,s*10,0,dark,8);
        rect(c,dark,s*10-5,-5,14,6);
    }
    c.translate(0,crouch+Math.sin(phase)*1.5);
    const arm=(s)=>{
        const lift=panic*(15+7*Math.sin(phase+s))+9*Math.sin(phase+s*2);
        const elbow=s*19,hand=s*(17+7*Math.cos(phase));
        limb(s*6,-45,elbow,-45-lift*.42,coat,9);
        limb(elbow,-45-lift*.42,hand,-57-lift,coat,8);
        rect(c,'#ffdbb3',hand-4,-62-lift,8,8);
    };
    arm(-1);arm(1);
    shape(c,dark,-12,-48,10,-48,15,-17,-15,-17);
    shape(c,coat,-11,-47,9,-47,13,-22,-13,-22);
    rect(c,'#e6aa61',-10,-45,4,22);rect(c,dark,-11,-66,22,20);
    rect(c,skin,-10,-62,17,15);rect(c,'#fff4cd',-9,-59,5,4);
    rect(c,'#321d33',-7,-54,6,4+panic*4);
    rect(c,coat,-11,-69,22,8);rect(c,'#d7e4f4',-12,-65,24,5);
    rect(c,'#ffe6b9',-3,-74,7,6);rect(c,'#f4bf64',-11,-49,23,5);
    if(panic>.6)for(let j=-1;j<=1;j++)limb(-17,-58+j*5,-25,-58+j*10,'#ffe3b4',3);
    c.restore();
}

export const alarmAt=t=>t>=90&&(t-90)%480===0;
export function lakePanic(c,v,data){
    const t=v.state.tick,[x,y]=v.at(...data.hut),k=v.k,ky=y/data.hut[1];
    const age=(t+390)%480,panic=Math.max(0,1-age/65);
    c.save();c.translate(x,y);c.scale(k,ky);
    for(let i=0;i<23;i++){
        const u=((t+i*27)%222)/222;
        c.fillStyle='rgba(34,30,49,'+(.5*(1-u))+')';
        c.beginPath();c.arc(68+u*121+Math.sin(i*11+u*6)*28,-151-u*215,19+u*40,0,tau);c.fill();
    }
    light(c,64,-108,223,'#fb47069a');light(c,-89,-94,134,'#ff6900ae');
    blaze(c,-98,-116,31,69+panic*35,t+18);
    for(let i=0;i<14;i++){
        const u=((t+i*19)%85)/85;
        rect(c,i%2?'#ffaf46':'#ffde74',-122+i%5*10+u*52,-146-u*105,3,4);
    }
    blaze(c,67,-114,40,97+panic*46,t);blaze(c,114,-91,27,71,t+15);
    blaze(c,-90,-29,18,56+panic*14,t+9);blaze(c,0,-91,17,43,t+25);
    for(let i=0;i<40;i++){
        const u=((t+i*37)%103)/103;
        rect(c,i%3?'#ff9a27':'#ffe7a8',37+i%7*13+u*66+Math.sin(i+u*8)*8,-134-u*167,3,4);
    }
    for(const [i,position] of [-352,-308,-253,-200,194,245,298,346,437,491,549].entries()){
        bystander(c,position,12-i%3*6,i,t,Math.max(0,panic-i%3*.09));
    }
    c.restore();
    // Ice below the floor has a different vertical scale from the shore.
    c.save();
    for(let i=0;i<16;i++){
        const [u,w]=v.at(data.hut[0]+54+Math.sin(t*.06+i*11)*19,data.F-11+i*5);
        c.globalAlpha=(.48-i*.026)*(.88+Math.sin(i+t*.1)*.12);
        rect(c,i%3?'#ff7130':'#ffdf92',u-(72-i*3)*k,w,(126-i*6)*k,3*k);
    }
    c.restore();
}

// Short staggered vowel cries with pitch falls, formant filtering and vibrato.
export function alarmVoices(ctx,volume){
    if(!volume||ctx?.state!=='running')return;
    const voices=[];
    for(const [delay,hz,length] of [[0,380,.86],[.13,255,.76],[.27,475,1.06],[.52,325,.63]]){
        const start=ctx.currentTime+delay,end=start+length;
        const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
        osc.type='sawtooth';filter.type='bandpass';filter.frequency.value=hz*2.55;filter.Q.value=2;
        for(let i=0;i<=48;i++){
            const f=i/48;
            osc.frequency.linearRampToValueAtTime(hz*(.78+.54*Math.sin(Math.PI*(f**.58))+.029*Math.sin(i*.93)),start+length*f);
        }
        gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume*.055,start+.1);
        gain.gain.exponentialRampToValueAtTime(.0001,end);
        osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
        osc.start(start);osc.stop(end);voices.push(osc);
    }
    return ()=>voices.forEach(o=>o.stop());
}
