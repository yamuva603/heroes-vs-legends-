// Borrow anticipation and release cels from the same fighter. Keep every
// original contact tick and duration, including one-tick transformation cues.
const poses={'smoke-veil':'mist-reply','pulse-beam':'flux-guard','violet-rush':'petal-step',
    ascension:'halo-lift','twin-fang-rush':'rotor-fang','alter-awakening':'palm-break',
    redline:'flash-cut','kings-fall':'crown-break'};
const sequences=new WeakMap();
export function signatureClip(spec,state,clip){
    if(state!==spec.signature||!poses[state]||spec.techniqueArtVersion!==1||clip!==spec.animations[state]||!clip)return clip;
    if(sequences.has(clip))return sequences.get(clip);
    const source=spec.animations[poses[state]]?.frames;
    if(!source)return clip;
    const keys=state==='smoke-veil'?['block','crouch','land','idle'].map(k=>spec.animations[k].frames[0]):
        [...new Map(source.map(f=>[f.pose,f])).values()];
    const frames=clip.frames.slice(),first=frames.shift(),last=frames.pop();
    if(!last||keys.length<4||first.ticks<3||last.ticks<4)return clip;
    const n=Math.max(0,Math.ceil((8-clip.frames.length)/2));
    const lead=n>0?keys.slice(0,n):[],tail=n>0?keys.slice(-n):[];
    const before=Math.min(3,Math.floor((first.ticks-1)/Math.max(1,n)));
    const after=Math.min(3,Math.floor((last.ticks-1)/Math.max(1,n)));
    const result={...clip,frames:[...lead.map(f=>({...f,ticks:before})),{...first,ticks:first.ticks-before*lead.length},
        ...frames,{...last,ticks:last.ticks-after*tail.length},...tail.map(f=>({...f,ticks:after}))]};
    sequences.set(clip,result);return result;
}

const lines={
    guy:'Lost me already?', 'pulseforge-reactor':'Core online!', 'vera-strike':'Try to keep up!',
    astrid:'Wings of dawn!', 'synth-dual-saber':'Target acquired.',
    'arcane-katana-mage':'Break the seal!', overload:'Burn it down!', 'lion-blade':'Stand your ground!'
};
export function say(text,volume,id){
    if(!volume||!globalThis.speechSynthesis||speechSynthesis.speaking)return;
    const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'));
    if(!voice)return;
    const cue=new SpeechSynthesisUtterance(lines[id]??text);
    cue.voice=voice;cue.volume=Math.min(1,volume);cue.rate=1.18;
    cue.pitch=id==='lion-blade'?.65:id==='astrid'?1.2:.9;
    speechSynthesis.speak(cue);
}
let next=0,beat=0;
export function score(ctx,volume,id){
    if(!volume||ctx?.state!=='running'||ctx.currentTime<next)return;
    const now=ctx.currentTime,root=55*2**(Object.keys(lines).indexOf(id)/12);
    next=now+.15;
    const note=(hz,type,length,strength)=>{
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.type=type;osc.frequency.value=hz;
        gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(volume*strength,now+.009);
        gain.gain.exponentialRampToValueAtTime(.0001,now+length);
        osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+length);
    };
    if(beat%2===0)note(root*[1,1,1.5,1,1.2,1.2,1.5,1.78][beat/2],'triangle',.26,.14);
    if(beat%4===0)note(52,'sine',.14,.2);
    note(root*[4,6,8,6,4,4.8,6,8,4.8,6,7.12,6,4,3,4.8,3][beat],'triangle',.12,.04);
    beat=(beat+1)%16;
}
