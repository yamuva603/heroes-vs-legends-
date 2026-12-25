// The menus' big moments, all on canvas: full-size fighters, the two sides
// split by lightning before a fight, a live look at each stage, and one
// screen shattering into the next. Drawing only; menu.mjs and
// match-screens.mjs decide when.
import {UI} from './core/hud-style.mjs';
import {carve,drawBanner,drawBolt,inked,keptStone} from './core/stone.mjs';
import {drawWings} from './core/feather-wings.mjs';
import {paintedBackdrop} from './core/stage-painters.mjs';

export const clipLength=(fighter,name)=>(fighter?.animations?.[name]?.frames??[]).reduce((sum,f)=>sum+(f.ticks??6),0);
// One fighter with their feet at x,y. `image(src)` returns a loaded picture or
// null; a clip still loading falls back to the stance.
export function drawFigure(c,fighter,x,y,{tick=0,side=0,zoom=1,clip='idle',image,shade=0}){
    if(!fighter)return;
    const pick=(name,at)=>{
        const frames=fighter.animations?.[name]?.frames??[];let t=Math.max(0,Math.floor(at))%(clipLength(fighter,name)||1);
        for(const f of frames){if(t<(f.ticks??6))return f;t-=f.ticks??6;}
        return frames[0];
    };
    let current=pick(clip,tick),img=current&&image(current.image);
    if(!img&&clip!=='idle'){current=pick('idle',tick);img=current&&image(current.image);}
    if(!img)return;
    const scale=(fighter.scale??1)*zoom,[ax,ay]=current.anchor??[img.width/2,img.height];
    c.save();c.imageSmoothingEnabled=!!fighter.smoothSprites;
    if(shade)c.filter='brightness('+(1-shade)+')';
    c.translate(x,y);if(side)c.scale(-1,1);
    const [sx,sy,w,h]=current.crop??[0,0,img.width,img.height],[ox,oy]=current.offset??[0,0];
    if(fighter.wings){c.save();c.scale(scale,scale);drawWings(c,fighter.wings,current,tick,image);c.restore();}
    const dx=scale*(current.scaleX??1),dy=scale*(current.scaleY??1);
    c.drawImage(img,sx,sy,w,h,(ox-ax)*dx,(oy-ay)*dy,w*dx,h*dy);
    c.restore();
}
const ease=t=>1-(1-Math.max(0,Math.min(1,t)))**3;
const BLOCK=3;
const stoneAt=(c,key,x,y,w,h,solid,options)=>{
    const art=keptStone(key,()=>carve(w/BLOCK,h/BLOCK,solid,options));if(!art)return;
    const smooth=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;c.drawImage(art,x,y,art.width*BLOCK,art.height*BLOCK);c.imageSmoothingEnabled=smooth;
};

