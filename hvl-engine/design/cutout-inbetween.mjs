// In-between poses for the cut-out rigs (B, Ronin-7). A pose may leave a
// segment out, which means "keep the rest angle relative to the parent", so
// both poses are first resolved to explicit angles and then blended.
//
//   rig = {rest:{id:angle}, parents:{child:parent}}   parents listed after
//   their parents in `rest`, so one pass resolves every chain.

function resolve(pose,rig){
    const out={...pose};
    for(const [id,rest] of Object.entries(rig.rest)){
        if(out[id]!==undefined)continue;
        const parent=rig.parents[id];
        out[id]=rest+(parent?out[parent]-rig.rest[parent]:0);
    }
    return out;
}

const NEUTRAL={x:0,y:0,rot:0,sx:1,sy:1,squat:0,squatWide:1,lean:0};

export function inbetween(a,b,rig,t=.5){
    const from=resolve(a,rig),to=resolve(b,rig),out={};
    for(const key of new Set([...Object.keys(from),...Object.keys(to)])){
        const va=from[key]??NEUTRAL[key],vb=to[key]??NEUTRAL[key];
        out[key]=typeof va==='number'&&typeof vb==='number'?va+(vb-va)*t:(t<.5?va:vb)??vb??va;
    }
    return out;
}

// Adds a blended pose between each neighbouring pair of a looping cycle:
// ['walk-a','walk-b',...] adds 'walk-ab', 'walk-bc', ... and the closing
// pair ('walk-da'). Names take the last letter of each key pose ('ready'
// counts as 'a').
export function addCycleInbetweens(poses,names,rig){
    const letter=name=>/-([a-z])$/.exec(name)?.[1]??'a';
    const stem=names[0].replace(/-[a-z]$/,'');
    const added=[];
    names.forEach((name,i)=>{
        const next=names[(i+1)%names.length];
        const id=`${stem}-${letter(name)}${letter(next)}`;
        poses[id]=inbetween(poses[name],poses[next],rig);
        added.push(id);
    });
    return added;
}

// Halfway poses between pairs of poses, named "<from>-to-<to>": attack clips use
// them to ease out of the stance into the wind-up and back to the stance after.
export function addInbetweens(poses,pairs,rig){
    return pairs.map(([from,to])=>{
        const name=from+'-to-'+to;
        poses[name]=inbetween(poses[from],poses[to],rig);
        return name;
    });
}
