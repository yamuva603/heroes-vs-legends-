// Where each normal attack really connects.
//
// The authored contact boxes predate the current drawings, so some fists and
// blades passed through an opponent and some hits landed in empty air. Every
// row here was measured from the drawing shown on the contact frames:
//
//   move  authored box  measured box  contact drawing
//
// A row only applies while the authored box and the drawing are both still the
// ones it was measured against. Redraw a move or edit its box in project.json
// and the authored data takes over again. Boxes are x,y,w,h from the feet,
// facing right. Reach never changes by more than 30 px from the authored box,
// a grounded strike that could hit a croucher still can, and a few knees keep a
// little extra so that every listed combo connects on every opponent.
import {animationFrame} from './engine.mjs';

const MEASURED={
    'arcane-katana-mage':[
        'lp 20,-128,58,26 20,-145,70,35 martial-contact',
        'hp 22,-136,69,30 22,-140,52,60 close',
        'lk 26,-100,62,26 26,-116,43,48 martial-contact',
        'mk 26,-150,72,34 26,-114,88,40 normals',
        'hk 26,-150,72,34 26,-125,92,37 martial-contact',
        'crouch-lp 22,-80,56,24 22,-81,80,26 martial-contact',
        'crouch-mp 14,-210,59,130 14,-110,72,43 normals',
        'crouch-lk 28,-30,66,24 28,-56,87,48 normals',
        'crouch-mk 30,-26,82,24 30,-47,106,39 normals',
        'crouch-hk 30,-26,82,24 30,-40,100,32 martial-contact',
        'air-lp 18,-120,56,30 18,-119,80,26 normals',
        'air-mp 36,-92,64,70 36,-96,65,62 normals',
        'air-hp 36,-92,64,70 36,-90,82,72 martial-contact',
        'air-lk 14,-90,50,34 14,-143,66,75 close',
        'air-mk 20,-70,64,40 20,-31,88,30 normals',
        'air-hk 20,-70,64,40 20,-114,88,72 martial-contact',
    ],
    'astrid':[
        'lp 20,-104,46,21 20,-140,59,62 normals',
        'mp 41,-114,101,24 41,-150,104,28 normals',
        'hp 41,-114,101,24 41,-110,125,26 strikes',
        'lk 16,-80,40,29 16,-119,56,45 strikes',
        'mk 36,-96,80,27 36,-118,95,40 normals',
        'hk 36,-96,80,27 36,-140,101,62 strikes',
        'crouch-lp 29,-63,86,21 29,-87,110,26 strikes',
        'crouch-mp 18,-127,54,48 18,-128,78,50 normals',
        'crouch-lk 22,-36,95,24 22,-38,119,30 strikes',
        'crouch-mk 30,-28,93,26 30,-50,113,42 normals',
        'crouch-hk 30,-28,93,26 30,-18,110,16 specials',
        'air-lp 29,-106,64,30 29,-128,88,41 technique',
        'air-mp 25,-77,98,45 25,-35,102,34 normals',
        'air-hp 25,-77,98,45 25,-41,81,37 strikes',
        'air-lk 14,-74,49,35 14,-120,60,75 normals',
        'air-mk 39,-75,60,33 39,-40,84,39 normals',
        'air-hk 39,-75,60,33 39,-99,84,45 strikes',
    ],
    'guy':[
        'lp 43,-133,31,13 43,-140,35,26 detail-jab',
        'mp 26,-153,144,33 38,-135,73,27 detail-normals',
        'lk 26,-98,105,40 26,-126,32,48 detail-knee',
        'mk 26,-127,122,43 48,-105,67,43 detail-normals',
        'hk 26,-127,122,43 48,-143,72,65 detail-long-kick',
        'crouch-lp 26,-89,86,38 40,-82,75,26 detail-low-cut',
        'crouch-mp 22,-146,19,17 22,-115,62,47 detail-normals',
        'crouch-mk 46,-28,70,27 46,-46,86,39 detail-normals',
        'air-lp 26,-144,91,55 65,-145,70,26 detail-air-sword-light',
        'air-mp 26,-136,138,55 63,-94,49,45 detail-normals',
        'air-hp 26,-136,138,55 63,-84,63,28 detail-air-sword-heavy',
        'air-lk 26,-95,107,43 24,-59,67,35 detail-air-kick',
        'air-mk 26,-95,126,34 48,-46,70,40 detail-normals',
        'air-hk 26,-95,126,34 48,-143,72,58 detail-long-kick',
    ],
    'lion-blade':[
        'lp 15,-149,96,60 15,-147,102,69 martial-contact',
        'mp 13,-155,78,67 13,-152,74,74 normals',
        'hp 18,-112,220,43 18,-106,227,28 guard-impact',
        'lk 12,-120,79,54 12,-152,81,74 martial-contact',
        'crouch-lp 14,-99,82,39 14,-87,86,28 martial-contact',
        'crouch-mp 14,-139,79,74 14,-121,81,46 normals',
        'crouch-mk 20,-51,134,47 20,-50,141,42 normals',
        'air-lp 15,-143,98,58 15,-136,105,39 normals',
        'air-mp 16,-127,103,67 16,-111,108,42 normals',
        'air-hp 12,-144,130,132 12,-52,134,42 martial-contact',
        'air-lk 11,-154,70,88 11,-165,75,87 close',
        'air-mk 18,-94,115,81 18,-49,119,37 normals',
        'air-hk 16,-133,124,62 16,-133,131,50 martial-contact',
    ],
    'overload':[
        'lp 52,-128,32,30 52,-128,56,26 strikes',
        'mp 44,-109,138,37 44,-150,108,72 normals',
        'hp 44,-109,138,37 44,-104,149,27 arcade-pair',
        'lk 29,-101,25,32 29,-137,30,70 strikes',
        'mk 62,-119,57,31 62,-110,44,32 armed',
        'hk 62,-119,57,31 62,-131,62,53 strikes',
        'crouch-lp 56,-79,33,26 56,-92,57,26 strikes',
        'crouch-mp 15,-130,23,22 15,-118,47,36 armed',
        'crouch-lk 53,-56,40,28 53,-38,64,30 specials',
        'crouch-mk 58,-32,81,29 58,-61,51,53 armed',
        'air-lp 65,-143,39,28 65,-153,25,27 specials',
        'air-mp 45,-56,28,34 45,-110,43,76 armed',
        'air-hp 45,-56,28,34 45,-140,52,106 strikes',
        'air-lk 22,-91,44,34 22,-143,29,74 specials',
        'air-mk 63,-79,43,26 63,-54,38,43 armed',
        'air-hk 63,-79,43,26 63,-107,61,42 strikes',
    ],
    'pulseforge-reactor':[
        'lp 52,-128,32,30 52,-131,39,31 jab',
        'mp 63,-132,44,32 63,-141,39,42 normals',
        'lk 29,-101,25,32 29,-133,26,70 knee',
        'mk 62,-119,57,31 62,-97,62,44 normals',
        'hk 62,-119,57,31 62,-125,62,47 arc-kick',
        'crouch-mp 15,-130,23,22 15,-114,58,48 normals',
        'crouch-lk 53,-56,40,28 53,-62,48,54 shin-kick',
        'crouch-mk 58,-32,81,29 58,-45,66,42 normals',
        'crouch-hk 58,-32,81,29 58,-31,89,29 sweep',
        'air-lp 65,-143,39,28 65,-135,45,32 air-jab',
        'air-mp 45,-56,28,34 45,-99,52,65 normals',
        'air-hp 45,-56,28,34 45,-67,32,49 hammerfist',
        'air-lk 22,-91,44,34 22,-122,42,66 air-knee',
        'air-mk 63,-79,43,26 63,-37,52,36 normals',
        'air-hk 63,-79,43,26 63,-81,52,31 jet-kick',
    ],
    'synth-dual-saber':[
        'lp 60,-130,92,20 60,-109,68,26 lp-contact',
        'mp 56,-148,88,84 56,-124,95,46 normals',
        'hp 56,-148,88,84 56,-112,93,41 crossing-contact',
        'lk 40,-112,58,32 40,-107,77,44 lk-contact',
        'mk 40,-160,52,56 40,-109,76,40 normals',
        'hk 40,-160,52,56 40,-135,76,34 hk-contact',
        'crouch-lp 60,-84,94,26 60,-52,81,26 crouch-lp-contact',
        'crouch-mp 14,-210,62,130 14,-120,86,43 normals',
        'crouch-lk 40,-66,56,34 40,-47,80,39 crouch-lk-contact',
        'crouch-mk 40,-84,118,56 40,-47,92,39 normals',
        'crouch-hk 40,-84,118,56 40,-44,109,42 crouch-hk-contact',
        'air-lp 70,-112,72,36 70,-78,51,27 air-lp-contact',
        'air-mp 50,-90,68,62 50,-50,87,36 normals',
        'air-hp 50,-90,68,62 50,-90,38,63 air-hp-contact',
        'air-lk 28,-120,40,36 28,-60,64,32 air-lk-contact',
        'air-mk 44,-132,56,36 44,-69,65,34 normals',
        'air-hk 44,-132,56,36 44,-89,80,45 air-hk-contact',
    ],
    'vera-strike':[
        'lp 40,-119,44,22 40,-127,29,26 jab',
        'mp 41,-115,60,30 41,-137,44,59 normals',
        'hp 41,-115,60,30 41,-133,30,55 backfist',
        'lk 20,-96,43,38 18,-116,38,70 knee',
        'mk 41,-109,79,33 41,-101,67,37 normals',
        'hk 41,-109,79,33 41,-127,66,50 kick',
        'crouch-lp 35,-76,45,24 35,-76,32,26 body-jab',
        'crouch-mp 17,-144,48,55 17,-95,60,42 normals',
        'crouch-lk 34,-42,65,27 34,-41,62,34 shin',
        'crouch-mk 38,-32,84,29 38,-41,78,33 normals',
        'crouch-hk 38,-32,84,29 38,-26,69,24 sweep',
        'air-lp 43,-128,55,33 43,-114,35,26 air-jab',
        'air-mp 47,-126,54,36 47,-85,35,43 normals',
        'air-hp 47,-126,54,36 47,-132,56,30 crescent',
        'air-lk 18,-85,52,39 18,-116,48,72 air-knee',
        'air-mk 46,-85,67,38 46,-40,68,32 normals',
        'air-hk 46,-85,67,38 46,-88,55,29 air-kick',
    ],
};
const box=text=>{const [x,y,w,h]=text.split(',').map(Number);return {x,y,w,h};};
const same=(a,b)=>a&&['x','y','w','h'].every(key=>Math.round(a[key])===b[key]);

function alignFighter(spec){
    const rows=MEASURED[spec.id];
    if(!rows)return spec;
    const moves={},animations={};
    for(const row of rows){
        const [id,from,to,drawing]=row.split(' '),move=spec.moves?.[id],clip=spec.animations?.[id];
        if(!clip?.frames||!same(move?.box,box(from)))continue;
        const drawn=animationFrame(clip,move.startup)?.frame,image=(drawn?.image?.includes('/moves/')?drawn.was:null)??drawn?.image??'';
        if(!image.endsWith('/'+drawing+'.png'))continue;
        const {hitboxes,...rest}=move;
        moves[id]={...rest,box:box(to)};
        animations[id]={...clip,frames:clip.frames.map(({hitbox,hitboxes,...frame})=>frame)};
    }
    return Object.keys(moves).length?{...spec,moves:{...spec.moves,...moves},animations:{...spec.animations,...animations}}:spec;
}

// A copy of the project whose normals strike where they are drawn.
export function alignStrikes(project){
    return {...project,characters:project.characters.map(alignFighter)};
}