// ---- Title ----------------------------------------------------------
// What the highlighted mode is about, acted out beside the bars. `age` counts
// ticks since that mode was highlighted.
export const SCENE={width:1000,height:700};
export function drawScene(c,scene,{tick,age,heroes,image}){
    const {width:W,height:H}=SCENE,ground=H-84,enter=ease(age/16);
    c.clearRect(0,0,W,H);
    const [one,two]=heroes,slide=(side,far=260)=>(side?1:-1)*(1-enter)*far;
    const show=(fighter,x,side,more={})=>drawFigure(c,fighter,x+slide(side),ground+6+(more.lift??0),{tick,side,zoom:2.25,image,...more});
    if(scene.id==='arcade'){
        // The tower itself, its floors lit, rises behind the challenger.
        const x=560,w=330,h=600,rise=(1-enter)*120,win=(bx,by)=>by>34&&(by-34)%42>12&&(by-34)%42<30&&(Math.abs(bx-34)<6||Math.abs(bx-76)<6);
        c.fillStyle=UI.gold;c.fillRect(x+60,ground-h+110+rise,210,h-140);
        stoneAt(c,'tower',x,ground-h+rise,w,h,(bx,by)=>{
            const inset=by<30?0:6+(200-by)*.02;
            if(by<8&&Math.floor(bx/14)%2)return 0;
            return bx<inset||bx>109-inset?0:win(bx,by)?0:1;
        },{seed:51,seam:26,crack:1});
        show(one,300,0);
    }else if(scene.id==='versus'){
        const n=scene.size??1;
        for(let i=n-1;i>0;i--)for(const side of [0,1]){
            const list=side?scene.right:scene.left;
            show(list[i],side?640+i*145:360-i*145,side,{zoom:2.25-i*.25,lift:-i*6,shade:i*.22});
        }
        show(one,n>1?360:310,0);show(two,n>1?640:690,1);
    }else if(scene.id==='online'){
        show(one,250,0);show(two,750,1);
        drawBolt(c,530,0,480,ground+10,{tick,seed:4,width:3,block:BLOCK});
    }else if(scene.id==='training'){
        // Blow after blow against a stone post.
        const moves=['lp','lk','hp','hk'],gap=26,lengths=moves.map(name=>clipLength(one,name)+gap),total=lengths.reduce((a,b)=>a+b,0)||1;
        let t=Math.max(0,age-20)%total,index=0;while(index<3&&t>=lengths[index]){t-=lengths[index];index++;}
        const acting=age>20&&t<lengths[index]-gap,hit=acting&&t>6&&t<14?(t%4<2?6:-3):0;
        stoneAt(c,'post',560+hit,ground-372,132,378,(bx,by)=>by<20?bx>4&&bx<40:bx>10&&bx<34,{seed:61,crack:3,seam:0});
        show(one,360,0,acting?{clip:moves[index],tick:t}:{});
    }else if(scene.id==='options')show(two,500,0,{clip:'walk'});
    else{
        // One blow taken apart, frame by frame.
        const length=clipLength(one,'hp')||1,t=(age*.35)%length;
        for(const [back,alpha,x] of [[14,.25,260],[7,.5,400],[0,1,560]]){c.globalAlpha=alpha;show(one,x,0,{clip:'hp',tick:Math.max(0,t-back)});}
        c.globalAlpha=1;
    }
    stoneAt(c,'title ledge',20,ground,960,84,(bx,by)=>bx>by*.6&&bx<319-by*.6,{seed:41,dark:.8,crack:1});
}

// ---- Before a fight ---------------------------------------------------
// Each side fills half the screen in their colour, split by lightning.
export const SPLIT={width:960,height:540};
// These canvases keep their height and take the screen's shape, so an upright
// phone sees both sides instead of the middle.
export function fitView(canvas){
    const shape=canvas.clientWidth/canvas.clientHeight,width=Math.round(Math.max(270,Math.min(1200,540*(shape||16/9)))/6)*6;
    if(canvas.width!==width)canvas.width=width;
}
export function drawVersus(c,tick,teams,image){
    fitView(c.canvas);
    const W=c.canvas.width,H=c.canvas.height,fit=Math.min(1,W/800),feet=H+44-(1-fit)*150,enter=ease(tick/14),top=W*.57,low=W*.43;
    teams.forEach((team,side)=>{
        const color=team[0]?.color??UI.edge,dir=side?1:-1;
        c.save();c.beginPath();
        if(side){c.moveTo(top,0);c.lineTo(W,0);c.lineTo(W,H);c.lineTo(low,H);}else{c.moveTo(0,0);c.lineTo(top,0);c.lineTo(low,H);c.lineTo(0,H);}
        c.clip();
        c.fillStyle=inked(color,.68);c.fillRect(0,0,W,H);
        // Broad folds of their banner, drifting.
        for(let i=0;i<15;i++){
            const x=Math.round(((i*104+dir*tick*.7)%1560+1560)%1560/BLOCK)*BLOCK-140;
            c.fillStyle=inked(color,i%3?.58:.78);
            for(let y=0;y<H;y+=BLOCK*3)c.fillRect(Math.round((x-(y/H)*134+134)/BLOCK)*BLOCK,y,i%3?33:51,BLOCK*3);
        }
        const x=side?W*.76:W*.24,off=dir*(1-enter)*W*.5-dir*Math.min(18,tick*.12);
        for(let i=team.length-1;i>=0;i--){
            const pose=i===0&&tick>=22&&tick-22<clipLength(team[0],'hp');
            drawFigure(c,team[i],x+off+dir*i*124*fit,feet-i*46*fit,{tick:pose?tick-22:tick,clip:pose?'hp':'idle',side,zoom:(2.9-i*.45)*fit,image,shade:i*.24});
        }
        c.restore();
    });
    drawBolt(c,top,-6,low,H+6,{tick,seed:9,width:tick<16?5:3,block:BLOCK});
}

