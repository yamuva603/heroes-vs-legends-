import { animationFrame, allBoxes, clamp, HZ } from './engine.mjs';
import {drawTrainingRig} from './training-rig.mjs';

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
        if(!image){image=request();image.src=url;images.set(url,image);}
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
    const texture=frame&&cache(frame.image);
    ctx.save();
    const snap=smooth?value=>value:Math.round;
    ctx.translate(snap(x),snap(y));ctx.scale(frame?.flipX?-facing:facing,1);
    if(frame?.rotation)ctx.rotate(frame.rotation*Math.PI/180);
    if(texture){
        const [sx,sy,w,h]=frame.crop??[0,0,texture.naturalWidth,texture.naturalHeight];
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
    const clip=directed??model?.animations?.[state]??spec.animations[state];
    const time=Math.floor(age*(clip?.speed??1));
    const duration=clip?.reverse?clip.frames.reduce((sum,frame)=>sum+frame.ticks,0):0;
    const poseAge=clip?.reverse?duration-1-(clip.loop?time%duration:Math.min(time,duration-1)):time;
    return {sample:animationFrame(clip,poseAge),facing:directed?1:facing,
        scale:[spec.scale*(model?.scaleX??1),spec.scale*(model?.scaleY??1)],offset:model?.offset??[0,0]};
}

export function preloadFighter(spec,cache){
    const clips=[spec.animations];
    for(const model of Object.values(spec.visualModels??{}))
        clips.push(model.animations??{},model.left??{},model.right??{});
    const assets=new Set();
    for(const collection of clips)for(const clip of Object.values(collection))for(const frame of clip.frames){
        assets.add(frame.image);
        for(const layer of frame.layers??[])assets.add(layer.image);
    }
    for(const image of assets)cache(image);
}

export function readyVisual(view,previous,cache){
    const frame=view.sample?.frame;
    if(!frame)return view;
    if([frame,...(frame.layers??[])].every(cel=>cache(cel.image)))return view;
    return previous?{...previous,facing:view.facing}:null;
}

export function drawVisual(ctx,spec,state,age,facing,x,y,zoom,cache,view=visualPose(spec,state,age,facing)){
    const [dx,dy]=view.offset;
    const scale=view.scale.map(s=>s*zoom);
    const frame=view.sample?.frame;
    sprite(ctx,frame,x+dx*facing*zoom,y+dy*zoom,view.facing,scale,cache,spec.color,spec.smoothSprites);
    for(const layer of frame?.layers??[])sprite(ctx,layer,x+dx*facing*zoom,y+dy*zoom,view.facing,scale,cache,spec.color,spec.smoothSprites);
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
            core.addColorStop(0,'#ffffff');core.addColorStop(.76,'#e5ffff');core.addColorStop(1,'#a0efff');
            c.fillStyle=core;c.globalAlpha=.92;c.fillRect(origin,center-corona*.19,reach,corona*.38);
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
                glow.addColorStop(0,'#efffff');glow.addColorStop(.25,effect.color);glow.addColorStop(1,'#00dfff00');
                c.globalAlpha=.8;c.fillStyle=glow;c.beginPath();c.arc(cx,cy,radius*1.65,0,Math.PI*2);c.fill();
            }
        }
    }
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

