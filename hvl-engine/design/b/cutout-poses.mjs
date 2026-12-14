// Poses for B's cut-out frames (cutout-rig.mjs). Angles are screen angles in
// degrees (0 = right/forward, 90 = down, -90 = up, 180 = back) per segment:
//   rU/rF   rear upper arm, forearm with hand   (rest  94 / -39)
//   lU/lF   lead upper arm, forearm with palm   (rest  40 / -50)
//   leg     front leg with its robe panel        (rest  84)
//   sword   katana drawn in the lead hand, blade pointing this way
// A segment left out keeps its rest angle relative to its parent.
// Whole body: x/y offset and rot (lean) about the ground point, sx/sy squash.
const C={squat:.17,squatWide:1.24,lean:4}; // crouch: wide horse stance, body keeps its size
// In the air both knees tuck together (the rear leg is part of the base drawing
// and cannot swing, so the front leg stays beside it instead of splitting off).
const AIR={squat:.14,squatWide:1.02};
const TUCK=82;
const guardHigh={rU:60,rF:-80,lU:70,lF:-95};

export const CUTOUT_POSES={
    // Idle: calm kung-fu stance, open lead palm, rear hand at the chest.
    'ready':{},
    'ready-b':{sy:.992,rU:93,lU:41,lF:-48},
    'ready-c':{sy:.984,rot:.4,rU:92,rF:-37,lU:42,lF:-46},
    'ready-d':{sy:.992,rU:93.5,lU:40.5,lF:-49},
    'walk-a':{leg:74,rot:1.5,lU:42,lF:-45},
    'walk-b':{leg:84,y:-6,rot:2},
    'walk-c':{leg:96,rot:1,lU:38,lF:-54},
    'walk-d':{leg:86,y:-6,rot:2},
    'dash':{rot:8,x:20,leg:62,rU:150,rF:170,lU:30,lF:-5},
    'backdash':{rot:-7,y:-24,leg:100,rU:70,rF:-80,lU:60,lF:-80},
    'crouch':{...C,leg:83,rU:100,rF:-30,lU:38,lF:-40},
    'land':{squat:.12,squatWide:1.04,leg:80,lU:45,lF:-35},
    'jump-rise':{...AIR,squat:.08,rot:-4,leg:TUCK,rU:80,rF:-60,lU:20,lF:-70},
    'jump':{...AIR,squat:.2,rot:4,leg:TUCK,rU:115,rF:-20,lU:65,lF:0},
    'jump-fall':{...AIR,squat:.06,rot:2,leg:TUCK,rU:100,rF:-50,lU:45,lF:-60},
    'guard':{rot:-3,...guardHigh},
    'guard-low':{...C,leg:70,rU:70,rF:-70,lU:75,lF:-80},
    'guard-air':{...AIR,leg:TUCK,...guardHigh},
    'hit':{rot:-11,x:-30,leg:96,rU:140,rF:100,lU:120,lF:150},
    'low-hit':{rot:7,sy:.9,leg:80,rU:80,rF:30,lU:90,lF:60},
    'air-hit':{rot:-28,y:-40,leg:40,rU:160,rF:-170,lU:-150,lF:-160},
    'fall':{rot:-70,x:600,y:-280,leg:30,rU:-110,rF:-60,lU:-20,lF:-40},
    'down':{rot:-90,sx:.55,x:200,y:-230,leg:110,rU:-60,rF:0,lU:40,lF:60},
    'rise':{squat:.16,squatWide:1.04,leg:72,rU:110,rF:-20,lU:60,lF:-20},
    'roll':{rot:-140,sx:.62,sy:.62,x:280,y:-640,leg:20,rU:-90,rF:-30,lU:60,lF:30},
    // Palm strike (LP) and low palm.
    'palm-load':{rot:-3,x:-10,lU:100,lF:-80},
    'palm':{rot:5,x:25,leg:76,lU:-4,lF:-18},
    'crouch-palm':{...C,rot:3,leg:70,lU:10,lF:-8},
    // Iai draw cut (HP): hand to the hilt, blade out across, follow-through up.
    'draw-load':{rot:-4,x:-12,leg:80,lU:115,lF:95,sword:165},
    'draw-slash':{rot:8,x:30,leg:70,lU:2,lF:-4,sword:-4},
    'slash-follow':{rot:4,x:18,leg:76,lU:-35,lF:-65,sword:-80},
    // Kicks with the front leg and its robe panel.
    'snap-chamber':{rot:-6,leg:32,lU:32,lF:-62},
    'snap-kick':{rot:-12,x:10,leg:-6,lU:28,lF:-66},
    'round-load':{rot:-12,sy:.97,leg:22,rU:120,lU:100,lF:-60},
    'round-kick':{rot:-20,x:10,leg:-30,rU:150,lU:120,lF:150},
    'crouch-kick':{...C,legFree:true,rot:-3,leg:32,lU:38,lF:-40},
    'sweep-load':{squat:.28,squatWide:1.1,leg:62,rU:120,lU:100,lF:150},
    'sweep':{sy:.66,sx:1.1,rot:8,leg:4,rU:150,lU:120,lF:170},
    // Rising cut (Down+HP launcher).
    'rise-load':{...C,leg:70,lU:110,lF:70,sword:150},
    'rise-slash':{rot:-6,y:-20,sy:1.03,leg:76,lU:-60,lF:-82,sword:-86},
    // Air attacks.
    'air-palm':{...AIR,rot:5,leg:TUCK,lU:10,lF:0},
    'air-knee':{...AIR,legFree:true,rot:-5,leg:15,lU:45,lF:-40},
    'air-slash-load':{...AIR,rot:-6,leg:TUCK,lU:-60,lF:-100,sword:-125},
    'air-slash':{...AIR,rot:10,leg:TUCK,lU:40,lF:60,sword:70},
    'air-kick':{...AIR,legFree:true,rot:-6,leg:-15,rU:120,lU:100,lF:150},
    // Throws.
    'grab-load':{rot:-4,x:-10,lU:80,lF:-20},
    'grab':{rot:6,x:20,lU:5,lF:0},
    'toss':{rot:-8,x:-10,lU:-40,lF:-80,rU:60,rF:-120},
    'air-grab':{...AIR,rot:5,leg:TUCK,lU:5,lF:0},
    // Violet Flurry: alternating palm strikes that release clustered ki motes.
    'flurry-a':{rot:6,x:15,leg:74,lU:0,lF:-8,rU:110,rF:-40},
    'flurry-b':{rot:4,x:20,leg:76,lU:80,lF:-70,rU:20,rF:-5},
    // Arcane Lance: both palms drawn back, then thrust out for the long beam.
    'beam-load':{rot:-6,x:-15,sy:.95,leg:82,lU:105,lF:180,rU:110,rF:175},
    'beam-fire':{rot:8,x:20,leg:70,lU:2,lF:-2,rU:12,rF:2},
    // Crescent Iai: crouched draw, dashing cut, blade held out after.
    'iai-load':{sy:.9,rot:-4,x:-20,leg:70,lU:120,lF:100,sword:160,rU:100,rF:-30},
    'iai-dash':{sy:.9,rot:14,x:30,leg:42,lU:-8,lF:-14,sword:0,rU:150,rF:170},
    'iai-end':{sy:.92,rot:-2,leg:80,lU:30,lF:30,sword:25},
    // Alter Awakening: fists to the chest, then arms flung wide as he transforms.
    'awaken-load':{sy:.9,rot:2,leg:80,rU:120,rF:-100,lU:120,lF:-160},
    'awaken':{rot:-4,y:-6,sy:1.03,leg:80,rU:-140,rF:-130,lU:-40,lF:-50},
};

