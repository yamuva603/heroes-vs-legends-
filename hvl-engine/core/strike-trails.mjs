import {swingOf,strengthOf} from './hit-feel.mjs';

// Separate the filament from the broad, translucent wake. Coordinates
// are stage pixels relative to the fighter's soles, always facing right.
const styles={
    guy:['#90cec0','#e9fff3',.65,1],
    'pulseforge-reactor':['#439dff','#c1ffff',1.04,3],
    'vera-strike':['#c56eff','#fff1ff',.82,2],
    astrid:['#efb64c','#ffffe3',.75,1],
    'synth-dual-saber':['#ff322b','#fff0cc',.66,2],
    'arcane-katana-mage':['#a55afa','#ffe2ff',.94,1],
    overload:['#ff352c','#ffce81',.88,2],
    'lion-blade':['#f7a933','#fff4bb',1.28,1]
};
const crimson=['#ee193b','#ffbbb0',1.07,2];

export function strikePath(actor){
    const {spec,state,age}=actor,move=spec.moves[state];
    if(!spec.steadyGuard||!styles[spec.id]||actor.reaction)return null;
    const path=swingOf(state,move);
    if(!path)return null;
    const strength=strengthOf(state,move),heavy=strength==='heavy';
    const [color,edge,size,tracks]=spec.alterOf?crimson:styles[spec.id];
    const start=move.startup,active=move.active;
    const lead=heavy?3:strength==='medium'?2:1;
    const linger=heavy?4:strength==='medium'?2:1;
    // age is post-step, matching poseAge. Reach the tip exactly on the
    // first live drawing, then drain the ribbon from its trailing end.
    const t=age-1-start;
    if(t< -lead||t>=active+linger)return {hidden:true};
    const tip=move.box.x+move.box.w,mid=move.box.y+move.box.h/2;
    let [from,control,to]=path;
    if(state==='hp'){
        to=[tip,mid];
        switch(spec.id){
            case 'lion-blade':
                from=[82,-125];control=[tip*.68,-87];break;
            case 'overload':
                from=[64,-93];control=[tip*.7,-117];break;
            case 'synth-dual-saber':
                from=[48,-125];control=[tip*.62,-112];break;
            case 'astrid':
                from=[40,mid+3];control=[tip*.62,mid];break;
            case 'arcane-katana-mage':
                from=[10,-79];control=[tip*.75,-80];break;
            case 'vera-strike':
                from=[15,-81];control=[tip*.85,-80];break;
            default:
                from=[tip*.35,mid+3];control=[tip*.67,mid-3];
        }
    }else if(state==='air-hp'&&spec.id==='lion-blade'){
        from=[-3,-167];control=[tip,-148];to=[tip,mid];
    }else if(state==='mp'&&spec.id==='astrid'){
        from=[42,-84];control=[tip*.79,-96];to=[tip,mid];
    }
    const head=t<0?Math.pow((lead+t+1)/(lead+1),1.35):1;
    const tail=t<0?0:.94*Math.pow(t/(active+linger),.9);
    const alpha=t<0?.42*head:t<active?1-.32*t/active:.68*(1-(t-active+1)/(linger+1));
    const width=({light:2,medium:4,heavy:8})[strength]*size;
    return {from,control,to,color,edge,width,head,tail,alpha,
        tracks:strength==='light'?1:tracks,cross:spec.id==='synth-dual-saber'&&state==='hp'};
}

export function drawTrail(c,a,x,y,zoom){
    const p=strikePath(a);
    if(!p)return false;
    if(p.hidden)return true;
    c.save();
    c.translate(Math.round(x),Math.round(y));
    c.scale(a.facing*zoom,zoom);
    const opacity=c.globalAlpha;
    for(let n=0;n<p.tracks;n++){
        const [x0,y0]=p.from,[cx,cy]=p.control,[x1,y1]=p.to;
        const gap=(n%2?1:-1)*n*p.width*1.3;
        const start=p.cross&&n?2*y1-y0:y0+gap;
        const middle=p.cross&&n?2*y1-cy:cy+gap;
        const end=p.cross&&n?y1-10:y1+gap*.7;
        const points=[];
        for(let i=0;i<=16;i++){
            const k=i/16,t=p.tail+(p.head-p.tail)*k,u=1-t;
            const dx=u*(cx-x0)+t*(x1-cx),dy=u*(middle-start)+t*(end-middle);
            const length=Math.hypot(dx,dy)||1;
            const w=Math.sin(Math.PI*k)*(.48+.9*k)*p.width*(n?.42:1);
            points.push([u*u*x0+2*u*t*cx+t*t*x1,u*u*start+2*u*t*middle+t*t*end,-dy*w/length,dx*w/length]);
        }
        for(const [weight,ink,alpha] of [[1,p.color,.54],[.21,p.edge,.93]]){
            c.globalAlpha=opacity*alpha*p.alpha*(n?.68:1);
            c.fillStyle=ink;c.beginPath();
            for(const [x,y,nx,ny] of points)c.lineTo(Math.round(x+nx*weight),Math.round(y+ny*weight));
            for(let i=16;i>=0;i--){
                const [x,y,nx,ny]=points[i];
                c.lineTo(Math.round(x-nx*weight*.4),Math.round(y-ny*weight*.4));
            }
            c.closePath();c.fill();
        }
    }
    c.restore();
    return true;
}
