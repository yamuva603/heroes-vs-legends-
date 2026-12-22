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

// Positions are relative to the lodge entrance. Use Tokyo's alarmed
// expressions and defensive poses, leaving its cheering loop at the station.
const witnesses=[
    [-593,'worker',2],[-527,'fan',5],[-430,'fan',1],[-351,'worker',3],
    [-256,'fan',0],[-194,'worker',6],[191,'fan',7],[253,'worker',0],
    [343,'fan',2],[406,'worker',1],[497,'fan',3],[574,'worker',6],
    [663,'fan',1],[754,'worker',4],[837,'fan',0],[919,'worker',3]
];
export function lakeCrowd(tick){
    const people=witnesses.map(([x,clip,look],i)=>{
        const direction=Math.sign(x),phase=i*37;
        const elapsed=(tick+390-Math.floor(Math.abs(x)/28)-i%5)%480;
        const danger=elapsed<94;
        const recoil=danger?Math.min(1,elapsed/9,(94-elapsed)/45):0;
        const flinch=(tick+phase)%153<34;
        const frame=clip==='fan'?(danger||flinch?1:0):
            danger?(elapsed<18?1:elapsed<59?3:1):flinch?1:0;
        return {clip,look,frame,x:x+direction*recoil*12,y:4+(i%3)*4,
            facing:-direction,scale:.62+(i%3)*.044,bob:Math.sin((tick+phase)/12)*1.4,
            lean:direction*recoil*.115,alpha:1};
    });
    // Two streams of evacuees come out of the doorway, turn away from
    // the building and run off the edge of the stage.
    for(const [dir,delay,speed,look] of [[1,16,2.73,2],[-1,53,2.55,6],[1,231,2.84,5],[-1,301,2.9,1]]){
        const age=(tick+390-delay+480)%480;
        const distance=age*speed;
        if(distance>(dir>0?1140:820))continue;
        people.push({clip:'walker',look,frame:Math.floor(age/6)%4,x:dir*distance,y:19,
            facing:dir,scale:.65,bob:-Math.abs(Math.sin(age*Math.PI/12))*3,lean:dir*.11,alpha:Math.min(1,age/12)});
    }
    return people;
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
