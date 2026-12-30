// Hand-registered hair tie and belt positions in each of B's new drawings.
// Draw behind the silhouette so the extra strand never covers hand or blade.
const pins=[
 [96,31,108,87],[94,34,109,86],[93,35,109,90],[96,34,107,90],
 [106,46,112,100],[112,39,113,90],[119,35,110,89],[114,35,110,89],
 [97,32,111,92],[97,30,111,91],[97,26,111,87],[96,31,110,92],
 [109,40,114,99],[113,40,110,98],[118,44,110,101],[105,37,108,94]
];
export function secondary(b,w,x0,y0,n,phase,red){
    const [hx,hy,bx,by]=pins[n],tau=2*Math.PI;
    const speed=n<4?1:n<8?.7:.25;
    const lift=n===5?16:n===7?-17:0;
    function mark(x,y,r,color){
        for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(y-r);j<=y+r;j++){
            if(i<0||j<0||i>=224||j>=200||(i-x)**2+(j-y)**2>r*r)continue;
            const p=4*((j+y0)*w+x0+i);
            if(!b[p+3])b.writeUInt32BE(color,p);
        }
    }
    // A narrow split end on the belt. A wave reaches its tip later than
    // its base. Motion reverses on the descent.
    for(let pass=0;pass<3;pass++)for(let k=0;k<=110;k++){
        const s=k/110,delay=phase*tau-s*4.8;
        const x=bx-(75+speed*16)*s,y=by+(16-12*speed+lift)*s+Math.sin(delay)*(3+8*s);
        const r=4.4-3.5*s;
        if(pass===0)mark(x,y-r*.55,Math.max(.55,r*.27),red?0xc42643ff:0x8545aaff);
        if(pass===1)mark(x,y,r,red?0x83102aff:0x52236dff);
        if(pass===2)mark(x,y,r+.8,0x1b1029ff);
    }
    for(let pass=0;pass<2;pass++)for(let k=0;k<=56;k++){
        const s=k/56,x=hx-(23+speed*4)*s;
        const y=hy-4*Math.sin(s*Math.PI*1.5)+s*(3+lift*.28+4*Math.sin(phase*tau-3*s));
        if(pass===0)mark(x,y,.8,red?0x561325ff:0x433052ff);
        else mark(x,y,1.8-.6*s,0x130f1fff);
    }
}
