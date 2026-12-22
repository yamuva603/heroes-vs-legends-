// One local coordinate system for both facings. The trail's origin, end
// and height come from the move's authored contact box, never from the
// current sprite crop. Timing pauses with hit-stop.
const kits={
    guy:['#321a33 #a63236 #ef9673 #fff4cf','smoke',
        'special:bolt advancing-cut:cut dive-kick:dive falling-slash:fall overhead:fall retreating-cut:back rising-slash:rise veil-cut:fan heel-snare:low mist-reply:guard twin-cut:cross sky-bolt:sky reed-vault:vault'],
    'pulseforge-reactor':['#132b52 #1064a0 #21e4ff #eaffff','coil',
        'special:bolt piston-rush:ram reactor-stomp:quake reactor-charge:guard pulse-blast:rise vent-sweep:low flux-guard:wall piston-cycle:piston jet-hammer:fall core-launch:vault'],
    'vera-strike':['#3f164e #9f37cd #ff85dd #fff1fe','petal',
        'special:bolt violet-dive:dive violet-crescent:rise phantom-spin:spin ribbon-slide:low feint-kick:back orchid-chain:fan petal-step:dash sky-split:vault'],
    astrid:['#474284 #6787e1 #fee491 #ffffec','feather',
        'special:bolt wingspear:dive wing-shot:sky seraph-pillar:pillar starfall-dive:fall oath-wall:wall horizon-sweep:low dawn-lance:thrust halo-lift:rise'],
    'synth-dual-saber':['#142949 #2574ba #52ffd8 #f6ffff','circuit',
        'special:cross fang-drop:fall saber-throw:bolt storm-fang:fan twin-thrust:piston force-dash:dash wire-cut:low servo-riser:rise rotor-fang:spin'],
    'arcane-katana-mage':['#201335 #733acc #c582ff #fff4ff','seal',
        'special:bolt violet-flurry:fan arcane-lance:thrust crescent-iai:cut still-water:guard lotus-trip:low palm-break:ram moon-rise:rise seal-fall:pillar crimson-cataclysm:spin'],
    overload:['#43121b #c32722 #ff7131 #ffeebb','ember',
        'special:low ember-rush:dash split-flare:cross flare-rise:rise ash-vault:vault heat-sink:guard scorch:fan brand:ram flash-cut:thrust'],
    'lion-blade':['#442229 #aa6326 #ffbc44 #fff3a6','shard',
        'special:bolt sky-hunt:sky shoulder-barge:ram lion-parry:guard gatebreaker:thrust iron-reap:low crown-break:fall siege-heel:quake anvil-drop:dive']
};
for(const kit of Object.values(kits)){
    kit[0]=kit[0].split(' ');
    kit[2]=Object.fromEntries(kit[2].split(' ').map(v=>v.split(':')));
}
const crimson=['#390c22','#a10c32','#ff3346','#ffbdc1'];
const clamp=t=>Math.min(1,Math.max(0,t));
export function abilityCue(actor){
    const id=actor.spec.alterOf??actor.spec.id,kit=kits[id],move=actor.spec.moves[actor.state];
    const shape=kit?.[2][actor.state];
    if(!shape||!move)return;
    const age=Math.max(0,actor.age-1);
    const start=move.startup??0,active=Math.max(1,move.active??1);
    let impact=start,duration=active;
    for(const [lo,hi] of move.windows??[]){
        if(age<lo)break;
        impact=lo;duration=hi-lo+1;
    }
    const t=age-impact;
    if(t< -4||t>=duration+6)return;
    const box=move.box??{x:10,y:-120,w:94,h:60};
    // Offset the light source onto the painted weapon, especially for
    // low lunges with a raised sword. Collision still uses the original box.
    const axis={'flash-cut':-99,'piston-cycle':-114,'palm-break':-108,'twin-cut':-96,
        'sky-split':-91,'wire-cut':-43,'dawn-lance':-117,'scorch':-57}[actor.state];
    return {shape,detail:kit[1],colors:actor.spec.alterOf||actor.state==='crimson-cataclysm'?crimson:kit[0],
        t,p:clamp((t+1)/(duration+1)),opacity:t<0?(5+t)/6:1-clamp((t-duration)/6),
        w:Math.min(240,box.x+box.w),y:axis??box.y+box.h*.5,top:box.y,low:Math.min(-3,box.y+box.h)};
}

