import {FIGHTER_TALL,framePicture,liftCap,lostEdge,moveLift,steadyLift,steadyZoom,LIFT_RATE} from './steady-camera.mjs';
import {sceneOf} from './plains-scene.mjs';
import {ROOF,drawHeights,drawHeightsFront,heightsOf,warmHeights} from './stage-heights.mjs';
import { animationFrame, allBoxes, clamp, HZ } from './engine.mjs';
import {traitReadout} from './fighter-traits.mjs';
import {GUARD_LIMIT} from './arcade-rules.mjs';
import {drawAbility} from './ability-effects.mjs';
import {clipOf,drawMoveArt,effectCue} from './move-art.mjs';
import {WEIGHT} from './hit-feel.mjs';
import {alterImage} from './alter-form.mjs';
import {drawWings} from './feather-wings.mjs';
import {HUD_FONT,UI,hudText} from './hud-style.mjs';
import {PIXEL,carve,crackLevel,drawBolt,drawLightning,drawShards,keptStone,placeStone} from './stone.mjs';
import {createFx} from './fx.mjs';
import {drawTrainingRig} from './training-rig.mjs';
import {paintedBackdrop} from './stage-painters.mjs';

import {speciesSheet,personLook} from './audience-looks.mjs';
import {guestFrame} from './lake-guests.mjs';
import {lakeCrowd} from './lake-lodge.mjs';
import {introCall} from './match-flow.mjs';
import {STAND_IN} from './grounding.mjs';
import {createLook} from './retro-look.mjs';
import {driveOf} from './body-drive.mjs';
import {createBodyMotion} from './body-motion.mjs';
import {isMirror,mirrorCache} from './mirror-palette.mjs';
import {signatureClip} from './showtime.mjs';
import {drawAccent} from './costume.mjs';

export function assetCache(request=()=>new Image()) {
    const images=new Map(),failures=new Map();
    const lookup=url=>{
        let image=images.get(url);
        // A cel that failed to load (file briefly missing while being rebuilt,
        // a decode hiccup) is retried a few times rather than staying blank
        // for the rest of the session.
        if(image?.complete&&!image.naturalWidth){
            const now=performance.now(),record=failures.get(url)??{tries:0,at:now};
            failures.set(url,record);
            if(record.tries<4&&now-record.at>1500){record.tries++;record.at=now;image=null;}
        }
        // decode() unpacks the picture off the main thread as soon as it
        // arrives, so the first frame that draws it doesn't stall to do so.
        if(!image){image=request();image.src=url;images.set(url,image);image.decode?.().catch(()=>{});}
        return image.complete&&image.naturalWidth ? image : null;
    };
    lookup.status=url=>{
        const image=images.get(url);
        return !image?.complete?'loading':image.naturalWidth?'ready':'missing';
    };
    lookup.count=()=>[...images.values()].filter(image=>image.complete&&image.naturalWidth).length;
    return lookup;
}

export function sprite(ctx, frame, x, y, facing, scale, cache, color='#74ded8',smooth=false){
    const [scaleX,scaleY]=Array.isArray(scale)?scale:[scale,scale];
    const texture=frame&&cache(frame.image),sourceCrop=frame?.crop;
    ctx.save();
    const snap=smooth?value=>value:Math.round;
    ctx.translate(snap(x),snap(y));ctx.scale(frame?.flipX?-facing:facing,1);
    if(frame?.rotation)ctx.rotate(frame.rotation*Math.PI/180);
    if(texture){
        const [sx,sy,w,h]=sourceCrop??[0,0,texture.naturalWidth,texture.naturalHeight];
        const [ax,ay]=frame.anchor, [ox,oy]=frame.offset??[0,0];
        ctx.drawImage(texture,sx,sy,w,h,snap((-ax+ox)*scaleX),snap((-ay+oy)*scaleY),snap(w*scaleX),snap(h*scaleY));
    }else{
        ctx.fillStyle=color;ctx.fillRect(-15*scaleX,-85*scaleY,30*scaleX,85*scaleY);
        ctx.fillStyle='#10182d';ctx.fillRect(2*scaleX,-82*scaleY,10*scaleX,5*scaleY);
    }
    ctx.restore();
}

export function visualPose(spec,state,age,facing){
    // Tag entry is a simulation state, but uses the fighter's authored dash
    // silhouette until dedicated tag cels are supplied.
    state=state==='tag-in'?'dash':state==='tag-out'?'back-walk':state;
    state=spec.states?.[state]?.animation??state;
    const model=spec.visualModels?.[spec.visualModel];
    const directed=(facing===-1?model?.left:model?.right)?.[state];
    const clip=directed??model?.animations?.[state]??signatureClip(spec,state,spec.animations[state]);
    const time=Math.floor(age*(clip?.speed??1));
    const duration=clip?.reverse?clip.frames.reduce((sum,frame)=>sum+frame.ticks,0):0;
    const poseAge=clip?.reverse?duration-1-(clip.loop?time%duration:Math.min(time,duration-1)):time;
    const sample=animationFrame(clip,poseAge);
    // The narrow alternate guard moves both of Guy's heels during idle.
    // Hold the wide stance while the breathing pass moves his chest.
    if(state==='idle'&&sample?.frame.image==='assets/guy/detail-idle-b.png'&&
        clip.frames[0]?.image==='assets/guy/detail-ready.png')
        sample.frame={...sample.frame,image:clip.frames[0].image};
    return {sample,facing:directed?1:facing,
        scale:[spec.scale*(model?.scaleX??1),spec.scale*(model?.scaleY??1)],offset:model?.offset??[0,0]};
}

// step() increments age after resolving collisions. Technique clips are
// authored in simulation ticks, including one-tick opening guard poses.
export function poseAge(spec,state,age){
    return spec.moves?.[state]?.technique?Math.max(0,age-1):age;
}

export function preloadFighter(spec,cache){
    if(spec.wings)cache(spec.wings.image);
    const clips=[spec.animations];
    for(const model of Object.values(spec.visualModels??{}))
        clips.push(model.animations??{},model.left??{},model.right??{});
    // Projectile art too, so a first throw never shows a placeholder.
    for(const move of Object.values(spec.moves??{}))if(move.projectile?.visual)clips.push({projectile:move.projectile.visual});
    const assets=new Set(Object.values(spec.moveArt??{}).flatMap(effect=>effect.images));
    for(const collection of clips)for(const clip of Object.values(collection))for(const frame of clip.frames){
        assets.add(frame.image);
        for(const layer of frame.layers??[])assets.add(layer.image);
    }
    // A fighter with an alter form also needs its recoloured frames ready.
    if(spec.alterForm)for(const image of [...assets])assets.add(alterImage(image,spec.alterForm));
    for(const image of assets)cache(image);
    // The pictures it started, so a loading bar can follow them.
    return [...assets];
}

export function readyVisual(view,previous,cache){
    const frame=view.sample?.frame;
    if(!frame)return view;
    if([frame,...(frame.layers??[])].every(cel=>cache(cel.image)))return view;
    return previous?{...previous,facing:view.facing}:view;
}

export function drawVisual(ctx,spec,state,age,facing,x,y,zoom,cache,view=visualPose(spec,state,age,facing)){
    const [dx,dy]=view.offset;
    const frame=view.sample?.frame;
    if(spec.wings&&frame){
        ctx.save();
        ctx.translate(x+dx*facing*zoom,y+dy*zoom);
        ctx.scale(view.facing*view.scale[0]*zoom,view.scale[1]*zoom);
        ctx.imageSmoothingEnabled=true;
        drawWings(ctx,spec.wings,frame,age,cache);
        ctx.restore();
    }
    // Character sheets can use different atlas cell heights.  Apply the
    // authored per-cel correction before the common fighter scale so feet and
    // silhouette height stay stable across attacks, jumps, and reactions.
    const scale=view.scale.map((s,index)=>s*zoom*(index===0?(frame?.scaleX??1):(frame?.scaleY??1)));
    if(frame&&spec.techniqueArtVersion===1){
        ctx.save();ctx.translate(x+dx*facing*zoom,y+dy*zoom);
        ctx.scale(view.facing*view.scale[0]*zoom,view.scale[1]*zoom);
        drawAccent(ctx,spec,state,age,frame,cache!==undefined&&cache.mirror===true);
        ctx.restore();
    }
    sprite(ctx,frame,x+dx*facing*zoom,y+dy*zoom,view.facing,scale,cache,spec.color,true);
    for(const layer of frame?.layers??[])sprite(ctx,layer,x+dx*facing*zoom,y+dy*zoom,view.facing,scale,cache,spec.color,true);
}

export function fightCameraCenter(stageWidth,half,pad,left,right,previous,smoothing){
    const stageMin=half-pad,stageMax=stageWidth-stageMin;
    if(stageMin>=stageMax)return stageWidth/2;
    const target=clamp((left+right)/2,stageMin,stageMax);
    const tracked=previous===undefined?target:previous+(target-previous)*smoothing;
    const safeMin=Math.max(stageMin,right-half+pad);
    const safeMax=Math.min(stageMax,left+half-pad);
    return safeMin<=safeMax?clamp(tracked,safeMin,safeMax):clamp(tracked,stageMin,stageMax);
}

export function audiencePose(person,stage,tick,cheer){
    const walking=person.speed!==undefined;
    const bleed=stage.backdrop.bleed??0;
    const span=stage.width+bleed*2;
    const travel=(((person.x+bleed+tick*person.speed)%span)+span)%span;
    const x=walking?travel-bleed:person.x;
    const phase=tick+person.phase;
    if(walking)return {x,frame:Math.floor(phase/7)%4,bob:0};
    const delay=cheer?Math.floor(Math.min(16,Math.abs(x-cheer.x)/42))+person.phase%6:0;
    const reaction=cheer?tick-cheer.tick-delay:-1;
    const route=[1,2,2,3,2,1];
    const frame=reaction>=0&&reaction<route.length*7?route[Math.floor(reaction/7)]:
        phase%112<10?1:phase%112>=96?3:0;
    return {x,frame,bob:Math.round(Math.sin(phase/12)*1.5)};
}

