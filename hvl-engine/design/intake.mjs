// Checks for hand-drawn frames delivered to design/incoming/<fighter-id>/ and
// the clips they would become. Rules: docs/SPRITE_STANDARD.md. Everything here
// is pure (image data in, plain objects out) so tests can drive it;
// design/intake.html does the loading and drawing.

export const PHASES=['startup','contact','recovery'];
export const AIRBORNE=new Set(['jump','block-air','reaction-launch','reaction-fall','air-throw','reverse-air-throw']);
export const STANDING_RANGE=[150,170];
const OPAQUE=128;
// Below this alpha a pixel is visibly see-through. The roster's frames keep their
// bodies at 200-255 and about 7% of pixels below it, at the outline.
const SEE_THROUGH=200,SOFT_LIMIT=.12;

// File names a state may be delivered under, in clip order.
export function candidateNames(state,attack){
    if(attack)return PHASES.flatMap(phase=>[`${state}-${phase}.png`,...[2,3,4].map(n=>`${state}-${phase}-${n}.png`)]);
    return Array.from({length:12},(_,i)=>`${state}-${i+1}.png`);
}
export function isAirborne(state,fighter){
    if(AIRBORNE.has(state)||state.startsWith('air-'))return true;
    const commands=(fighter?.commands??[]).filter(command=>(command.move??command.action)===state);
    return commands.length>0&&commands.every(command=>command.posture==='air');
}

// Pixel statistics for one frame: {width,height,data} as from getImageData.
export function analyzeFrame({width,height,data}){
    const opaque=new Uint8Array(width*height);
    let visible=0,soft=0,top=height,bottom=-1,left=width,right=-1,border=0;
    const colors=new Set();
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=y*width+x,a=data[i*4+3];
        if(a>0){visible++;if(a<SEE_THROUGH)soft++;}
        if(a<OPAQUE)continue;
        opaque[i]=1;
        if(y<top)top=y;if(y>bottom)bottom=y;if(x<left)left=x;if(x>right)right=x;
        if(x===0||y===0||x===width-1||y===height-1)border++;
        if(colors.size<4096)colors.add((data[i*4]<<16)|(data[i*4+1]<<8)|data[i*4+2]);
    }
    // 8-connected pieces of the opaque body, largest first.
    const label=new Int32Array(width*height),pieces=[],stack=[];
    for(let start=0;start<opaque.length;start++){
        if(!opaque[start]||label[start])continue;
        const id=pieces.length+1;let size=0,minX=width,minY=height,maxX=-1,maxY=-1;
        label[start]=id;stack.push(start);
        while(stack.length){
            const i=stack.pop(),x=i%width,y=(i-x)/width;size++;
            if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
            for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
                const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=width||ny>=height)continue;
                const j=ny*width+nx;if(opaque[j]&&!label[j]){label[j]=id;stack.push(j);}
            }
        }
        pieces.push({size,box:[minX,minY,maxX,maxY]});
    }
    pieces.sort((a,b)=>b.size-a.size);
    const corners=[0,width-1,(height-1)*width,height*width-1].filter(i=>data[i*4+3]>=OPAQUE).length;
    return {width,height,visible,soft,border,corners,colors:colors.size,pieces,
        box:bottom<0?null:[left,top,right,bottom],feet:bottom,standing:bottom<0?0:bottom-top+1};
}

// Small pieces cut off from the body: stray marks and neighbouring-sprite fragments.
export function looseFragments(stats){
    const main=stats.pieces[0]?.size??0;
    return stats.pieces.slice(1).filter(piece=>piece.size<Math.max(24,main*.02));
}

// [{level:'error',text}] for one frame against its fighter's canvas.
export function checkFrame(stats,{width,height,ground,airborne=false,idle=false,standHeight=null,newFighter=false}){
    const issues=[],error=text=>issues.push({level:'error',text});
    if(stats.width!==width||stats.height!==height)error(`canvas is ${stats.width}×${stats.height}, expected ${width}×${height}`);
    if(!stats.box){error('frame is empty');return issues;}
    if(stats.corners>=2||stats.border>(stats.width+stats.height))error('background is not transparent');
    else{
        const [l,t,r,b]=stats.box;
        if(l<4||t<4||r>stats.width-5||b>stats.height-5)error('body touches the canvas edge (clipped or no margin)');
    }
    if(stats.visible&&stats.soft/stats.visible>SOFT_LIMIT)error(`${Math.round(stats.soft/stats.visible*100)}% of the body is see-through (soft, blurred or faded edges)`);
    if(!airborne&&ground&&Math.abs(stats.feet-ground[1])>3)error(`feet at row ${stats.feet}, ground is row ${ground[1]}`);
    const loose=looseFragments(stats);
    if(loose.length)error(`${loose.length} loose fragment${loose.length>1?'s':''} cut off from the body (largest ${Math.max(...loose.map(piece=>piece.size))} px)`);
    if(idle){
        if(standHeight&&Math.abs(stats.standing-standHeight)/standHeight>.1)error(`standing height ${stats.standing} px, the fighter is ${standHeight} px`);
        if(newFighter&&(stats.standing<STANDING_RANGE[0]||stats.standing>STANDING_RANGE[1]))error(`standing height ${stats.standing} px, roster range is ${STANDING_RANGE.join('–')} px`);
    }
    return issues;
}

// Split `total` ticks over `count` frames, at least one each, extras to the first frames.
export function spreadTicks(total,count){
    const base=Math.max(1,Math.floor(total/count)),extra=Math.max(0,total-base*count);
    return Array.from({length:count},(_,i)=>base+(i<extra?1:0));
}

// Clip for an attack from its phase drawings: startup drawings share the move's
// startup frames, contact drawings its active frames, recovery drawings its recovery.
export function planAttack(move,phases,{folder,anchor}){
    const ticks={startup:move.startup??6,contact:move.active??3,recovery:move.recovery??10};
    return {frames:PHASES.flatMap(phase=>{
        const files=phases[phase]??[];
        return spreadTicks(ticks[phase],files.length).map((n,i)=>({anchor:[...anchor],image:`${folder}/${files[i]}`,ticks:n}));
    }),loop:false};
}
// Clip for a loop or single pose, keeping the current clip's total length and loop flag.
export function planLoop(current,files,{folder,anchor}){
    const total=(current?.frames??[]).reduce((sum,frame)=>sum+(frame.ticks??6),0)||files.length*6;
    const clip={frames:spreadTicks(total,files.length).map((n,i)=>({anchor:[...anchor],image:`${folder}/${files[i]}`,ticks:n}))};
    if(current&&'loop' in current)clip.loop=current.loop;
    return clip;
}

// Which delivered files belong to which phase of an attack, from their names.
export function groupPhases(state,files){
    const phases={startup:[],contact:[],recovery:[]};
    for(const file of files){
        const match=new RegExp(`^${state.replace(/[-]/g,'\\-')}-(startup|contact|recovery)(?:-(\\d))?\\.png$`).exec(file);
        if(match)phases[match[1]].push([Number(match[2]??1),file]);
    }
    for(const phase of PHASES)phases[phase]=phases[phase].sort((a,b)=>a[0]-b[0]).map(([,file])=>file);
    return phases;
}
// An attack needs at least one drawing for each phase.
export function missingPhases(phases){return PHASES.filter(phase=>!phases[phase]?.length);}
