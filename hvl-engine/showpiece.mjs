// The menus' big moments, all on canvas: full-size fighters, the two sides
// split by lightning before a fight, a live look at each stage, and one
// screen shattering into the next. Drawing only; menu.mjs and
// match-screens.mjs decide when.
import {UI} from './core/hud-style.mjs';
import {carve,drawBanner,drawBolt,inked,keptStone} from './core/stone.mjs';
import {drawWings} from './core/feather-wings.mjs';
import {paintedBackdrop} from './core/stage-painters.mjs';
import {sceneOf} from './core/plains-scene.mjs';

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
    c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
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
// ticks since these fighters arrived; after CAST ticks the next ones take over.
export const SCENE={width:1000,height:700},CAST=480;
// Shuffles the roster, keeping whoever was just on screen for last.
export function castHeroes(fighters,last=[],random=Math.random){
    const shuffled=[...fighters];
    for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
    const shown=last.slice(0,4),cast=[...shuffled.filter(f=>!shown.includes(f)),...shuffled.filter(f=>shown.includes(f))];
    return Array.from({length:6},(_,i)=>cast[i%cast.length]);
}
// The Battle Tower: a tapering ruin in the painting's dusk colours, lit by
// the moon on its right. Its crown has broken off and hangs above the rest.
const TOWER_BLOCK=4,TIERS=[[0,30,13,14],[30,66,16,17],[66,108,19,21],[108,156,23,29]];
function towerPart(crown){
    const W=72,H=156,mid=W/2,canvas=Object.assign(document.createElement('canvas'),{width:W,height:H}),g=canvas.getContext('2d');
    const noise=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
    const put=(color,x,y,w=1,h=1)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    const [dark,shade,stone,lit,rim]=['#241c3d','#3a2b4b','#584052','#86605c','#c08a6a'];
    TIERS.forEach(([from,to,top,low],tier)=>{
        if((tier===0)!==crown)return;
        for(let y=from;y<to;y++){
            const ledge=tier>0&&y-from<4,half=Math.round(top+(low-top)*(y-from)/(to-from))+(ledge?3-(y-from>2):0);
            for(let x=-half;x<=half;x++){
                // Jagged where the crown tore away, and worn battlements on top.
                const bite=Math.round(4+3*Math.sin(x*.7)+4*noise(x>>1,3));
                if(tier===0&&(y>to-1-bite||y<6&&((x+40)%9<3||y<noise(x>>2,9)*5)))continue;
                if(tier===1&&y-from<bite*.8)continue;
                const row=(y-from)/7|0,brick=(x+row%2*5+60)/10|0,wear=noise(brick*3+tier,row+9);
                // Chipped edges, and the odd stone missing or weathered.
                if(!ledge&&Math.abs(x)>half-2&&noise((x>0?1:2)+tier*5,y>>1)<.3)continue;
                const u=x/half,course=(y-from)%7===6&&noise(x>>2,row)<.75,joint=(x+row%2*5+60)%10===0&&noise(brick,row)<.6;
                let color=u<-.5?shade:u<.35?stone:lit;
                if(Math.abs(u+.5)<.08&&(x+y)%2||Math.abs(u-.35)<.08&&(x+y)%2)color=u<0?stone:shade===color?stone:lit;
                if(wear<.16)color=color===lit?stone:color===stone?shade:dark;
                else if(wear>.88)color=color===shade?stone:lit;
                if(course||joint)color=u>.35?stone:u<-.5?dark:shade;
                if(ledge)color=y-from===0?rim:u>.2?lit:stone;
                if(ledge&&y-from===3)color=dark;
                if(x===half-1&&!ledge)color=rim;
                if(Math.abs(x)===half)color=UI.ink;
                put(color,mid+x,y);
            }
        }
    });
    // Narrow arched windows climbing the tower, one floor after another.
    const windows=crown?[[0,13]]:[[-6,44],[5,54],[-9,78],[1,86],[10,95],[-12,118],[0,124],[12,131]];
    for(const [x,y] of windows){
        put(dark,mid+x-2,y,5,8);put(dark,mid+x-1,y-1,3);put(UI.gold,mid+x-1,y+1,3,6);put('#ffe9a8',mid+x,y+1,1,5);put(rim,mid+x-2,y+8,5);
    }
    if(!crown){put(dark,mid-7,140,15,16);put(dark,mid-5,137,11,3);put('#e08a34',mid-5,141,11,15);put('#e08a34',mid-3,139,7,2);}
    return canvas;
}
function drawTower(c,x,floor,tick){
    const w=72*TOWER_BLOCK,h=156*TOWER_BLOCK,left=x-w/2,top=floor-h+42,lift=-26+Math.round(Math.sin(tick*.03)*2)*3;
    const smooth=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;
    c.drawImage(keptStone('tower body',()=>towerPart(false)),left,top,w,h);
    for(const [dx,seed] of [[-34,3],[26,8]])drawBolt(c,x+dx,top+lift+96,x-dx*.3,top+152,{tick,seed,width:1,spread:.3,block:TOWER_BLOCK-1});
    c.drawImage(keptStone('tower crown',()=>towerPart(true)),left,top+lift,w,h);
    // Loose blocks drift with it.
    [[-74,96,3],[66,108,2],[-58,134,2],[82,70,2]].forEach(([dx,dy,size],i)=>{
        const y=top+dy+lift*.6+Math.round(Math.sin(tick*.025+i*2)*2)*3,s=size*TOWER_BLOCK;
        c.fillStyle='#584052';c.fillRect(x+dx,y,s,s);c.fillStyle='#c08a6a';c.fillRect(x+dx+s-TOWER_BLOCK,y,TOWER_BLOCK,s);
    });
    c.imageSmoothingEnabled=smooth;
}
// Fighters whose stance art has empty hands. Add an id here when more do.
export const EMPTY_HANDED=['vera-strike','pulseforge-reactor'];
// The Online pair: two empty-handed fighters, trading sides as the cast turns
// over. A roster without two of them uses whoever is on.
export function orbPair(fighters,heroes){
    const pair=fighters.filter(f=>EMPTY_HANDED.includes(f.id)).slice(0,2);
    if(pair.length<2)return heroes.slice(0,2);
    return fighters.indexOf(heroes[0])%2?pair.reverse():pair;
}
// A blocky ball of light in a fighter's colour, with sparks circling it.
function drawOrb(c,x,y,color,tick,seed=0){
    const P=4,R=11,spark=front=>{
        for(let i=0;i<3;i++){
            const a=tick*.035+seed+i*Math.PI*2/3;
            if(Math.sin(a)>0!==front)continue;
            const sx=Math.round(Math.cos(a)*(R+6)),sy=Math.round(Math.sin(a)*5+Math.cos(a)*(i-1)*4);
            c.fillStyle=front?UI.bone:color;c.fillRect(x+sx*P,y+sy*P,P*2,P*2);
        }
    };
    x=Math.round(x/P)*P;y=Math.round(y/P)*P;
    const halo=c.createRadialGradient(x,y,R*P*.6,x,y,R*P*2.7);
    halo.addColorStop(0,color+'88');halo.addColorStop(1,color+'00');
    c.fillStyle=halo;c.fillRect(x-R*P*3,y-R*P*3,R*P*6,R*P*6);
    spark(false);
    const deep=inked(color,.62),dim=inked(color,.32);
    for(let by=-R;by<=R;by++)for(let bx=-R;bx<=R;bx++){
        const d=Math.hypot(bx,by);if(d>R+.3)continue;
        // Lit from above, with slow swirls of light turning inside.
        const lit=(-bx*.5-by)/R,swirl=Math.sin(d*.75-tick*.06+Math.atan2(by,bx)*2+seed);
        let tone=lit*.55+swirl*.5+(1-d/R)*.45;
        if((bx+by)&1)tone+=.12;
        c.fillStyle=d>R-.7?deep:tone>.8?UI.bone:tone>.15?color:tone>-.35?dim:deep;
        c.fillRect(x+bx*P,y+by*P,P,P);
    }
    c.fillStyle='#ffffff';c.fillRect(x-5*P,y-7*P,4*P,P*2);c.fillRect(x-7*P,y-5*P,P*2,P*2);
    spark(true);
}
// Blocky flames over crossed logs, with sparks drifting up.
function campfire(c,x,y,tick){
    const P=5,t=Math.floor(tick/4),put=(color,bx,by,w,h=1)=>{c.fillStyle=color;c.fillRect(x+bx*P,y+by*P,w*P,h*P);};
    for(const [color,half,tall] of [['#c8321a',9,25],['#ff8a24',7,19],['#ffc94a',5,12],['#fff1b0',2,6]])for(let i=-half;i<=half;i++){
        const lick=.62+.24*Math.sin(t*.9+i*1.7+tall)+.2*Math.sin(t*.53-i*.9),h=Math.round(tall*(1-(i/(half+1))**2)*lick);
        if(h>0)put(color,i,-3-h,1,h);
    }
    for(let i=0;i<13;i++){
        const u=((tick+i*31)%110)/110;c.globalAlpha=1-u;
        put(i%3?'#ff9a2e':'#ffe08a',Math.round(Math.sin(i*5+u*5)*(4+u*9)),Math.round(-12-u*62),1);
    }
    c.globalAlpha=1;
    for(let i=-11;i<=11;i++){const d=Math.round(i*.16);put(UI.ink,i,-4+d,1,4);put('#7a4a34',i,-3+d,1,2);put(UI.ink,i,-4-d,1,4);put(i%4?'#8f5a3c':'#5c3528',i,-3-d,1,2);}
    for(const [bx,w] of [[-14,5],[-8,4],[-3,5],[3,4],[8,6]]){put(UI.ink,bx,-3,w,4);put(UI.rockDark,bx+1,-2,w-2,2);put(UI.rockLit,bx+1,-2,w-2,1);}
}
export function drawScene(c,scene,{tick,age,heroes,image}){
    const {width:W,height:H}=SCENE,ground=H-84,enter=Math.min(ease(age/16),ease((CAST-age)/12));
    c.clearRect(0,0,W,H);
    const [one,two]=heroes,slide=(side,far=260)=>(side?1:-1)*(1-enter)*far;
    const show=(fighter,x,side,more={})=>drawFigure(c,fighter,x+slide(side),ground+6+(more.lift??0),{tick,side,zoom:2.25,image,...more});
    if(scene.id==='arcade'){
        // Four challengers rest at a campfire under the tower.
        const glow=.9+.07*Math.sin(tick*.21)+.05*Math.sin(tick*.37);
        drawTower(c,500,ground,tick);
        // The near pair crouch by the flames, the far pair stand watch. Wings
        // go to the back, where they hide nobody.
        const camp=heroes.slice(0,4).sort((a,b)=>!!a?.wings-!!b?.wings);
        for(const i of [2,3,0,1]){
            const fighter=camp[i],near=i<2,side=i%2,from=near?200:362;
            c.globalAlpha=enter;
            drawFigure(c,fighter,500+(side?1:-1)*from,ground+(near?14:0),{tick:near?clipLength(fighter,'crouch')-1:tick,clip:near?'crouch':'idle',side,zoom:1.95,image});
        }
        c.globalAlpha=1;
        // Firelight falls on stone and fighters alike, fading into the night.
        c.globalCompositeOperation='source-atop';
        const dark=c.createRadialGradient(500,ground-60,150,500,ground-60,560);
        dark.addColorStop(0,'rgba(20,17,43,0)');dark.addColorStop(1,'rgba(20,17,43,.62)');c.fillStyle=dark;c.fillRect(0,0,W,H);
        const warm=c.createRadialGradient(500,ground-50,20,500,ground-50,430*glow);
        warm.addColorStop(0,'rgba(255,138,36,.6)');warm.addColorStop(.5,'rgba(255,110,30,.22)');warm.addColorStop(1,'rgba(255,90,20,0)');c.fillStyle=warm;c.fillRect(0,0,W,H);
        c.globalCompositeOperation='source-over';
    }else if(scene.id==='versus'){
        const n=scene.size??1;
        for(let i=n-1;i>0;i--)for(const side of [0,1]){
            const list=side?scene.right:scene.left;
            show(list[i],side?640+i*145:360-i*145,side,{zoom:2.25-i*.25,lift:-i*6,shade:i*.22});
        }
        show(one,n>1?360:310,0);show(two,n>1?640:690,1);
    }else if(scene.id==='online'){
        // Two far-off players, each standing over an orb that reaches the other.
        const pair=scene.pair??[one,two];
        pair.forEach((fighter,side)=>show(fighter,side?790:210,side));
        const spots=pair.map((_,side)=>[(side?632:368)+slide(side),ground-250+Math.round(Math.sin(tick*.04+side*2)*2)*4]);
        c.globalCompositeOperation='source-atop';
        pair.forEach((fighter,side)=>{
            const [x,y]=spots[side],light=c.createRadialGradient(x,y,20,x,y,230);
            light.addColorStop(0,(fighter?.color??UI.bolt)+'99');light.addColorStop(1,(fighter?.color??UI.bolt)+'00');
            c.fillStyle=light;c.fillRect(0,0,W,H);
        });
        c.globalCompositeOperation='source-over';
        c.globalAlpha=enter;
        pair.forEach((fighter,side)=>drawOrb(c,...spots[side],fighter?.color??UI.bolt,tick,side*2));
        c.globalAlpha=1;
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
    if(scene.id==='arcade')campfire(c,500,ground+12,tick);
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
    const scene=picture?sceneOf(stage):null;
    if(scene){
        const view={W,H:H+LIFT,state:{tick,fighters:[],events:[]},stage,floor,zoom:1.12,camera,cache:image};
        scene.back(c,view);stand();scene.front(c,view);
    }else if(picture){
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