function timedMoveEffect(actor){
    const move=actor.spec.moves[actor.state],effect=move?.effect;
    return effect&&actor.age>=effect.from&&actor.age<effect.until?{move,effect}:null;
}
function drawMoveEffect(c,actor,x,y,zoom,tick,visual){
    const {move,effect}=visual;
    c.save();c.translate(x,y);c.scale(actor.facing*zoom,zoom);
    if(effect.kind==='rush'){
        c.globalCompositeOperation='lighter';c.fillStyle=effect.color;
        for(let i=0;i<8;i++){
            const drift=(tick*7+i*19)%85;
            c.globalAlpha=.16+(i%3)*.1;
            c.fillRect(-24-drift,-30-i*12,20+i*6,2+(i%3));
        }
        c.globalAlpha=.43;c.strokeStyle='#e6caff';c.lineWidth=3;
        c.beginPath();c.ellipse(42,-91,20,26,.25,0,Math.PI*2);c.stroke();
    }else if(effect.kind==='veil'){
        const envelope=Math.sin(Math.PI*(actor.age-effect.from+1)/(effect.until-effect.from+1));
        c.fillStyle=effect.color;
        for(let i=0;i<7;i++){
            const drift=Math.sin(tick*.19+i*1.7);
            c.globalAlpha=envelope*(.18+(i%3)*.045);
            c.beginPath();c.ellipse((i-3)*13+drift*9,-35-(i%4)*18,28+i*3,14+i*1.4,drift*.3,0,Math.PI*2);c.fill();
        }
        c.globalAlpha=envelope*.46;c.strokeStyle='#cadceb';c.lineWidth=1.4;
        c.beginPath();c.ellipse(-5,-45,49,23,0,0,Math.PI*2);c.stroke();
    }else if(effect.kind==='motes'){
        // Clustered ki motes: small diamond sparks and short brush-strokes
        // swirling off the striking palm. effect.scale enlarges the cluster.
        const scale=effect.scale??1,cx=effect.x??64,cy=effect.y??-112;
        const life=(actor.age-effect.from)/(effect.until-effect.from);
        c.globalCompositeOperation='lighter';
        const glow=c.createRadialGradient(cx,cy,2,cx,cy,34*scale);
        glow.addColorStop(0,(effect.core??'#f3dcff')+'cc');glow.addColorStop(.4,effect.color+'88');glow.addColorStop(1,effect.color+'00');
        c.globalAlpha=1-life*.5;c.fillStyle=glow;c.beginPath();c.arc(cx,cy,34*scale,0,Math.PI*2);c.fill();
        for(let i=0;i<14;i++){
            const a=i*2.4+tick*.35,r=(14+((i*13+actor.age*3)%40))*scale;
            const px=cx+Math.cos(a)*r+life*18*scale,py=cy+Math.sin(a)*r*.7;
            const s=(4.5+(i%3)*2.5)*scale;
            c.globalAlpha=(1-life*.6)*(.55+(i%2)*.4);c.fillStyle=i%4?effect.color:(effect.core??'#f3dcff');
            c.beginPath();c.moveTo(px,py-s);c.lineTo(px+s,py);c.lineTo(px,py+s);c.lineTo(px-s,py);c.closePath();c.fill();
        }
        c.strokeStyle=effect.color;c.lineCap='round';
        for(let i=0;i<4;i++){
            const a=i*1.6+tick*.2;c.globalAlpha=.6*(1-life);c.lineWidth=(3.5+i%2*1.5)*scale;
            c.beginPath();c.arc(cx+life*10*scale,cy,(22+i*10)*scale,a,a+.9);c.stroke();
        }
    }else{
        const {x:origin,y:top,w:reach,h}=move.box;
        const center=top+h/2;
        const firing=actor.age>=move.startup&&actor.age<move.startup+move.active;
        c.globalCompositeOperation='lighter';
        c.fillStyle=effect.color;
        const pulse=1+Math.sin(tick*.84)*.12;
        if(firing){
            const corona=h*pulse;
            const haze=c.createLinearGradient(origin,center-corona,origin,center+corona);
            haze.addColorStop(0,effect.color+'00');haze.addColorStop(.5,effect.color+'54');haze.addColorStop(1,effect.color+'00');
            c.fillStyle=haze;c.globalAlpha=1;c.fillRect(origin,center-corona,reach,corona*2);
            c.fillStyle=effect.color;
            c.globalAlpha=.66;c.fillRect(origin,center-corona*.5,reach,corona);
            const core=c.createLinearGradient(origin,center,origin+reach,center);
            core.addColorStop(0,'#ffffff');core.addColorStop(.76,effect.core??'#e5ffff');core.addColorStop(1,effect.core?effect.color:'#a0efff');
            c.fillStyle=core;c.globalAlpha=.92;c.fillRect(origin,center-corona*.19,reach,corona*.38);
            if(effect.darkCore){
                // A black core inside the crimson glow (B's alter blast), painted
                // normally so the bright layers around it cannot wash it out.
                c.globalCompositeOperation='source-over';
                const band=corona*.22,dark=c.createLinearGradient(origin,center-band,origin,center+band);
                dark.addColorStop(0,effect.color);dark.addColorStop(.28,effect.darkCore);dark.addColorStop(.72,effect.darkCore);dark.addColorStop(1,effect.color);
                c.fillStyle=dark;c.globalAlpha=.72;c.fillRect(origin,center-band,reach,band*2);
                c.globalCompositeOperation='lighter';
            }
            c.fillStyle='#ffffff';c.globalAlpha=.63;c.beginPath();
            c.ellipse(origin+2,center,8+pulse*5,8+pulse*5,0,0,Math.PI*2);c.fill();
            c.fillStyle=effect.color;c.globalAlpha=.75;
            for(let i=0;i<10;i++){
                const offset=(tick*23+i*37)%reach;
                c.fillRect(origin+offset,center+Math.sin(i*4+tick)*corona*.72,7+(i%3)*4,2);
            }
        }else{
            const radius=(5+Math.min(1,actor.age/Math.max(1,move.startup))*12)*pulse;
            for(const [cx,cy] of [[origin-4,center],[5,-110]]){
                const glow=c.createRadialGradient(cx,cy,1,cx,cy,radius*1.65);
                glow.addColorStop(0,'#efffff');glow.addColorStop(.25,effect.color);glow.addColorStop(1,effect.core?effect.color+'00':'#00dfff00');
                c.globalAlpha=.8;c.fillStyle=glow;c.beginPath();c.arc(cx,cy,radius*1.65,0,Math.PI*2);c.fill();
            }
        }
    }
    c.restore();
}

// Alter form: red smoke wisps curling up around the fighter, fading out in
// the last second before the form ends.
function drawAlterAura(c,x,y,zoom,facing,color,tick,left){
    const fade=Math.min(1,left/60);
    c.save();c.translate(x,y);c.scale(facing*zoom,zoom);c.globalCompositeOperation='lighter';c.lineCap='round';
    for(let i=0;i<9;i++){
        const phase=(tick*.9+i*23)%70/70,side=i%2?1:-1;
        const bx=side*(22+(i*7)%18),by=-20-phase*150;
        c.globalAlpha=fade*(1-phase)*.55;c.strokeStyle=color;c.lineWidth=3+(i%3);
        c.beginPath();c.moveTo(bx,by);c.bezierCurveTo(bx+side*18,by-14,bx-side*10,by-30,bx+side*6,by-46);c.stroke();
    }
    c.globalAlpha=fade*.18;c.fillStyle=color;c.beginPath();c.ellipse(0,-80,46,92,0,0,Math.PI*2);c.fill();
    c.restore();
}

function drawFlightWings(c,x,y,zoom,facing,color,tick){
    c.save();
    c.translate(x,y);c.scale(facing*zoom,zoom);
    c.globalCompositeOperation='lighter';
    c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.5;
    const beat=Math.sin(tick*.19)*9;
    for(const [offset,alpha] of [[9,.24],[-3,.37]]){
        c.globalAlpha=alpha;
        c.beginPath();c.moveTo(offset,-109);
        c.quadraticCurveTo(-37,-152-beat,-94,-159-beat);
        for(let feather=0;feather<6;feather++){
            const x=-93+feather*12,y=-151+feather*6-beat;
            c.quadraticCurveTo(x+10,y+9,x+2,y+20);
        }
        c.quadraticCurveTo(-25,-104,offset,-109);c.closePath();c.fill();
        c.globalAlpha=alpha+.15;c.stroke();
    }
    c.restore();
}

// Code-drawn contact effects used when a project supplies no effect art:
// a hot starburst on hit, a cyan guard flash on block, a dust puff for
// ground impacts and a soft ring for anything else. Drawn additively.
function drawImpact(c,p,elapsed,x,y,scale,floorY){
    const t=elapsed/p.duration,seed=p.seed??0;
    c.save();c.translate(x,y);
    if(p.kind==='hit'){
        scale*=WEIGHT[p.strength]?.size??1;
        if(p.direction){
            c.save();c.scale(p.direction,1);
            if(p.lift)c.rotate(-1.1);
            c.fillStyle=p.tint??'#ffce71';
            for(let i=-2;i<=2;i++){
                const reach=(44+elapsed*7-Math.abs(i)*10)*scale;
                c.beginPath();c.moveTo(0,0);c.lineTo(reach,i*reach*.22);
                c.lineTo(reach*.45,(i*reach*.1+5*scale));c.fill();
            }
            c.restore();
        }
        const reach=(18+elapsed*5.5)*scale,core=Math.max(0,(1-t*1.8))*15*scale;
        c.rotate((seed%8)*.39);
        c.fillStyle=p.style?.color??'#ffb24a';
        for(let i=0;i<8;i++){
            const length=reach*(i%2?.62:1)*(.85+((seed*7+i*13)%5)*.06),width=(i%2?3.5:6)*scale*(1-t*.6);
            c.rotate(Math.PI/4);
            c.beginPath();c.moveTo(core*.4,-width);c.lineTo(length,0);c.lineTo(core*.4,width);c.closePath();c.fill();
        }
        if(core>0){
            const glow=c.createRadialGradient(0,0,0,0,0,core*1.6);
            glow.addColorStop(0,'#ffffff');glow.addColorStop(.45,'#fff2b8');glow.addColorStop(1,'rgba(255,140,40,0)');
            c.fillStyle=glow;c.beginPath();c.arc(0,0,core*1.6,0,Math.PI*2);c.fill();
        }
        c.strokeStyle='#ffe3a0';c.lineWidth=2*scale*(1-t);
        c.beginPath();c.arc(0,0,(10+elapsed*7)*scale,0,Math.PI*2);c.stroke();
    }else if(p.kind==='block'){
        const radius=(14+elapsed*3)*scale;
        c.strokeStyle=p.style?.color??'#7fdcff';c.lineWidth=5*scale*(1-t);
        c.beginPath();c.arc(0,0,radius,-1.1,1.1);c.stroke();c.beginPath();c.arc(0,0,radius,Math.PI-1.1,Math.PI+1.1);c.stroke();
        const glow=c.createRadialGradient(0,0,0,0,0,radius);
        glow.addColorStop(0,'rgba(220,250,255,.9)');glow.addColorStop(1,'rgba(80,180,255,0)');
        c.fillStyle=glow;c.globalAlpha*=Math.max(0,1-t*1.6);c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fill();
    }else if(p.kind==='ground-impact'){
        c.translate(0,floorY-y);c.globalCompositeOperation='source-over';
        c.fillStyle='rgba(205,195,175,.55)';
        for(const side of [-1,1])for(let i=0;i<3;i++){
            const r=(7+i*3)*scale*(.6+t),dx=side*(10+i*12+elapsed*2.2)*scale;
            c.beginPath();c.ellipse(dx,-r*.45,r,r*.6,0,0,Math.PI*2);c.fill();
        }
    }else{
        c.strokeStyle=p.style?.color??'#ffb56b';c.lineWidth=3*scale*(1-t);
        c.beginPath();c.arc(0,0,(6+elapsed*2.6)*scale,0,Math.PI*2);c.stroke();
    }
    c.restore();
}

