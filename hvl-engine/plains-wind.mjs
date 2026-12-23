// The Fractured Plains title in the wind. assets/plains-cloth.png holds the
// hero's scarf tails, cape and robe and the three banners, cut out of
// assets/fractured-plains.png, with a patch of the scenery behind each. Waves
// run along the painted cloth from where it is tied; everything else stays
// still. Until the sheet loads (or if it can't), the painting shows as it is.
export const PAINTING={width:1672,height:941};
const HERO={x:0,y:250,w:412,h:510};
// `patch` and `cut` are positions in the sheet. A cloth swings about its `pin`;
// waves grow from `hold` to `reach` pixels away from it. `lean` is how far the
// wind pushes the loose end left. `slack` calms the side lying against the body.
export const CLOTHS=[
    {name:'scarf',box:HERO,patch:[0,0],cut:[412,0],pin:[285,320],hold:12,reach:290,swing:17,length:165,speed:5.2,lean:0},
    {name:'cape',box:HERO,cut:[824,0],pin:[335,310],hold:85,reach:350,swing:15,length:190,speed:4.3,lean:0,slack:[1.15,1.9]},
    {name:'robe',box:HERO,cut:[1236,0],pin:[396,468],hold:50,reach:370,swing:13,length:210,speed:3.7,lean:0,slack:[1.15,2.1]},
    {name:'banner-right',box:{x:1570,y:480,w:102,h:270},patch:[0,510],cut:[102,510],hang:522,reach:205,swing:5,length:120,speed:3.9,lean:7},
    {name:'banner-left',box:{x:590,y:690,w:80,h:115},patch:[204,510],cut:[284,510],hang:712,reach:75,swing:3,length:58,speed:4.6,lean:3},
    {name:'banner-far',box:{x:1350,y:800,w:60,h:100},patch:[364,510],cut:[424,510],hang:818,reach:65,swing:2.5,length:50,speed:4.9,lean:3},
];
const TAU=Math.PI*2,MARGIN=24;
const smooth=(from,to,value)=>{const u=Math.max(0,Math.min(1,(value-from)/(to-from)));return u*u*(3-2*u);};
// How a point of the painting moves: along (ux,uy), up to `amount` pixels, at
// `phase` of the wave. Pinned cloth turns about its pin, banners sway sideways.
export function clothMotion(cloth,x,y){
    if(cloth.hang!==undefined){
        const down=y-cloth.hang;
        return {ux:1,uy:0,amount:smooth(0,cloth.reach,down),phase:down*TAU/cloth.length+x*.012};
    }
    const dx=x-cloth.pin[0],dy=y-cloth.pin[1],r=Math.hypot(dx,dy)||1;
    let amount=smooth(cloth.hold,cloth.reach,r);
    // Angle below "straight left": 0 is level, PI/2 straight down.
    const angle=Math.atan2(dy,-dx);
    if(cloth.slack)amount*=1-.65*smooth(cloth.slack[0],cloth.slack[1],angle);
    return {ux:-dy/r,uy:dx/r,amount,phase:r*TAU/cloth.length+angle*.9};
}
// Pixels a fully loose part of the cloth has moved at `time` seconds, by wave phase.
export function clothOffset(cloth,phase,time){
    const beat=phase-time*cloth.speed,gust=.8+.2*Math.sin(time*.9+cloth.length);
    return gust*cloth.swing*(Math.sin(beat)+.28*Math.sin(beat*2.1+1.3))-cloth.lean*(1+.5*Math.sin(time*.9));
}
// Phases are looked up in steps this fine, so a frame needs no trigonometry per pixel.
const STEPS=24;

