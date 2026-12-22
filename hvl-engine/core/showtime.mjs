// Separately drawn costume and power layers move on their own exposure
// sheets. A split may never move an existing body pose off its gameplay tick.
const exposures={
    'smoke-veil':[2,3,3,2], 'pulse-beam':[3,3,2,2], 'violet-rush':[1,2,3,1,3],
    ascension:[2,2,1,3], 'twin-fang-rush':[3,3,4], 'alter-awakening':[1,1,1,2,1,2,2],
    redline:[1,2,1,1,1,1,1,2,2], 'kings-fall':[1,1,2,1,1,1,1,2,2]
};
const sequences=new WeakMap();
export function signatureClip(spec,state,clip){
    const counts=exposures[state];
    if(state!==spec.signature||!counts||spec.techniqueArtVersion!==1||clip!==spec.animations[state]||!clip)return clip;
    if(sequences.has(clip))return sequences.get(clip);
    if(counts.length!==clip.frames.length||clip.frames.some((f,i)=>f.ticks<counts[i]))return clip;
    const frames=[];
    clip.frames.forEach((frame,i)=>{
        const n=counts[i];
        for(let j=0;j<n;j++)frames.push({...frame,exposure:frames.length,
            ticks:Math.floor((j+1)*frame.ticks/n)-Math.floor(j*frame.ticks/n)});
    });
    const result={...clip,frames};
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
