// A camera that holds still, and follows a super jump. The view keeps one size
// through walking, hits, supers and jumps: it pulls back only when the fighters
// would leave the sides. A short hop leaves it alone, a jump raises it a little,
// and a super jump carries it up until the floor is gone. The numbers follow
// docs/ARCADE_MOTION.md.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const SIDE_ROOM=130;   // screen pixels kept free for both sides together
export const FIGHTER_TALL=178;
export const STILL=70;        // feet this high do not move the view, in stage pixels
export const EASE_IN=84;      // over this much more height it starts to follow
export const FOLLOW=1.3;      // then it climbs faster than they do, so they settle to mid screen
export const LEAD=2.5;        // it aims this many ticks ahead, which makes up for the easing
export const LIFT_RATE=.3;    // share of the way covered in a 60th of a second
export const HEAD_ROOM=60;    // a head is never above this row, under the life bars' edge
export const FOOT_ROOM=44;    // nor feet lower than this over the bottom of the screen
const SOFT=40;                // the last pixels under the roof are taken gently

export function steadyZoom(distance,width,hold,min=0){
    return clamp((width-SIDE_ROOM)/Math.max(1,distance),Math.min(min,hold),hold);
}
// The furthest the picture may slide down: `painted` stage pixels stand above
// the fighters' floor, and nothing over them may ever show.
export const liftCap=(zoom,ground,painted)=>Math.max(0,Math.floor(zoom*painted-ground)-1);

const follow=height=>{
    const over=height-STILL;
    return over<=0?0:FOLLOW*(over<EASE_IN?over*over/(2*EASE_IN):over-EASE_IN/2);
};
// How far the picture slides down, once settled, for the highest fighter `high`
// above the floor. `low` is the other one: if both are up, the view stays far
// enough down for them too, as long as the higher keeps clear of the life bars.
export function steadyLift({high,low=0,rise=0,zoom,ground,cap,screen=540}){
    let lift=zoom*follow(high>0?high+rise*LEAD:0);
    const both=clamp((low-STILL)/EASE_IN,0,1);
    if(both){
        const keep=screen-FOOT_ROOM-ground+zoom*low,clear=zoom*(high+FIGHTER_TALL)+HEAD_ROOM+40-ground;
        lift+=(Math.min(lift,Math.max(keep,clear))-lift)*both;
    }
    const soft=Math.min(SOFT,cap/2),over=lift-(cap-soft);
    return over>0&&soft>0?cap-soft*Math.exp(-over/soft):clamp(lift,0,cap);
}
// One drawn frame of the way there. `step` is the share to cover in the time
// since the last one. Keeping the fighter in view comes before smoothness, and
// the last half pixel is dropped so that a still view is exactly still. After a
// K.O. (`hold` false) the view turns to the loser, who may be far below, so it
// glides there instead of jumping.
export function moveLift(lift,target,step,{high,zoom,ground,cap,screen=540,hold=true}){
    let next=lift===undefined?target:lift+(target-lift)*step;
    if(Math.abs(target-next)<.5)next=target;
    if(hold)next=clamp(next,zoom*(high+FIGHTER_TALL)+HEAD_ROOM-ground,Math.max(0,screen-FOOT_ROOM-ground+zoom*high));
    return clamp(next,0,cap);
}
// Where a stage picture goes. One scale for the whole picture, so it never
// stretches: `top` is the screen row of its first line, `ky` its scale down to
// the floor and `kf` below it. The floor alone may grow, to reach the bottom.
export function framePicture({height,floor,line,zoom,screen}){
    const ky=screen*zoom/height,kf=Math.max(ky,(screen-line)/(height-floor));
    return {top:line-floor*ky,ky,kf};
}
// The screen edge a fighter has left by: -1 over the top, 1 under the bottom,
// 0 while any of them shows. `head` and `feet` are screen rows.
export const lostEdge=(head,feet,screen)=>feet<0?-1:head>screen?1:0;
