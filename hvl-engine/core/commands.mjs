import {onGround} from './movement.mjs';

const attackButtons = ['lp','mp','hp','lk','mk','hk'];
export const defaultCommands = [
    {buttons:attackButtons, anyButton:true, direction:'6', motion:['2','3'], resetOnStart:true, exclusive:true, window:30, priority:20, action:'special'},
    ...['jump','dash','throw','special'].map(action=>({buttons:[action],action})),
    ...attackButtons.flatMap(button=>[
        {buttons:[button], posture:'air', action:button, move:'air-'+button},
        {buttons:[button], posture:'crouch', action:button, move:'crouch-'+button},
        {buttons:[button], posture:'stand', action:button, move:button},
    ]),
];

export function directionCode(input,facing,absolute=false) {
    const x=((input.right?1:0)-(input.left?1:0))*(absolute?1:facing);
    return String((input.up?8:input.down?2:5)+x);
}

export function validateCommands(commands,label) {
    if(!Array.isArray(commands))throw Error(label+' commands must be an array');
    const validDirection=value=>/^[1-9]$/.test(value);
    for(const [index,command] of commands.entries()){
        const validNumber=(value,min,max)=>value===undefined||Number.isInteger(value)&&value>=min&&value<=max;
        if(!command || !Array.isArray(command.buttons)||!command.buttons.length&&command.trigger!=='direction'||
            command.buttons.some(button=>typeof button!=='string'||!button)||
            typeof command.action!=='string'||!command.action||
            (command.move!==undefined&&typeof command.move!=='string')||
            (command.direction!==undefined&&!validDirection(command.direction))||
            (command.motion!==undefined&&(!Array.isArray(command.motion)||!command.motion.length||command.motion.some(x=>!validDirection(x))))||
            (command.posture!==undefined&&!['air','stand','crouch','ground'].includes(command.posture))||
            (command.trigger!==undefined&&!['press','release','direction','hold'].includes(command.trigger))||
            (command.trigger==='direction'&&command.direction===undefined&&!command.motion)||
            (command.sequence!==undefined&&(!Array.isArray(command.sequence)||!command.sequence.length||
                command.sequence.some(key=>typeof key!=='string'||!key)))||
            (command.charge!==undefined&&(!validDirection(command.charge?.direction)||
                !Number.isInteger(command.charge.ticks)||!validNumber(command.charge.ticks,1,120)||
                !validNumber(command.charge.grace,0,120)))||
            !validNumber(command.holdTicks,1,120)||!validNumber(command.chordTolerance,0,12)||
            !validNumber(command.leniency,0,120)||!validNumber(command.window,1,120)||
            !validNumber(command.buffer,0,120)||!validNumber(command.priority,-1000,1000)){
            throw Error(label+' invalid command at index '+index);
        }
    }
}

// Input assist for specials and supers (the motion commands that start over
// on their first direction, unlike dashes and super jumps): a longer window to
// finish the motion, a longer buffer for the button, and long motions that may
// skip a diagonal in the middle. The last direction and the direction held with
// the button stay exact, so crouch-then-forward attacks never turn into specials.
export const MOTION_ASSIST={extraWindow:12,minBuffer:14};
export function assistCommand(command){
    if(!command.motion||!command.resetOnStart||command.assist===false)return command;
    return {...command,assist:true,window:(command.window??30)+MOTION_ASSIST.extraWindow,
        buffer:Math.max(command.buffer??8,MOTION_ASSIST.minBuffer)};
}

export function compileCommands(character,universal) {
    return [...(character.commands??[]),...(universal??defaultCommands)]
        .sort((a,b)=>(b.priority??0)-(a.priority??0)).map(assistCommand);
}

const DIAGONALS=new Set(['1','3','7','9']);
function matchesMotion(command,history,tick) {
    if(!command.motion)return true;
    let index=command.motion.length-1;
    const field=command.absolute?'absolute':'relative';
    let skipped=0;
    for(let i=history.length-1;i>=0&&tick-history[i].tick<=(command.window??30);i--){
        const value=history[i][field];
        while(command.assist&&index>0&&index<command.motion.length-1&&DIAGONALS.has(String(command.motion[index]))&&
            value!==String(command.motion[index])&&value===String(command.motion[index-1]))index--;
        if(value===String(command.motion[index])){
            if(--index<0)return true;
        }else if(++skipped>(command.leniency??Infinity))return false;
        if(command.resetOnStart&&index>0&&value===String(command.motion[0]))return false;
    }
    return false;
}
function matchesDirection(command,input,facing){
    return command.direction===undefined||directionCode(input,facing,command.absolute)===String(command.direction);
}

