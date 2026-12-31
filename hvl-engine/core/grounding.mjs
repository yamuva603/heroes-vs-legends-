// What makes a fighter stand in a place instead of on top of a picture:
//   - they stand a step into the floor, not on its far edge
//   - their body throws a shadow away from the stage's light
//   - fires, lamps and signs they pass light the side facing them
//   - the ground answers: it cracks, puffs or ripples where they land
// Visual only. Everything reads the match state and never changes it.

// How far in front of the floor's back edge the fighters stand, in stage pixels.
export const STAND_IN=34;

// Per stage. `dust` colours kicked-up ground, `mark` is what a hard landing
// leaves, `step` what running feet raise, `lip` how strongly a shadow is edged
// with light where the floor is nearly as dark as it is, and `lights` are the local lights:
// [stage x, colour, reach, strength, flicker].
const PLAIN={dust:'#d9d2c4',mark:null,lights:[]};
export const GROUNDS={
    'ember-gate':{dust:'#e9a268',mark:null,
        lights:[85,330,554,1006,1230,1475].map(x=>[x,'#ff9a42',198,.32,.3])},
    'tokyo-station':{dust:'#c3cbe0',mark:null,
        lights:[[182,'#bfe4ff',190,.2,0],[591,'#bfe4ff',190,.2,0],[967,'#bfe4ff',190,.2,.1],[1441,'#bfe4ff',190,.2,0]]},
    'night-rooftop':{dust:'#93a0d8',mark:'crack',lip:.34,step:'ripple',ink:'#07040f',edge:'#7d6aa8',
        lights:[[330,'#40e0ff',230,.24,.1],[760,'#ffd24a',200,.16,0],[1180,'#ff4f9a',260,.26,.1]]},
    'underground-arena':{dust:'#b59c84',mark:'crack',lip:.36,ink:'#050303',edge:'#8a6a55',
        lights:[[330,'#ffdca0',240,.22,0],[1230,'#ffdca0',240,.22,0]]},
    'sunset-ruins':{dust:'#d9a578',mark:'crack',step:'puff',ink:'#24111d',edge:'#e0a070',
        lights:[[1042,'#ff9a3c',240,.36,.5],[1402,'#ff9a3c',240,.36,.5]]},
    'frozen-lake':{dust:'#f2f8ff',mark:'crack',step:'puff',ink:'#2d5d96',edge:'#ffffff',
        lights:[[640,'#ff7a28',330,.42,.45]]},
    'tidal-utopia':{dust:'#ffffff',mark:'crack',ink:'#6f8db4',edge:'#ffffff',lights:[]},
    'fractured-plains':{dust:'#f0a878',mark:'crack',step:'puff',ink:'#2a1830',edge:'#f0a476',lights:[]},
};
export const groundOf=stage=>GROUNDS[stage?.id]??PLAIN;

const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// The local light falling on someone at stage x: which side it comes from,
// its colour and how strongly, or null away from every light.
export function localLight(stage,x,tick){
    let best=null;
    for(const [at,color,reach,strength,flicker] of groundOf(stage).lights){
        const near=1-Math.abs(at-x)/reach;
        if(near<=0)continue;
        const alpha=strength*Math.sqrt(near)*(1-flicker*.35*(.5+.5*Math.sin(tick*.31+Math.sin(tick*.13)*2)));
        if(!best||alpha>best.alpha)best={color,alpha,side:Math.max(-1,Math.min(1,(at-x)/60))};
    }
    return best;
}

// How the body's shadow lies on the floor: `lean` pushes it sideways away
// from the light, `length` is how much of the body's height it covers.
export function shadowFall(light,local=null){
    const side=light.keySide??0;
    return {lean:-side*.42-(local?local.side*local.alpha*.7:0),length:side?.34:.24};
}

// The one dark shape under a body: half its width and depth in stage pixels
// and how dark it is. It shrinks with height, and a body lying down casts a
// longer one.
export function contactOf(a){
    const height=Math.max(0,-a.y),near=1/(1+height/170);
    const lying=height<4&&/^(knockdown|rise|reaction-(fall|launch))/.test(a.reaction?.clip??a.state);
    const wide=(a.spec.push??25)*(lying?2.9:1.95)*(.3+.7*near);
    return {wide,deep:wide*.165,alpha:.46+.3*near};
}

// Marks the ground keeps for the rest of the round.
export function createMarks(){
    let marks=[];
    return {
        clear(){marks=[];},
        get list(){return marks;},
        add(kind,x,size,tick){
            if(!kind)return;
            // Rings fade by themselves; only cracks count against the limit.
            const near=kind==='crack'&&marks.find(m=>m.kind==='crack'&&Math.abs(m.x-x)<34);
            if(near){near.size=Math.min(74,Math.max(near.size,size)+7);near.tick=tick;return;}
            marks.push({kind,x,size,tick,seed:Math.round(x)*7+tick});
            if(marks.length>16)marks.shift();
        },
        draw(c,view){
            const {state,stage,screenX,floor,zoom}=view,ground=groundOf(stage);
            if(floor>view.H+40)return;
            marks=marks.filter(m=>m.kind!=='ripple'||state.tick-m.tick<34);
            for(const m of marks){
                const age=state.tick-m.tick,x=screenX(m.x);
                if(x<-120||x>view.W+120)continue;
                c.save();c.translate(x,floor+4*zoom);c.scale(zoom,zoom*.3);
                if(m.kind==='ripple'){
                    c.globalAlpha=.5*(1-age/34);c.strokeStyle='#cfe0ff';c.lineWidth=2;
                    for(const lag of [0,8])if(age>lag){c.beginPath();c.arc(0,0,(age-lag)*1.5+3,0,Math.PI*2);c.stroke();}
                }else{
                    const open=Math.min(1,(age+1)/4);
                    c.lineCap='round';c.lineJoin='round';
                    // The dark split, then its lit lip just below.
                    for(const [color,width,dy,alpha] of [[ground.edge,2.2,4,.5],[ground.ink,3.4,0,.75]]){
                        c.strokeStyle=color;c.globalAlpha=alpha;
                        for(let i=0;i<8;i++){
                            const a=i*Math.PI/4+hash(m.seed+i)*.6,reach=m.size*(.6+hash(m.seed+i*3)*.6)*open;
                            let px=0,py=dy;c.beginPath();c.moveTo(px,py);
                            for(let s=1;s<=4;s++){
                                const bend=(hash(m.seed+i*11+s)-.5)*.7;
                                px+=Math.cos(a+bend)*reach/4;py+=Math.sin(a+bend)*reach/4*1.5;
                                c.lineWidth=width*(1.25-s*.22);c.lineTo(px,py);
                            }
                            c.stroke();
                        }
                    }
                }
                c.restore();
            }
        },
    };
}
