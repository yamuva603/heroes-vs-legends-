// How a hit looks: how hard it lands, where it lands and which way it sends
// the body. Everything here is a pure function of the match state; the
// renderer (core/render.mjs) and effects layer (core/fx.mjs) draw the result.

const NORMAL=/^(?:crouch-|air-)?([lmh])[pk]$/;
const NAMES={l:'light',m:'medium',h:'heavy'};

// One weight for every blow. Normals go by their button; anything else by
// what it does to the opponent.
export function strengthOf(id,move,superHit=false){
    if(superHit)return 'super';
    const button=NORMAL.exec(id??'')?.[1];
    if(button)return NAMES[button];
    const damage=move?.damage??0;
    return damage>=80||move?.launch||move?.knockdown?'heavy':damage>=55?'medium':'light';
}

// Hit-stop floor in ticks. Lights keep their authored timing so that chains
// feel the same; mediums and heavies hold the contact a little longer.
export const HIT_STOP={light:0,medium:6,heavy:8,super:0};

// shake: how far the struck fighter rattles; shock: camera shake; flash: ms
// of white; sparks, speed, size: the burst; lean: how far the body is thrown
// (radians); hold: how many ticks the recoil takes to settle.
export const WEIGHT={
    light: {shake:1.5,shock:1.2,flash:40, sparks:4, speed:3,  size:.62,lean:.07,hold:8},
    medium:{shake:3,  shock:3.2,flash:60, sparks:9, speed:4.4,size:.95,lean:.14,hold:12},
    heavy: {shake:5,  shock:7,  flash:85, sparks:16,speed:6.2,size:1.35,lean:.24,hold:17},
    super: {shake:7,  shock:11, flash:110,sparks:26,speed:8,  size:1.8,lean:.3, hold:22},
};

// Where a blow landed: launch, slam (from above), low, body or head.
export function zoneOf(event,target){
    if(event.lift)return 'launch';
    if(event.attackLevel==='overhead'&&event.plunging)return 'slam';
    if(event.attackLevel==='low')return 'low';
    const height=target.y-event.y,tall=-(target.spec.hurt?.y??-150);
    return height<tall*.3?'low':height<tall*.64?'body':'head';
}

// The direction the sparks fly, as an angle for a fighter pushed right.
export const SPRAY={launch:-1.25,slam:.75,low:-.12,body:0,head:-.38};

// How the struck body is thrown on its reaction pose. lean is away from the
// attacker, dx is a shove in the same direction, sx/sy squash and stretch.
export function recoilOf(hit,actor){
    if(!hit||!(actor.stun>0))return null;
    const guarding=/^block/.test(actor.state);
    if(!guarding&&actor.state!=='hit')return null;
    const weight=WEIGHT[hit.strength]??WEIGHT.light;
    const left=1-Math.max(0,actor.age-1)/weight.hold;
    if(left<=0)return null;
    const k=left*left*(guarding?.4:1),lean=weight.lean*k;
    const pose={lean:0,dx:0,sx:1,sy:1,dir:hit.dir};
    // Drawn hit poses already show the bend. Retain a short, horizontal
    // kick on impact without rotating the soles or scaling the silhouette.
    if(actor.spec?.reactionCels){
        if(actor.spec.steadyGuard){
            // A compact tap, a longer push or a hard snap. Ground travel
            // belongs to the simulation, so the kick dies out before stun.
            const distance={light:1,medium:3,heavy:5,super:6}[hit.strength]??1;
            const span=Math.min(weight.hold,Math.max(1,actor.age+actor.stun-1));
            const t=Math.min(1,Math.max(0,actor.age-1)/span);
            pose.dx=Math.round(distance*(guarding?.4:1)*(1-t)*(1-t));
            return pose;
        }
        pose.dx=Math.round(lean*(guarding?9:16));
        return pose;
    }
    switch(guarding?'guard':hit.zone){
    case 'guard':pose.lean=lean*.6;pose.dx=lean*22;break;
    case 'head':pose.lean=lean;pose.dx=lean*10;break;
    // Folded over the blow: the hips go back and the head comes forward.
    case 'body':pose.lean=-lean*.75;pose.dx=lean*62;pose.sy=1-lean*.32;pose.sx=1+lean*.16;break;
    case 'low':pose.lean=-lean*.5;pose.dx=lean*16;pose.sy=1-lean*.42;break;
    case 'slam':pose.lean=-lean*.4;pose.sy=1-lean*.7;pose.sx=1+lean*.45;break;
    case 'launch':pose.lean=lean*.8;pose.sy=1+lean*.5;pose.sx=1-lean*.3;break;
    }
    return pose;
}

