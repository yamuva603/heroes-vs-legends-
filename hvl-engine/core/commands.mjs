const attackButtons = ['lp','hp','lk','hk'];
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
        if(!command || !Array.isArray(command.buttons)||!command.buttons.length||
            command.buttons.some(button=>typeof button!=='string'||!button)||
            typeof command.action!=='string'||!command.action||
            (command.move!==undefined&&typeof command.move!=='string')||
            (command.direction!==undefined&&!validDirection(command.direction))||
            (command.motion!==undefined&&(!Array.isArray(command.motion)||!command.motion.length||command.motion.some(x=>!validDirection(x))))||
            (command.posture!==undefined&&!['air','stand','crouch','ground'].includes(command.posture))||
            !validNumber(command.window,1,120)||!validNumber(command.buffer,0,120)||!validNumber(command.priority,-1000,1000)){
            throw Error(label+' invalid command at index '+index);
        }
    }
}

export function compileCommands(character,universal) {
    return [...(character.commands??[]),...(universal??defaultCommands)]
        .sort((a,b)=>(b.priority??0)-(a.priority??0));
}

function matchesMotion(command,history,tick) {
    if(!command.motion)return true;
    let index=command.motion.length-1;
    const field=command.absolute?'absolute':'relative';
    for(let i=history.length-1;i>=0&&tick-history[i].tick<=(command.window??30);i--){
        if(history[i][field]===String(command.motion[index])&&--index<0)return true;
        if(command.resetOnStart&&index>0&&history[i][field]===String(command.motion[0]))return false;
    }
    return false;
}

export function matchCommands(registry,actor,input,button,tick) {
    return registry.filter(command=>command.buttons.includes(button)&&
        (command.anyButton||command.buttons.every(key=>input.press.includes(key)))&&
        (command.direction===undefined||directionCode(input,actor.facing,command.absolute)===String(command.direction))&&
        (!command.state||command.state===actor.state)&&matchesMotion(command,actor.history,tick));
}

export function resolveCommand(pending,actor,input,tick) {
    const posture=actor.y<0?'air':input.down?'crouch':'stand';
    return pending.commands.find(command=>tick-pending.tick<=(command.buffer??8)&&
        (!command.posture||command.posture===posture||command.posture==='ground'&&posture!=='air'));
}