// In-betweens for the idle and walk loops, so they move in twice as many
// steps (ready-ab sits halfway between ready and ready-b, and so on).
import {addCycleInbetweens} from '../cutout-inbetween.mjs';
// Exact rest angles as cutout-rig.mjs measures them from the joints.
const RIG={rest:{rU:94.338,rF:-38.865,lU:39.611,lF:-51.751,leg:84.443},parents:{rF:'rU',lF:'lU'}};
addCycleInbetweens(CUTOUT_POSES,['ready','ready-b','ready-c','ready-d'],RIG);
addCycleInbetweens(CUTOUT_POSES,['walk-a','walk-b','walk-c','walk-d'],RIG);

// Attack in-betweens: wind-up from the stance and the return to it.
import {addInbetweens} from '../cutout-inbetween.mjs';
export const ATTACK_INBETWEENS=addInbetweens(CUTOUT_POSES,[
    ['ready','palm-load'],['palm-load','ready'],['ready','draw-load'],['slash-follow','ready'],
    ['ready','snap-chamber'],['snap-chamber','ready'],['ready','round-load'],['round-load','ready'],
    ['crouch','rise-load'],['crouch','sweep-load'],['sweep-load','crouch'],['palm','ready'],
    ['flurry-a','ready-b'],['ready','beam-load'],['beam-fire','ready'],['ready','iai-load'],['iai-end','ready'],
    ['ready','awaken-load'],['awaken','ready'],
],RIG);
