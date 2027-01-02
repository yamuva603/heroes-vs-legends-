// Gets a map ready a little at a time: its picture, the people on it and the
// sky above it. Menus call it between frames, so a fight starts without a wait.
import {paintAhead,paintedBackdrop} from './stage-painters.mjs';
import {sceneOf} from './plains-scene.mjs';
import {crowdAhead} from './audience-looks.mjs';
import {roofAhead} from './stage-heights.mjs';

// Does one piece of work; false when nothing is left. `sky:false` stops at what
// is needed to show the map, leaving the heights for later.
export function stageAhead(stage,cache,{sky=true}={}){
    if(paintAhead(stage))return true;
    const scene=sceneOf(stage),art=scene&&cache(scene.art);
    if(art&&scene.prepare(art))return true;
    const people=stage?.audience&&cache(stage.audience.image);
    if(people&&crowdAhead(stage,people))return true;
    if(!sky)return false;
    const picture=paintedBackdrop(stage)?.canvas??(stage?.backdrop?.image?cache(stage.backdrop.image):null);
    return !!picture&&roofAhead(stage,picture);
}
