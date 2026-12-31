// Delay-based lockstep for online versus. Both players run the same
// deterministic match; each sends its own input `delay` frames ahead, and a
// frame only runs once both sides' inputs for it are in. DOM-free so tests
// can drive two peers directly.
//
// Frames count every flow step (intro and outro included), so both peers
// step the match flow in exactly the same order.
export const EMPTY_INPUT=Object.freeze({press:[],held:[],release:[]});

export function createLockstep({side,delay=3,rollback=0}){
    if(side!==0&&side!==1)throw Error('Lockstep side must be 0 or 1');
    if(!Number.isInteger(rollback)||rollback<0||rollback>12)throw Error('Invalid rollback window');
    if(rollback)delay=0;
    const inputs=[new Map(),new Map()];
    // Nobody has pressed anything before the match, so the first `delay`
    // frames are empty on both sides.
    for(let frame=0;frame<delay;frame++){inputs[0].set(frame,EMPTY_INPUT);inputs[1].set(frame,EMPTY_INPUT);}
    let frame=0,next=0,lastRemote=EMPTY_INPUT;
    return {
        side,delay,
        get frame(){return frame;},
        // True while this side's input for frame+delay has not been taken yet:
        // read the controls only then, so presses made during a stall wait
        // for the next free frame instead of being dropped.
        get pending(){return rollback?next-frame:0;},
        needsLocal(){return rollback?next-frame<rollback:!inputs[side].has(frame+delay);},
        // Schedules the local input; returns the message to send the other peer.
        local(input){
            if(!this.needsLocal())return null;
            const at=rollback?next++:frame+delay;
            if(inputs[side].has(at))return null;
            const copy=structuredClone(input);
            inputs[side].set(at,copy);
            return {frame:at,input:copy};
        },
        receive(at,input){if(Number.isSafeInteger(at)&&at>=frame&&at<frame+240&&!inputs[1-side].has(at))inputs[1-side].set(at,input);},
        preview(limit=rollback||4){
            const pairs=[];
            let remote=lastRemote;
            for(let at=frame;at<frame+Math.min(limit,rollback||delay+1);at++){
                const local=inputs[side].get(at);
                if(!local)break;
                remote=inputs[1-side].get(at)??{...remote,press:[],release:[]};
                pairs.push(side?[remote,local]:[local,remote]);
            }
            return pairs;
        },
        ready(){return inputs[0].has(frame)&&inputs[1].has(frame);},
        // Both inputs for this frame, in side order, and moves to the next one.
        take(){
            if(!this.ready())return null;
            const pair=[inputs[0].get(frame),inputs[1].get(frame)].map(input=>structuredClone(input));
            lastRemote=pair[1-side];
            inputs[0].delete(frame);inputs[1].delete(frame);frame++;
            return pair;
        },
    };
}

// The input delay for a measured round trip: half the trip in 60 Hz frames,
// plus one frame of slack, kept between 2 and 8.
export function delayForRoundTrip(ms,hz=60){
    return Math.max(2,Math.min(8,Math.ceil(ms/2/(1000/hz))+1));
}

// A short fingerprint of the fight data, so two players on different
// versions (or one with Studio edits) are warned before they desync.
// Sound settings are left out: they never change the fight.
export function fightFingerprint(project){
    const {audio,...rest}=project??{};
    let hash=2166136261;
    // Rules implemented in code also invalidate older peers and replay files.
    const json='rollback-10/'+JSON.stringify(rest);
    for(let index=0;index<json.length;index++)hash=Math.imul(hash^json.charCodeAt(index),16777619);
    return (hash>>>0).toString(16).padStart(8,'0');
}
