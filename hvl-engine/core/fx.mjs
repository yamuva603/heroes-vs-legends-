// Presentation effects layered on top of the core renderer. Everything here is
// visual only: it reads the match state and never changes it.
//
//   - fighter lighting: a rim light and ambient tint from the stage, so the
//     cels sit in the scene instead of looking pasted on
//   - floor reflections on glossy stages
//   - soft ground shadows that shrink while airborne
//   - landing squash and take-off stretch
//   - defender shake during hit-stop
//   - tinted afterimages behind fast movement
//   - dust on landings and dashes, extra sparks and debris on heavy hits
//   - signature "super" flash: the stage dims, a burst flares behind the
//     fighter and the move's name sweeps in
//   - an arcade combo counter
//   - stage ambience (lamp glow, drifting petals) and a vignette
//
// Stages opt into ambience with an `ambience` block in project.json:
//   {rim, tint, tintAlpha, reflection, lamps:[[u,v,width]], petals}
// where lamp u/v are fractions of the backdrop image above the floor line.

const hash=n=>{n=Math.imul(n^61^(n>>>16),9);n^=n>>>4;n=Math.imul(n,0x27d4eb2d);return ((n^(n>>>15))>>>0)/4294967296;};
const make=(w,h)=>{
    if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);
    return Object.assign(document.createElement('canvas'),{width:w,height:h});
};
const DEFAULT_LIGHT={rim:'#d8e8ff',tint:'#1c2448',tintAlpha:.1,rimAlpha:.5,reflection:0};