const HUD_GAP=46,HUD_EDGE=26;
// Slanted bar outline: the inner end (by the timer) is cut at an angle.
function hudBar(c,x,w,y,h,side){
    const slant=h*.7;
    c.beginPath();
    if(side){c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h);c.lineTo(x+slant,y+h);}
    else{c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w-slant,y+h);c.lineTo(x,y+h);}
    c.closePath();
}
// Head portrait in a square frame at the outer end of each life bar. Missing
// portraits (Studio fighters, the combat lab) fall back to initials.
const PORTRAIT=72,HUD_INNER=HUD_EDGE+PORTRAIT+10;
const BAR={y:24,h:22};
// Stone shapes are worked out for Player 1 and mirrored for Player 2.
function stonePiece(c,side,W,x,y,stone){
    c.save();if(side){c.translate(W,0);c.scale(-1,1);}
    placeStone(c,stone,x,y);c.restore();
}
// The block around a portrait and its life bar, with an opening for each. It
// cracks as the fighter's life falls.
function lifeFrame(W,level){
    const right=W/2-HUD_GAP,x0=HUD_EDGE-12,y0=0,w=right+16-x0,h=98;
    return keptStone('life '+W+' '+level,()=>carve(w/PIXEL,h/PIXEL,(bx,by)=>{
        const x=x0+bx*PIXEL,y=y0+by*PIXEL;
        const face=x>=HUD_EDGE&&x<HUD_EDGE+PORTRAIT&&y>=12&&y<12+PORTRAIT;
        const bar=y>=BAR.y&&y<BAR.y+BAR.h&&x>=HUD_INNER&&x<right-(y-BAR.y)*.7;
        if(face||bar)return 0;
        return (x<HUD_EDGE+PORTRAIT+8&&y>=2)||(y>=10&&y<BAR.y+BAR.h+12)?1:0;
    },{seed:5,crack:level,seam:46}));
}
function meterFrame(){
    return keptStone('meter',()=>carve(254/PIXEL,40/PIXEL,(bx,by)=>{
        const x=bx*PIXEL,y=by*PIXEL,open=x>=12&&x<242&&((y>=10&&y<22)||(y>=28&&y<34));
        return open?0:y>=2&&x<252-y*.35?1:0;
    },{seed:9,seam:38,wear:1.2}));
}
function drawPortrait(c,cache,spec,x,y,size,side,{dim=false}={}){
    c.save();
    if(size<PORTRAIT){
        c.fillStyle=UI.ink;c.fillRect(x-6,y-6,size+12,size+12);
        c.fillStyle=UI.rock;c.fillRect(x-4,y-4,size+8,size+8);
        c.fillStyle=UI.rockLit;c.fillRect(x-4,y-4,size+8,2);
        c.fillStyle=UI.ink;c.fillRect(x-1,y-1,size+2,size+2);
    }
    c.fillStyle=UI.dusk;c.fillRect(x,y,size,size);
    const image=spec&&cache?.('assets/portraits/'+spec.id+'.png');
    if(dim)c.filter='grayscale(1) brightness(.55)';
    if(image){
        c.imageSmoothingEnabled=true;
        // Portraits face right; P2's faces inward.
        if(side){c.translate(x+size,y);c.scale(-1,1);c.drawImage(image,0,0,size,size);}
        else c.drawImage(image,x,y,size,size);
    }else hudText(c,(spec?.name??'?').split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase(),
        x+size/2,y+size*.64,{size:size>40?20:10,align:'center'});
    c.restore();
}
// Where a fighter went who is out of view: a stone tag on the edge they left
// by, over their place on the floor. Drawn clear of the life bars and meters.
function drawLostTag(c,cache,spec,side,x,edge,W,H,tick,teamHud){
    const w=88,h=44,color=side?UI.p2:UI.p1,left=Math.round(clamp(x-w/2,12,W-w-12)),nod=Math.floor(tick/14)%2*PIXEL;
    const y=edge>0?H-122:teamHud?152:118,tip=clamp(x,left+20,left+w-20);
    c.save();
    placeStone(c,keptStone('lost',()=>carve(w/PIXEL,h/PIXEL,()=>1,{seed:33,wear:1})),left,y);
    c.fillStyle=UI.ink;c.fillRect(left+6,y+6,w-12,h-12);
    drawPortrait(c,cache,spec,left+9,y+9,26,side);
    hudText(c,'P'+(side+1),left+60,y+30,{size:20,color,align:'center'});
    // The arrow is stepped, block by block, like the stone it hangs from.
    c.translate(Math.round(tip),edge>0?y+h+2+nod:y-2-nod);c.scale(1,edge);
    for(const [grow,fill] of [[4,UI.ink],[0,color]]){
        c.fillStyle=fill;
        for(let row=0;row<4;row++){const half=16-row*4+grow;c.fillRect(-half,row*4-grow,half*2,4+grow*2);}
    }
    c.restore();
}
function drawLifeBar(c,a,side,trailLife,W,tick,cache){
    const px=side?W-HUD_EDGE-PORTRAIT:HUD_EDGE;
    drawPortrait(c,cache,a.spec,px,12,PORTRAIT,side);
    const w=W/2-HUD_GAP-HUD_INNER,x=side?W/2+HUD_GAP:HUD_INNER,{y,h}=BAR;
    const ratio=clamp(a.life/a.spec.life,0,1),trailRatio=clamp(trailLife/a.spec.life,0,1);
    c.save();
    hudBar(c,x-2,w+4,y-2,h+4,side);c.fillStyle=UI.dusk;c.fill();c.clip();
    // Bars drain toward the timer, like an arcade cabinet.
    const span=(r)=>side?[x+w*(1-r),w*r]:[x,w*r];
    // What the bench can still heal, under the damage trail.
    if(a.cap>a.life){const [rx,rw]=span(clamp(a.cap/a.spec.life,0,1));c.fillStyle=UI.edge;c.fillRect(rx,y,rw,h);}
    const danger=ratio<.3,blink=danger&&Math.sin(tick*.25)>.4;
    const [tx,tw]=span(trailRatio);c.fillStyle=danger?UI.bone:UI.p2;c.fillRect(tx,y,tw,h);
    const [lx,lw]=span(ratio);
    c.fillStyle=blink?UI.bone:danger?UI.p2:UI.gold;c.fillRect(lx,y,lw,h);
    c.globalAlpha=.3;c.fillStyle=UI.bone;c.fillRect(lx,y,lw,4);c.fillStyle=UI.ink;c.fillRect(lx,y+h-6,lw,6);
    c.restore();
    // The stone gives way a step at a time: it jolts and drops chips.
    const level=crackLevel(ratio),m=hudState(c,'stone'+side),now=hudNow();
    if(m.level===undefined||level<m.level)m.brokeAt=-1e9;else if(level>m.level)m.brokeAt=now;
    m.level=level;
    const age=(now-m.brokeAt)/1000,jolt=age<.25?Math.round(Math.sin(age*90)*(1-age*4)*2)*PIXEL:0;
    stonePiece(c,side,W,HUD_EDGE-12,jolt,lifeFrame(W,level));
    c.save();drawShards(c,side?W/2+HUD_GAP:HUD_EDGE,48,W/2-HUD_GAP-HUD_EDGE,age,level+side*9);c.restore();
    c.save();
    hudText(c,a.spec.name.toUpperCase(),side?x+w-6:x+6,y+h+30,{size:20,align:side?'right':'left'});
    c.restore();
}
function drawReserves(c,team,side,W,tick,project,cache){
    const reserves=team.rosterIds.map((id,index)=>({id,index})).filter(entry=>entry.index!==team.activeIndex);
    const size=26,barW=132,barH=9,inner=HUD_INNER+8;
    reserves.forEach(({id,index},row)=>{
        const spec=project?.characters?.find(character=>character.id===id);
        const life=team.reserves[index]?.life??0,ratio=clamp(life/Math.max(1,spec?.life??1),0,1);
        const y=88+row*(size+14),dead=life<=0;
        const px=side?W-inner-size:inner;
        drawPortrait(c,cache,spec,px,y,size,side,{dim:dead});
        const bx=side?px-10-barW:px+size+10,by=y+2;
        c.save();
        hudBar(c,bx-6,barW+12,by-5,barH+10,side);c.fillStyle=UI.ink;c.fill();
        hudBar(c,bx-4,barW+8,by-3,barH+6,side);c.fillStyle=UI.rock;c.fill();
        hudBar(c,bx,barW,by,barH,side);c.fillStyle=UI.dusk;c.fill();c.clip();
        const lw=barW*ratio,red=barW*(dead?0:clamp((team.reserves[index]?.cap??0)/Math.max(1,spec?.life??1),0,1));
        if(red>lw){c.fillStyle=UI.edge;c.fillRect(side?bx+barW-red:bx,by,red,barH);}
        c.fillStyle=UI.gold;c.fillRect(side?bx+barW-lw:bx,by,lw,barH);
        c.restore();
        c.save();
        hudText(c,(spec?.name??id).toUpperCase()+(dead?'  K.O.':''),side?bx+barW:bx,by+barH+16,{color:dead?UI.mist:UI.bone,align:side?'right':'left'});
        c.restore();
    });
    // Tag and assist readiness beside the reserve row.
    const seconds=ticks=>Math.ceil(ticks/HZ*10)/10+'s';
    const text=(team.tagCooldown>0?'TAG '+seconds(team.tagCooldown):'TAG ✓')+'   '+(team.assistCooldown>0?'ASSIST '+seconds(team.assistCooldown):'ASSIST ✓');
    const tx=side?W-inner-size-10-barW-14:inner+size+10+barW+14;
    c.save();hudText(c,text,tx,99,{color:team.tagCooldown>0?UI.mist:UI.gold,align:side?'right':'left'});c.restore();
}
// HUD motion kept per canvas and side, timed by the wall clock so it also runs
// while the round banner holds the match still: meters ease up as they fill,
// spent meter leaves a fading ghost, and a meter that turns ready flashes once.
const hudMotion=new WeakMap();
const hudNow=()=>typeof performance==='undefined'?0:performance.now();
function hudState(c,key){
    let all=hudMotion.get(c);if(!all){all={};hudMotion.set(c,all);}
    return all[key]??={};
}
// How worn the guard is, under the life bar; hidden while it is fresh.
function drawGuard(c,a,side,W,tick){
    if(!(a.guardWear>0))return;
    const w=112,y=62,x=side?W/2+HUD_GAP:W/2-HUD_GAP-w,ratio=clamp(a.guardWear/GUARD_LIMIT,0,1),hot=ratio>.65;
    c.save();
    c.fillStyle=UI.ink;c.fillRect(x-3,y-3,w+6,12);
    c.fillStyle=!hot?UI.mist:Math.sin(tick*.5)>0?UI.p2:UI.bone;c.fillRect(side?x:x+w*(1-ratio),y,w*ratio,6);
    hudText(c,'GUARD',side?x+w+8:x-8,y+7,{color:hot?UI.p2:UI.mist,align:side?'left':'right'});
    c.restore();
}
// Meter in quarters, the size of one Rush Cancel: two buy a Combo Breaker,
// four a super.
function drawPower(c,a,side,W,H){
    const w=230,gap=3,y=H-11,x=side?W-HUD_EDGE-w:HUD_EDGE,part=(w-gap*3)/4,ratio=clamp(a.meter/a.spec.meter,0,1)*4;
    c.save();
    c.fillStyle=UI.ink;c.fillRect(x,y-1,w,7);
    for(let i=0;i<4;i++){
        const fill=clamp(ratio-i,0,1),px=side?x+w-part-i*(part+gap):x+i*(part+gap);
        c.fillStyle=UI.dusk;c.fillRect(px,y,part,5);
        c.fillStyle=ratio>=4?UI.gold:fill===1?UI.bone:UI.edge;c.fillRect(side?px+part*(1-fill):px,y,part*fill,5);
    }
    c.restore();
}
function drawMeter(c,a,side,info,W,H,tick){
    const w=230,h=12,y=H-30,x=side?W-HUD_EDGE-w:HUD_EDGE;
    // A special that costs no meter shows its cooldown recharge instead.
    const signature=a.spec.moves?.[a.spec.signature],charge=signature&&!(signature.cost>0);
    const remaining=charge?Math.max(0,(a.moveReady?.[a.spec.signature]??0)-tick):0;
    const ratio=charge?(signature.cooldown?1-remaining/signature.cooldown:1):clamp(a.meter/a.spec.meter,0,1);
    const ready=info?.phase==='ready',active=info?.phase==='active';
    const m=hudState(c,'meter'+side),now=hudNow();
    if(m.shown===undefined||tick<m.tick){m.shown=m.ghost=ratio;m.ready=ready;m.readyAt=-1e9;}
    const dt=Math.min(.1,Math.max(0,(now-(m.at??now))/1000));m.at=now;m.tick=tick;
    if(ratio<m.shown){m.ghost=Math.max(m.ghost,m.shown);m.shown=ratio;}
    else m.shown=ratio-m.shown<.002?ratio:m.shown+(ratio-m.shown)*(1-Math.exp(-dt*14));
    m.ghost=Math.max(m.shown,m.ghost-dt*.9);
    if(ready&&!m.ready)m.readyAt=now;
    m.ready=ready;
    const shown=m.shown,flash=now-m.readyAt<450;
    c.save();
    c.fillStyle=UI.night;c.fillRect(x,y-1,w,h+2);
    // Charged with the lightning from the broken moon; it spills over the
    // stone once the super is ready.
    const fw=w*shown,fx=side?x+w-fw:x,lit=ready||active;
    c.fillStyle=flash?UI.bone:lit?UI.bolt:UI.edge;c.fillRect(fx,y,fw,h);
    drawLightning(c,fx,y,fw,h,tick,side+1,lit?UI.bone:UI.bolt);
    if(m.ghost>shown){
        const gw=w*(m.ghost-shown);c.fillStyle=UI.bone;c.fillRect(side?x+w-fw-gw:x+fw,y,gw,h);
    }
    c.fillStyle=UI.ink;
    for(let i=1;i<4;i++)c.fillRect(Math.round(x+w*i/4)-1,y,2,h);
    stonePiece(c,side,W,HUD_EDGE-12,H-40,meterFrame());
    if(lit)drawLightning(c,x,y-9,w,8,tick+2,side+5,UI.bolt);
    if(!charge)hudText(c,String(Math.floor(a.meter)),side?x-34:x+w+34,y-14,{size:20,align:side?'left':'right'});
    if(info)hudText(c,info.text.toUpperCase(),side?x+w:x,y-14,{color:ready||active?UI.gold:UI.mist,align:side?'right':'left'});
    c.restore();
}
function drawTimer(c,text,W){
    c.save();
    // A keystone that locks the two life bars together.
    placeStone(c,keptStone('timer',()=>carve(100/PIXEL,78/PIXEL,(x,y)=>{
        const half=48-y*PIXEL*.16;return y>=1&&Math.abs(x*PIXEL-49)<half?1:0;
    },{seed:14,wear:1.2})),W/2-50,0);
    c.fillStyle=UI.ink;c.fillRect(W/2-34,14,68,46);
    c.fillStyle=UI.rockLit;c.fillRect(W/2-34,60,68,2);
    hudText(c,text,W/2+2,48,{size:30,align:'center',outline:null});
    c.restore();
}
// A slab of stone hanging across the middle, y to y+h, for the big calls.
function drawSlab(c,W,w,h,y,crack){
    placeStone(c,keptStone('slab '+[w,h,crack],()=>carve(w/PIXEL,h/PIXEL,(bx,by)=>bx>by*.35+2&&bx<w/PIXEL-by*.35-2?1:0,{seed:91,seam:58,crack,wear:3})),Math.round((W-w)/2),y);
}
function drawFinish(c,state,fighters,W,H,tick){
    // The call slams down once: lightning to every edge, then cracked stone.
    const m=hudState(c,'finish'),now=hudNow();
    if(!(now-m.last<400))m.at=now;m.last=now;
    const t=(now-m.at)/1000,slam=clamp(t/.13,0,1),y=112;
    c.save();c.globalAlpha=.34*slam;c.fillStyle=UI.ink;c.fillRect(0,0,W,H);c.restore();
    if(t>.1&&t<.62)for(let i=0;i<9;i++){
        const angle=i/9*Math.PI*2+.3;
        drawBolt(c,W/2,y+62,W/2+Math.cos(angle)*W*.62,y+62+Math.sin(angle)*W*.62,{tick:Math.floor(now/16),seed:i+3,width:t<.3?3:2});
    }
    c.save();
    const jolt=t>.13&&t<.4?Math.round(Math.sin(t*95)*(1-t/.4)*5)*PIXEL:0;
    c.translate(W/2,y+62+jolt);c.scale(2.4-1.4*slam,2.4-1.4*slam);c.translate(-W/2,-y-62);
    drawSlab(c,W,620,124,y,3);
    const knockout=fighters.some(fighter=>fighter.life<=0);
    const headline=state.winner===null?'DRAW':knockout?'K.O.':'TIME';
    hudText(c,headline,W/2+6,y+104,{size:120,color:UI.gold,align:'center'});
    c.restore();
    c.save();drawShards(c,W/2-290,y+110,580,t-.13,17);drawShards(c,W/2-290,y+30,580,t-.13,23);c.restore();
    if(state.winner!==null&&t>.3)hudText(c,fighters[state.winner].spec.name.toUpperCase()+' WINS',W/2,y+162,{size:30,align:'center'});
}