export function drawAbility(c,actor,x,y,zoom){
    const cue=abilityCue(actor);
    if(!cue)return;
    const {shape,detail,colors,t,p,opacity,w,top,low}=cue;
    const mid=cue.y,heavy=detail==='shard'||detail==='coil',width=heavy?10:6;
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(actor.facing*zoom,zoom);
    c.globalAlpha*=opacity;
    // Snapped, tapered ribbons. Each band has a dark rim, saturated body
    // and a short light leading edge, without glow filters or screen flashes.
    const dot=(u,v,size,k)=>{c.fillStyle=colors[k];c.fillRect(Math.round(u-size/2),Math.round(v-size/2),size,size);};
    function stroke(path,size=width,offset=0){
        const end=clamp(.36+.95*p),begin=Math.max(0,end-.74+(t>0?.12*p:0));
        const count=Math.ceil((end-begin)*110);
        for(let k=0;k<3;k++)for(let i=0;i<=count;i++){
            const u=i/count,[a,b]=path(begin+u*(end-begin));
            const d=Math.max(1,Math.round(size*Math.sin(Math.PI*u)*[1.45,1,.38][k]));
            dot(a,b+offset,d,k===2?3:k+1);
        }
    }
    const line=(x1,y1,x2,y2,size)=>stroke(u=>[x1+(x2-x1)*u,y1+(y2-y1)*u],size);
    const arc=(cx,cy,rx,ry,start,turn,size)=>stroke(u=>[cx+rx*Math.cos(start+turn*u),cy+ry*Math.sin(start+turn*u)],size);
    function fleck(a,b,i){
        switch(detail){
        case 'feather':
            for(let j=0;j<7;j++)dot(a-j*2,b+j,Math.max(1,5-Math.abs(j-3)),j<4?3:2);
            break;
        case 'coil':dot(a,b,8,1);dot(a,b,5,2);dot(a,b,2,3);break;
        case 'petal':dot(a,b,5,1);dot(a+2,b-2,5,2);dot(a+4,b-4,3,3);break;
        case 'smoke':dot(a,b,8,0);dot(a+2,b-3,6,1);dot(a+4,b-6,3,2);break;
        case 'seal':for(let j=-4;j<=4;j+=2)dot(a,b+j,5-Math.abs(j),j===0?3:2);break;
        case 'circuit':for(let j=0;j<5;j++)dot(a-j*3,b,2,j?2:3);dot(a-13,b-2,3,1);break;
        case 'ember':for(let j=0;j<4;j++)dot(a+j,b-j*3,5-j,Math.max(1,3-j));break;
        case 'shard':dot(a,b,6,0);dot(a,b-1,5,1);dot(a+i%3,b-3,3,2);break;
        }
    }
    if(t<0){
        // Charge collapses onto the leading limb before the first active frame.
        for(let i=0;i<3;i++){
            const r=i*2.094+t*.23;
            fleck(Math.min(48,w*.38)-t*6*Math.cos(r),mid-t*5*Math.sin(r),i);
        }
        c.restore();return;
    }
    const high=Math.min(top,mid-28);
    switch(shape){
    case 'guard':case 'wall':
        if(detail==='seal'){
            for(let i=0;i<6;i++){
                const u=i*Math.PI/3+p*.4,v=u+Math.PI/3;
                line(63+30*Math.cos(u),mid+52*Math.sin(u),63+30*Math.cos(v),mid+52*Math.sin(v),4);
            }
            break;
        }
        if(detail==='ember'){
            for(let i=0;i<5;i++)stroke(u=>[44+i*9+7*Math.sin(u*5+i+p),low-84*u-22*u*Math.sin(i)],6);
            break;
        }
        if(detail==='shard'){
            for(const j of [-1,1])line(39,mid+j*58,99,mid,10);
            line(91,mid+42,91,mid-42,5);break;
        }
        if(detail==='feather'){
            for(let i=-3;i<=3;i++)line(34,mid,111-Math.abs(i)*10,mid+i*21,8);
            break;
        }
        for(const r of [0,12])arc(36,mid,w*.31+r,(low-top)*.58+r,-1.9,3.8,shape==='wall'?7:4);
        if(shape==='wall')line(66,low,66,high,4);
        break;
    case 'bolt':case 'sky':
        for(let j=-1;j<=1;j++)line(26,mid+j*23,w,mid+(shape==='sky'?-66:0)+j*5,j?3:7);
        break;
    case 'low':stroke(u=>[20+(w-20)*u,mid+14*Math.sin(u*Math.PI)]);break;
    case 'rise':case 'vault':
        arc(26,mid,w-26,(low-top)*.57,1.38,-2.98);
        if(shape==='vault')arc(12,mid,w*.65,(low-top)*.47,1.2,-2.9,3);
        break;
    case 'dive':case 'fall':
        if(shape==='dive')line(5,high-26,w,low);
        else arc(20,low,w-20,low-high,-1.75,1.96,width+3);
        break;
    case 'thrust':case 'piston':
        for(const j of [-1,1])line(18,mid+j*15,w,mid+j*(shape==='thrust'?0:14),width*.65);
        break;
    case 'cross':for(const j of [-1,1])line(28,mid+j*44,w,mid-j*44);break;
    case 'fan':for(const j of [-1,0,1])stroke(u=>[25+(w-25)*u,mid+j*38*u-21*Math.sin(u*Math.PI)],4);break;
    case 'spin':for(const j of [0,Math.PI])arc(0,mid,w,33,j+p*2,3.5,6);break;
    case 'ram':
        if(detail==='seal'){
            for(const j of [0,1])arc(w*.76,mid,19+j*7,30+j*10,j*Math.PI,Math.PI*1.6,4);
        }else arc(18,mid,(w-18)*(.65+.35*p),56,-1.34,2.68,width+3);
        break;
    case 'quake':for(const j of [-1,1])stroke(u=>[j*w*u,-4-Math.abs(Math.sin(u*13))*21*(1-u)],7);break;
    case 'pillar':for(const j of [-1,0,1])line(w*.65+j*28,low,w*.65+j*16,high,j?3:9);break;
    case 'back':arc(12,mid,w*.86,49,1.18,-2.54);break;
    case 'dash':for(const j of [-1,0,1])line(-110,mid+j*32,22,mid+j*24,5);break;
    case 'cut':arc(18,mid,w-18,48,-1.5,2.95);break;
    }
    const center=shape==='dash'?-56:shape==='quake'?0:Math.min(w*.84,160);
    const level=shape==='quake'?-5:mid;
    for(let i=0;i<6;i++){
        const a=i*2.4+(actor.state.length%4)+.1*t,r=5+Math.min(1,t/9)*(16+i*6);
        const height=shape==='sky'?-54:shape==='vault'||shape==='rise'?-46*p:shape==='dive'?32*p:0;
        fleck(center+Math.cos(a)*r,Math.min(-4,level+height+Math.sin(a)*r+(heavy?1:-1)*p*12),i);
    }
    c.restore();
}
