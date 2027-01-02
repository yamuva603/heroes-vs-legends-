// Presentation effects layered on top of the core renderer. Everything here is
// visual only: it reads the match state and never changes it.
//
//   - fighter lighting: a rim light and ambient tint from the stage, so the
//     cels sit in the scene instead of looking pasted on
//   - floor reflections on glossy stages
//   - one dark contact shadow under the feet that shrinks with height
//   - a crouch on landing (squash and stretch are in core/body-motion.mjs)
//   - defender shake during hit-stop, and a recoil that follows the blow
//   - light, medium and heavy hits told apart by burst, shake and flash
//   - a sweep behind every punch, kick and blade (core/hit-feel.mjs)
//   - a slow-motion finish shaped by the blow that ended the round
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

import {UI,hudText} from './hud-style.mjs';
import {TOTAL_SECONDS,closeUpOf,CLOSE_UPS,drawBurst,drawCutIn,drawTotal} from './super-cinema.mjs';
import {SPRAY,SWING_WIDTH,WEIGHT,finishOf,finishPath,recoilOf,strengthOf,swingOf,zoneOf} from './hit-feel.mjs';
import {contactOf,createMarks,groundOf,localLight,shadowFall} from './grounding.mjs';
import {airCel,arcOf,landingSize,postureAt} from './body-motion.mjs';
// Fighters whose landings shake the floor.
const HEAVY=new Set(['lion-blade','pulseforge-reactor']);

const hash=n=>{n=Math.imul(n^61^(n>>>16),9);n^=n>>>4;n=Math.imul(n,0x27d4eb2d);return ((n^(n>>>15))>>>0)/4294967296;};
const make=(w,h)=>{
    if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);
    return Object.assign(document.createElement('canvas'),{width:w,height:h});
};
const DEFAULT_LIGHT={rim:'#d8e8ff',tint:'#1c2448',tintAlpha:.1,rimAlpha:.5,reflection:0,
    rimFrom:[-1,-2],rimWidth:1,key:'#ffffff',keyAlpha:0,keySide:0,bounce:'#ffffff',bounceAlpha:0,shadow:'#000000',haze:null,hazeAlpha:0};
const hexRgb=hex=>{const n=parseInt(String(hex).slice(1,7),16)||0;return [n>>16&255,n>>8&255,n&255].join(',');};