export function renderGame(canvas, cache){
    const c=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    const previousReady=new WeakMap();
    let camera,zoom=1,tick=-1,shock=0,particles=[],cheer,stageId,lastFrame;
    function drawLayers(stage,foreground){
        for(const layer of stage.layers??[]){
            if(Boolean(layer.foreground)!==foreground)continue;
            const x=Math.round((layer.x??0)-camera*(layer.parallax??(foreground?1:.5))),y=layer.y??0;
            const scale=layer.scale??1;
            if(layer.image){
                const image=cache(layer.image);
                if(image)c.drawImage(image,x,y,image.naturalWidth*scale,image.naturalHeight*scale);
            }else if(layer.color){
                c.fillStyle=layer.color;c.fillRect(x,y,layer.width*scale,layer.height*scale);
            }
        }
    }
    return (state,debug,project,events=state.events,trainingHint='')=>{
        const effects=project.effects??{};
        c.imageSmoothingEnabled=false;
        const {stage,fighters}=state;
        const palette=stage.palette??['#101735','#273c65','#132138','#132735'];
        const distance=Math.abs(fighters[0].x-fighters[1].x);
        const cam=stage.camera??{};
        // MVC-style framing keeps the fighters readable at neutral. Projects
        // can opt out with rules.arcadeFraming=false when a stage needs its
        // original wide composition.
        const arcadeFraming=project.rules?.arcadeFraming!==false;
        const maxZoom=(cam.maxZoom??1)*(arcadeFraming?1.05:1);
        const neutralDistance=(cam.neutralDistance??550)*(arcadeFraming?.94:1);
        const targetZoom=clamp((W-(cam.margin??140))/Math.max(distance,neutralDistance),
            cam.minZoom??Math.min(maxZoom,W/stage.width),maxZoom);
        if(state.tick<tick||stage.id!==stageId){camera=undefined;particles=[];shock=0;zoom=targetZoom;cheer=undefined;tick=-1;stageId=stage.id;}
        // Camera easing factors are authored per 60 Hz frame; scale them by
        // real elapsed time so the camera glides identically at any refresh
        // rate and does not lurch after a late frame.
        const now=performance.now();
        const frames=lastFrame===undefined?1:clamp((now-lastFrame)*HZ/1000,0,4);lastFrame=now;
        const ease=rate=>1-Math.pow(1-rate,frames);
        zoom+= (targetZoom-zoom)*ease(cam.zoomSmoothing??.14);
        const half=W/(2*zoom);
        const left=Math.min(fighters[0].x,fighters[1].x),right=Math.max(fighters[0].x,fighters[1].x);
        camera=fightCameraCenter(stage.width,half,cam.edgePadding??0,left,right,camera,ease(cam.smoothing??.14));
        const above=clamp(-(fighters[0].y+fighters[1].y)*(cam.verticalTracking??.15),0,cam.verticalLimit??48);
        const floor=stage.ground+above;
        if(tick!==state.tick){
            for(const e of events){
                if(stage.audience&&(['ground-impact','tag','tag-entry','replacement'].includes(e.kind)||
                    e.kind==='hit'&&fighters.some(fighter=>fighter.combo>=3&&fighter.comboUntil>=state.tick))&&
                    (!cheer||state.tick-cheer.tick>=51))cheer={tick:state.tick,x:e.x};
                const style=Object.hasOwn(effects,e.kind)?effects[e.kind]:{
                    'tag-entry':{color:'#b9f6ff',life:18,scale:1.8,shake:1},
                    replacement:{color:'#ffd27d',life:22,scale:2.1,shake:2},
                    assist:{color:'#8ecbff',life:16,scale:1.4,shake:0},
                }[e.kind]??null;
                if(e.kind==='hit'||e.kind==='block'||style?.shake!==undefined)
                    shock=(style?.shake??(e.kind==='hit'?6:3))*(cam.shake??1);
                const duration=style?.life??14;
                particles.push({...e,style,duration,life:duration});
            }
            for(const p of particles)p.life--;
            particles=particles.filter(p=>p.life>0);shock=Math.max(0,shock-.6);tick=state.tick;
            if(particles.length>150)particles=particles.slice(-150);
        }
        const screenX=x=>W/2+(x-camera)*zoom+Math.round(Math.sin(state.tick*2)*shock);
        const screenY=y=>floor+y*zoom;
        const backdrop=stage.backdrop,backdropImage=backdrop&&cache(backdrop.image);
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
            c.fillStyle=palette[3];c.fillRect(0,floor,W,H-floor);
            c.fillStyle='#80c4cf';c.fillRect(0,Math.round(floor),W,2);
            c.strokeStyle='#275276';c.lineWidth=1;c.beginPath();
            for(let h=16;floor+h<H;h+=13){c.moveTo(0,Math.round(floor+h));c.lineTo(W,Math.round(floor+h));}
            for(let i=-12;i<24;i++){
                const x=Math.round(i*76-camera%76);c.moveTo(x,floor);c.lineTo(W/2+(x-W/2)*1.6,H);
            }
            c.stroke();
        }else{
            const bleed=backdrop.bleed??0;
            const width=(stage.width+bleed*2)*zoom;
            const left=Math.round(screenX(-bleed)),span=Math.ceil(width);
            const sourceWidth=backdropImage.naturalWidth,sourceHeight=backdropImage.naturalHeight;
            const sourceFloor=Math.round(sourceHeight*backdrop.floor);
            const floorLine=Math.round(floor);
            c.fillStyle=palette[0];
            c.fillRect(0,0,W,H);
            c.drawImage(backdropImage,0,0,sourceWidth,sourceFloor,left,0,span,floorLine);
            c.drawImage(backdropImage,0,sourceFloor,sourceWidth,sourceHeight-sourceFloor,left,floorLine,span,H-floorLine);
            const audience=stage.audience,peopleImage=audience&&cache(audience.image);
            if(peopleImage){
                const railY=Math.round(floorLine*audience.rail/backdrop.floor);
                const feetY=floorLine*audience.baseline/backdrop.floor;
                c.save();
                c.beginPath();c.rect(0,0,W,railY);c.clip();
                for(const person of audience.people){
                    const pose=audiencePose(person,stage,state.tick,cheer);
                    const frame=audience.clips[person.clip][pose.frame];
                    sprite(c,{...frame,image:audience.image},screenX(pose.x),feetY+pose.bob,
                        person.facing,person.scale*zoom,cache);
                }
                c.restore();
            }
            drawLayers(stage,false);
        }
        for(const assist of state.assists??[]){
            const spec=project.characters.find(character=>character.id===assist.id);
            if(spec)drawVisual(c,spec,assist.state,assist.age,assist.facing,
                screenX(assist.x),screenY(assist.y),zoom,cache);
        }
        for(const [side,a] of fighters.entries()){
            const visualEffect=timedMoveEffect(a);
            const x=screenX(a.x),y=screenY(a.y);
            c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(x,floor+3,a.spec.push*zoom,5,0,0,Math.PI*2);c.fill();
            if(a.flightUntil>state.tick)drawFlightWings(c,x,y,zoom,a.facing,a.spec.color,state.tick);
            if(['veil','rush'].includes(visualEffect?.effect.kind))drawMoveEffect(c,a,x,y,zoom,state.tick,visualEffect);
            if(a.spec.trainingRig)drawTrainingRig(c,a,x,y,zoom);
            else{
                const smoothing=c.imageSmoothingEnabled;
                if(a.spec.smoothSprites)c.imageSmoothingEnabled=true;
                const stateName=a.reaction?.clip??a.state,age=a.reaction?.age??a.age;
                const requested=visualPose(a.spec,stateName,age,a.facing);
                // If this pose's cels aren't available and nothing was drawn
                // before (fresh tag-in, failed image), stand in with the idle
                // pose so the fighter never disappears from the screen.
                const view=readyVisual(requested,previousReady.get(a),cache)??
                    readyVisual(visualPose(a.spec,'idle',0,a.facing),null,cache);
                if(view){
                    if(view===requested&&view.sample)previousReady.set(a,view);
                    c.save();
                    if(visualEffect?.effect.kind==='veil'){
                        const {from,until,opacity=.55}=visualEffect.effect;
                        c.globalAlpha=1-(1-opacity)*Math.sin(Math.PI*(a.age-from+1)/(until-from+1));
                    }
                    drawVisual(c,a.spec,stateName,age,a.facing,x,y,zoom,cache,view);
                    c.restore();
                }
                c.imageSmoothingEnabled=smoothing;
            }
            const move=a.spec.moves[a.state],trail=move?.swingTrail;
            if(trail&&a.age>move.startup&&a.age<=move.startup+move.active){
                const fade=1-(a.age-move.startup-1)/move.active;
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
                c.fillStyle=side?'#ffcf83':'#8ff0fb';
                c.font='bold 12px system-ui';c.textAlign='center';
                c.fillText('P'+(side+1),x,y+(a.spec.hurt.y-16)*zoom);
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
            if(sample)sprite(c,sample.frame,screenX(p.x),screenY(p.y),p.facing,zoom,cache);
            else if(p.spec.appearance==='violet-spark'){
                c.save();c.translate(screenX(p.x),screenY(p.y));c.scale(p.facing*zoom,zoom);
                c.fillStyle='#8541ff';c.globalAlpha=.39;c.fillRect(-33,-4,36,8);
                c.fillStyle='#c77aff';c.globalAlpha=.9;
                c.beginPath();c.moveTo(-16,0);c.lineTo(-4,-8);c.lineTo(14,0);c.lineTo(-4,8);c.closePath();c.fill();
                c.fillStyle='#f9dcff';c.fillRect(-9,-2,18,4);
                c.fillStyle='#9b59ff';c.globalAlpha=.53;
                for(let i=0;i<4;i++)c.fillRect(-11-(p.age*5+i*9)%30,((p.age+i*4)%11)-5,5,2);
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
            else{
                c.strokeStyle=p.style?.color??(p.kind==='block'?'#8adfff':'#ffb56b');
                const size=(4+elapsed*1.4)*(p.style?.scale??1);
                c.strokeRect(x-size,y-size,size*2,size*2);c.fillStyle=c.strokeStyle;
                c.fillRect(x-size*1.5,y,3,3);c.fillRect(x+size,y+size,3,3);
            }
        }
        c.globalAlpha=1;c.globalCompositeOperation='source-over';
        drawLayers(stage,true);
        fighters.forEach((a,i)=>{
            const x=i?W-384:34,w=350,fill=Math.round(w*a.life/a.spec.life);
            c.fillStyle='#081423';c.fillRect(x,39,w,17);
            c.fillStyle=a.spec.color;c.fillRect(i?x+w-fill:x,39,fill,17);
            c.fillStyle='#526d9b';c.fillRect(x,61,w*a.meter/a.spec.meter,3);
            c.fillStyle='#fff';c.font='bold 17px system-ui';c.textAlign=i?'right':'left';c.fillText(a.spec.name,i?x+w:x,32);
            const info=signatureReadout(a,state.tick);
            if(info){
                c.font='bold 11px system-ui';
                const signatureText=Math.floor(a.meter)+' / '+a.spec.meter+'  ·  '+info.text;
                const width=Math.ceil(c.measureText(signatureText).width)+12;
                c.fillStyle='#081423dd';c.fillRect(i?x+w-width:x,69,width,17);
                c.fillStyle=info.phase==='ready'?'#85f2dd':info.phase==='active'?'#fff0a9':'#e0ecfb';
                c.fillText(signatureText,i?x+w-6:x+6,81);
            }
        });
        if(trainingHint){
            c.font='600 12px system-ui';c.textAlign='left';
            const width=Math.ceil(c.measureText(trainingHint).width)+14;
            c.fillStyle='#081423e8';c.fillRect(34,93,width,21);
            c.fillStyle='#f2dfb0';c.fillText(trainingHint,41,108);
        }
        c.fillStyle='#0b1526';c.fillRect(W/2-40,17,80,45);c.fillStyle='#e9f5ff';
        c.textAlign='center';c.font='bold 25px monospace';c.fillText(state.training?'∞':String(Math.ceil(state.roundTime/HZ)),W/2,49);
        if(state.phase==='finish'){
            c.fillStyle='#071020dd';c.fillRect(0,H/2-51,W,102);c.fillStyle='#72e8e0';
            c.font='bold 38px system-ui';c.fillText(state.winner===null?'Draw':fighters[state.winner].spec.name+' wins',W/2,H/2+13);
        }
        return particles.length;
    };
}