// ---- Stage select -----------------------------------------------------
// The stage itself, moving, with both teams already standing on it. LIFT
// keeps the floor clear of the row of pictures under it.
const LIFT=64;
let lights=null;
export function drawStage(c,stage,tick,teams,image){
    fitView(c.canvas);
    const W=c.canvas.width,H=540,fit=Math.min(1,W/560),floor=stage.ground??430,drift=Math.sin(tick*.004)*Math.max(0,stage.width-W)*.3,camera=stage.width/2+drift;
    const screenX=x=>x-camera+W/2,backdrop=stage.backdrop;
    const art=backdrop?.painter?paintedBackdrop(stage):null,picture=art?.canvas??(backdrop?.image?image(backdrop.image):null);
    c.setTransform(1,0,0,1,0,0);c.fillStyle=UI.ink;c.fillRect(0,0,W,H);
    c.save();c.translate(0,-LIFT);c.imageSmoothingEnabled=false;
    if(picture){
        const bleed=backdrop.bleed??0,left=Math.round(screenX(-bleed)),span=stage.width+bleed*2;
        const w=picture.naturalWidth??picture.width,h=picture.naturalHeight??picture.height,line=Math.round(h*backdrop.floor);
        const lay=(ctx,source)=>{ctx.drawImage(source,0,0,w,line,left,0,span,floor);ctx.drawImage(source,0,line,w,h-line,left,floor,span,H-floor);};
        lay(c,picture);
        if(art){
            const k=span/w,ky=floor/line,kf=(H-floor)/(h-line),P=3;
            const at=(x,y)=>[left+x*k,y<=line?y*ky:floor+(y-line)*kf];
            lights??=Object.assign(document.createElement('canvas'),{width:W/P,height:H/P});
            if(lights.width!==W/P)lights.width=W/P;
            const p=lights.getContext('2d');
            const view={W,H,state:{tick,fighters:[],events:[]},stage,screenX,screenY:y=>floor+y,floor,zoom:1,k,at,overlay:()=>{if(art.overlay)lay(c,art.overlay);}};
            for(const front of [false,true]){
                p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,W/P,H/P);p.setTransform(1/P,0,0,1/P,0,0);
                if(front)stand();
                p.save();art.painter.animate?.(p,view,front,art.data);p.restore();
                c.drawImage(lights,0,0,W,H);
            }
        }else stand();
    }else stand();
    function stand(){
        for(const side of [0,1])for(let i=(teams[side]?.length??0)-1;i>=0;i--)
            drawFigure(c,teams[side][i],W/2+(side?1:-1)*(120+i*105)*fit,floor-i*5,{tick,side,zoom:1.05*(.4+.6*fit),image,shade:i*.2});
    }
    c.restore();
}
export function drawLedge(c,w,h,seed=71){
    const art=keptStone('strip '+[w,h],()=>carve(w,h,(x,y)=>y>0?1:0,{seed,dark:1.5,crack:1}));
    c.clearRect(0,0,w,h);if(art)c.drawImage(art,0,0);
}
// The winner's colours behind them on the results.
export function drawWinner(c,tick,color){
    const {width:w,height:h}=c.canvas;c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
    drawBanner(c,Math.round(w*.7),h-8,tick,color);
    const art=keptStone('winner '+[w,h],()=>carve(w,26,(x,y)=>x>y*.4&&x<w-y*.4?1:0,{seed:81,dark:1,crack:1}));
    if(art)c.drawImage(art,0,h-26);
}