export function normalizeDirections(input,policy='legacy'){
    if(policy==='legacy')return input;
    const result={...input};
    if(result.left&&result.right)result.left=result.right=false;
    if(result.up&&result.down){
        result.down=false;
        if(policy==='neutral')result.up=false;
    }
    return result;
}

function hasSequence(sequence,edges,tick,window){
    let index=sequence.length-1,lastTick=tick+1;
    for(let i=edges.length-1;i>=0&&tick-edges[i].tick<=window;i--){
        if(edges[i].tick<lastTick&&edges[i].key===sequence[index]){
            lastTick=edges[i].tick;
            if(--index<0)return true;
        }
    }
    return false;
}

function hasCharge(command,history,tick){
    const {direction,ticks,grace=6}=command.charge;
    const field=command.absolute?'absolute':'relative';
    for(let i=history.length-1;i>=0;i--){
        const end=history[i+1]?.tick??tick+1;
        if(tick-end>grace)break;
        if(history[i][field]===String(direction)&&end-history[i].tick>=ticks)return true;
    }
    return false;
}

export function updateCommandInput(actor,input,tick){
    const timeline=actor.commandInput??={held:{},presses:[],consumed:0};
    const held=Object.fromEntries((input.held??[]).map(key=>[key,
        Object.hasOwn(timeline.held,key)?timeline.held[key]+1:1]));
    const released=Object.fromEntries((input.release??[]).map(key=>[key,
        Object.hasOwn(timeline.held,key)?timeline.held[key]:0]));
    timeline.held=held;
    for(const key of input.press??[])timeline.presses.push({key,tick});
    timeline.presses=timeline.presses.filter(edge=>edge.tick>=tick-120);
    return {timeline,released};
}

export function advancedCommands(registry,actor,input,historyState,tick,changed,report){
    const {timeline,released}=historyState;
    return registry.filter(command=>{
        if(!isAdvanced(command))return false;
        const trigger=command.trigger??'press';
        const active=trigger==='direction'?changed:trigger==='hold'?
            command.buttons.some(key=>timeline.held[key]===(command.holdTicks??1)):
            command.buttons.some(key=>(trigger==='release'?input.release:input.press)?.includes(key));
        if(!active)return false;
        const edges=timeline.presses.filter(edge=>!command.consume||edge.tick>timeline.consumed);
        const held=trigger==='release'?released:timeline.held;
        const reasons=[
            [!matchesDirection(command,input,actor.facing),'direction'],
            [command.state&&command.state!==actor.state,'state'],
            [!matchesMotion(command,actor.history,tick),'motion'],
            [command.charge&&!hasCharge(command,actor.history,tick),'charge'],
            [command.sequence&&!hasSequence(command.sequence,edges,tick,command.window??30),'button sequence'],
            [command.holdTicks&&!command.buttons.every(key=>Object.hasOwn(held,key)&&held[key]>=command.holdTicks),'hold time'],
            [trigger==='press'&&command.chordTolerance!==undefined&&!command.buttons.every(key=>
                edges.some(edge=>edge.key===key&&tick-edge.tick<=command.chordTolerance)),'chord timing'],
            [trigger==='press'&&command.chordTolerance===undefined&&!command.anyButton&&
                !command.buttons.every(key=>input.press?.includes(key)),'buttons'],
        ];
        const reason=reasons.find(([failed])=>failed)?.[1];
        report?.({kind:'command',action:command.action,accepted:!reason,reason:reason??'buffered'});
        return !reason;
    });
}

export function isAdvanced(command){
    return Boolean(command.trigger||command.charge||command.sequence||command.holdTicks||command.consume||
        command.chordTolerance!==undefined);
}

export function matchCommands(registry,actor,input,button,tick) {
    return registry.filter(command=>!isAdvanced(command)&&command.buttons.includes(button)&&
        (command.anyButton||command.buttons.every(key=>input.press.includes(key)))&&
        matchesDirection(command,input,actor.facing)&&
        (!command.state||command.state===actor.state)&&matchesMotion(command,actor.history,tick));
}

export function resolveCommand(pending,actor,input,tick) {
    return eligibleCommands(pending,actor,input,tick)[0];
}

export function eligibleCommands(pending,actor,input,tick) {
    const posture=!onGround(actor)?'air':input.down?'crouch':'stand';
    return pending.commands.filter(command=>tick-pending.tick<=(command.buffer??8)&&
        (!command.posture||command.posture===posture||command.posture==='ground'&&posture!=='air'));
}
