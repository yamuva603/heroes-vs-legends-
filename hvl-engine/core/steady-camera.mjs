// A camera that holds still. The view keeps one size through walking, hits,
// supers and ordinary jumps. It pulls back only when the fighters would leave
// the sides, and lifts only when one would leave the top.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const SIDE_ROOM=130;   // screen pixels kept free for both sides together
export const HEAD_ROOM=68;    // the life bars
export const FIGHTER_TALL=178;

export function steadyZoom(distance,width,hold,min=0){
    return clamp((width-SIDE_ROOM)/Math.max(1,distance),Math.min(min,hold),hold);
}
// How far the picture slides down for a fighter `height` above the floor.
export function steadyLift(height,zoom,ground,limit){
    return clamp((height+FIGHTER_TALL)*zoom+HEAD_ROOM-ground,0,limit);
}
// Where a stage picture goes. One scale for the whole picture, so it never
// stretches: `top` is the screen row of its first line, `ky` its scale down to
// the floor and `kf` below it. The floor alone may grow, to reach the bottom.
export function framePicture({height,floor,line,zoom,screen}){
    const ky=screen*zoom/height,kf=Math.max(ky,(screen-line)/(height-floor));
    return {top:line-floor*ky,ky,kf};
}
