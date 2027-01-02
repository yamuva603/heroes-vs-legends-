// Main game only. The match and the Studio keep their editable frame and
// collision data, while the arena draws the registered roster animation.
import {renderGame as render,visualPose as pose,preloadFighter as preload} from './render.mjs';
import {roster,shapes} from './roster-data.mjs';
import {SHAPES} from './body-shapes.mjs';
import {preview} from './roster-view.mjs';
export * from './render.mjs';

Object.assign(SHAPES,shapes);
const registered=new WeakMap();
export function artFor(spec){
    if(registered.has(spec))return registered.get(spec);
    const key=spec.id+(spec.alterOf?'/alter':'');
    const pack=Object.hasOwn(roster,key)?roster[key]:null;
    // Leave custom Studio characters, rigs and imported sheets on their
    // authored presentation path, including a stock ID with imported art.
    const use=pack&&!spec.trainingRig&&!spec.visualModel&&spec.animations?.idle&&
        Object.values(spec.animations).every(c=>c.frames.every(f=>f.image?.startsWith('assets/')));
    const selected=use?pack:null;
    registered.set(spec,selected);
    return selected;
}

export function preloadFighter(spec,cache){
    const pack=artFor(spec);
    if(!pack)return preload(spec,cache);
    const alter=spec.alterForm&&roster[spec.id+'/alter'];
    const images=new Set([...pack.images,...alter?.images??[]]);
    for(const image of images)cache(image);
    return [...images];
}

// Diagnostics must sample the same frames that were warmed and drawn.
export function visualPose(spec,state,age,facing){
    const pack=artFor(spec);
    if(!pack)return pose(spec,state,age,facing);
    return pose({...spec,animations:pack.clips,states:{},techniqueArtVersion:0},state,age,facing);
}

export function renderGame(canvas,cache,options){
    return preview(render(canvas,cache,options),cache,roster,artFor);
}