// Round-win markers in a row under the timer box (which ends at y=78),
// Player 1's to the left of centre and Player 2's to the right. An empty
// slot is dark; a won round fills with gold.
function drawRoundPips(c,rounds,side,W){
    const size=26,gap=6,y=78,inner=W/2-6;
    // A round just won: its marker pops in large and settles, with a flash.
    const m=hudState(c,'pips'+side),now=hudNow(),wins=rounds.wins[side];
    if(m.wins===undefined||wins<m.wins)m.popAt=-1e9;
    else if(wins>m.wins)m.popAt=now;
    m.wins=wins;
    const pop=(now-m.popAt)/420;
    c.save();
    for(let i=0;i<rounds.roundsToWin;i++){
        const cx=side?W-inner+i*(size+gap)+size/2:inner-i*(size+gap)-size/2,won=i<wins;
        const popping=won&&i===wins-1&&pop>=0&&pop<1;
        c.save();c.translate(cx,y+size/2);
        if(popping){const s=1+.8*(1-pop)**2;c.scale(s,s);}
        const gem=r=>{c.beginPath();c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0);c.closePath();c.fill();};
        c.fillStyle=UI.ink;gem(size/2+2);c.fillStyle=UI.rock;gem(size/2);c.fillStyle=UI.ink;gem(size/2-3);
        c.fillStyle=popping&&pop<.4?UI.bone:won?UI.gold:UI.dusk;gem(size/2-4);
        c.restore();
    }
    c.restore();
}
// "ROUND n" / "FINAL ROUND", a 3-2-1 count, then "FIGHT!", while inputs are ignored.
function drawRoundCall(c,rounds,W,H){
    const {kind,text,local,span}=introCall(rounds.intro,rounds.label);
    const fight=kind==='fight',count=kind==='count';
    const grow=Math.min(1,local/(count?6:8)),fade=Math.min(1,(span-local)/8);
    c.save();
    c.globalAlpha=Math.max(0,fade);
    const scale=count?2.3-1.3*grow:1.6-.6*grow;
    // The slab cracks with each count and bursts on the word to fight.
    const y=108;
    if(fight)drawShards(c,W/2-200,y+50,400,local/60,31);
    else drawSlab(c,W,count?200:Math.max(440,text.length*44+90),104,y,count?clamp(4-Number(text),1,3):0);
    if(fight&&local<16)for(const side of [-1,1])drawBolt(c,W/2,y+52,W/2+side*W*.55,y+52+side*70,{tick:local,seed:side+7,width:3});
    c.translate(W/2,y+80);c.scale(scale,scale);
    hudText(c,text,0,0,{size:fight||count?80:60,color:fight||count?UI.gold:UI.bone,align:'center'});
    c.restore();
}

