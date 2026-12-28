// Rendering-only exposure sheet. Timing is read from the live, already tuned moves.
export const root='design/incoming/pulseforge-reactor/';
export const fighter='pulseforge-reactor';
export function atlas(meta,id,i,x=0,y=0){
    const {width,height,anchor,count}=meta.atlases[id];
    const frame=Math.max(0,Math.min(count-1,Math.floor(i)));
    return {image:root+'effects/'+id+'.png',crop:[frame%4*width,Math.floor(frame/4)*height,width,height],
        anchor:[anchor[0]-x,anchor[1]-y]};
}
export function exposures(spec,meta){
    const animations={};
    for(const [id,counts] of Object.entries(meta.drawings)){
        const move=spec.moves[id==='fusion-drive'?'piston-cycle':id];
        if(!move)continue;
        const {startup:s,active:a,recovery:r}=move;
        const frames=[];
        for(let age=0;age<s+a+r;age++){
            const p=age<s?0:age<s+a?1:2,t=age-[0,s,s+a][p],duration=[s,a,r][p];
            const phase=['startup','contact','recovery'][p],n=Math.floor(t*counts[p]/duration);
            const file=id+'-'+phase+(n?'-'+(n+1):'')+'.png';
            const frame={image:root+(n>=4?'extended/':'')+file,anchor:[144,236],ticks:1};
            const add=(name,i,x,y)=>(frame.layers??=[]).push(atlas(meta,name,i,x,y));
            const k=age-s,u=t/duration;
            if(id==='special'||id==='pulse-beam'){
                const beam=id==='pulse-beam';
                if(!p){
                    // Follow the hands from the hip to the open palm.
                    const [x,y]=(beam?[[0,-71],[-10,-70],[-35,-72],[49,-95]]:[[41,-111],[47,-91],[47,-87],[57,-107]])[n];
                    add('iris',9*u,x,y);
                }else if(p===1){
                    if(beam)add('rail',k,73,-110);
                    add('inductor',beam?k%8:0,beam?78:84,beam?-110:-115);
                }else if(t<6)add('inductor',t+2,beam?81:86,beam?-110:-115);
            }
            if(id==='reactor-charge'||id==='piston-rush'){
                if(k>=-2&&k<a)add('exhaust',(k+2)%8,-43,id==='reactor-charge'?-47:-72);
                if(p===1)add('inductor',7*u,id==='reactor-charge'?63:97,id==='reactor-charge'?-83:-111);
            }
            if(p===1)switch(id){
            case 'vent-sweep':add('vent',7*u,0,-21);break;
            case 'flux-guard':add('aegis',t,25,-85);break;
            case 'jet-hammer':add('press',7*u,61,-37);break;
            case 'reactor-stomp':add('press',7*u,27,-12);break;
            case 'pulse-blast':add('lift',7*u,22,-117);break;
            case 'core-launch':add('lift',7*u,29,-94);break;
            case 'piston-cycle':add('inductor',t%5+1,[76,80,117][n],-109);break;
            case 'fusion-drive':
                add('exhaust',t%8,-40,-73);
                add('inductor',t%5+3,[116,74,45,87,100,80][n],[-109,-110,-161,-126,-99,-106][n]);
                if(t>=10)add('inductor',t-8,113,-99);
                break;
            }
            if(id==='fusion-drive'&&!p)add('iris',9*u,8,-103);
            frames.push(frame);
        }
        animations[id]={frames,loop:false};
    }
    return animations;
}
