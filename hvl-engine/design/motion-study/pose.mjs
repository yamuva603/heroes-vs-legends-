// Stage pixels. Root translation belongs to the match. Only joints move here.
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const wave=t=>Math.sin(Math.PI*clamp(t));
function joint([x,y],[u,v],a,b,sign){
    const dx=u-x,dy=v-y,r=Math.max(.001,Math.hypot(dx,dy));
    const d=(r*r+a*a-b*b)/(2*r),h=sign*Math.sqrt(Math.max(0,a*a-d*d));
    return [x+(d*dx-h*dy)/r,y+(d*dy+h*dx)/r];
}
export function pose(mode,frames,t){
    const f=frames[t],g=mode==='walk',j=mode==='jump',p=mode==='lp';
    const stride=frames.at(-1).x/6,phase=g?f.x/stride:0;
    const cycle=phase%1,twist=Math.sin(phase*Math.PI*2);
    let drive=0,velocity=0;
    for(let n=0;n<=t;n++){
        velocity=(velocity+(frames[n].v/5.6-drive)*.38)*.65;
        drive+=velocity;
    }
    const settle=g?wave((t-60)/10):j?wave((t-45)/9):0;
    const air=j?clamp(-f.y/120):0;
    const rise=j?wave((t-11)/21):0;
    const fall=j?wave((t-29)/16):0;
    const load=p?wave((t-11)/5):0;
    const hit=p?ease((t-14)/2)*(1-ease((t-18)/7)):0;
    const lag=p?wave((t-18)/9):0;
    const lean=6*drive+4*settle-9*load+6*hit+4*lag+4*rise-4*fall;
    const bob=Math.sin(t*.15),sway=3*twist+5*hit-4*load;
    const hip=[sway,-77+5*twist**2+8*settle+4*load+3*hit];
    const chest=[hip[0]+lean,-123+hip[1]+77+bob*1.3+2*load];
    const head=[chest[0]+4-lean*.17,chest[1]-23+1.4*Math.sin(t*.15-.6)];
    const feet=[],knees=[],hips=[],locked=[];
    for(let i=0;i<2;i++){
        const side=i?1:-1;
        const progress=i?clamp(cycle*2):clamp(cycle*2-1);
        const travel=g?(ease(progress)-cycle)*stride:0;
        const foot=[side*38+travel+(i?11:-14)*air+(i?-10:-4)*fall,
            -7-11*wave(progress)**2-(i?31:12)*rise-(i?4:21)*fall];
        const socket=[hip[0]+side*(11+twist*3+hit*3),hip[1]+side*twist*2];
        feet.push(foot);hips.push(socket);knees.push(joint(socket,foot,46,46,i?-1:1));
        locked.push(f.y===0&&(progress===0||progress===1));
    }
    const shoulders=[-1,1].map(s=>[chest[0]+s*(15-4*twist),chest[1]+s*(twist*3-3*hit)+2]);
    const hand=[chest[0]+44-9*twist-12*load+6*air,chest[1]+19-12*rise+4*twist];
    // Palm target is the outer edge of the existing 78px attack box.
    hand[0]+=(73-hand[0])*hit;hand[1]+=(-115-hand[1])*hit;
    const grip=[chest[0]-34+6*twist-4*hit,chest[1]+30-4*twist-12*rise];
    const hands=[grip,hand];
    const elbows=hands.map((h,i)=>joint(shoulders[i],h,25,24,i?1:-1));
    const delay=frames[Math.max(0,t-4)];
    const angle=2.18+.14*Math.sin(t*.35)*drive-.25*rise+.19*fall+.28*lag+.14*hit;
    const tip=[grip[0]+76*Math.cos(angle),grip[1]+76*Math.sin(angle)];
    return {hip,chest,head,hips,knees,feet,locked,shoulders,elbows,hands,tip,
        trail:delay.v*3+18*lag+7*rise,twist,hit,lean,air};
}