export function signatureReadout(actor,tick){
    const id=actor.spec.signature,move=actor.spec.moves[id];
    if(!move)return null;
    if(actor.flightUntil>tick)return {phase:'active',text:move.name+' · Flight '+Math.ceil((actor.flightUntil-tick)/6)/10+'s'};
    const remaining=Math.max(0,(actor.moveReady?.[id]??0)-tick);
    const missing=Math.max(0,Math.ceil((move.cost??0)-actor.meter));
    const phase=actor.state===id?'active':remaining?'cooldown':missing?'meter':'ready';
    const status=phase==='active'?(actor.age<move.startup?'Starting':actor.age<move.startup+move.active?'Active':'Recovering'):
        phase==='cooldown'?Math.ceil(remaining/6)/10+'s cooldown':phase==='meter'?'Need '+missing+' meter':'Ready';
    return {phase,text:move.name+' · '+status};
}

// Everything that moves does so in whole blocks of the finished picture
// (core/retro-look.mjs), so nothing crawls across its grid.
const onGrid=v=>Math.round(v/PIXEL)*PIXEL;
// hud:false leaves out the life bars and the rest, for the stage screen.
export function renderGame(canvas, cache,{hud=true}={}){
    const c=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    const previousReady=new WeakMap();
    const fx=createFx(),look=createLook(),motion=createBodyMotion();
    let accent=null;
    let camera,rise,zoom=1,tick=-1,shock=0,particles=[],cheer,stageId,lastFrame;
    // HUD state: the red "damage trail" behind each life bar and the tick
    // until which a freshly hit fighter flashes white.
    let trail=[],trailHold=[],flash=[];
    // A painted stage's moving layer (lights, rain, rays) is drawn at half
    // resolution and scaled up without smoothing, so it stays pixel art like
    // the backdrop. Its overlay (such as a fence) is drawn straight onto the
    // canvas first, so the moving layer lands on top of it.
    let stagePixels;
    function animateStage(art,view,front){
        // Its grid moves with the scenery, so lights do not crawl as it pans.
        const P=3,w=Math.ceil(W/P)+1,h=Math.ceil(H/P),shift=((Math.round(view.at(0,0)[0])%P)+P)%P-P;
        if(!stagePixels||stagePixels.width!==w||stagePixels.height!==h)
            stagePixels=Object.assign(document.createElement('canvas'),{width:w,height:h});
        const p=stagePixels.getContext('2d');
        p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,w,h);p.setTransform(1/P,0,0,1/P,-shift/P,0);
        const draw=front==='behind'?(...args)=>art.painter.behind(...args):art.painter.animate;
        p.save();const drew=draw?.(p,{...view,overlay:()=>view.overlay(c)},front===true,art.data);p.restore();
        // A painter with nothing on this layer says so, which saves a whole-screen copy.
        if(drew===false)return;
        c.save();c.imageSmoothingEnabled=false;c.setTransform(1,0,0,1,0,0);c.drawImage(stagePixels,shift,0,w*P,h*P);c.restore();
    }
    function drawLayers(stage,foreground){
        for(const layer of stage.layers??[]){
            if(Boolean(layer.foreground)!==foreground)continue;
            const near=layer.parallax??(foreground?1:.5),x=Math.round((layer.x??0)-camera*near),y=(layer.y??0)+Math.round((rise??0)*near);
            const scale=layer.scale??1;
            if(layer.image){
                const image=cache(layer.image);
                if(image)c.drawImage(image,x,y,image.naturalWidth*scale,image.naturalHeight*scale);
            }else if(layer.color){
                c.fillStyle=layer.color;c.fillRect(x,y,layer.width*scale,layer.height*scale);
            }
        }
    }
    // rounds: optional match-flow view (round pips and the round intro call).
    return (state,debug,project,events=state.events,trainingHint='',rounds=null,alternate=false)=>{
        const effects=project.effects??{};
        c.imageSmoothingEnabled=false;
        // During a K.O. the effects layer supplies a slow-motion finish to draw.
        const {stage}=state,fighters=fx.displayFighters(state.fighters,state);
        const palette=stage.palette??['#101735','#273c65','#132138','#132735'];
        const distance=Math.abs(fighters[0].x-fighters[1].x);
        const cam=stage.camera??{};
        // The view holds one size and the map stays still. Projects can opt
        // out with rules.arcadeFraming=false for a camera that keeps zooming.
        const arcadeFraming=project.rules?.arcadeFraming!==false;
        const maxZoom=cam.maxZoom??1,minZoom=cam.minZoom??Math.min(maxZoom,W/stage.width);
        // Only the K.O. moves in close.
        const closing=!arcadeFraming||state.phase==='finish';
        const targetZoom=(closing?fx.cameraZoom():1)*(arcadeFraming?steadyZoom(distance,W,maxZoom,minZoom):
            clamp((W-(cam.margin??140))/Math.max(distance,cam.neutralDistance??550),minZoom,maxZoom));
        if(state.tick<tick||stage.id!==stageId){camera=rise=undefined;particles=[];shock=0;zoom=targetZoom;cheer=undefined;tick=-1;stageId=stage.id;trail=[];trailHold=[];flash=[];}
        // Camera easing factors are authored per 60 Hz frame; scale them by
        // real elapsed time so the camera glides identically at any refresh
        // rate and does not lurch after a late frame.
        const now=performance.now();
        const frames=lastFrame===undefined?1:clamp((now-lastFrame)*HZ/1000,0,4);lastFrame=now;
        const ease=rate=>1-Math.pow(1-rate,frames);
        zoom+= (targetZoom-zoom)*ease(cam.zoomSmoothing??.14);
        if(Math.abs(targetZoom-zoom)<.0005)zoom=targetZoom;
        const half=W/(2*zoom);
        const left=Math.min(fighters[0].x,fighters[1].x),right=Math.max(fighters[0].x,fighters[1].x);
        camera=fightCameraCenter(stage.width,half,cam.edgePadding??0,left,right,camera,ease(cam.smoothing??.14));
        if(closing)camera=fx.cameraFocus(camera,fighters,stage.width,half,ease(.1));
        let cap=cam.verticalLimit??48;
        if(arcadeFraming){
            // A K.O. is about the loser: the view comes down with them.
            const over=state.phase==='finish',first=over&&state.winner!=null?1-state.winner:fighters[0].y<=fighters[1].y?0:1;
            const top=fighters[first],other=fighters[1-first];
            cap=liftCap(zoom,stage.ground,STAND_IN+H*(stage.backdrop?.floor??.84)+ROOF);
            // The K.O. plays its own fall, so the speed in the match is stale.
            const place={high:-top.y,low:over?0:-other.y,rise:over?0:-(top.vy??0),zoom,ground:stage.ground,cap,screen:H,hold:!over};
            rise=moveLift(rise,steadyLift(place),ease(LIFT_RATE),place);
        }else rise=clamp(-(fighters[0].y+fighters[1].y)*(cam.verticalTracking??.15),0,cap);
        // Whole pixels, and a K.O. rattle never shows what is over the roof.
        const floor=onGrid(stage.ground+Math.min(cap,rise+fx.koShake().y));
        if(tick!==state.tick){
            for(const e of events){
                if(['armor','decoy','perfect','wall','bounce','tech','burst','super','rush','breaker','guard-break','combo-tag','snap','team-super'].includes(e.kind))accent={...e,until:state.tick+24};
                if(stage.audience&&(['ground-impact','tag','tag-entry','replacement'].includes(e.kind)||
                    e.kind==='hit'&&fighters.some(fighter=>fighter.combo>=3&&fighter.comboUntil>=state.tick))&&
                    (!cheer||state.tick-cheer.tick>=51))cheer={tick:state.tick,x:e.x};
                const style=Object.hasOwn(effects,e.kind)?effects[e.kind]:{
                    'tag-entry':{color:'#b9f6ff',life:18,scale:1.8,shake:1},
                    replacement:{color:'#ffd27d',life:22,scale:2.1,shake:2},
                    assist:{color:'#8ecbff',life:16,scale:1.4,shake:0},
                    rush:{color:'#7dffb0',life:18,scale:1.7,shake:1},
                    breaker:{color:'#7fd4ff',life:30,scale:3.2,shake:7},
                    'guard-break':{color:'#ff5a6a',life:30,scale:3,shake:7},
                    'combo-tag':{color:'#ffe58a',life:22,scale:2.2,shake:3},
                    snap:{color:'#ff9a40',life:28,scale:2.8,shake:7},
                    'team-super':{color:'#ffe58a',life:34,scale:3.6,shake:7},
                    transform:{color:'#ff2a3a',life:34,scale:3.4,shake:4},
                    revert:{color:'#b45cff',life:20,scale:1.8,shake:0},
                }[e.kind]??null;
                const weight=e.kind==='hit'&&!style?WEIGHT[e.strength]:null;
                if(weight)shock=Math.max(shock,weight.shock*(cam.shake??1));
                else if(e.kind==='hit'||e.kind==='block'||style?.shake!==undefined)
                    shock=Math.max(shock,Math.min(12,(style?.shake??(e.kind==='hit'?6:3))*(cam.shake??1)*(e.force??1)));
                const duration=style?.life??(e.kind==='hit'?12:e.kind==='block'?10:14);
                particles.push({...e,style,duration,life:duration,seed:particles.length+state.tick});
                // Real time, so a pause or the frozen K.O. frame never leaves
                // a fighter stuck white.
                if(e.kind==='hit'&&e.target!=null)flash[e.target]=now+(weight?.flash??70);
            }
            for(const p of particles)p.life--;
            particles=particles.filter(p=>p.life>0);shock=Math.max(0,shock-.6);tick=state.tick;
            if(particles.length>150)particles=particles.slice(-150);
            shock=Math.max(shock,(fx.update(state,events)??0)*(cam.shake??1));
        }
        else if(state.phase==='finish'&&fighters!==state.fighters){
            for(const p of particles)p.life-=frames*.6;
            particles=particles.filter(p=>p.life>0);fx.settle(frames*.6);
        }
        fighters.forEach((a,i)=>{
            // The red trail holds while a combo is still landing, then drains
            // in real time (it also drains on the frozen K.O. frame).
            if(trail[i]===undefined||a.life>=trail[i]){trail[i]=a.life;trailHold[i]=now+400;return;}
            if(state.phase!=='finish'&&fighters[1-i].comboUntil>=state.tick)trailHold[i]=Math.max(trailHold[i],now+400);
            if(now>trailHold[i])trail[i]=Math.max(a.life,trail[i]-a.spec.life*.012*frames);
        });
        const koShake=fx.koShake();
        // Scenery and fighters share one whole-pixel origin while the zoom
        // rests, so they pan together instead of rounding apart.
        const origin=W/2-camera*zoom,steady=zoom===targetZoom?onGrid(origin):origin;
        const screenX=x=>steady+x*zoom+onGrid(Math.sin(state.tick*2)*(state.phase==='finish'?0:shock)+koShake.x);
        const screenY=y=>floor+y*zoom;
        // The scenery meets the floor a step behind the fighters, so they stand
        // on the ground rather than along its far edge.
        const horizon=stage.backdrop?floor-STAND_IN*zoom:floor;
        const fxView={W,H,state,stage,screenX,screenY,floor,horizon,zoom,cache,look};
        // A painted stage (backdrop.painter) is drawn in code once and then
        // framed exactly like a backdrop picture.
        const backdrop=stage.backdrop,art=backdrop?.painter?paintedBackdrop(stage):null;
        const backdropImage=art?.canvas??(backdrop?.image?cache(backdrop.image):null);
        // A scene is painted plane by plane, each at its own distance.
        const scene=backdropImage?sceneOf(stage):null;
        const sceneView=scene&&{...fxView,camera},gust=Math.min(1,shock/11);
        let stageView=null;
        if(!backdropImage){
            const sky=c.createLinearGradient(0,0,0,floor);
            sky.addColorStop(0,palette[0]);sky.addColorStop(1,palette[1]);c.fillStyle=sky;c.fillRect(0,0,W,H);
            c.fillStyle='#acd3e5';c.globalAlpha=.6;c.beginPath();c.arc(752-(camera-stage.width/2)*.11,110,38,0,Math.PI*2);c.fill();c.globalAlpha=1;
            for(let layer=0;layer<2;layer++){
                const shift=(camera*(layer===0?.32:.54))%118;
                c.fillStyle=layer===0?palette[2]:'#182943';
                for(let i=-1;i<11;i++){
                    const x=Math.round(i*118-shift),h=70+((i+13)*37+layer*19)%82;
                    c.fillRect(x,floor-h,70+layer*18,h);
                    c.fillStyle='#335774';
                    for(let j=0;j<4;j++)if((i+j)%3)c.fillRect(x+14+12*j,floor-h+22,4,8);
                    c.fillStyle=layer===0?palette[2]:'#182943';
                }
            }
            drawLayers(stage,false);
            if(floor<H){
            c.fillStyle=palette[3];c.fillRect(0,floor,W,H-floor);
            c.fillStyle='#80c4cf';c.fillRect(0,Math.round(floor),W,2);
            c.strokeStyle='#275276';c.lineWidth=1;c.beginPath();
            for(let h=16;floor+h<H;h+=13){c.moveTo(0,Math.round(floor+h));c.lineTo(W,Math.round(floor+h));}
            for(let i=-12;i<24;i++){
                const x=Math.round(i*76-camera%76);c.moveTo(x,floor);c.lineTo(W/2+(x-W/2)*1.6,H);
            }
            c.stroke();
            }
        }else if(scene){
            // Its planes have edges. Nothing of the last frame shows past them.
            c.fillStyle=palette[0];c.fillRect(0,0,W,H);
            scene.back(c,sceneView,gust);
        }else{
            const bleed=backdrop.bleed??0;
            const width=(stage.width+bleed*2)*zoom;
            const left=Math.round(screenX(-bleed)),span=Math.ceil(width);
            const sourceWidth=backdropImage.naturalWidth??backdropImage.width,sourceHeight=backdropImage.naturalHeight??backdropImage.height;
            const sourceFloor=Math.round(sourceHeight*backdrop.floor);
            const floorLine=Math.round(horizon);
            // At a fractional zoom, blocky scaling doubles some rows of pixels
            // and drops others as the camera moves. Smoothing keeps them even.
            c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
            const {top,ky,kf}=framePicture({height:sourceHeight,floor:sourceFloor,line:floorLine,zoom,screen:H});
            const lay=(ctx,source)=>{
                // Above the picture: the stage's own heights, or its sky carried on up.
                // A layer laid over the picture must not cover them.
                const over=ctx===c&&source!==backdropImage&&heightsOf(stage);
                if(top>0&&!over&&(ctx!==c||source!==backdropImage||!drawHeights(c,fxView,source,{left,top,span,ky})))ctx.drawImage(source,0,0,sourceWidth,1,left,0,span,Math.ceil(top)+1);
                ctx.drawImage(source,0,0,sourceWidth,sourceFloor,left,top,span,floorLine-top);
                if(floorLine<H)ctx.drawImage(source,0,sourceFloor,sourceWidth,sourceHeight-sourceFloor,left,floorLine,span,(sourceHeight-sourceFloor)*kf);
            };
            const rowOf=share=>top+share*sourceHeight*ky;
            warmHeights(c,stage,backdropImage);
            lay(c,backdropImage);
            drawHeightsFront(c,fxView,backdropImage,{left,top,span,ky});
            c.imageSmoothingEnabled=false;
            if(art){
                // Painted stages move: at() turns backdrop pixels into screen pixels.
                const kx=span/sourceWidth;
                const at=(x,y)=>[left+x*kx,y<=sourceFloor?top+y*ky:floorLine+(y-sourceFloor)*kf];
                const overlay=ctx=>{if(!art.overlay)return;
                    const smooth=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;
                    lay(ctx,art.overlay);
                    ctx.imageSmoothingEnabled=smooth;};
                stageView={...fxView,floor:horizon,k:kx,at,overlay};
                // A painter's behind() layer sits under the audience (a far crowd).
                if(art.painter.behind)animateStage(art,stageView,'behind');
            }
            const audience=stage.audience,peopleImage=audience&&cache(audience.image);
            // Up in the heights the crowd is under the screen with the floor.
            if(peopleImage&&rowOf(audience.baseline)-260*zoom<H){
                const railY=Math.round(rowOf(audience.rail));
                const feetY=rowOf(audience.baseline);
                c.save();
                c.beginPath();c.rect(0,0,W,railY);c.clip();
                // Each spectator wears their own outfit (core/audience-looks.mjs).
                audience.people.forEach((person,index)=>{
                    const pose=audiencePose(person,stage,state.tick,cheer);
                    const frame=audience.clips[person.clip][pose.frame];
                    const sheet=speciesSheet(peopleImage,personLook(person,index),audience.species);
                    sprite(c,{...frame,image:audience.image},screenX(pose.x),feetY+pose.bob,
                        person.facing,person.scale*zoom,()=>sheet);
                });
                c.restore();
            }
            drawLayers(stage,false);
            if(art)animateStage(art,stageView,false);
            // Draw at the same resolution as Tokyo's audience. The low-res
            // snow and fire pass would erase facial features and coat seams.
            if(art&&backdrop.painter==='frozen-lake'&&!audience){
                look.air(c,fxView);
                for(const person of lakeCrowd(state.tick)){
                    const [x,y]=stageView.at(art.data.hut[0]+person.x,art.data.hut[1]+person.y);
                    if(x< -65||x>W+65||y-150*zoom>H)continue;
                    const sheet=guestFrame(person.look,person.action,person.frame);
                    c.save();c.globalAlpha=person.alpha;
                    c.fillStyle='#13284955';c.beginPath();c.ellipse(x,y,21*zoom,3*zoom,0,0,Math.PI*2);c.fill();
                    sprite(c,{anchor:[48,122],crop:[0,0,sheet.width,sheet.height]},x,y+person.bob,
                        person.facing,person.scale*zoom,()=>sheet);
                    c.restore();
                }
            }
        }
        fx.haze(c,fxView);
        fx.stageBack(c,fxView);
        fx.koBack(c,fxView);
        fx.marks(c,fxView);
        look.begin(c,fxView);
        for(const assist of state.assists??[]){
            const spec=project.characters.find(character=>character.id===assist.id);
            if(!spec)continue;
            const x=onGrid(screenX(assist.x)),y=onGrid(screenY(assist.y));
            fx.shadow(c,{spec,y:assist.y},x,floor,zoom,stage);
            fx.fighter(c,fxView,ctx=>drawVisual(ctx,spec,clipOf(spec,assist.state,assist.finisher),poseAge(spec,assist.state,assist.age),assist.facing,
                x,y,zoom,cache),{x,zoom,grounded:assist.y===0,at:assist.x,up:-assist.y});
        }
        for(const [side,a] of fighters.entries()){
            const visualEffect=timedMoveEffect(a);
            const x=onGrid(screenX(a.x)),y=onGrid(screenY(a.y));
            fx.shadow(c,a,x,floor,zoom,stage);
            const clone=a.smokeClone;
            if(clone?.until>state.tick){
                c.save();c.globalAlpha=Math.min(.65,(clone.until-state.tick)/24);
                c.filter='saturate(0) brightness(1.4)';
                drawVisual(c,a.spec,'idle',state.tick,clone.facing,screenX(clone.x),screenY(clone.y),zoom,cache);c.restore();
            }
            if(a.flightUntil>state.tick&&!a.spec.wings)drawFlightWings(c,x,y,zoom,a.facing,a.spec.color,state.tick);
            if(a.formUntil>state.tick)drawAlterAura(c,x,y,zoom,a.facing,a.spec.color,state.tick,a.formUntil-state.tick);
            if(['veil','rush','motes'].includes(visualEffect?.effect.kind)&&!effectCue(a))drawMoveEffect(c,a,x,y,zoom,state.tick,visualEffect);
            if(a.spec.trainingRig)drawTrainingRig(c,a,x,y,zoom);
            else{
                const smoothing=c.imageSmoothingEnabled;
                // Same fighter on both sides: Player 2 wears the alternate colours.
                const look=(alternate?side===0:isMirror(state,side,a))?mirrorCache(cache):cache;
                // Art arrives at anything from 1 to 5 source pixels per stage
                // pixel. Filter it all the same way, so every fighter lands on
                // the same density and none of them sparkle as the camera zooms.
                c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
                const stateName=a.reaction?.clip??fx.reactionClip(side,a)??clipOf(a.spec,a.state,a.finisher===a.state),age=a.reaction?.age??motion.follow(side,a,state,poseAge(a.spec,a.state,a.age));
                const requested=visualPose(a.spec,stateName,age,a.facing);
                // If this pose's cels aren't available and nothing was drawn
                // before (fresh tag-in, failed image), stand in with the idle
                // pose so the fighter never disappears from the screen.
                const view=readyVisual(requested,previousReady.get(a),look)??
                    readyVisual(visualPose(a.spec,'idle',0,a.facing),null,look);
                if(view){
                    if(view===requested&&view.sample)previousReady.set(a,view);
                    fx.afterimages(c,side,a,fxView,(ctx,r)=>{
                        const ghostAge=poseAge(a.spec,r.state,r.age);
                        const ghost=visualPose(a.spec,r.state,ghostAge,r.facing);
                        if(readyVisual(ghost,null,look)===ghost)drawVisual(ctx,a.spec,r.state,ghostAge,r.facing,screenX(r.x),screenY(r.y),zoom,look,ghost);
                    });
                    // Weight and follow-through between the drawn poses.
                    const bend=motion.solve(side,a,fighters[1-side],state,view),shown=fx.squash(a,view);
                    const air=motion.air(side,a,state),drive=driveOf(a,state,fx.struck()[side]);
                    const pose=bend?{...shown,scale:[shown.scale[0],shown.scale[1]*bend.tall]}:shown;
                    const standY=y-(bend?.lift??0)*zoom,standX=x+fx.shake(side,state,flash[side]>=now,zoom);
                    c.save();
                    if(visualEffect?.effect.kind==='veil'){
                        const {from,until,opacity=.55}=visualEffect.effect;
                        c.globalAlpha=1-(1-opacity)*Math.sin(Math.PI*(a.age-from+1)/(until-from+1));
                    }
                    if(flash[side]>=now)c.filter='brightness(2.6) saturate(.35)';
                    fx.fighter(c,fxView,ctx=>{
                        ctx.save();
                        fx.recoil(ctx,side,a,x,y,zoom);
                        // The weight behind the pose: leaning from the soles, or the waist in the air.
                        if(drive.lean||drive.dx||drive.sy!==1||drive.sx!==1){
                            const from=y-(a.y<0?75*zoom:0);
                            ctx.translate(x+drive.dx*a.facing*zoom,from);ctx.transform(drive.sx,0,-drive.lean*a.facing,drive.sy,0,0);ctx.translate(-x,-from);
                        }
                        // Rolls and stretches of the airborne body, about its middle.
                        if(!a.turn&&(air.turn||air.sx!==1||air.sy!==1)){ctx.translate(x,y-air.pivot*zoom);ctx.rotate(air.turn*a.facing);ctx.scale(air.sx,air.sy);ctx.translate(-x,air.pivot*zoom-y);}
                        if(a.turn){ctx.translate(x,y-60*zoom);ctx.rotate(a.turn);ctx.translate(-x,60*zoom-y);}
                        motion.paint(ctx,{W,H,x:standX,y:standY,zoom,facing:a.facing,tall:-a.spec.hurt.y},bend,to=>
                            drawVisual(to,a.spec,stateName,age,a.facing,standX,standY,zoom,look,pose));
                        ctx.restore();
                    },{x,zoom,grounded:a.y===0,at:a.x,up:Math.max(0,-a.y)});
                    c.restore();
                }
                c.imageSmoothingEnabled=smoothing;
            }
            const painted=!a.reaction&&drawMoveArt(c,a,x,y,zoom,(alternate?side===0:isMirror(state,side,a))?mirrorCache(cache):cache);
            if(!a.reaction&&!painted&&!a.spec.moves[a.state]?.projectile?.painted&&a.spec.techniqueArtVersion===1)drawAbility(c,a,x,y,zoom);
            const swept=!a.reaction&&!a.spec.trainingRig&&fx.swing(c,a,x,y,zoom);
            const move=a.spec.moves[a.state],trail=swept||painted?null:move?.swingTrail;
            const trailStart=trail?.start??move?.startup;
            if(trail&&a.age>trailStart&&a.age<=move.startup+move.active){
                const fade=1-(a.age-trailStart-1)/(move.startup+move.active-trailStart);
                const [start,control,end]=trail.arc;
                c.save();
                c.translate(x,y);c.scale(a.facing*zoom,zoom);
                c.globalAlpha=.48*fade;
                c.lineCap='round';c.strokeStyle=trail.color;c.lineWidth=5*fade;
                c.beginPath();c.moveTo(...start);c.quadraticCurveTo(...control,...end);c.stroke();
                c.globalAlpha=.7*fade;c.strokeStyle='#fff3d9';c.lineWidth=1.4;
                c.stroke();c.restore();
            }
            if(fighters[0].spec.id===fighters[1].spec.id&&!a.spec.trainingRig){
                hudText(c,'P'+(side+1),x,y+(a.spec.hurt.y-16)*zoom,{color:side?UI.p2:UI.p1,align:'center'});
            }
            if(debug){
                for(const [type,regions] of Object.entries(allBoxes(a)))for(const b of regions){
                    c.strokeStyle={hurt:'#64ffc0',attack:'#ff667f',push:'#ffc674'}[type];
                    c.strokeRect(screenX(b.x),screenY(b.y),b.w*zoom,b.h*zoom);
                }
            }
        }
        for(const actor of fighters){
            const visual=timedMoveEffect(actor);
            if(visual?.effect.kind==='beam')drawMoveEffect(c,actor,screenX(actor.x),screenY(actor.y),zoom,state.tick,visual);
        }
        if(debug)for(const event of events)if(event.contact){
            for(const [box,color] of [[event.contact.hitbox,'#fff3a8'],[event.contact.hurtbox,'#a8ffdd']]){
                c.strokeStyle=color;
                c.strokeRect(screenX(box.x),screenY(box.y),box.w*zoom,box.h*zoom);
            }
        }
        c.globalCompositeOperation='lighter';
        for(const p of state.projectiles){
            const sample=animationFrame(p.spec.visual,p.age);
            // Drawn only once its image has loaded: the placeholder block would
            // show as a glowing blob in additive blending.
            if(sample&&p.spec.pursuit){
                // A physical weapon needs opaque steel even against a bright stage.
                const frame=sample.frame,x=screenX(p.x);
                c.save();c.globalCompositeOperation='source-over';
                if(cache(frame.image))fx.fighter(c,fxView,ctx=>sprite(ctx,frame,x,screenY(p.y),p.facing,
                    [zoom*(frame.scaleX??1),zoom*(frame.scaleY??1)],cache,undefined,true),{x,zoom});
                c.restore();
            }else if(sample){if(cache(sample.frame.image))sprite(c,sample.frame,screenX(p.x),screenY(p.y),p.facing,zoom,cache);}
            else if(p.spec.appearance==='arcane-blast'){
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);
                const hue=p.spec.color;
                c.shadowColor=hue;c.shadowBlur=12;
                if(p.burning){
                    // Draw from the ground upward. Offset phases keep the tongues
                    // independent and use simulation time so hit-stop freezes them.
                    const t=p.age,fade=Math.min(1,(p.expires-t)/12);
                    c.globalAlpha=fade;
                    c.shadowColor='#dc002f';c.shadowBlur=14;
                    c.fillStyle='#8c0027';
                    c.beginPath();c.ellipse(0,21,35,5,0,0,2*Math.PI);c.fill();
                    for(let layer=0;layer<3;layer++){
                        c.fillStyle=['#9e002c','#ed0037','#ff5261'][layer];
                        c.shadowBlur=layer===0?10:3;
                        for(let i=-3;i<=3;i++){
                            const x=i*8,phase=t*.19+i*2.41+layer*.63;
                            const h=(48-5*Math.abs(i)+8*Math.sin(phase)+4*Math.cos(phase*1.61))*(1-.29*layer);
                            const bend=6*Math.sin(phase*.71),w=10-layer*2;
                            c.beginPath();c.moveTo(x-w,22);
                            c.bezierCurveTo(x-w*1.4,22-h*.46,x+bend+5,22-h*.58,x+bend*1.4,22-h);
                            c.bezierCurveTo(x+bend+3,22-h*.57,x+w*1.45,22-h*.42,x+w,22);
                            c.fill();
                        }
                    }
                    for(let i=0;i<10;i++){
                        const rise=((t+i*17)%33)/33;
                        c.globalAlpha=fade*(1-rise);
                        c.fillStyle=i%3?'#ff284f':'#ffadb2';
                        c.beginPath();c.ellipse(27*Math.sin(i*7.4)+5*Math.sin(t*.14+i),10-rise*(41+i*2),
                            1.3-rise,2.6-rise,.4*Math.sin(t*.13+i),0,2*Math.PI);c.fill();
                    }
                }else{
                    c.rotate(Math.atan2(p.vy||0,Math.abs(p.vx??p.spec.speed)));
                    c.fillStyle=hue;c.beginPath();c.moveTo(-46,0);c.lineTo(0,-14);c.arc(0,0,14,-Math.PI/2,Math.PI/2);c.fill();
                    c.fillStyle='#fff1fe';c.beginPath();c.ellipse(0,0,12,8,0,0,7);c.fill();
                }
                c.restore();
            }else if(p.spec.appearance==='violet-spark'){
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);
                c.fillStyle='#8541ff';c.globalAlpha=.39;c.fillRect(-33,-4,36,8);
                c.fillStyle='#c77aff';c.globalAlpha=.9;
                c.beginPath();c.moveTo(-16,0);c.lineTo(-4,-8);c.lineTo(14,0);c.lineTo(-4,8);c.closePath();c.fill();
                c.fillStyle='#f9dcff';c.fillRect(-9,-2,18,4);
                c.fillStyle='#9b59ff';c.globalAlpha=.53;
                for(let i=0;i<4;i++)c.fillRect(-11-(p.age*5+i*9)%30,((p.age+i*4)%11)-5,5,2);
                c.restore();
            }else if(p.spec.appearance==='ki-motes'){
                // A travelling cluster of ki motes with a short brush-stroke tail,
                // in the move's colour (violet, or crimson in the alter form).
                const color=p.spec.color??'#b45cff',scale=p.spec.scale??1;
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom*scale,zoom*scale);
                c.globalAlpha=.35;c.fillStyle=color;c.fillRect(-60,-5,52,10);
                for(let i=0;i<9;i++){
                    const a=i*.7+p.age*.5,r=6+(i*7)%20,px=Math.cos(a)*r-i*2,py=Math.sin(a)*r*.8,s=4+(i%3)*2;
                    c.globalAlpha=.9;c.fillStyle=i%3?color:'#f3dcff';
                    c.beginPath();c.moveTo(px,py-s);c.lineTo(px+s,py);c.lineTo(px,py+s);c.lineTo(px-s,py);c.closePath();c.fill();
                }
                c.restore();
            }else if(p.spec.appearance==='wing-feathers'){
                // A fanned volley of three gilded feathers angled along the shot.
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);
                c.rotate(Math.atan2(p.vy??0,Math.abs(p.vx??p.spec.speed)));
                for(const [dy,lag] of [[-11,8],[0,0],[11,8]]){
                    c.save();c.translate(-lag,dy);
                    c.globalAlpha=.35;c.fillStyle='#ffd77a';c.fillRect(-34,-2,26,4);
                    c.globalAlpha=.95;c.fillStyle='#fff6d8';
                    c.beginPath();c.moveTo(16,0);c.quadraticCurveTo(0,-7,-14,-2);c.lineTo(-10,0);c.lineTo(-14,2);c.quadraticCurveTo(0,7,16,0);c.fill();
                    c.strokeStyle='#e7b341';c.lineWidth=1.2;c.beginPath();c.moveTo(14,0);c.lineTo(-12,0);c.stroke();
                    c.restore();
                }
                c.restore();
            }else if(p.spec.appearance==='crimson-wave'){
                // A standing crescent of red saber energy.
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);
                const pulse=1+Math.sin(p.age*.6)*.06;c.scale(pulse,pulse);
                for(const [w,color,alpha,blur] of [[12,'#ef2638',.35,18],[6,'#ef2638',.9,8],[2.2,'#fff1f1',1,0]]){
                    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.shadowColor='#ef2638';c.shadowBlur=blur;
                    c.beginPath();c.moveTo(-6,-30);c.quadraticCurveTo(22,0,-6,30);c.stroke();
                }
                c.shadowBlur=0;c.globalAlpha=.45;c.fillStyle='#ef2638';
                for(let i=0;i<4;i++)c.fillRect(-14-(p.age*4+i*9)%28,-22+i*14,8,2);
                c.restore();
            }else if(p.spec.appearance==='spinning-saber'){
                // The thrown saber, hilt and blade turning end over end.
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);c.rotate(p.age*.55);
                c.lineCap='round';
                for(const [w,color,alpha,blur] of [[9,'#ef2638',.35,16],[4.5,'#ef2638',.95,6],[1.8,'#fff1f1',1,0]]){
                    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.shadowColor='#ef2638';c.shadowBlur=blur;
                    c.beginPath();c.moveTo(-4,0);c.lineTo(-30,0);c.stroke();
                }
                c.shadowBlur=0;c.globalAlpha=1;c.fillStyle='#6d6969';c.fillRect(-4,-2.5,14,5);
                c.fillStyle='#2a2829';c.fillRect(2,-3,3,6);
                c.restore();
            }else{
                c.fillStyle=fighters[p.owner].spec.color;c.beginPath();
                c.ellipse(screenX(p.x),screenY(p.y),17*zoom,7*zoom,0,0,Math.PI*2);c.fill();
            }
        }
        for(const p of particles){
            const elapsed=p.duration-p.life,x=screenX(p.x),y=screenY(p.y);
            c.globalAlpha=(p.life/p.duration)*(p.style?.opacity??1);
            const image=animationFrame(p.style?.animation,elapsed);
            if(image)sprite(c,image.frame,x,y,1,p.style?.scale??1,cache);
            else drawImpact(c,p,elapsed,x,y,zoom*(p.style?.scale??1),screenY(0));
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
        fx.front(c,fxView);
        fx.koFront(c,fxView);
        if(stageView)animateStage(art,stageView,true);
        scene?.front(c,sceneView,gust);
        fx.foreground(c,fxView);
        drawLayers(stage,true);
        fx.post(c,fxView);
        look.finish(c);
        if(!hud)return particles.length;
        if(accent&&accent.kind!=='super'&&accent.until>state.tick&&accent.until-state.tick<=24){
            c.save();
            const word=accent.name?.toUpperCase()??({tech:'AIR RECOVERY',burst:'AIR DASH',wall:'WALL BOUNCE',perfect:'PERFECT GUARD',rush:'RUSH CANCEL',breaker:'COMBO BREAKER','guard-break':'GUARD BREAK','combo-tag':'COMBO TAG',snap:'FORCED SWITCH','team-super':'TEAM SUPER'})[accent.kind]??accent.kind.toUpperCase();
            const tx=clamp(screenX(accent.x),95,W-95),ty=clamp(screenY(accent.y)-83+accent.until-state.tick,135,H-110);
            hudText(c,word,tx,ty,{size:20,color:accent.color??UI.gold,align:'center'});c.restore();
        }
        if(state.phase!=='finish'&&!state.cinema)for(const [side,a] of fighters.entries()){
            const body=allBoxes(a).hurt??[],tall=Math.max(...body.map(b=>a.y-b.y),body.length?0:FIGHTER_TALL)+22;
            const edge=lostEdge(screenY(a.y-tall),screenY(a.y),H);
            if(edge)drawLostTag(c,cache,a.spec,side,screenX(a.x),edge,W,H,state.tick,Boolean(state.teams?.[0]?.reserves));
        }
        // Every mode uses the same life bar and portrait; team modes stack
        // the reserve partner's bar underneath.
        const teamHud=Boolean(state.teams?.[0]?.reserves);
        fighters.forEach((a,i)=>{
            drawLifeBar(c,a,i,trail[i]??a.life,W,state.tick,cache);
            if(teamHud)drawReserves(c,state.teams[i],i,W,state.tick,project,cache);
            drawGuard(c,a,i,W,state.tick);
            if(project?.rules?.arcadeImpact)drawPower(c,a,i,W,H);
            drawMeter(c,a,i,signatureReadout(a,state.tick),W,H,state.tick);
            const trait=traitReadout(a,state.tick);
            if(trait){
                c.save();const x=i?W-382:280,y=H-29;
                placeStone(c,keptStone('trait',()=>carve(59,17,(bx,by)=>bx>=5&&bx<54&&by>=4&&by<13?0:1,{seed:21,wear:1})),x-8,y-10);
                c.fillStyle=UI.ink;c.fillRect(x,y-3,102,20);
                c.fillStyle=trait.active?UI.gold:UI.mist;c.fillRect(x+2,y+13,98*trait.value/trait.max,3);
                hudText(c,trait.label,x+51,y+9,{color:trait.active?UI.gold:UI.bone,align:'center'});c.restore();
            }
        });
        if(trainingHint){
            c.font='400 10px '+HUD_FONT;c.textAlign='left';
            const width=Math.ceil(c.measureText(trainingHint).width)+14;
            c.fillStyle=UI.ink;c.fillRect(28,teamHud?136:104,width,21);
            c.fillStyle=UI.bone;c.fillText(trainingHint,35,teamHud?151:119);
        }
        // Training and untimed rounds (a limit past 999 s) show the infinity sign.
        drawTimer(c,state.training||state.roundTime>999*HZ?'∞':String(Math.ceil(state.roundTime/HZ)),W);
        fx.hud(c,fxView);
        for(const [side,a] of fighters.entries()){
            if(a.state!==a.spec.signature||!a.spec.signature||a.age>14||state.cinema&&state.cinema.side===side&&state.cinema.move===a.state)continue;
            const portrait=cache('assets/portraits/'+(a.spec.alterOf??a.spec.id)+'.png');
            if(!portrait)continue;
            c.save();c.globalAlpha=Math.min(1,(15-a.age)/5);
            c.translate(side?W:0,teamHud?150:104);if(side)c.scale(-1,1);
            c.beginPath();c.moveTo(0,0);c.lineTo(218,0);c.lineTo(169,68);c.lineTo(0,68);c.closePath();
            c.fillStyle=UI.night;c.fill();c.strokeStyle=UI.gold;c.lineWidth=4;c.stroke();c.clip();
            c.drawImage(portrait,-a.age,-36,240,240);c.restore();
        }
        if(state.phase==='finish'&&fx.bannerReady())drawFinish(c,state,fighters,W,H);
        fx.superTotals(c,fxView);
        if(rounds){
            fighters.forEach((a,i)=>drawRoundPips(c,rounds,i,W,state.tick));
            if(rounds.intro)drawRoundCall(c,rounds,W,H);
        }
        return particles.length;
    };
}