// ---- Shatter ------------------------------------------------------------
// Covers the page with `picture` (an image or canvas), cracks it, then lets
// the pieces fall away from what is already there underneath. Never takes
// input, and does nothing for players who ask for less motion.
export const SHATTER_MS=560;
let falling=null;
export function shatter(picture,{dim=1,focus=[.5,.5]}={}){
    if(typeof document==='undefined'||!picture||document.hidden)return false;
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return false;
    const pw=picture.naturalWidth??picture.width,ph=picture.naturalHeight??picture.height;if(!pw||!ph)return false;
    falling?.();
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    const W=canvas.width=Math.ceil(innerWidth/2),H=canvas.height=Math.ceil(innerHeight/2);
    canvas.className='shatter';canvas.setAttribute('aria-hidden','true');
    const sheet=document.createElement('canvas');sheet.width=W;sheet.height=H;
    const s=sheet.getContext('2d'),scale=Math.max(W/pw,H/ph);
    try{s.drawImage(picture,(W-pw*scale)*focus[0],(H-ph*scale)*focus[1],pw*scale,ph*scale);}catch{return false;}
    if(dim<1){s.globalAlpha=1-dim;s.fillStyle=UI.ink;s.fillRect(0,0,W,H);}
    // Shards in rings around the break.
    const cx=W*.6,cy=H*.34,spokes=11,rings=[0,.13,.34,.68,1.5],reach=Math.hypot(W,H)*.8;
    const jag=(ring,spoke)=>{
        const i=(spoke%spokes+spokes)%spokes,wobble=Math.sin(i*12.9+ring*78.2)*43758.5,r=wobble-Math.floor(wobble);
        const angle=(i+(r-.5)*.6)/spokes*Math.PI*2,far=ring===0?0:rings[ring]*reach*(ring===rings.length-1?1:.8+r*.4);
        return [cx+Math.cos(angle)*far,cy+Math.sin(angle)*far];
    };
    const shards=[];
    for(let ring=0;ring<rings.length-1;ring++)for(let i=0;i<spokes;i++){
        const points=[jag(ring,i),jag(ring+1,i),jag(ring+1,i+1),jag(ring,i+1)];
        const mx=points.reduce((sum,p)=>sum+p[0],0)/4,my=points.reduce((sum,p)=>sum+p[1],0)/4,away=Math.atan2(my-cy,mx-cx);
        shards.push({points,mx,my,vx:Math.cos(away)*(120+ring*60),vy:Math.sin(away)*90-70,spin:(i%2?1:-1)*(.8+ring*.5),wait:ring*22});
    }
    let frame=0;const started=performance.now();
    const finish=()=>{cancelAnimationFrame(frame);clearTimeout(limit);canvas.remove();if(falling===finish)falling=null;};
    const limit=setTimeout(finish,SHATTER_MS+300);falling=finish;
    const draw=()=>{
        const now=performance.now()-started;if(now>=SHATTER_MS)return finish();
        c.clearRect(0,0,W,H);
        for(const shard of shards){
            const t=Math.max(0,(now-70-shard.wait)/1000);
            c.save();c.translate(shard.mx+shard.vx*t,shard.my+shard.vy*t+1500*t*t);c.rotate(shard.spin*t*2);c.translate(-shard.mx,-shard.my);
            c.beginPath();shard.points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
            c.save();c.clip();c.drawImage(sheet,0,0);c.restore();
            c.strokeStyle=now<200?UI.bone:UI.bolt;c.lineWidth=now<200?1:2;c.stroke();c.restore();
        }
        frame=requestAnimationFrame(draw);
    };
    draw();document.body.append(canvas);return true;
}
