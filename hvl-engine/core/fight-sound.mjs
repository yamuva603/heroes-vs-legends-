// What a fight sounds like. Every blow is built from short recordings of real
// hits and real weapons in assets/sfx/ (all CC0, sources in assets/sfx/README.md).
// This file decides which recordings a moment uses; app.mjs calls the player.

// Recordings per set, as assets/sfx/<set>-<n>.wav. More than one of each, so
// the same hit never plays twice in a row.
export const CLIPS={tap:5,punch:6,crack:4,clash:5,steel:5,spear:4,ring:4,thud:4,swish:3,slice:4};
export const clipFiles=()=>Object.entries(CLIPS).flatMap(([set,count])=>
    Array.from({length:count},(_,i)=>'assets/sfx/'+set+'-'+(i+1)+'.wav'));

// Which attacks land with a weapon, and the character of each fighter's blows.
// body: pitch of fists and feet; weapon: the set and pitch of their steel.
const KITS={
    guy:{body:.98,weapon:['clash',1.06],armed:/cut|slash|mist-reply|^(crouch-lp|air-lp|hp|air-hp)$/},
    'pulseforge-reactor':{body:.86,weapon:['ring',.62],armed:/^(?!.*(k$|throw|stomp|sweep|vault))/,soft:.5},
    'vera-strike':{body:1.18,weapon:['clash',1.3],armed:/^$/},
    astrid:{body:1.06,weapon:['spear',1.04],armed:/^(crouch-|air-)?[mh]p$|^(?!.*(throw|[lmh][pk]$))/},
    'synth-dual-saber':{body:.96,weapon:['clash',1.22],armed:/p$|^(?!.*(throw|[lmh][pk]$))/},
    'arcane-katana-mage':{body:1.02,weapon:['clash',1.12],armed:/^air-hp$|iai|flurry|moon-rise|lotus|crimson|twin/},
    overload:{body:.94,weapon:['steel',1.04],armed:/^(crouch-|air-)?mp$|^(crouch|air)-hp$|cut|flare|scorch|ember|redline|special/},
    'lion-blade':{body:.84,weapon:['steel',.82],armed:/^(crouch|air)-hp$|reap|anvil|kings|crown|gatebreaker/},
};
const kitOf=spec=>KITS[spec?.alterOf??spec?.id]??{body:1,weapon:['clash',1],armed:/^$/};
export const armed=(spec,move)=>kitOf(spec).armed.test(move??'');

// One layer: a set, how loud, how fast it plays and when it starts (seconds).
const layer=(set,gain,rate=1,wait=0)=>({set,gain,rate,wait});
export function hitLayers(spec,move,strength='medium'){
    const kit=kitOf(spec),[metal,pitch]=kit.weapon,blade=armed(spec,move),big=strength==='heavy'||strength==='super';
    const body=strength==='light'?[layer('tap',.72,kit.body*1.05)]:
        big?[layer('punch',.95,kit.body*.88),layer('crack',.6,kit.body)]:[layer('punch',.8,kit.body)];
    if(blade)body.push(layer(metal,(strength==='light'?.3:big?.55:.42)*(kit.soft??1),pitch*(big?.94:1)));
    // A super lands twice as deep: the blow, then its weight.
    if(strength==='super')body.push(layer('thud',1,.62,.03),layer('punch',.7,.6,.05));
    return body;
}
// Blocks are flat and dull, so they never read as a hit that landed.
export function blockLayers(spec,move,strength='medium'){
    const kit=kitOf(spec),[metal,pitch]=kit.weapon,level=strength==='light'?.5:strength==='medium'?.65:.8;
    return armed(spec,move)?[layer(metal,level*(kit.soft??1),pitch*.9),layer('thud',level*.5,1.1)]:[layer('thud',level,1.15*kit.body)];
}
// The air an attack moves, heard whether or not it lands.
export function swingLayers(spec,move,strength='medium'){
    const kit=kitOf(spec),level=strength==='light'?.14:strength==='medium'?.24:.34;
    const pitch=strength==='light'?1.25:strength==='medium'?1.05:.85;
    return armed(spec,move)?[layer('swish',level,pitch*kit.body),layer('slice',level*.55,pitch)]:[layer('swish',level,pitch*kit.body)];
}
export const FLOOR={slam:[layer('thud',.95,.72),layer('punch',.35,.6)],step:[layer('thud',.2,1.25)]};

// Everything else a fight reports: steel for guards and counters, air for
// movement, and a deep strike as a super's cut-in slams shut.
const METAL=[layer('ring',.5,.95),layer('thud',.5,1.1)],AIR=[layer('swish',.3,.9)],CUT=[layer('thud',1,.55),layer('ring',.45,.6),layer('punch',.6,.55,.04)];
const EVENTS={perfect:METAL,counter:METAL,armor:METAL,breaker:METAL,'guard-break':METAL,super:CUT,cinema:CUT,'team-super':CUT,
    'ground-impact':FLOOR.slam,bounce:FLOOR.slam,wall:FLOOR.slam,touchdown:[layer('thud',.45,.8)]};
export const eventLayers=kind=>EVENTS[kind]??AIR;

// Plays layers through one limiter, so a flurry gets busier but not louder.
// load(path) gives an ArrayBuffer. Before the recordings arrive play() returns
// false and the caller can fall back to a simple tone.
export function createFightSound(ctx,load,random=Math.random){
    const sets={},last={},bus=ctx.createDynamicsCompressor();
    // A tight knee and a slower start let the crack of each hit through.
    bus.threshold.value=-7;bus.knee.value=3;bus.ratio.value=6;bus.attack.value=.012;bus.release.value=.12;bus.connect(ctx.destination);
    let voices=0;
    const ready=Promise.all(Object.entries(CLIPS).map(async([set,count])=>{
        const clips=await Promise.all(Array.from({length:count},async(_,i)=>{
            try{return await ctx.decodeAudioData(await load('assets/sfx/'+set+'-'+(i+1)+'.wav'));}catch{return null;}
        }));
        sets[set]=clips.filter(Boolean);
    }));
    function play(layers,volume,pan=0){
        if(volume<=0)return true;
        if(!layers.every(part=>sets[part.set]?.length))return false;
        for(const part of layers){
            if(voices>=20)break;
            const clips=sets[part.set];
            let pick=Math.floor(random()*clips.length);
            if(pick===last[part.set])pick=(pick+1)%clips.length;
            last[part.set]=pick;
            const source=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner?.();
            source.buffer=clips[pick];source.playbackRate.value=part.rate*(.96+random()*.08);
            gain.gain.value=part.gain*volume*(.9+random()*.2)*1.05;
            source.connect(gain);
            if(side){side.pan.value=Math.max(-.5,Math.min(.5,pan));gain.connect(side);side.connect(bus);}else gain.connect(bus);
            voices++;source.onended=()=>{voices--;};
            source.start(ctx.currentTime+part.wait);
        }
        return true;
    }
    return {play,ready};
}
