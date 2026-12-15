// Pose references: the Motion Studio's mannequin motion, placed on a fighter's
// own canvas as a drawing guide (docs/SPRITE_STANDARD.md). Nothing here is
// game art: the guides show where the body goes in each drawing a move needs.

export const PHASES=['startup','contact','recovery'];
export const MAX_PER_PHASE=4;

// Up to `max` evenly spread items, always keeping the last (in startup that is
// the wind-up just before the hit).
export function spread(items,max=MAX_PER_PHASE){
    if(items.length<=max)return items;
    return Array.from({length:max},(_,i)=>items[Math.round((i+1)*items.length/max)-1]);
}

const EFFECTORS=['LeftHandMiddle4','RightHandMiddle4','LeftToe_End','RightToe_End','LeftLeg','RightLeg'];

// The clip frame where the attack lands: the fist, foot or knee that moves
// farthest from where it started (measured from the hips, so travel and
// jumps do not count) is the striker, and contact is the frame where it is
// farthest out: a jab at full extension, a knee at its highest, an uppercut
// at the top. The Studio clips do not put the hit at the move's startup
// fraction, so phases are timed around this frame.
export function contactFrame(library,clip){
    const P=library.points,frames=library.clips[clip].frames,hips=P.indexOf('Hips');
    const rel=(f,name)=>{const a=f[P.indexOf(name)],h=f[hips];return [a[0]-h[0],a[1]-h[1]];};
    const away=(f,name)=>{const [x,y]=rel(f,name),[x0,y0]=rel(frames[0],name);return Math.hypot(x-x0,y-y0);};
    let striker=EFFECTORS[0],most=-1;
    for(const name of EFFECTORS){
        const d=Math.max(...frames.map(f=>away(f,name)));
        if(d>most){most=d;striker=name;}
    }
    let best=0;
    frames.forEach((f,i)=>{if(away(f,striker)>away(frames[best],striker))best=i;});
    return {frame:best,striker};
}

// Clip frames to draw for each phase of an attack, in playing order, with the
// ticks they cover. move is {startup,active,recovery}; the intake page spreads
// startup drawings over the startup ticks, contact over the active ticks and
// recovery over the recovery ticks. Startup plays the clip up to the contact
// frame, the active ticks hold it, and recovery plays the rest.
export function attackPlan(move,frameCount,contact){
    const c=Math.max(0,Math.min(frameCount-1,contact));
    const s=move.startup,a=move.active,r=move.recovery,last=frameCount-1;
    const frameAt=k=>k<s?Math.min(c,Math.floor(k*c/Math.max(1,s))):
        k<s+a?c:Math.min(last,c+(last>c?1+Math.floor((k-s-a)*(last-c)/Math.max(1,r)):0));
    const ticks={startup:[0,s],contact:[s,s+a],recovery:[s+a,s+a+r]};
    const plan={};
    for(const phase of PHASES){
        const seen=new Map();
        for(let k=ticks[phase][0];k<ticks[phase][1];k++){
            const frame=frameAt(k);
            if(!seen.has(frame))seen.set(frame,[]);
            seen.get(frame).push(k);
        }
        plan[phase]=spread([...seen].map(([frame,at])=>({frame,ticks:at})));
    }
    return plan;
}

// How many drawings the sprite standard asks for in states that are not attacks.
export const STATE_DRAWINGS={idle:8,walk:8,'back-walk':8,jump:3,rise:2,'recovery-roll':2};

// The most telling frame of a one-drawing state: the pose farthest from where
// the clip starts (a hit at full recoil, a crouch at the bottom, a knockdown
// lying flat), summed over every joint relative to the hips.
export function extremeFrame(library,clip){
    const P=library.points,frames=library.clips[clip].frames,hips=P.indexOf('Hips');
    const shape=f=>f.map(([x,y])=>[x-f[hips][0],y-f[hips][1]]);
    const start=shape(frames[0]);
    const change=f=>{const s=shape(f);return s.reduce((sum,[x,y],i)=>sum+Math.hypot(x-start[i][0],y-start[i][1]),0)+Math.abs(f[hips][1]-frames[0][hips][1]);};
    let best=0;
    frames.forEach((f,i)=>{if(change(f)>change(frames[best]))best=i;});
    return best;
}

// Clip frames for a state that is not an attack, with their file names:
// loops evenly spread, a jump as rising, peak and falling (the peak is where
// the hips are highest), two-drawing states at a third and two thirds, and
// one-drawing states on their most telling frame.
export function statePlan(library,clip,state){
    const frames=library.clips[clip].frames,M=frames.length,count=STATE_DRAWINGS[state]??1;
    let picks;
    if(state==='jump'){
        const hips=library.points.indexOf('Hips');
        let peak=0;frames.forEach((f,i)=>{if(f[hips][1]<frames[peak][hips][1])peak=i;});
        picks=[Math.round(peak/2),peak,Math.round((peak+M-1)/2)];
    }else if(count===1)picks=[extremeFrame(library,clip)];
    else if(count===2)picks=[Math.round((M-1)/3),Math.round(2*(M-1)/3)];
    else picks=spread([...Array(M).keys()],count);
    return picks.map((frame,i)=>({frame,name:`${state}-${i+1}.png`}));
}