// The path of a normal's fist, foot or blade, ending where the contact box
// ends: [start, control, end] in pixels from the feet, facing right.
export function swingOf(id,move){
    if(!NORMAL.test(id??'')||!move?.box||move.projectile||move.noContact)return null;
    const {x,y,w,h}=move.box,tip=x+w,mid=y+h/2,light=strengthOf(id,move)==='light';
    if(id==='crouch-hp')return [[x-6,Math.min(-24,y+h+18)],[tip+26,mid+14],[Math.max(x+8,tip-14),y-6]];
    if(/^crouch-[mh]k$/.test(id))return [[-26,-12],[tip*.55,Math.min(-2,y+h+6)],[tip,mid]];
    if(/^air-[mh]/.test(id))return [[x-22,mid-62],[tip+4,mid-52],[tip,mid+4]];
    if(/^[mh]k$/.test(id))return [[4,mid+58],[tip*.72,mid+46],[tip,mid]];
    if(light)return [[x-20,mid+3],[(x+tip)/2,mid-3],[tip,mid]];
    return [[x-34,mid-26],[tip*.7,mid-30],[tip,mid]];
}
export const SWING_WIDTH={light:5,medium:10,heavy:16};

// How a round ends, from the blow that ended it. vx and vy throw the loser
// (pixels a tick), slow is seconds of slow motion, push the camera push-in.
const FINISH={
    super: {vx:5,  vy:-10,  gravity:.58,bounce:.42,slow:.95,push:.42,hold:.2, spin:.9},
    launch:{vx:2.4,vy:-14,  gravity:.7,bounce:.25,slow:.9,push:.32,hold:.12,spin:.35},
    slam:  {vx:2,  vy:7,    gravity:.75, bounce:.6, slow:.7,push:.34,hold:.12,spin:0},
    low:   {vx:1.8,vy:-5.4, gravity:.62, bounce:0,  slow:.8,push:.28,hold:.08,spin:-.7},
    heavy: {vx:5.4,vy:-8,   gravity:.65,bounce:.3, slow:.9,push:.34,hold:.12,spin:.3},
    medium:{vx:4.2,vy:-7,   gravity:.68,bounce:0,  slow:.9,push:.3, hold:.08,spin:0},
    light: {vx:1.8,vy:-4.2, gravity:.62, bounce:0,  slow:.9,push:.28,hold:.06,spin:0},
};
export function finishOf(hit){
    const kind=!hit?'medium':hit.strength==='super'?'super':
        ['launch','slam','low'].includes(hit.zone)&&hit.strength!=='light'?hit.zone:hit.strength;
    return {kind,...FINISH[kind]};
}
// Where the loser is `t` slow-motion ticks after the finishing blow.
export function finishPath(finish,y0,t){
    const {vy,gravity:g,bounce}=finish;
    const land=(-vy+Math.sqrt(vy*vy-2*g*y0))/g,impactSpeed=vy+g*land;
    if(t<land)return {phase:'fly',x:finish.vx*t,y:y0+vy*t+.5*g*t*t,land,turn:finish.spin*t/Math.max(1,land)};
    const flat=finish.vx*land,after=t-land,up=impactSpeed*bounce,air=2*up/g;
    if(after<air)return {phase:'bounce',x:flat+finish.vx*.5*after,y:-up*after+.5*g*after*after,land,turn:0};
    const slide=after-air;
    return {phase:'down',x:flat+finish.vx*.5*air+finish.vx*2.2*(1-Math.exp(-slide/6)),y:0,land,slide,turn:0};
}