export function createFx(){
    const layers=new Map();
    const layer=(name,w,h)=>{
        let entry=layers.get(name);
        if(!entry||entry.canvas.width!==w||entry.canvas.height!==h){
            const canvas=make(w,h);
            entry={canvas,ctx:canvas.getContext('2d')};
            layers.set(name,entry);
        }
        return entry;
    };
    let lastTick=-1;
    const history=[[],[]],previous=[{},{}],supers=[null,null],combos=[{shown:0,until:-1,pop:0},{shown:0,until:-1,pop:0}];
    let dust=[],sparks=[],flashUntil=-1;
    const landed=new WeakMap();

    function reset(){
        history[0]=[];history[1]=[];previous[0]={};previous[1]={};
        supers[0]=supers[1]=null;dust=[];sparks=[];flashUntil=-1;ko=null;
        for(const combo of combos){combo.shown=0;combo.until=-1;combo.pop=0;}
    }
    const isSuper=a=>{
        const move=a.spec.moves[a.state];
        return !!move&&(a.state===a.spec.signature||move.transform||move.alterOnly);
    };
    const puff=(x,count,spread,tick,lift=0)=>{
        for(let i=0;i<count;i++){
            const r=hash(tick*31+i*7+Math.round(x));
            dust.push({x:x+(r-.5)*spread,y:-2-lift,vx:(r-.5)*2.6+(i%2?1.2:-1.2),vy:-.4-hash(i+tick)*.9,
                size:5+hash(i*13+tick)*6,life:22+(i%3)*5,age:0});
        }
    };

    // Called once per simulation tick with that tick's events.
    function update(state,events){
        if(state.tick<lastTick)reset();
        lastTick=state.tick;
        if(state.phase==='finish'){supers[0]=supers[1]=null;}
        state.fighters.forEach((a,side)=>{
            const prev=previous[side];
            history[side].push({tick:state.tick,x:a.x,y:a.y,state:a.reaction?.clip??a.state,age:a.reaction?.age??a.age,facing:a.facing});
            while(history[side].length>1&&state.tick-history[side][0].tick>14)history[side].shift();
            if(prev.airborne&&a.y>=0&&!a.stun){landed.set(a,state.tick);puff(a.x,6,28,state.tick);}
            const dashing=a.mobilityAction&&['dash','backdash'].includes(a.mobilityAction.key)&&a.y===0;
            if(dashing&&!prev.dashing)puff(a.x-a.facing*10,4,18,state.tick);
            if(state.phase!=='finish'&&isSuper(a)&&(prev.state!==a.state||!supers[side])&&a.age<=2){
                const move=a.spec.moves[a.state];
                supers[side]={start:state.tick,state:a.state,name:move.name??a.state,color:a.spec.color};
                flashUntil=performance.now()+60;
            }
            if(supers[side]&&(a.state!==supers[side].state||state.tick-supers[side].start>70))supers[side]=null;
            const combo=combos[side];
            if(a.combo>=2&&state.tick<=a.comboUntil){
                if(a.combo!==combo.shown){combo.shown=a.combo;combo.pop=state.tick;}
                combo.damage=a.comboDamage;combo.until=a.comboUntil+45;
            }
            previous[side]={state:a.state,dashing,airborne:a.y<0};
        });
        for(const e of events){
            if(e.kind!=='hit')continue;
            const heavy=(e.damage??0)>=60;
            const attacker=state.fighters[1-(e.target??0)];
            const count=heavy?10:5;
            for(let i=0;i<count;i++){
                const r=hash(state.tick*17+i*29),angle=r*Math.PI*2,speed=(heavy?5:3.5)+hash(i*3+state.tick)*3;
                sparks.push({x:e.x,y:e.y,vx:Math.cos(angle)*speed+(attacker?.facing??1)*1.5,vy:Math.sin(angle)*speed-2,
                    life:14+(i%4)*3,age:0,color:i%3?'#ffd27a':attacker?.spec.color??'#ffffff'});
            }
            if(heavy)flashUntil=Math.max(flashUntil,performance.now()+35);
        }
        for(const p of dust){p.age++;p.x+=p.vx;p.y+=p.vy;p.vx*=.9;p.vy*=.92;}
        dust=dust.filter(p=>p.age<p.life);
        for(const p of sparks){p.age++;p.x+=p.vx;p.y+=p.vy;p.vy+=.45;p.vx*=.96;}
        sparks=sparks.filter(p=>p.age<p.life);
        if(dust.length>80)dust=dust.slice(-80);
        if(sparks.length>120)sparks=sparks.slice(-120);
    }

    const lighting=stage=>({...DEFAULT_LIGHT,...(stage.ambience??{})});

    // Behind the fighters: lamp glow, background petals and the super dimmer.
    function stageBack(c,view){
        const {W,H,state,stage,screenX,floor,zoom}=view;
        const amb=stage.ambience;
        if(amb&&stage.backdrop){
            const bleed=stage.backdrop.bleed??0,span=stage.width+bleed*2;
            c.save();c.globalCompositeOperation='lighter';
            amb.lamps?.forEach(([u,v,width=.12],i)=>{
                const x=screenX(-bleed+u*span),y=v*floor,w=width*span*zoom;
                const flicker=i===2&&hash(Math.floor(state.tick/5))<.06?.35:1;
                const glow=c.createRadialGradient(x,y,2,x,y,w*.75);
                glow.addColorStop(0,'rgba(220,245,255,.34)');glow.addColorStop(.35,'rgba(150,210,255,.12)');glow.addColorStop(1,'rgba(150,210,255,0)');
                c.globalAlpha=flicker;c.fillStyle=glow;
                c.beginPath();c.ellipse(x,y+w*.12,w*.75,w*.42,0,0,Math.PI*2);c.fill();
                // A faint cone of light falling to the platform.
                const cone=c.createLinearGradient(0,y,0,floor);
                cone.addColorStop(0,'rgba(200,235,255,.07)');cone.addColorStop(1,'rgba(200,235,255,0)');
                c.fillStyle=cone;c.beginPath();
                c.moveTo(x-w*.42,y+4);c.lineTo(x+w*.42,y+4);c.lineTo(x+w*.85,floor);c.lineTo(x-w*.85,floor);c.closePath();c.fill();
            });
            c.restore();
            if(amb.petals)drawPetals(c,view,0);
        }
        const active=supers.find(Boolean);
        if(active){
            const t=state.tick-active.start;
            const alpha=Math.min(.55,t*.12)*(t>40?Math.max(0,1-(t-40)/20):1);
            if(alpha>0){c.fillStyle=`rgba(4,6,16,${alpha.toFixed(3)})`;c.fillRect(0,0,W,H);}
        }
        supers.forEach((s,side)=>{
            if(!s)return;
            const a=state.fighters[side],t=state.tick-s.start;
            const x=screenX(a.x),y=floor+a.y*zoom-90*zoom,r=(60+t*9)*zoom;
            c.save();c.globalCompositeOperation='lighter';c.globalAlpha=Math.max(0,.8-t/40);
            const burst=c.createRadialGradient(x,y,4,x,y,r);
            burst.addColorStop(0,'#ffffff');burst.addColorStop(.25,s.color);burst.addColorStop(1,s.color+'00');
            c.fillStyle=burst;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
            c.strokeStyle=s.color;c.lineWidth=3;
            for(let i=0;i<14;i++){
                const angle=i/14*Math.PI*2+t*.05,inner=r*.35,outer=r*(.75+hash(i+s.start)*.4);
                c.beginPath();c.moveTo(x+Math.cos(angle)*inner,y+Math.sin(angle)*inner);
                c.lineTo(x+Math.cos(angle)*outer,y+Math.sin(angle)*outer);c.stroke();
            }
            c.restore();
        });
    }

    function drawPetals(c,view,front){
        const {W,state,floor}=view;
        c.save();
        for(let i=front;i<22;i+=2){
            const speed=.55+hash(i*5)*.6,period=Math.round((W+200)/speed);
            const t=(state.tick+Math.floor(hash(i*11)*period))%period;
            const x=-60+t*speed+Math.sin(t*.03+i)*24;
            const y=hash(i*7)*floor*.8+20+t*.18+Math.sin(t*.05+i*2)*10;
            if(y>floor+40)continue;
            const spin=t*.08+i,size=(front?4:3)*(.8+hash(i*3)*.5);
            c.save();c.translate(x,y);c.rotate(spin);c.scale(1,Math.abs(Math.cos(spin*.7))*.8+.2);
            c.globalAlpha=front?.85:.55;c.fillStyle=i%3?'#ffc4dc':'#ffe3ee';
            c.beginPath();c.ellipse(0,0,size,size*.6,0,0,Math.PI*2);c.fill();
            c.restore();
        }
        c.restore();
    }

    function shadow(c,a,x,floor,zoom){
        const height=Math.max(0,-a.y),fade=Math.max(.25,1-height/220),w=a.spec.push*zoom*(1.25-.45*(1-fade));
        const g=c.createRadialGradient(x,floor+3,1,x,floor+3,w);
        g.addColorStop(0,`rgba(0,0,0,${(.5*fade).toFixed(3)})`);g.addColorStop(.7,`rgba(0,0,0,${(.25*fade).toFixed(3)})`);g.addColorStop(1,'rgba(0,0,0,0)');
        c.save();c.fillStyle=g;c.beginPath();c.ellipse(x,floor+3,w,w*.22,0,0,Math.PI*2);c.fill();c.restore();
    }

    // Landing squash and take-off stretch, scaled about the feet.
    function squash(a,view){
        let sx=1,sy=1;
        const since=lastTick-(landed.get(a)??-99);
        if(since>=0&&since<5&&a.y>=0){const k=(5-since)/5;sx=1+.07*k;sy=1-.08*k;}
        else if(a.y<0&&a.vy<0&&a.state==='jump'&&a.age<6){const k=(6-a.age)/6;sx=1-.05*k;sy=1+.07*k;}
        if(sx===1&&sy===1)return view;
        return {...view,scale:[view.scale[0]*sx,view.scale[1]*sy]};
    }

    function shake(side,state,flashing,zoom){
        if(!(state.freeze>0)||!flashing)return 0;
        return (Math.floor(performance.now()/34)%2?3:-3)*zoom;
    }

    // Tinted afterimages trailing fast movement.
    function afterimages(c,side,a,view,drawPose){
        const trail=history[side],now=trail.at(-1);
        if(!now||a.spec.trainingRig)return;
        // The newest record at least `ticks` old (rendering can skip ticks).
        const ago=ticks=>{for(let i=trail.length-1;i>=0;i--)if(now.tick-trail[i].tick>=ticks)return trail[i];return null;};
        const base=ago(3);
        if(!base||now.tick-base.tick>6||Math.abs(now.x-base.x)/(now.tick-base.tick)<6.5)return;
        const {W,H}=view,ghost=layer('ghost',W,H);
        for(const [back,alpha] of [[9,.18],[6,.26],[3,.34]]){
            const record=ago(back);if(!record||now.tick-record.tick>back+3)continue;
            ghost.ctx.globalCompositeOperation='source-over';ghost.ctx.clearRect(0,0,W,H);
            ghost.ctx.imageSmoothingEnabled=c.imageSmoothingEnabled;
            drawPose(ghost.ctx,record);
            ghost.ctx.globalCompositeOperation='source-in';ghost.ctx.fillStyle=a.spec.color;ghost.ctx.fillRect(0,0,W,H);
            c.save();c.globalAlpha=alpha;c.globalCompositeOperation='lighter';c.drawImage(ghost.canvas,0,0);c.restore();
        }
    }

    // Draws a fighter through the lighting pass. `draw(ctx)` paints the
    // fighter's cel into the given context at its screen position.
    function fighter(c,view,draw){
        const {W,H,stage,floor}=view,light=lighting(stage);
        const body=layer('body',W,H),rim=layer('rim',W,H);
        body.ctx.globalCompositeOperation='source-over';body.ctx.clearRect(0,0,W,H);
        body.ctx.imageSmoothingEnabled=c.imageSmoothingEnabled;
        draw(body.ctx);
        if(light.reflection>0){
            const mirror=layer('mirror',W,H),depth=70;
            mirror.ctx.globalCompositeOperation='source-over';mirror.ctx.clearRect(0,0,W,H);
            mirror.ctx.save();mirror.ctx.translate(0,floor*1.55);mirror.ctx.scale(1,-.55);
            mirror.ctx.drawImage(body.canvas,0,0);mirror.ctx.restore();
            mirror.ctx.globalCompositeOperation='destination-in';
            const fade=mirror.ctx.createLinearGradient(0,floor,0,floor+depth);
            fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(1,'rgba(0,0,0,0)');
            mirror.ctx.fillStyle=fade;mirror.ctx.fillRect(0,0,W,H);
            mirror.ctx.globalCompositeOperation='destination-out';mirror.ctx.fillStyle='#000';mirror.ctx.fillRect(0,0,W,Math.ceil(floor));
            c.save();c.filter='none';c.globalAlpha=light.reflection;c.drawImage(mirror.canvas,0,0);c.restore();
        }
        // Rim: silhouette pixels whose neighbour toward the light is empty.
        rim.ctx.globalCompositeOperation='source-over';rim.ctx.clearRect(0,0,W,H);
        rim.ctx.drawImage(body.canvas,0,0);
        rim.ctx.globalCompositeOperation='source-in';rim.ctx.fillStyle=light.rim;rim.ctx.fillRect(0,0,W,H);
        rim.ctx.globalCompositeOperation='destination-out';rim.ctx.drawImage(body.canvas,1,2);
        // Ambient tint over the cel only.
        body.ctx.globalCompositeOperation='source-atop';body.ctx.globalAlpha=light.tintAlpha;
        body.ctx.fillStyle=light.tint;body.ctx.fillRect(0,0,W,H);body.ctx.globalAlpha=1;
        c.drawImage(body.canvas,0,0);
        c.save();c.filter='none';c.globalAlpha*=light.rimAlpha;c.drawImage(rim.canvas,0,0);c.restore();
    }

    // In front of the fighters: dust, sparks, front petals.
    function front(c,view){
        const {screenX,screenY,zoom,stage}=view;
        c.save();
        for(const p of dust){
            const t=p.age/p.life,r=p.size*(1+t*1.4)*zoom;
            c.globalAlpha=.38*(1-t);c.fillStyle='#d9d2c4';
            c.beginPath();c.ellipse(screenX(p.x),screenY(p.y),r,r*.6,0,0,Math.PI*2);c.fill();
        }
        c.globalCompositeOperation='lighter';
        for(const p of sparks){
            const t=p.age/p.life;
            c.globalAlpha=1-t;c.strokeStyle=p.color;c.lineWidth=2*zoom;c.lineCap='round';
            c.beginPath();c.moveTo(screenX(p.x),screenY(p.y));c.lineTo(screenX(p.x-p.vx*1.6),screenY(p.y-p.vy*1.6));c.stroke();
        }
        c.restore();
        if(stage.ambience?.petals)drawPetals(c,view,1);
    }

    // After the foreground, before the HUD: vignette and super/heavy flashes.
    function post(c,view){
        const {W,H,state}=view;
        const vignette=c.createRadialGradient(W/2,H*.46,H*.35,W/2,H*.5,W*.62);
        vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(2,4,12,.42)');
        c.save();c.fillStyle=vignette;c.fillRect(0,0,W,H);
        // Real time, so a frozen K.O. frame never stays tinted.
        if(performance.now()<=flashUntil){c.globalAlpha=.16;c.fillStyle='#ffffff';c.fillRect(0,0,W,H);}
        c.restore();
    }

    const HUD_FONT='"Arial Black","Segoe UI Black",Impact,system-ui,sans-serif';
    // On top of the HUD: combo counters and the super name sweep.
    function hud(c,view){
        const {W,state}=view;
        combos.forEach((combo,side)=>{
            if(combo.shown<2||state.tick>combo.until)return;
            const fade=Math.min(1,(combo.until-state.tick)/15),pop=Math.max(0,1-(state.tick-combo.pop)/8);
            const x=side?W-40:40,y=150;
            c.save();c.globalAlpha=fade;c.translate(x,y);c.scale(1+pop*.35,1+pop*.35);
            c.textAlign=side?'right':'left';c.lineJoin='round';
            c.font='italic 900 44px '+HUD_FONT;c.lineWidth=7;c.strokeStyle='#120818';
            c.strokeText(String(combo.shown),0,0);
            const g=c.createLinearGradient(0,-38,0,4);g.addColorStop(0,'#fff6c8');g.addColorStop(.5,'#ffc23a');g.addColorStop(1,'#ff6a1a');
            c.fillStyle=g;c.fillText(String(combo.shown),0,0);
            const numberWidth=c.measureText(String(combo.shown)).width;
            c.font='italic 900 18px '+HUD_FONT;c.lineWidth=5;
            const label='HITS',lx=side?-numberWidth-8:numberWidth+8;
            c.strokeText(label,lx,-4);c.fillStyle='#ffffff';c.fillText(label,lx,-4);
            if(combo.damage!==undefined){
                c.font='italic 800 14px '+HUD_FONT;c.lineWidth=4;
                const text=combo.damage+' DMG';c.strokeText(text,0,22);c.fillStyle='#ffd9a0';c.fillText(text,0,22);
            }
            c.restore();
        });
        supers.forEach((s,side)=>{
            if(!s)return;
            const t=state.tick-s.start;if(t>55)return;
            const enter=Math.min(1,t/8),leave=t>42?(t-42)/13:0;
            const y=200,dir=side?-1:1,x=W/2+dir*(-W*.6*(1-enter)+W*.7*leave);
            c.save();c.globalAlpha=1-leave;
            c.fillStyle='rgba(6,8,20,.72)';c.fillRect(0,y-30,W,46);
            c.fillStyle=s.color;c.fillRect(0,y-30,W,3);c.fillRect(0,y+13,W,3);
            c.font='italic 900 30px '+HUD_FONT;c.textAlign='center';c.lineJoin='round';
            c.lineWidth=6;c.strokeStyle='#05060f';const name=s.name.toUpperCase();
            c.strokeText(name,x,y);c.fillStyle='#ffffff';c.fillText(name,x,y);
            c.globalCompositeOperation='lighter';c.globalAlpha=(1-leave)*.5;c.fillStyle=s.color;c.fillText(name,x,y);
            c.restore();
        });
    }

    // ---- Slow-motion K.O. ------------------------------------------------
    // The engine freezes the moment a round is won. For the K.O. banner the
    // renderer is shown a slow-motion finish instead: the loser is knocked
    // up and away and lands, the winner's move plays out, and the camera
    // pushes in on the loser. The match state itself is never touched.
    let ko=null;
    const SLOW=.3,SLOW_FOR=1.1,PUSH=.3;
    const clipLength=(spec,state)=>(spec.animations[state]?.frames??[]).reduce((sum,frame)=>sum+frame.ticks,0);
    const clipFor=(spec,...names)=>names.find(name=>spec.animations[name])??'hit';
    function knockout(state,now){
        if(state.phase!=='finish'){ko=null;return null;}
        if(ko&&ko.tick===state.tick)return ko;
        const loser=state.fighters.findIndex(fighter=>fighter.life<=0);
        if(loser<0||state.fighters.every(fighter=>fighter.life<=0)){ko=null;return null;}
        const a=state.fighters[loser],b=state.fighters[1-loser];
        ko={tick:state.tick,start:now,loser,winner:1-loser,x0:a.x,y0:Math.min(0,a.y),dir:Math.sign(a.x-b.x)||-b.facing,
            winnerState:b.state,winnerAge:b.age,width:state.stage.width};
        flashUntil=now+110;
        return ko;
    }
    // Ticks of slow-motion time since the K.O.
    const koTicks=now=>{
        const seconds=(now-ko.start)/1000;
        return (seconds<SLOW_FOR?seconds*SLOW:SLOW_FOR*SLOW+(seconds-SLOW_FOR))*60;
    };
    // The fighters as they should be drawn: unchanged outside a K.O.
    function displayFighters(fighters,state){
        const now=performance.now();
        if(!knockout(state,now))return fighters;
        const t=koTicks(now);
        return fighters.map((a,side)=>{
            if(side===ko.loser){
                const vy=-8.5,g=.55,vx=4.2*ko.dir;
                const land=(-vy+Math.sqrt(vy*vy-2*g*ko.y0))/g;
                const margin=a.spec.push;
                const clampX=x=>Math.max(margin,Math.min(ko.width-margin,x));
                if(t<land){
                    return {...a,reaction:null,x:clampX(ko.x0+vx*t),y:ko.y0+vy*t+.5*g*t*t,
                        state:clipFor(a.spec,'reaction-fall','reaction-launch'),age:Math.floor(t),facing:-ko.dir};
                }
                const slide=t-land,landX=ko.x0+vx*land;
                return {...a,reaction:null,x:clampX(landX+ko.dir*10*(1-Math.exp(-slide/5))),y:0,
                    state:'knockdown',age:Math.floor(slide),facing:-ko.dir};
            }
            // The winner's last move plays out, then they settle into idle.
            const length=clipLength(a.spec,ko.winnerState),age=ko.winnerAge+Math.floor(t);
            if(a.spec.moves[ko.winnerState]&&age<length)return {...a,reaction:null,state:ko.winnerState,age};
            return {...a,reaction:null,state:'idle',age:Math.floor(t)};
        });
    }
    // Camera push-in on the loser during a K.O.
    function cameraZoom(){
        if(!ko)return 1;
        const k=Math.min(1,(performance.now()-ko.start)/600);
        return 1+PUSH*(1-(1-k)*(1-k));
    }
    function cameraFocus(camera,fighters,stageWidth,half,ease){
        if(!ko)return camera;
        const target=Math.max(half,Math.min(stageWidth-half,fighters[ko.loser].x*.7+fighters[ko.winner].x*.3));
        return stageWidth<=half*2?stageWidth/2:camera+(target-camera)*ease;
    }

    return {update,stageBack,shadow,squash,shake,afterimages,fighter,front,post,hud,displayFighters,cameraZoom,cameraFocus};
}