// File names the sprite standard uses for a phase's drawings.
export function phaseNames(state,phase,count){
    return Array.from({length:count},(_,i)=>`${state}-${phase}${i?'-'+(i+1):''}.png`);
}

// Places tile-space joints on a fighter canvas: the clip's ground point goes
// on the fighter's ground point and the mannequin's standing height (feet to
// head top in its idle) becomes the fighter's.
export function placement(library,fighter){
    const points=library.points,idle=library.clips.idle.frames[0];
    const top=idle[points.indexOf('HeadTop_End')][1];
    const feet=library.ground[1];
    const k=fighter.standHeight/(feet-top);
    return {k,map:([x,y,z])=>[fighter.ground[0]+(x-library.ground[0])*k,fighter.ground[1]+(y-library.ground[1])*k,z]};
}

const LIMBS=side=>[
    [side+'UpLeg',side+'Leg',15],[side+'Leg',side+'Foot',12],[side+'Foot',side+'ToeBase',9],[side+'ToeBase',side+'Toe_End',7],
    [side+'Arm',side+'ForeArm',10],[side+'ForeArm',side+'Hand',9],[side+'Hand',side+'HandMiddle4',8]];

// Draws one guide figure: far limbs darker behind the body, near limbs light
// in front, a torso, a head with a nose mark for facing, and joint dots.
export function drawPose(c,library,frame,place,{label}={}){
    const P=library.points,at=name=>place.map(frame[P.indexOf(name)]),k=place.k;
    const depth=side=>(at(side+'Arm')[2]+at(side+'UpLeg')[2])/2;
    const [far,near]=depth('Left')<depth('Right')?['Left','Right']:['Right','Left'];
    const limb=([a,b,w],fill,line)=>{
        const A=at(a),B=at(b);
        c.lineCap='round';c.strokeStyle=line;c.lineWidth=w*k+2.4;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.stroke();
        c.strokeStyle=fill;c.lineWidth=w*k;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.stroke();
    };
    for(const l of LIMBS(far))limb(l,'#7d8aa0','#2a3040');
    // Torso: shoulders to hips, with the chest and belly through the spine.
    const quad=[at(near+'Arm'),at(far+'Arm'),at(far+'UpLeg'),at(near+'UpLeg')];
    c.fillStyle='#c9d3e2';c.strokeStyle='#2a3040';c.lineWidth=1.4;c.lineJoin='round';
    c.beginPath();quad.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();c.stroke();
    limb(['Hips','Spine2',22],'#c9d3e2','#2a3040');
    limb(['Spine2','Neck',9],'#c9d3e2','#2a3040');
    // Head between the neck top and the head top, nose towards the face.
    const H=at('Head'),T=at('HeadTop_End'),cx=(H[0]+T[0])/2,cy=(H[1]+T[1])/2;
    const r=Math.hypot(T[0]-H[0],T[1]-H[1])*.62;
    c.fillStyle='#dfe6f0';c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fill();c.stroke();
    const toe=at(near+'Toe_End'),heel=at(near+'Foot'),facing=Math.sign(toe[0]-heel[0])||1;
    c.fillStyle='#2a3040';c.beginPath();c.arc(cx+facing*r*.75,cy+r*.1,Math.max(1.2,r*.18),0,Math.PI*2);c.fill();
    for(const l of LIMBS(near))limb(l,'#f1f5fb','#2a3040');
    c.fillStyle='#e0546c';
    for(const name of P){const [x,y]=at(name);c.fillRect(Math.round(x)-1,Math.round(y)-1,2,2);}
    if(label){c.fillStyle='#9fb0c8';c.font='11px system-ui,sans-serif';c.fillText(label,6,14);}
}

// The guide canvas for one drawing: the fighter's canvas size, its ground
// line, a standing-height line and the posed figure.
export function guideCanvas(doc,library,clip,frameIndex,fighter,label){
    const canvas=doc.createElement('canvas');
    canvas.width=fighter.width;canvas.height=fighter.height;
    const c=canvas.getContext('2d');
    const place=placement(library,fighter);
    c.strokeStyle='rgba(255,211,90,.55)';c.lineWidth=1;c.setLineDash([4,3]);
    c.beginPath();c.moveTo(0,fighter.ground[1]+.5);c.lineTo(fighter.width,fighter.ground[1]+.5);c.stroke();
    const head=fighter.ground[1]-fighter.standHeight;
    c.strokeStyle='rgba(143,224,168,.45)';
    c.beginPath();c.moveTo(0,head+.5);c.lineTo(fighter.width,head+.5);c.stroke();c.setLineDash([]);
    drawPose(c,library,library.clips[clip].frames[frameIndex],place,{label});
    return canvas;
}