// Front-layer shapes, drawn standing on the bottom edge of the screen at
// (0,0), pointing up. `dark` is the silhouette colour, `edge` its lit rim.
const FG_SHAPES={
    // Broken stone and tufts of wild grass (Ancient Ruins).
    grass(g,dark,edge,i,t){
        g.fillStyle=dark;g.beginPath();g.moveTo(-110,0);g.lineTo(-96,-30);g.lineTo(-60,-40);g.lineTo(-22,-26);g.lineTo(-10,0);g.closePath();g.fill();
        g.fillStyle=edge;g.beginPath();g.moveTo(-96,-30);g.lineTo(-60,-40);g.lineTo(-22,-26);g.lineTo(-30,-22);g.lineTo(-60,-34);g.lineTo(-92,-25);g.closePath();g.fill();
        g.strokeStyle=dark;g.lineWidth=3;g.lineCap='round';
        for(let b=0;b<16;b++){
            const lean=(b-8)*3,sway=Math.sin(t*.035+b*.6+i)*4,hgt=26+hash(b+i*9)*30,bx=-6+b*7;
            g.beginPath();g.moveTo(bx,0);g.quadraticCurveTo(bx+lean*.4,-hgt*.55,bx+lean+sway,-hgt);g.stroke();
        }
        g.strokeStyle=edge;g.lineWidth=2;
        for(let b=0;b<5;b++){const bx=8+b*18,hgt=20+hash(b*3+i)*16;g.beginPath();g.moveTo(bx,0);g.lineTo(bx+4+Math.sin(t*.035+b)*3,-hgt);g.stroke();}
    },
    // Snow drifts with frozen reeds (Frozen Lake).
    snow(g,dark,edge,i,t){
        g.fillStyle=dark;g.beginPath();g.ellipse(0,6,130,46,0,Math.PI,0);g.fill();
        g.fillStyle=edge;g.beginPath();g.ellipse(-10,0,110,30,0,Math.PI,Math.PI*1.75);g.fill();
        g.strokeStyle=dark;g.lineWidth=2.5;g.lineCap='round';
        for(let r=0;r<9;r++){const rx=30+r*9,hgt=18+hash(r+i*5)*26,lean=(r-4)*2.5+Math.sin(t*.03+r+i)*2;g.beginPath();g.moveTo(rx,-14);g.quadraticCurveTo(rx+lean*.3,-14-hgt*.6,rx+lean,-14-hgt);g.stroke();}
    },
    // A marble post with a ball finial and an urn (Tidal Utopia).
    marble(g,dark,edge,i,t){
        g.fillStyle=dark;g.fillRect(-26,-150,52,150);g.fillRect(-36,-162,72,14);
        g.beginPath();g.arc(0,-178,20,0,Math.PI*2);g.fill();
        g.fillStyle=edge;g.fillRect(-26,-150,8,150);g.fillRect(-36,-162,72,4);
        g.fillStyle=dark;g.beginPath();g.moveTo(60,0);g.quadraticCurveTo(48,-40,70,-62);g.lineTo(110,-62);g.quadraticCurveTo(132,-40,120,0);g.closePath();g.fill();
    },
    // A vent box and a pipe rail on the roof edge (Night City Rooftop).
    vent(g,dark,edge,i,t){
        g.fillStyle=dark;g.fillRect(-90,-96,130,96);g.fillStyle=edge;g.fillRect(-90,-96,130,4);
        for(let s=0;s<5;s++){g.fillStyle=s%2?edge:dark;g.fillRect(-80,-80+s*14,110,5);}
        g.strokeStyle=dark;g.lineWidth=8;g.beginPath();g.moveTo(60,0);g.lineTo(60,-120);g.lineTo(200,-120);g.stroke();
        g.fillStyle=(t+i*20)%80<40?'#ff4060':dark;g.fillRect(-20,-110,8,8);
    },
    // A row of crowd heads and shoulders, bobbing (Underground Arena).
    crowd(g,dark,edge,i,t){
        for(let p=0;p<6;p++){
            const px=-150+p*58,bob=Math.abs(Math.sin(t*.09+p*1.3+i))*8,hgt=70+hash(p+i*11)*30;
            g.fillStyle=dark;g.beginPath();g.ellipse(px,0,30,hgt*.45,0,Math.PI,0);g.fill();
            g.beginPath();g.arc(px,-hgt*.45-14-bob,17,0,Math.PI*2);g.fill();
            if(p%3===1){g.fillRect(px+12,-hgt-30-bob,7,40);}
            g.fillStyle=edge;g.fillRect(px-10,-hgt*.45-30-bob,20,3);
        }
    },
};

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
    // The cut-in on screen, what each side's super has taken so far, and the
    // blow that ended the last one.
    let cinema=null,lastBlow=null;
    const totals=[null,null];
    // COUNTER (hit during the other side's attack startup) or PUNISH (during its
    // recovery), shown under the attacker's combo count.
    let tags=[null,null];
    const attackPhase=a=>{
        const m=a.spec.moves?.[a.state];
        if(!m||!(m.damage>0)||m.startup===undefined)return null;
        return a.age<m.startup?'startup':a.age>=m.startup+(m.active??0)?'recovery':'active';
    };
    const landed=new WeakMap(),marks=createMarks();
    // The last blow each side took: how hard, where, and pushed which way.
    let struck=[null,null];
    function note(state,events){
        for(const e of events){
            if(e.kind!=='hit'&&e.kind!=='block'||e.target==null)continue;
            const target=state.fighters[e.target],attacker=state.fighters[1-e.target];
            if(!target||!attacker)continue;
            struck[e.target]={strength:e.strength??strengthOf(null,{damage:e.damage}),zone:zoneOf(e,target),
                dir:e.from??attacker.facing,x:e.x,y:e.y,color:attacker.spec.color,guarded:e.kind==='block'};
        }
    }

    function reset(){
        struck=[null,null];
        history[0]=[];history[1]=[];previous[0]={};previous[1]={};
        cinema=lastBlow=null;totals[0]=totals[1]=null;
        supers[0]=supers[1]=null;dust=[];sparks=[];flashUntil=-1;ko=null;
        tags=[null,null];marks.clear();
        for(const combo of combos){combo.shown=0;combo.until=-1;combo.pop=0;}
    }
    const isSuper=a=>{
        const move=a.spec.moves[a.state];
        return !!move&&(a.state===a.spec.signature||move.transform||move.alterOnly);
    };
    // A super jump blows the ground outwards as it leaves and as it lands.
    const blast=(x,tick,size)=>{
        for(const side of [-1,1])for(let i=0;i<6;i++){
            const r=hash(tick*13+i*5+(side>0?3:0));
            dust.push({x:x+side*(26+i*7),y:-2-r*4,vx:side*(2.6+r*4)*size,vy:-.2-r*1.1,size:(4+r*6)*size,life:18+(i%3)*5,age:0,alpha:.6});
        }
    };
    const puff=(x,count,spread,tick,lift=0,side=0)=>{
        for(let i=0;i<count;i++){
            const r=hash(tick*31+i*7+Math.round(x));
            dust.push({x:x+(r-.5)*spread,y:-2-lift,vx:side?side*(.8+r*1.6):(r-.5)*2.6+(i%2?1.2:-1.2),vy:-.4-hash(i+tick)*.9,
                size:(5+hash(i*13+tick)*6)*(side ? .66 : 1),life:(side?13:22)+(i%3)*5,age:0});
        }
    };

    // Called once per simulation tick with that tick's events.
    function update(state,events){
        if(state.tick<lastTick)reset();
        lastTick=state.tick;
        note(state,events);
        if(state.cinema&&state.cinema.at!==cinema?.at){
            cinema={...state.cinema,id:state.fighters[state.cinema.side].spec.alterOf??state.fighters[state.cinema.side].spec.id};
            totals[cinema.side]={damage:0,name:cinema.name,quiet:state.tick,shown:0};
        }
        totals.forEach((total,side)=>{
            if(!total||total.shown)return;
            const a=state.fighters[side];let last=false;
            for(const e of events)if(e.kind==='hit'&&e.target===1-side){
                total.damage+=e.damage??0;total.quiet=state.tick;
                if(e.strength==='super'){last=true;lastBlow={at:performance.now(),x:e.x,y:e.y,color:cinema?.color??a.spec.color,seed:state.tick};}
            }
            if(state.freeze>0||a.state===cinema?.move&&cinema.side===side)total.quiet=state.tick;
            // A partner or a flying shot can still be adding to it.
            const more=state.assists?.some(assist=>assist.owner===side&&assist.finisher)||state.projectiles?.some(p=>p.owner===side);
            if(total.damage&&(last&&!more||state.phase==='finish'||state.tick-total.quiet>8&&!more))total.shown=performance.now();
            else if(!more&&state.tick-total.quiet>20)totals[side]=null;
        });
        const before=[previous[0],previous[1]];
        let thump=0;
        if(state.phase==='finish'){supers[0]=supers[1]=null;}
        state.fighters.forEach((a,side)=>{
            const prev=previous[side];
            const cel=airCel(a,state.tick);
            history[side].push({tick:state.tick,x:a.x,y:a.y,state:a.reaction?.clip??cel?.clip??a.state,age:a.reaction?.age??cel?.age??a.age,facing:a.facing});
            const peak=a.y<0?Math.max(prev.airborne?prev.peak??0:0,-a.y):0,fell=prev.peak??0;
            const leaping=a.y<0&&a.state==='jump'&&!a.reaction&&a.vy<0&&arcOf(a).super;
            if(leaping&&!prev.airborne){
                blast(a.x,state.tick,1);
                if(groundOf(state.stage).step==='ripple')marks.add('ripple',a.x,30,state.tick);
            }
            while(history[side].length>1&&state.tick-history[side][0].tick>14)history[side].shift();
            // A longer drop lands harder; the armoured fighters rattle the floor.
            if(prev.airborne&&a.y>=0&&(!a.stun||a.state==='land')){
                const force=Math.min(1,Math.max(.45,(prev.vy??0)/16)),heavy=HEAVY.has(a.spec.id);
                landed.set(a,{tick:state.tick,size:landingSize(fell)});
                if(fell>230){blast(a.x,state.tick,1.15);thump=Math.max(thump,2.4);}
                thump=Math.max(thump,heavy?2.6*force:force>.8?1:0);
                const ground=groundOf(state.stage);
                const count=ground.step==='puff'?Math.round(2+3*force+(heavy?1:0)):heavy?1:0;
                for(const side of [-1,1]){
                    const heel=a.x+side*a.spec.push*1.48;
                    if(ground.step==='ripple')marks.add('ripple',heel,13,state.tick);
                    else if(count)puff(heel,count,14,state.tick,0,side);
                }
                if(heavy&&force>.6)marks.add(ground.mark,a.x,30,state.tick);
            }
            // A beaten body dropping out of the air cracks what it lands on.
            else if(prev.airborne&&a.y>=0){
                const ground=groundOf(state.stage);
                puff(a.x,8,44,state.tick);marks.add(ground.mark,a.x,34,state.tick);
                if(ground.step==='ripple')marks.add('ripple',a.x,30,state.tick);
            }
            const dashing=a.mobilityAction&&['dash','backdash'].includes(a.mobilityAction.key)&&a.y===0;
            // Running feet raise the ground they run on.
            const step=groundOf(state.stage).step;
            if(step&&a.y===0&&!a.stun&&/^(walk|back-walk|dash|run)/.test(a.state)&&state.tick%(dashing?6:16)===side*3){
                if(step==='ripple')marks.add('ripple',a.x+a.facing*14,16,state.tick);else puff(a.x-a.facing*8,dashing?3:1,14,state.tick);
            }
            if(dashing&&!prev.dashing)puff(a.x-a.facing*10,4,18,state.tick);
            if(state.phase!=='finish'&&(isSuper(a)||cinema?.side===side&&cinema.move===a.state&&state.tick-cinema.at<4)&&(prev.state!==a.state||!supers[side])&&a.age<=2){
                const move=a.spec.moves[a.state];
                supers[side]={start:state.tick,state:a.state,name:move.name??a.state,color:a.spec.color,cut:cinema?.side===side&&state.tick-cinema.at<4};
                flashUntil=performance.now()+60;
            }
            if(supers[side]&&(a.state!==supers[side].state||state.tick-supers[side].start>70))supers[side]=null;
            const combo=combos[side];
            if(a.combo>=2&&state.tick<=a.comboUntil){
                if(a.combo!==combo.shown){combo.shown=a.combo;combo.pop=state.tick;}
                combo.damage=a.comboDamage;combo.until=a.comboUntil+45;
            }
            previous[side]={state:a.state,dashing,airborne:a.y<0,peak,leaping,vy:a.vy,phase:attackPhase(a)};
        });
        for(const e of events){
            if(e.kind==='ground-impact'||e.kind==='bounce'){puff(e.x,14,64,state.tick);thump=Math.max(thump,5.5);marks.add(groundOf(state.stage).mark,e.x,46,state.tick);}
            if(e.kind!=='hit')continue;
            const caught=before[e.target??0]?.phase;
            if(caught==='startup'||caught==='recovery')tags[1-(e.target??0)]={text:caught==='startup'?'COUNTER':'PUNISH',start:state.tick};
            const attacker=state.fighters[1-(e.target??0)],hit=struck[e.target??0];
            const strength=hit?.strength??'light',weight=WEIGHT[strength],dir=hit?.dir??attacker?.facing??1;
            // A fan of sparks in the direction the blow was travelling, with a
            // few strays so it still reads as a burst.
            for(let i=0;i<weight.sparks;i++){
                const r=hash(state.tick*17+i*29)-.5,stray=i%5===4;
                const angle=(SPRAY[hit?.zone]??0)+r*(stray?6:1.5),speed=weight.speed*(.55+hash(i*3+state.tick)*.8);
                sparks.push({x:e.x,y:e.y,vx:Math.cos(angle)*speed*dir,vy:Math.sin(angle)*speed-.8,
                    size:strength==='light'?1.5:strength==='medium'?2:2.8,
                    life:12+(i%4)*3+(strength==='heavy'||strength==='super'?6:0),age:0,color:i%3?'#ffd27a':attacker?.spec.color??'#ffffff'});
            }
            if((strength==='heavy'||strength==='super')&&hit&&(hit.zone==='slam'||hit.zone==='low'))puff(e.x,5,36,state.tick);
            if(strength==='heavy'||strength==='super')flashUntil=Math.max(flashUntil,performance.now()+35);
        }
        for(const p of dust){p.age++;p.x+=p.vx;p.y+=p.vy;p.vx*=.9;p.vy*=.92;}
        dust=dust.filter(p=>p.age<p.life);
        for(const p of sparks){p.age++;p.x+=p.vx;p.y+=p.vy;p.vy+=.45;p.vx*=.96;}
        sparks=sparks.filter(p=>p.age<p.life);
        if(dust.length>80)dust=dust.slice(-80);
        if(sparks.length>120)sparks=sparks.slice(-120);
        return thump;
    }

    const lighting=stage=>({...DEFAULT_LIGHT,...(stage.ambience??{})});

    // Behind the fighters: lamp glow, background petals and the super dimmer.
    function stageBack(c,view){
        const {W,H,state,stage,screenX,floor,zoom}=view,far=view.horizon??floor;
        const amb=stage.ambience;
        if(amb&&stage.backdrop){
            // A pool on the walking surface shares the light that colours
            // the nearby fighter. Draw it beneath contact shadows and marks.
            for(const [at,color,reach] of groundOf(stage).lights){
                const x=screenX(at),width=reach*zoom;
                if(x+width<0||x-width>W)continue;
                const source=localLight(stage,at,state.tick);
                if(!source)continue;
                c.save();
                c.beginPath();c.rect(0,far,W,H-far);c.clip();
                c.translate(x,floor);c.scale(width,Math.max(1,(floor-far)*1.7));
                const pool=c.createRadialGradient(0,0,0,0,0,1);
                pool.addColorStop(0,color);pool.addColorStop(1,color+'00');
                c.globalAlpha=source.alpha*.64;c.globalCompositeOperation='screen';
                c.fillStyle=pool;c.fillRect(-1,-1,2,2);c.restore();
            }
            const bleed=stage.backdrop.bleed??0,span=stage.width+bleed*2;
            c.save();c.globalCompositeOperation='lighter';
            amb.lamps?.forEach(([u,v,width=.12],i)=>{
                const x=screenX(-bleed+u*span),y=far-(1-v)*H*(stage.backdrop.floor??.84)*zoom,w=width*span*zoom;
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
        // They fall through the whole height of the place, floor or no floor.
        const {W,H,state,stage}=view,floor=stage.ground??view.floor,drop=view.floor-floor;
        c.save();
        for(let i=front;i<22;i+=2){
            const speed=.55+hash(i*5)*.6,period=Math.round((W+200)/speed);
            const t=(state.tick+Math.floor(hash(i*11)*period))%period;
            const x=-60+t*speed+Math.sin(t*.03+i)*24;
            const fall=hash(i*7)*floor*.8+20+t*.18+Math.sin(t*.05+i*2)*10;
            if(fall>floor+40)continue;
            const y=fall+drop>H+20?(fall+drop)%(H+20):fall+drop;
            const spin=t*.08+i,size=(front?4:3)*(.8+hash(i*3)*.5);
            c.save();c.translate(x,y);c.rotate(spin);c.scale(1,Math.abs(Math.cos(spin*.7))*.8+.2);
            c.globalAlpha=front?.85:.55;c.fillStyle=i%3?'#ffc4dc':'#ffe3ee';
            c.beginPath();c.ellipse(0,0,size,size*.6,0,0,Math.PI*2);c.fill();
            c.restore();
        }
        c.restore();
    }

    // One dark, crisp shape on the floor. It says where the feet are, and
    // where they will come down.
    function shadow(c,a,x,floor,zoom,stage=null){
        const {wide,deep,alpha}=contactOf(a);
        if(floor-deep*zoom>c.canvas.height)return;
        const tone=hexRgb(lighting(stage??{}).shadow).split(',').map(v=>Math.round(v*.5)).join(',');
        c.save();c.translate(Math.round(x),Math.round(floor)+2);
        const ground=groundOf(stage),oval=(grow,colour)=>{
            c.fillStyle=colour;c.beginPath();c.ellipse(0,0,(wide+grow)*zoom,(deep+grow*.55)*zoom,0,0,Math.PI*2);c.fill();
        };
        // On a dark floor a thin edge of the floor's own light picks it out.
        if(ground.lip){c.globalAlpha=ground.lip;oval(4,ground.edge);c.globalAlpha=1;}
        else oval(4,`rgba(${tone},${alpha*.35})`);
        oval(0,`rgba(${tone},${ground.lip?.88:alpha})`);
        c.restore();
    }

    // Project the bottom of the already posed silhouette onto the ground.
    // One small reusable strip handles wide stances, steps and knockdowns.
    function contactShadow(c,body,W,floor,zoom,tone,look,box){
        const strip=layer('contact',W,8),g=strip.ctx;
        g.globalCompositeOperation='source-over';g.clearRect(0,0,W,8);
        g.drawImage(body.canvas,box.x,floor-10*zoom,box.w,11*zoom,box.x,0,box.w,8);
        g.globalCompositeOperation='source-in';g.fillStyle=tone;g.fillRect(0,0,W,8);
        look?.feet(strip.canvas,zoom);
        // Overlap the sole by a few pixels. A one-pixel gap reads as floating
        // when a cel ends just above the ground or the camera zooms.
        c.save();c.filter='none';c.translate(0,Math.round(floor));
        for(const [dx,opacity] of [[-2,.2],[2,.2],[0,.72]]){
            c.globalAlpha=opacity;
            c.drawImage(strip.canvas,box.x,0,box.w,8,box.x+Math.round(dx*zoom),-3*zoom,box.w,6*zoom);
        }
        c.restore();
    }

    // The whole body laid on the floor, away from the light. Drawn small and
    // scaled up, so its edge is soft and it costs little. A jumper's shadow
    // stays under them, to show where they will land.
    function castShadow(c,body,W,H,floor,zoom,light,{lean,length},up,box){
        const P=2,w=Math.ceil(W/P),h=Math.ceil(H/P),cast=layer('cast',w,h),g=cast.ctx;
        // Only the strip of floor in front of the feet: nothing falls on the
        // scenery behind them.
        const top=Math.max(0,Math.floor((floor-6*zoom)/P)),rows=h-top;
        if(rows<=0||up>=110*zoom)return;
        g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(0,top,w,rows);g.clip();
        g.globalCompositeOperation='source-over';g.clearRect(0,top,w,rows);
        g.imageSmoothingEnabled=true;
        g.setTransform(1/P,0,-lean/P,-length/P,(floor-up*.85)*lean/P,(floor*(1+length)-up*length*.95)/P);
        copy(g,body.canvas,box);
        g.setTransform(1/P,0,0,1/P,0,0);g.globalCompositeOperation='source-in';
        const tone=hexRgb(light.shadow),fade=g.createLinearGradient(0,floor,0,floor+240*length*zoom);
        // A quiet second to the contact shadow, gone once they are well up.
        const strength=.26*Math.max(0,1-up/(110*zoom));
        fade.addColorStop(0,`rgba(${tone},${strength})`);fade.addColorStop(1,`rgba(${tone},0)`);
        g.fillStyle=fade;g.fillRect(0,0,W,H);g.restore();
        c.save();c.filter='none';c.imageSmoothingEnabled=true;c.drawImage(cast.canvas,0,top,w,rows,0,top*P,w*P,rows*P);c.restore();
    }

    // A slight breathing sway while standing still.
    function squash(a,view){
        let sx=1,sy=1;
        if(a.state==='idle'&&a.y>=0&&!a.reaction){const breath=Math.sin(lastTick*.075+(a.facing>0?0:1.7));sy=1+.012*breath;}
        if(sx===1&&sy===1)return view;
        return {...view,scale:[view.scale[0]*sx,view.scale[1]*sy]};
    }

    function shake(side,state,flashing,zoom){
        if(!(state.freeze>0)||!flashing)return 0;
        const amount=WEIGHT[struck[side]?.strength]?.shake??3;
        return (Math.floor(performance.now()/34)%2?amount:-amount)*zoom;
    }
    // Throw a struck body the way the blow was going: heads snap back, bodies
    // fold, legs buckle and blows from above press down. Pivots on the feet,
    // or on the waist in the air.
    function recoil(ctx,side,a,x,y,zoom){
        const pose=recoilOf(struck[side],a);
        if(!pose)return;
        const pivot=y-(a.y<0?75*zoom:0);
        ctx.translate(x+pose.dx*pose.dir*zoom,pivot);ctx.rotate(pose.lean*pose.dir);
        ctx.scale(pose.sx,pose.sy);ctx.translate(-x,-pivot);
    }
    // The clip to draw instead of the one named after the state: the gathered
    // top of a jump, the crouch a landing settles into, or a hard blow to the
    // body (or from above) that doubles a standing fighter over.
    function reactionClip(side,a){
        const cel=airCel(a,lastTick);
        if(cel)return cel.clip==='jump'?null:cel.clip;
        const landing=landed.get(a);
        if(landing&&a.state==='idle'&&a.y>=0&&!a.reaction&&!a.stun&&a.spec.animations.land&&
            lastTick>=landing.tick&&lastTick-landing.tick<Math.round(landing.size*32))return 'land';
        const hit=struck[side],clip=a.spec.reactionCels?.lowHit;
        if(!hit||hit.guarded||a.state!=='hit'||a.reaction||!(a.stun>0)||a.y<0||!clip||!a.spec.animations[clip])return null;
        const hard=hit.strength==='heavy'||hit.strength==='super';
        return hard&&hit.zone==='body'||hit.zone==='slam'&&hit.strength!=='light'?clip:null;
    }
    // The sweep of a normal attack: a tapered crescent along the path of the
    // fist, foot or blade, thin for lights and broad for heavies.
    function swing(c,a,x,y,zoom){
        const move=a.spec.moves[a.state],path=swingOf(a.state,move);
        if(!path)return false;
        const strength=strengthOf(a.state,move),from=move.startup-(strength==='light'?1:2),fade=strength==='heavy'?5:3;
        const t=a.age-from,length=move.startup+move.active-from;
        if(t<=0||t>length+fade)return true;
        const head=Math.min(1,t/Math.max(2,move.startup+1-from)),tail=Math.max(0,(t-2)/(length+fade-2))*.92;
        const alpha=t>length?1-(t-length)/(fade+1):1,[s,m,e]=path,points=[];
        for(let i=0;i<=16;i++){
            const u=tail+(head-tail)*i/16,v=1-u;
            const px=v*v*s[0]+2*v*u*m[0]+u*u*e[0],py=v*v*s[1]+2*v*u*m[1]+u*u*e[1];
            const dx=2*v*(m[0]-s[0])+2*u*(e[0]-m[0]),dy=2*v*(m[1]-s[1])+2*u*(e[1]-m[1]),d=Math.hypot(dx,dy)||1;
            points.push([px,py,-dy/d,dx/d,Math.pow(i/16,1.4)*(i===16?.35:1)]);
        }
        c.save();c.translate(x,y);c.scale(a.facing*zoom,zoom);c.globalCompositeOperation='lighter';
        for(const [size,color,opacity] of [[1,move.swingTrail?.color??a.spec.color,.62],[.32,'#fff6e0',.55]]){
            const width=SWING_WIDTH[strength]*size;
            c.globalAlpha=opacity*alpha*(strength==='light'?.7:1);c.fillStyle=color;c.beginPath();
            points.forEach(([px,py,nx,ny,w],i)=>c[i?'lineTo':'moveTo'](px+nx*w*width,py+ny*w*width));
            for(const [px,py,nx,ny,w] of points.toReversed())c.lineTo(px-nx*w*width*.35,py-ny*w*width*.35);
            c.closePath();c.fill();
        }
        c.restore();
        return true;
    }

    // Three broad strokes under a body that has just thrown itself upwards.
    function streaks(c,a,view){
        const {screenX,screenY,zoom}=view,power=Math.min(1,(-a.vy/(a.spec.jump??14)-.5)/.8),room=Math.max(0,-a.y);
        if(power<=0||room<20)return;
        c.save();c.globalCompositeOperation='lighter';c.fillStyle=a.spec.color;c.translate(screenX(a.x),screenY(a.y));c.scale(zoom,zoom);
        // They lie along the path it took.
        c.transform(1,0,(a.vx??0)/Math.min(-1,a.vy),1,0,0);
        [[-19,.72,3.5],[3,1,6],[23,.6,3]].forEach(([x,far,wide])=>{
            const length=Math.min(room,190*power*far);
            c.globalAlpha=.5*power;c.beginPath();c.moveTo(x-wide,-34);c.lineTo(x+wide,-34);c.lineTo(x,length);c.closePath();c.fill();
        });
        c.restore();
    }

    // Tinted afterimages trailing fast movement, and a short smear behind
    // heavy attacks as they swing.
    function afterimages(c,side,a,view,drawPose){
        const trail=history[side],now=trail.at(-1);
        if(!now||a.spec.trainingRig)return;
        // The newest record at least `ticks` old (rendering can skip ticks).
        const ago=ticks=>{for(let i=trail.length-1;i>=0;i--)if(now.tick-trail[i].tick>=ticks)return trail[i];return null;};
        const move=a.spec.moves[a.state];
        const swinging=!!move&&(move.damage??0)>=80&&a.age>=move.startup-2&&a.age<=move.startup+(move.active??0)+1;
        const base=ago(3);
        const fast=base&&now.tick-base.tick<=6&&Math.abs(now.x-base.x)/(now.tick-base.tick)>=5;
        const rising=!!previous[side].leaping&&a.vy<-(a.spec.jump??14)*.55;
        // A jump leaves images only on the rise of a super jump or a leap out
        // of a dash. Anywhere else they would hide the roll.
        const over=a.state==='jump'&&a.y<0&&!rising&&(arcOf(a).super||Math.abs(a.vx)<(a.spec.speed??5)*1.15);
        if(rising)streaks(c,a,view);
        if(over||!fast&&!swinging&&!rising)return;
        const {W,H}=view,ghost=layer('ghost',W,H);
        const steps=rising?[[6,.28],[3,.42]]:fast?[[9,.18],[6,.26],[3,.34]]:[[4,.2],[2,.3]];
        for(const [back,alpha] of steps){
            const record=ago(back);if(!record||now.tick-record.tick>back+3||rising&&record.y>=0)continue;
            ghost.ctx.globalCompositeOperation='source-over';ghost.ctx.clearRect(0,0,W,H);
            ghost.ctx.imageSmoothingEnabled=c.imageSmoothingEnabled;ghost.ctx.imageSmoothingQuality=c.imageSmoothingQuality;
            const was=postureAt(a,record.tick),gx=view.screenX(record.x),gy=view.screenY(record.y)-(was?.pivot??0)*view.zoom;
            ghost.ctx.save();
            if(was?.turn){ghost.ctx.translate(gx,gy);ghost.ctx.rotate(was.turn*record.facing);ghost.ctx.scale(was.sx,was.sy);ghost.ctx.translate(-gx,-gy);}
            drawPose(ghost.ctx,record);ghost.ctx.restore();
            ghost.ctx.globalCompositeOperation='source-in';ghost.ctx.fillStyle=a.spec.color;ghost.ctx.fillRect(0,0,W,H);
            c.save();c.globalAlpha=alpha;c.globalCompositeOperation='lighter';c.drawImage(ghost.canvas,0,0);c.restore();
        }
    }

    // The part of the screen a fighter can cover. Painting only that much of
    // each layer is what keeps the lighting affordable. Whole pixels, so
    // nothing is resampled on the way.
    function reach(W,H,floor,at){
        if(!at)return {x:0,y:0,w:W,h:H};
        const z=at.zoom,foot=floor-(at.up??0)*z,x=Math.max(0,Math.floor(at.x-330*z)),y=Math.max(0,Math.floor(foot-350*z));
        return {x,y,w:Math.max(1,Math.min(W,Math.ceil(at.x+330*z))-x),h:Math.max(1,Math.min(H,Math.ceil(foot+110*z))-y)};
    }
    const copy=(c,canvas,{x,y,w,h},dx=0,dy=0)=>c.drawImage(canvas,x,y,w,h,x+dx,y+dy,w,h);
    // Draws a fighter through the lighting pass. `draw(ctx)` paints the
    // fighter's cel into the given context at its screen position; `at` is
    // where the fighter stands on screen ({x,zoom}), so the stage's key light
    // can fall across the body from the side its sun or moon is on.
    function fighter(c,view,draw,at=null){
        const {W,H,stage,floor}=view,light=lighting(stage);
        const body=layer('body',W,H),rim=layer('rim',W,H),box=reach(W,H,floor,at&&at.at===undefined?null:at);
        const fill=ctx=>ctx.fillRect(box.x,box.y,box.w,box.h),clear=ctx=>ctx.clearRect(box.x,box.y,box.w,box.h);
        body.ctx.save();body.ctx.beginPath();body.ctx.rect(box.x,box.y,box.w,box.h);body.ctx.clip();
        body.ctx.globalCompositeOperation='source-over';clear(body.ctx);
        body.ctx.imageSmoothingEnabled=c.imageSmoothingEnabled;
        body.ctx.imageSmoothingQuality=c.imageSmoothingQuality;
        draw(body.ctx);
        view.look?.body(body.canvas,box,c.globalAlpha);
        const local=at?.at===undefined?null:localLight(stage,at.at,view.state.tick);
        if(at?.at!==undefined)castShadow(c,body,W,H,floor,at.zoom,light,shadowFall(light,local),(at.up??0)*at.zoom,box);
        if(light.reflection>0&&floor<H){
            const mirror=layer('mirror',W,H),depth=70,top=Math.max(0,Math.ceil(floor)),rows=Math.max(1,Math.min(H,top+depth)-top);
            mirror.ctx.save();mirror.ctx.beginPath();mirror.ctx.rect(0,top,W,rows);mirror.ctx.clip();
            mirror.ctx.globalCompositeOperation='source-over';mirror.ctx.clearRect(0,top,W,rows);
            mirror.ctx.save();mirror.ctx.translate(0,floor*1.55);mirror.ctx.scale(1,-.55);
            copy(mirror.ctx,body.canvas,box);mirror.ctx.restore();
            mirror.ctx.globalCompositeOperation='destination-in';
            const fade=mirror.ctx.createLinearGradient(0,floor,0,floor+depth);
            fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(1,'rgba(0,0,0,0)');
            mirror.ctx.fillStyle=fade;mirror.ctx.fillRect(0,0,W,H);
            mirror.ctx.restore();
            c.save();c.filter='none';c.globalAlpha=light.reflection*.72;c.drawImage(mirror.canvas,0,top,W,rows,0,top,W,rows);c.restore();
        }
        if(at?.grounded&&floor<H+8)contactShadow(c,body,W,floor,at.zoom,light.shadow,view.look,box);
        // Rim: silhouette pixels whose neighbour toward the light is empty.
        // rimFrom points from the fighter toward the light; rimWidth is in
        // stage pixels, so the rim keeps its size as the camera zooms.
        const zoom=at?.zoom??view.zoom??1,[lx,ly]=light.rimFrom,len=Math.hypot(lx,ly)||1,width=Math.max(1,light.rimWidth*zoom);
        rim.ctx.globalCompositeOperation='source-over';clear(rim.ctx);
        copy(rim.ctx,body.canvas,box);
        rim.ctx.globalCompositeOperation='source-in';rim.ctx.fillStyle=light.rim;fill(rim.ctx);
        rim.ctx.globalCompositeOperation='destination-out';copy(rim.ctx,body.canvas,box,Math.round(-lx/len*width),Math.round(-ly/len*width));
        // Ambient tint over the cel only.
        body.ctx.globalCompositeOperation='source-atop';body.ctx.globalAlpha=light.tintAlpha*.85;
        body.ctx.fillStyle=light.tint;fill(body.ctx);body.ctx.globalAlpha=1;
        // Keep the floor colour in the lower folds and contact area.
        if(at?.grounded){
            const shade=body.ctx.createLinearGradient(0,floor-55*zoom,0,floor);
            const rgb=hexRgb(light.shadow);
            shade.addColorStop(0,`rgba(${rgb},0)`);shade.addColorStop(1,`rgba(${rgb},.31)`);
            body.ctx.fillStyle=shade;body.ctx.fillRect(0,floor-55*zoom,W,56*zoom);
        }
        // Key light from the sun, moon or lamps, and bounce light off the
        // floor, added onto the body only.
        if(at&&(light.keyAlpha>0||light.bounceAlpha>0||local)){
            // Light only the existing paint. Additive blending bleaches ink lines.
            const g=body.ctx,add=(ramp,alpha)=>{g.globalAlpha=alpha*.65;g.fillStyle=ramp;fill(g);g.globalAlpha=1;};
            if(light.keyAlpha>0){
                const side=light.keySide,reach=90*zoom;
                const ramp=side?g.createLinearGradient(at.x+side*reach,0,at.x-side*reach*.6,0):g.createLinearGradient(0,floor-230*zoom,0,floor-40*zoom);
                ramp.addColorStop(0,light.key);ramp.addColorStop(1,light.key+'00');
                add(ramp,light.keyAlpha);
            }
            if(light.bounceAlpha>0){
                const up=g.createLinearGradient(0,floor,0,floor-110*zoom);
                up.addColorStop(0,light.bounce);up.addColorStop(1,light.bounce+'00');
                add(up,light.bounceAlpha);
            }
            if(local){
                // The fire, lamp or sign they are standing near.
                const cx=at.x+local.side*94*zoom,cy=floor-(166+(at.up??0))*zoom;
                const ramp=g.createRadialGradient(cx,cy,0,cx,cy,164*zoom);
                ramp.addColorStop(0,local.color);ramp.addColorStop(1,local.color+'00');
                add(ramp,local.alpha);
            }
        }
        body.ctx.restore();
        copy(c,body.canvas,box);
        c.save();c.filter='none';c.globalAlpha*=light.rimAlpha*.42;copy(c,rim.canvas,box);c.restore();
    }

    // Atmospheric haze over the far backdrop, thickest toward the horizon, so
    // the busy painted scenery falls back and the fighters stand out.
    function haze(c,view){
        const {W,H,stage}=view,floor=view.horizon??view.floor,light=lighting(stage);
        if(!stage.backdrop&&!(light.hazeAlpha>0))return;
        const tone=hexRgb(light.haze??light.tint);
        const a=stage.id==='tokyo-station' ? .30 : Math.min(.32,(light.hazeAlpha??0)+.055)*(stage.backdrop?.painter?.6:1);
        // Tied to the horizon, so it sinks out of view with the floor.
        const drop=view.floor-(stage.ground??view.floor),g=c.createLinearGradient(0,drop,0,floor+50),share=(floor-drop)/(floor-drop+50);
        g.addColorStop(0,`rgba(${tone},${(a*.3).toFixed(3)})`);
        g.addColorStop(.72,`rgba(${tone},${a.toFixed(3)})`);
        g.addColorStop(share,`rgba(${tone},${(a*.75).toFixed(3)})`);
        g.addColorStop(1,`rgba(${tone},0)`);
        c.save();c.fillStyle=g;c.fillRect(0,0,W,Math.min(H,floor+50));c.restore();
    }

    // The front layer: out-of-focus shapes along the bottom edge that slide
    // past faster than the camera (rocks and grass, snow drifts, marble posts,
    // rooftop vents, crowd heads), and a few motes drifting in front of the
    // fighters. Drawn at a third of the resolution so it stays pixel art.
    const FG_SCALE=3,FG_PARALLAX=1.35;
    function foreground(c,view){
        const {W,H,state,stage,screenX,zoom}=view,amb=stage.ambience;
        if(!amb?.foreground&&!amb?.motes)return;
        const sunk=(view.floor-(stage.ground??view.floor))*FG_PARALLAX,low=H+Math.max(0,sunk);
        const w=Math.ceil(W/FG_SCALE),h=Math.ceil(H/FG_SCALE),fg=layer('fg',w,h),g=fg.ctx;
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(1/FG_SCALE,0,0,1/FG_SCALE,0,0);
        const t=state.tick,kind=amb.foreground,dark=amb.fgColor??'#10141f',edge=amb.fgEdge??'#3a4660';
        // The front row drops away as the camera climbs.
        if(kind&&sunk<240){
            const spacing=amb.fgSpacing??560,bleed=stage.backdrop?.bleed??0;
            for(let wx=-bleed-120,i=0;wx<stage.width+bleed+240;wx+=spacing,i++){
                const x=W/2+(screenX(wx+hash(i*13)*spacing*.4)-W/2)*FG_PARALLAX,s=zoom*(amb.fgScale??1)*(1+hash(i*7)*.3);
                // Tall things stand only towards the two ends, so the middle of
                // the fight stays clear.
                if(['vent','marble','grass'].includes(kind)&&Math.abs(wx-stage.width/2)<stage.width*.36)continue;
                if(x<-260*s||x>W+260*s)continue;
                g.save();g.translate(x,low);g.scale(s*(i%2?-1:1),s);
                FG_SHAPES[kind]?.(g,dark,edge,i,t);
                g.restore();
            }
            // Keep the meters clear: the shapes fade out in a soft oval behind
            // each player's bar in the bottom corners (render.mjs drawMeter).
            g.save();g.globalCompositeOperation='destination-out';
            for(const cx of [26+125,W-26-125]){
                g.save();g.translate(cx,H-24);g.scale(1,.42);
                const clear=g.createRadialGradient(0,0,0,0,0,230);
                clear.addColorStop(0,'rgba(0,0,0,1)');clear.addColorStop(.62,'rgba(0,0,0,1)');clear.addColorStop(1,'rgba(0,0,0,0)');
                g.fillStyle=clear;g.fillRect(-230,-230,460,460);g.restore();
            }
            // Preserve low attacks as the taller scenery scrolls past the fighters.
            for(const actor of state.fighters){
                const cx=screenX(actor.x),cy=view.floor-10*zoom;
                g.save();g.translate(cx,cy);g.scale(zoom,zoom*.6);
                const clear=g.createRadialGradient(0,0,48,0,0,132);
                clear.addColorStop(0,'#000');clear.addColorStop(1,'#0000');
                g.fillStyle=clear;g.fillRect(-132,-132,264,264);g.restore();
            }
            g.restore();
        }
        const motes=amb.motes;
        if(motes){
            for(let i=0;i<(motes.count??14);i++){
                const speed=.3+hash(i*5)*.5,period=Math.round((H+80)/speed);
                const age=(t+Math.floor(hash(i*11)*period))%period;
                const rise=motes.rise??1,y=rise>0?H+20-age*speed:-20+age*speed;
                const x=(hash(i*3)*W+Math.sin(age*.025+i)*30+age*(motes.drift??.2))%W;
                const twinkle=.5+.5*Math.sin(age*.12+i*2);
                g.globalAlpha=(motes.alpha??.8)*twinkle;g.fillStyle=motes.color;
                const r=(motes.size??3)*(.7+hash(i*9)*.6);
                g.fillRect(x-r/2,y-r/2,r,r);
            }
            g.globalAlpha=1;
        }
        c.save();c.imageSmoothingEnabled=false;c.setTransform(1,0,0,1,0,0);c.drawImage(fg.canvas,0,0,w*FG_SCALE,h*FG_SCALE);c.restore();
    }

    // In front of the fighters: dust, sparks, front petals.
    function front(c,view){
        const {screenX,screenY,zoom,stage}=view;
        c.save();
        for(const p of dust){
            const t=p.age/p.life,r=p.size*(1+t*1.4)*zoom;
            c.globalAlpha=(p.alpha??.38)*(1-t);c.fillStyle=groundOf(stage).dust;
            c.beginPath();c.ellipse(screenX(p.x),screenY(p.y),r,r*.6,0,0,Math.PI*2);c.fill();
        }
        c.globalCompositeOperation='lighter';
        for(const p of sparks){
            const t=p.age/p.life;
            c.globalAlpha=1-t;c.strokeStyle=p.color;c.lineWidth=(p.size??2)*zoom;c.lineCap='round';
            c.beginPath();c.moveTo(screenX(p.x),screenY(p.y));c.lineTo(screenX(p.x-p.vx*1.6),screenY(p.y-p.vy*1.6));c.stroke();
        }
        c.restore();
        if(stage.ambience?.petals)drawPetals(c,view,1);
    }

    // After the foreground, before the HUD: vignette and super/heavy flashes.
    function post(c,view){
        const {W,H,state}=view;
        // Let the same light cross foreground and background. Draw this before
        // the HUD so that an energy shot can light a sleeve or the floor.
        if(view.stage?.backdrop){
            const {stage,floor,screenX,screenY,zoom}=view;
            c.save();c.globalCompositeOperation='screen';
            for(const [at,color,reach,strength] of groundOf(stage).lights){
                const x=screenX(at),radius=reach*zoom;
                if(x+radius<0||x-radius>W)continue;
                const y=floor-125*zoom;
                const pool=c.createRadialGradient(x,y,0,x,y,radius);
                pool.addColorStop(0,color);pool.addColorStop(1,color+'00');
                c.globalAlpha=strength*.20;c.fillStyle=pool;
                c.fillRect(x-radius,y-radius,2*radius,2*radius);
            }
            for(const p of state.projectiles??[]){
                const owner=state.fighters[p.owner]?.spec;
                if(!owner||['guy','lion-blade'].includes(owner.id)||p.burning)continue;
                const color=p.spec.color??owner.color;
                if(!/^#[0-9a-f]{6}$/i.test(color))continue;
                const x=screenX(p.x),y=screenY(p.y),radius=92*zoom;
                if(x+radius<0||x-radius>W)continue;
                const glow=c.createRadialGradient(x,y,0,x,y,radius);
                glow.addColorStop(0,color);glow.addColorStop(.45,color+'66');glow.addColorStop(1,color+'00');
                c.globalAlpha=.36;c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius);
                const near=1-Math.abs(floor-y)/(180*zoom);
                if(near<=0)continue;
                c.save();c.translate(x,floor);c.scale(radius,.14*radius);
                const spill=c.createRadialGradient(0,0,0,0,0,1);
                spill.addColorStop(0,color);spill.addColorStop(1,color+'00');
                c.globalAlpha=near*.45;c.fillStyle=spill;c.fillRect(-1,-1,2,2);c.restore();
            }
            c.restore();
        }
        const vignette=c.createRadialGradient(W/2,H*.46,H*.35,W/2,H*.5,W*.62);
        vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(2,4,12,.42)');
        c.save();c.fillStyle=vignette;c.fillRect(0,0,W,H);
        // Real time, so a frozen K.O. frame never stays tinted.
        if(performance.now()<=flashUntil){c.globalAlpha=.16;c.fillStyle='#ffffff';c.fillRect(0,0,W,H);}
        c.restore();
    }

    // On top of the HUD: combo counters and the super name sweep.
    function hud(c,view){
        const {W,H,state,cache}=view,now=performance.now();
        combos.forEach((combo,side)=>{
            const total=totals[side];
            if(total?.shown&&now-total.shown<TOTAL_SECONDS*1000&&state.phase!=='finish')return;
            if(combo.shown<2||state.tick>combo.until)return;
            const fade=Math.min(1,(combo.until-state.tick)/15),pop=Math.max(0,1-(state.tick-combo.pop)/8);
            const x=side?W-40:40,y=150;
            c.save();c.globalAlpha=fade;c.translate(x,y);c.scale(1+pop*.35,1+pop*.35);
            const align=side?'right':'left';
            hudText(c,String(combo.shown),0,0,{size:50,color:UI.gold,align});
            const numberWidth=c.measureText(String(combo.shown)).width;
            hudText(c,'HITS',side?-numberWidth-4:numberWidth+4,0,{size:20,align});
            if(combo.damage!==undefined)hudText(c,combo.damage+' DMG',0,20,{size:10,align});
            c.restore();
        });
        tags.forEach((tag,side)=>{
            const t=tag?state.tick-tag.start:-1;
            if(t<0||t>50)return;
            const pop=Math.max(0,1-t/6),fade=Math.min(1,(50-t)/12);
            c.save();c.globalAlpha=fade;c.translate(side?W-40:40,196);c.scale(1+pop*.4,1+pop*.4);
            hudText(c,tag.text,0,0,{size:20,color:tag.text==='COUNTER'?UI.p2:UI.bone,align:side?'right':'left'});
            c.restore();
        });
        supers.forEach((s,side)=>{
            if(!s||s.cut)return;
            const t=state.tick-s.start;if(t>55)return;
            const enter=Math.min(1,t/8),leave=t>42?(t-42)/13:0;
            const y=200,dir=side?-1:1,x=W/2+dir*(-W*.6*(1-enter)+W*.7*leave);
            c.save();c.globalAlpha=1-leave;
            c.fillStyle=UI.ink;c.fillRect(0,y-32,W,46);
            hudText(c,s.name.toUpperCase(),x,y+2,{size:30,color:UI.gold,align:'center'});
            c.restore();
        });
        if(cinema)drawCutIn(c,{...cinema,W,H,t:state.tick-cinema.at,image:cache?.(closeUpOf(cinema.id)),closeUp:CLOSE_UPS.includes(cinema.id)});
    }

    // ---- Slow-motion K.O. ------------------------------------------------
    // The engine freezes the moment a round is won. For the K.O. banner the
    // renderer is shown a slow-motion finish instead: the contact holds for a
    // beat, the loser is thrown the way the last blow was going (launched,
    // slammed, swept, or blown across the stage by a super) and lands, the
    // winner's move plays out, and the camera pushes in on the loser. The
    // match state itself is never touched.
    // Over the K.O. banner too, so a super that wins still shows its total.
    function superTotals(c,view){
        totals.forEach((total,side)=>{
            if(!total?.shown)return;
            const now=performance.now(),low=view.state.phase==='finish';
            // A winning super waits for the K.O. slab, then stays with it.
            if(low){
                if(view.state.tick-total.quiet>2||!bannerReady())return;
                total.slab??=now;
            }
            drawTotal(c,{W:view.W,side,t:(now-(low?total.slab:total.shown))/1000-(low?.25:.12),time:low?3:undefined,damage:total.damage,name:total.name,low});
        });
    }
    let ko=null;
    const SLOW=.3;
    const clipLength=(spec,state)=>(spec.animations[state]?.frames??[]).reduce((sum,frame)=>sum+frame.ticks,0);
    const clipFor=(spec,...names)=>names.find(name=>spec.animations[name])??'hit';
    function knockout(state,now){
        if(state.phase!=='finish'){ko=null;return null;}
        if(ko&&ko.tick===state.tick)return ko;
        const loser=state.fighters.findIndex(fighter=>fighter.life<=0);
        if(loser<0||state.fighters.every(fighter=>fighter.life<=0)){ko=null;return null;}
        const a=state.fighters[loser],b=state.fighters[1-loser];
        // The finishing blow may not have reached update() yet.
        note(state,state.events??[]);
        const hit=struck[loser]?.guarded?null:struck[loser];
        ko={margin:a.spec.push,finish:finishOf(hit),hit,color:b.spec.color,tick:state.tick,start:now,loser,winner:1-loser,x0:a.x,y0:Math.min(0,a.y),dir:hit?.dir??(Math.sign(a.x-b.x)||-b.facing),
            winnerState:b.state,winnerAge:b.age,width:state.stage.width};
        flashUntil=now+(ko.finish.kind==='super'?150:90);
        return ko;
    }
    // Ticks of slow-motion time since the K.O.
    const koTicks=now=>{
        const {hold,slow}=ko.finish,seconds=Math.max(0,(now-ko.start)/1000-hold);
        return (seconds<slow?seconds*SLOW:slow*SLOW+(seconds-slow))*60;
    };
    const koSeconds=()=>(performance.now()-ko.start)/1000;
    const koSpot=t=>{
        const path=finishPath(ko.finish,ko.y0,t),margin=ko.margin;
        return {...path,x:Math.max(margin,Math.min(ko.width-margin,ko.x0+path.x*ko.dir))};
    };
    // Camera rattle for the finishing blow and for the body hitting the floor.
    // Real time, because the match itself is frozen.
    function koShake(){
        if(!ko)return {x:0,y:0};
        const s=koSeconds(),heavy=ko.finish.kind==='super'?13:['light','medium'].includes(ko.finish.kind)?5:9;
        const since=koTicks(performance.now())-finishPath(ko.finish,ko.y0,0).land;
        const blow=heavy*Math.max(0,1-s/.35),floor=since>=0?heavy*.7*Math.max(0,1-since/14):0;
        return {x:Math.sin(s*95)*blow,y:Math.sin(s*80)*floor};
    }
    // Speed lines from the point of contact while the blow holds, behind the fighters.
    function koBack(c,view){
        if(!ko&&lastBlow){
            const {W,H,screenX,screenY}=view;
            drawBurst(c,{W,H,x:screenX(lastBlow.x),y:screenY(lastBlow.y),s:(performance.now()-lastBlow.at)/1000,time:.55,color:lastBlow.color,seed:lastBlow.seed});
        }
        if(!ko?.hit)return;
        const s=koSeconds(),{W,H,screenX,screenY}=view,big=ko.finish.kind==='super',time=big?.8:.45;
        if(s>time)return;
        const fade=1-s/time,x=screenX(ko.hit.x),y=screenY(ko.hit.y),reach=Math.hypot(W,H);
        c.save();c.globalAlpha=fade*(big?.82:.55);c.fillStyle='#04060f';c.fillRect(-20,-20,W+40,H+40);
        c.globalCompositeOperation='lighter';c.fillStyle=ko.color;
        const lines=big?34:['light','medium'].includes(ko.finish.kind)?12:22;
        for(let i=0;i<lines;i++){
            const angle=(i+hash(i*7+ko.tick)*.8)/lines*Math.PI*2,near=60+hash(i*13+ko.tick)*70+s*260,wide=.006+hash(i*5)*.016;
            c.globalAlpha=fade*(.2+hash(i*3)*.35);c.beginPath();
            c.moveTo(x+Math.cos(angle)*near,y+Math.sin(angle)*near);
            c.lineTo(x+Math.cos(angle-wide)*reach,y+Math.sin(angle-wide)*reach);
            c.lineTo(x+Math.cos(angle+wide)*reach,y+Math.sin(angle+wide)*reach);c.closePath();c.fill();
        }
        c.restore();
    }
    // Dust and a ring where the loser meets the floor, in front of the fighters.
    function koFront(c,view){
        if(!ko)return;
        const t=koTicks(performance.now()),land=finishPath(ko.finish,ko.y0,0).land,since=t-land;
        if(since<0||since>26)return;
        const {screenX,floor,zoom}=view,x=screenX(koSpot(land).x),k=since/26;
        const big=['super','slam','launch'].includes(ko.finish.kind)?1.5:1;
        c.save();c.fillStyle='#d9d2c4';
        for(let i=0;i<12;i++){
            const side=i%2?1:-1,far=(18+hash(i*9)*55)*big*(.4+Math.sqrt(k)),r=(6+hash(i*4)*9)*big*(1+k);
            c.globalAlpha=.42*(1-k);c.beginPath();
            c.ellipse(x+side*far*zoom,floor-(4+hash(i*6)*26*k*big)*zoom,r*zoom,r*.6*zoom,0,0,Math.PI*2);c.fill();
        }
        if(big>1){
            c.globalCompositeOperation='lighter';c.globalAlpha=.7*(1-k);c.strokeStyle=ko.finish.kind==='super'?ko.color:'#ffe3b0';
            c.lineWidth=5*(1-k)*zoom;c.beginPath();c.ellipse(x,floor,(30+k*150)*zoom,(7+k*26)*zoom,0,0,Math.PI*2);c.stroke();
        }
        c.restore();
    }
    // The K.O. banner waits for the body to land, but never past 1.2 s.
    const bannerReady=()=>!ko||koSeconds()>1.2||koTicks(performance.now())>finishPath(ko.finish,ko.y0,0).land+3;
    // The match clock has stopped, so the last burst plays out in real time.
    function settle(frames){
        for(const list of [sparks,dust])for(const p of list){p.age+=frames;p.x+=p.vx*frames;p.y+=p.vy*frames;}
        sparks=sparks.filter(p=>p.age<p.life);dust=dust.filter(p=>p.age<p.life);
    }
    // The fighters as they should be drawn: unchanged outside a K.O.
    function displayFighters(fighters,state){
        const now=performance.now();
        if(!knockout(state,now))return fighters;
        const t=koTicks(now);
        return fighters.map((a,side)=>{
            if(side===ko.loser){
                // The contact pose holds for a beat before the body flies.
                if(t<=0)return {...a};
                const spot=koSpot(t);
                if(spot.phase==='down')return {...a,reaction:null,x:spot.x,y:0,
                    state:'knockdown',age:Math.floor(spot.slide),facing:-ko.dir};
                const rising=spot.phase==='fly'&&t<spot.land*.35;
                const state=ko.finish.kind==='launch'&&rising?clipFor(a.spec,'reaction-launch','reaction-fall'):
                    clipFor(a.spec,'reaction-fall','reaction-launch');
                return {...a,reaction:null,x:spot.x,y:Math.min(0,spot.y),state,age:Math.floor(t),facing:-ko.dir,turn:spot.turn*ko.dir};
            }
            // The winner's last move plays out, then they settle into idle.
            const length=clipLength(a.spec,ko.winnerState),age=ko.winnerAge+Math.floor(t);
            // A blow landed in mid-air would leave them hanging up there.
            const y=Math.min(0,a.y+.7*Math.max(0,t)**2);
            if(a.spec.moves[ko.winnerState]&&age<length)return {...a,reaction:null,y,state:ko.winnerState,age};
            if(y<0)return {...a,reaction:null,y,vy:1.4*Math.max(0,t),state:'jump',age:Math.floor(t)};
            return {...a,reaction:null,y,state:'idle',age:Math.floor(t)};
        });
    }
    // Camera push-in on the loser during a K.O.
    function cameraZoom(){
        if(!ko){
            // In on the attacker during the cut-in, and a punch on the last blow.
            if(cinema&&lastTick-cinema.at<cinema.length+4)return 1.28;
            const s=lastBlow?(performance.now()-lastBlow.at)/1000:1;
            return s<.4?1+.24*(1-s/.4):1;
        }
        const k=Math.min(1,(performance.now()-ko.start)/600);
        return 1+ko.finish.push*(1-(1-k)*(1-k));
    }
    function cameraFocus(camera,fighters,stageWidth,half,ease){
        if(!ko){
            if(!cinema||lastTick-cinema.at>=cinema.length)return camera;
            const at=Math.max(half,Math.min(stageWidth-half,fighters[cinema.side].x));
            return stageWidth<=half*2?stageWidth/2:camera+(at-camera)*ease;
        }
        const target=Math.max(half,Math.min(stageWidth-half,fighters[ko.loser].x*.8+fighters[ko.winner].x*.2));
        return stageWidth<=half*2?stageWidth/2:camera+(target-camera)*ease;
    }

    return {recoil,reactionClip,swing,koShake,koBack,koFront,superTotals,bannerReady,settle,struck:()=>struck.map(hit=>hit&&{...hit}),
        marks:(c,view)=>marks.draw(c,view),
        update,stageBack,haze,foreground,shadow,squash,shake,afterimages,fighter,front,post,hud,displayFighters,cameraZoom,cameraFocus,
        tags:()=>tags.map(tag=>tag&&{...tag})};
}