export function createPlainsWind(sheet){
    const page=document.createElement('canvas');page.width=sheet.naturalWidth;page.height=sheet.naturalHeight;
    const ink=page.getContext('2d',{willReadFrequently:true});ink.drawImage(sheet,0,0);
    const parts=CLOTHS.map(cloth=>{
        const {box}=cloth,source=new Uint32Array(ink.getImageData(...cloth.cut,box.w,box.h).data.buffer);
        const wide=box.w+MARGIN*2,tall=box.h+MARGIN*2;
        const canvas=document.createElement('canvas');canvas.width=wide;canvas.height=tall;
        const context=canvas.getContext('2d'),image=context.createImageData(wide,tall),pixels=new Uint32Array(image.data.buffer);
        const inked=(x,y)=>x>=0&&y>=0&&x<box.w&&y<box.h&&source[y*box.w+x]>>>24>0;
        // Only pixels the cloth crosses are worked out each frame; held ones are drawn once.
        const size=wide*tall,spots=new Uint32Array(size),phases=new Float32Array(size),step=new Uint16Array(size);
        // Per pixel: how far it moves across and down per pixel of wave, and its looseness.
        const across=new Float32Array(size),down=new Float32Array(size),loose=new Float32Array(size);
        // Blocks of the picture with cloth within reach, so empty ones are passed over quickly.
        const BLOCK=8,columns=Math.ceil(wide/BLOCK)+1,near=new Uint8Array(columns*(Math.ceil(tall/BLOCK)+1)),span=MARGIN*2/BLOCK;
        for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++)if(inked(x,y))near[(y/BLOCK|0)*columns+(x/BLOCK|0)]=1;
        const close=(x,y)=>{
            for(let b=0;b<=span;b++)for(let a=0;a<=span;a++)if(y>=b&&x>=a&&near[(y-b)*columns+x-a])return true;
            return false;
        };
        let count=0,first=Infinity,last=0;
        for(let by=0;by<tall;by+=BLOCK)for(let bx=0;bx<wide;bx+=BLOCK){
            if(!close(bx/BLOCK,by/BLOCK))continue;
            for(let row=by;row<Math.min(tall,by+BLOCK);row++)for(let column=bx;column<Math.min(wide,bx+BLOCK);column++){
                const x=column-MARGIN,y=row-MARGIN,at=row*wide+column,motion=clothMotion(cloth,x+box.x,y+box.y);
                if(motion.amount<.015){if(inked(x,y))pixels[at]=source[y*box.w+x];continue;}
                const dx=motion.ux*motion.amount,dy=motion.uy*motion.amount;
                for(let offset=-MARGIN;offset<=MARGIN;offset+=3){
                    const sx=Math.round(x-dx*offset);
                    if(!inked(box.x===0&&x>=0&&sx<0?0:sx,Math.round(y-dy*offset)))continue;
                    spots[count]=at;across[count]=dx;down[count]=dy;loose[count]=motion.amount;phases[count++]=motion.phase;
                    first=Math.min(first,motion.phase);break;
                }
            }
        }
        for(let i=0;i<count;i++){step[i]=Math.round((phases[i]-first)*STEPS);last=Math.max(last,step[i]);}
        const offsets=new Float32Array(last+1),lights=new Float32Array(last+1);
        return {cloth,box,source,spots:spots.slice(0,count),across,down,step,loose,first,offsets,lights,wide,canvas,context,image,pixels};
    });
    function bend(part,time){
        const {cloth,box,source,spots,across,down,step,loose,first,offsets,lights,wide,pixels}=part,{w,h}=box,edge=box.x===0;
        for(let i=0;i<offsets.length;i++){
            const phase=first+i/STEPS;
            offsets[i]=clothOffset(cloth,phase,time);lights[i]=Math.cos(phase-time*cloth.speed);
        }
        for(let i=0;i<spots.length;i++){
            const at=spots[i],row=at/wide|0,x=at-row*wide-MARGIN,offset=offsets[step[i]];
            let sx=Math.round(x-across[i]*offset);const sy=Math.round(row-MARGIN-down[i]*offset);
            // The scarf and cape run off the left edge of the painting.
            if(edge&&x>=0&&sx<0)sx=0;
            let color=sx>=0&&sy>=0&&sx<w&&sy<h?source[sy*w+sx]:0;
            if(color>>>24){
                // Folds catch the light as each wave passes, in flat steps like the art.
                const lit=lights[step[i]]*loose[i],shade=lit>.62?1.16:lit>.34?1.08:lit<-.62?.82:lit<-.34?.91:1;
                if(shade!==1)color=(color&0xff000000|Math.min(255,(color>>>16&255)*shade)<<16|
                    Math.min(255,(color>>>8&255)*shade)<<8|Math.min(255,(color&255)*shade))>>>0;
            }
            pixels[at]=color;
        }
        part.context.putImageData(part.image,0,0);
    }
    return {
        // Draws in painting coordinates.
        draw(context,time){
            for(const {cloth,box} of parts)if(cloth.patch)context.drawImage(page,...cloth.patch,box.w,box.h,box.x,box.y,box.w,box.h);
            for(const part of parts){
                bend(part,time);
                context.drawImage(part.canvas,part.box.x-MARGIN,part.box.y-MARGIN);
            }
        },
    };
}
