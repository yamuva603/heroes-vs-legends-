// The hit solver owns position, stun, gravity and facing. These visual choices
// use its clock so the pose also holds during hit-stop and replay pauses.
import {animationFrame} from './engine.mjs';

// Offsets from each registered sole or resting body to its floor, in sheet
// pixels. A loose weapon or a trailing hand can extend below that line.
const contacts={
    guy:{knockdown:[1,0]},
    'pulseforge-reactor':{hit:[1],knockdown:[-1]},
    astrid:{hit:[-1],'reaction-low-hit':[-1],knockdown:[-2],rise:[-2,-1]},
    'synth-dual-saber':{hit:[-1,-1],'reaction-low-hit':[-1],rise:[1,-1]},
    'arcane-katana-mage':{rise:[0,0,-1,0]},
    overload:{hit:[-1],'reaction-low-hit':[-1],knockdown:[-3],rise:[-4,0]},
    'lion-blade':{hit:[1,1]}
};

// The original air drawings use different virtual floors. Only remove the
// mismatch within a short distance of the platform. At the apex leave the
// tucked legs exactly where the artist drew them.
const air={
    guy:[5,7],
    'pulseforge-reactor':[1,2],
    'vera-strike':[11,14],
    astrid:[-1,26],
    'synth-dual-saber':[-23,-26],
    'arcane-katana-mage':[0,11],
    overload:[1,14],
    'lion-blade':[1,7]
};

export function impactView(a,view,hit){
    const {id,animations,reactionCels:cel}=a.spec;
    const struck=a.state==='hit'||a.state==='knockdown';
    if(!struck&&a.state!=='rise'||a.turn||a.throwMotion)return view;
    let clip=a.reaction?.clip??a.state,age=a.reaction?.age??a.age,shift=0;
    if(a.y<0){
        if(!struck)return view;
        // Wall and floor rebounds can reverse a fall without restarting
        // the reaction clip. Pick the cel that matches the actual velocity.
        if(!a.reaction||a.bounced)clip=a.vy>2?cel.fall:cel.launch;
        if(clip===cel.launch||clip===cel.fall){
            const dy=air[id]?.[clip===cel.fall?1:0]??0;
            shift=dy*Math.max(0,1+a.y/64);
        }
    }else if(a.state==='knockdown'){
        // A sweep buckles the knees first. An airborne victim landing on
        // the platform has already fallen and goes directly to the floor.
        if(hit?.sweep&&a.age<4&&a.stun>4)clip=cel.lowHit;
        else clip='knockdown';
    }else if(a.state==='hit'){
        const low=clip===cel.lowHit||hit?.zone==='low';
        const hard=hit?.strength==='heavy'||hit?.strength==='super';
        const fold=hard&&hit?.zone==='body'&&a.age>=4;
        if(low||fold||hit?.zone==='slam')clip=cel.lowHit;
        else if(hit?.strength==='light'&&a.age>=4&&a.stun<=2){
            // Snapped back into stance just before control returns.
            clip='idle';age=0;
        }else clip='hit';
    }
    const sample=animationFrame(animations[clip],age);
    if(!sample)return view;
    if(a.y>=0)shift=contacts[id]?.[clip]?.[sample.index]??0;
    return {...view,sample,offset:[view.offset[0],view.offset[1]+Math.round(shift*view.scale[1])]};
}
