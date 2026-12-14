// Poses for the cut-out Ronin-7 frames (cutout-rig.mjs). Angles are screen
// angles in degrees (0 = right/forward, 90 = down, -90 = up) for each segment:
//   rU/rF/rS  rear upper arm, forearm, saber   (rest -159 / -52 / -8)
//   lU/lF/lS  lead upper arm, forearm, saber   (rest   52 /  61 / 121)
//   leg       lead leg from the hip             (rest   61)
// A segment left out keeps its rest angle relative to its parent.
// Whole body: x/y offset and rot (lean) about the ground point, sx/sy squash.
// lit:false switches both blades off; rearSaber:false hides the thrown saber.
const C={sy:.8,sx:1.05};                 // crouch squash
const AIR={sy:.95};
const guardHigh={rU:-30,rF:-20,rS:-60,lU:10,lF:-100,lS:-120};

export const CUTOUT_POSES={
    'ready':{},
    'ready-b':{sy:.992,rU:-157.5,rS:-7,lU:52.6,lS:119},
    'ready-c':{sy:.984,rot:.4,rU:-156,rF:-50.5,rS:-5.5,lU:53.4,lS:117},
    'ready-d':{sy:.992,rU:-158,rS:-8,lU:52.8,lS:120},
    'walk-a':{leg:50,rot:1.5,rU:-162,lU:48,lS:116},
    'walk-b':{leg:57,rot:2.5,y:-10,rU:-160,lU:51},
    'walk-c':{leg:67,rot:1,rU:-156,lU:56,lS:125},
    'walk-d':{leg:60,rot:2.5,y:-10,rU:-158,lU:53},
    'dash':{rot:8,x:20,leg:42,rU:-172,rF:-110,rS:-150,lU:95,lF:130,lS:165},
    'backdash':{rot:-7,y:-24,leg:74,rU:-120,rF:-75,rS:-40,lU:25,lF:-35,lS:-75},
    'crouch':{...C,leg:56,rU:-150,rF:-20,rS:25,lU:62,lF:45,lS:150},
    'land':{sy:.86,sx:1.04,leg:57,rU:-162,rF:-60,rS:-12,lU:58,lF:70,lS:128},
    'jump-rise':{...AIR,sx:.84,rot:-6,leg:12,rU:-125,rF:-75,rS:-45,lU:62,lF:100,lS:150},
    'jump':{...AIR,sx:.8,sy:.9,rot:6,leg:0,rU:-150,rF:-105,rS:-75,lU:30,lF:45,lS:95},
    'jump-fall':{sx:.84,rot:2,leg:68,rU:-165,rF:-78,rS:-28,lU:45,lF:80,lS:115},
    'guard':{rot:-2,...guardHigh},
    'guard-low':{...C,leg:56,rU:0,rF:40,rS:60,lU:60,lF:20,lS:120},
    'guard-air':{...AIR,leg:30,...guardHigh},
    'hit':{rot:-11,x:-30,leg:70,rU:165,rF:-165,rS:-125,lU:15,lF:-5,lS:35},
    'low-hit':{rot:7,sy:.9,leg:66,rU:-172,rF:-120,rS:-95,lU:88,lF:125,lS:150},
    'air-hit':{rot:-28,y:-40,leg:20,rU:-150,rF:-120,rS:-100,lU:-10,lF:-30,lS:20},
    // Knocked off his feet: blades switch off until he rises.
    'fall':{rot:-70,x:600,y:-280,lit:false,leg:30,rU:-110,rF:-60,lU:-20,lF:-40},
    'down':{rot:-90,sx:.55,x:200,y:-230,lit:false,leg:110,rU:-60,rF:0,lU:40,lF:60},
    'rise':{sy:.84,sx:1.04,leg:58,rU:-150,rF:-60,rS:-20,lU:60,lF:60,lS:130},
    'roll':{rot:-140,sx:.62,sy:.62,x:280,y:-640,leg:20,rU:-90,rF:-30,lU:60,lF:30},
    'jab-load':{rot:-3,x:-10,lU:120,lF:20,lS:-5,rU:-165,rF:-60},
    'jab':{rot:5,x:20,leg:52,lU:-5,lF:0,lS:-3,rU:-170,rF:-70},
    'cross-load':{rot:-5,x:-10,rU:-120,rF:-110,rS:-150,lU:40,lF:20},
    'cross':{rot:7,x:25,leg:52,rU:15,rF:30,rS:38,lU:75,lF:120,lS:150},
    'knee-chamber':{lit:false,rot:-6,leg:25,rU:-150,lU:40,lF:30,lS:100},
    'snap-kick':{lit:false,rot:-10,x:10,leg:-2,rU:-145,lU:35,lF:20,lS:95},
    'round-load':{lit:false,rot:-12,sy:.97,leg:15,rU:-175,rF:-100,rS:-80,lU:20,lF:-20,lS:60},
    'round-kick':{lit:false,rot:-18,x:10,leg:-25,rU:175,rF:-150,rS:-140,lU:10,lF:-10,lS:40},
    'crouch-poke':{...C,rot:3,leg:50,lU:30,lF:15,lS:10,rU:-150,rF:-20,rS:25},
    'crouch-kick':{lit:false,...C,rot:-3,leg:15,rU:-150,rF:-20,rS:25,lU:62,lF:45,lS:150},
    'crouch-kick-load':{...C,lit:false,leg:56,rU:-150,rF:-20,rS:25,lU:62,lF:45,lS:150},
    'rise-load':{sy:.78,sx:1.06,leg:55,rU:150,rF:110,rS:140,lU:70,lF:50,lS:140},
    'rising-fang':{rot:-6,y:-20,sy:1.03,leg:65,rU:-60,rF:-80,rS:-85,lU:-40,lF:-70,lS:-95},
    'sweep-load':{sy:.72,sx:1.08,leg:40,rU:-150,rF:-40,rS:10,lU:90,lF:140,lS:170},
    'sweep':{sy:.66,sx:1.1,rot:8,leg:30,rU:-160,rF:-90,rS:-60,lU:40,lF:20,lS:10},
    'air-poke':{...AIR,rot:5,leg:25,lU:20,lF:30,lS:35,rU:-140,rF:-95,rS:-55},
    'air-cross-load':{...AIR,rot:-5,leg:25,rU:-120,rF:-130,rS:-170,lU:30,lF:40,lS:90},
    'air-cross':{...AIR,rot:8,leg:35,rU:20,rF:40,rS:50,lU:70,lF:110,lS:140},
    'air-knee':{lit:false,...AIR,rot:-5,leg:10,rU:-140,rF:-95,lU:30,lF:20,lS:80},
    'air-kick':{lit:false,rot:-6,leg:32,rU:-150,rF:-100,rS:-60,lU:-10,lF:-40,lS:60},
    'air-kick-load':{...AIR,lit:false,sx:.8,sy:.9,rot:6,leg:0,rU:-150,rF:-105,rS:-75,lU:30,lF:45,lS:95},
    'air-kick-fall':{lit:false,sx:.84,rot:2,leg:68,rU:-165,rF:-78,rS:-28,lU:45,lF:80,lS:115},
    'grab-load':{rot:-4,x:-10,lU:70,lF:30,lS:140},
    'grab':{rot:6,x:20,lU:5,lF:0,lS:120,rU:-165,rF:-70},
    'toss':{rot:-8,x:-10,lU:-30,lF:-60,lS:160,rU:-150,rF:-40,rS:10},
    'air-grab':{...AIR,rot:5,leg:30,lU:5,lF:0,lS:120},
    'wave-load':{rot:-6,x:-10,rU:-150,rF:-110,rS:-150,lU:65,lF:100,lS:150},
    'wave-fire':{rot:8,x:20,leg:52,rU:-10,rF:0,rS:5,lU:60,lF:110,lS:150},
    'wave-settle':{rot:3,rU:30,rF:60,rS:80,lU:55,lF:70,lS:125},
    'saber-throw-load':{rot:-8,x:-10,rU:-150,rF:-110,rS:-150,lU:55,lF:80,lS:130},
    'saber-throw-release':{rot:10,x:20,leg:50,rU:-10,rF:-15,rearSaber:false,lU:60,lF:100,lS:140},
    'saber-throw-recover':{rot:3,rU:20,rF:30,rearSaber:false,lU:55,lF:70},
    'thrust-load':{rot:-6,x:-20,sy:.92,rU:-175,rF:170,rS:0,lU:110,lF:20,lS:0},
    'thrust':{rot:10,x:30,leg:45,rU:-10,rF:-5,rS:-5,lU:5,lF:2,lS:0},
    'force-dash-load':{sy:.86,sx:1.04,rot:-4,x:-20,leg:50,rU:-175,rF:-120,rS:-160,lU:120,lF:160,lS:175},
    'force-dash':{sy:.9,rot:16,x:30,leg:30,rU:-170,rF:-165,rS:175,lU:20,lF:10,lS:15},
    'force-dash-end':{sy:.9,sx:1.05,rot:-4,leg:56,rU:-150,rF:-140,rS:-165,lU:60,lF:20,lS:2},
    'rush-load':{rot:-5,sy:.9,rU:-175,rF:-120,rS:-160,lU:100,lF:140,lS:170},
    'rush':{rot:12,x:30,leg:40,rU:5,rF:10,rS:15,lU:-10,lF:-5,lS:0},
    'drop-load':{...AIR,rot:-10,leg:30,rU:-110,rF:-90,rS:-90,lU:-40,lF:-80,lS:-90},
    'drop-strike':{rot:15,leg:50,rU:40,rF:70,rS:75,lU:60,lF:90,lS:70},
    // Storm Fang: rear saber cuts across, lead saber rises, both blades cross forward.
    'storm-a':{rot:7,x:22,leg:50,rU:-25,rF:-5,rS:8,lU:85,lF:135,lS:165},
    'storm-b':{rot:-5,x:14,leg:54,rU:-170,rF:-135,rS:-165,lU:-25,lF:-40,lS:-55},
    'storm-c':{rot:11,x:32,leg:44,rU:5,rF:20,rS:28,lU:15,lF:10,lS:-12},
};

// In-betweens for the idle and walk loops, so they move in twice as many
// steps (ready-ab sits halfway between ready and ready-b, and so on).
import {addCycleInbetweens} from '../cutout-inbetween.mjs';
// Exact rest angles as cutout-rig.mjs measures them from the joints.
const RIG={rest:{rU:-159.296,rF:-52.009,rS:-8.412,lU:52.125,lF:61.113,lS:120.854,leg:60.593},parents:{rF:'rU',rS:'rF',lF:'lU',lS:'lF'}};
addCycleInbetweens(CUTOUT_POSES,['ready','ready-b','ready-c','ready-d'],RIG);
addCycleInbetweens(CUTOUT_POSES,['walk-a','walk-b','walk-c','walk-d'],RIG);

// Attack in-betweens: wind-up from the stance and the return to it.
import {addInbetweens} from '../cutout-inbetween.mjs';
export const ATTACK_INBETWEENS=addInbetweens(CUTOUT_POSES,[
    ['ready','jab-load'],['jab-load','ready'],['ready','cross-load'],['cross','ready-b'],
    ['ready','knee-chamber'],['knee-chamber','ready'],['ready','round-load'],['round-load','ready'],
    ['crouch','sweep-load'],['sweep','crouch'],['ready','wave-load'],['wave-settle','ready'],
    ['ready','rush-load'],['rush','ready-b'],['storm-c','ready-b'],['ready','thrust-load'],
    ['ready','saber-throw-load'],['saber-throw-recover','ready'],['ready','force-dash-load'],['force-dash-end','ready'],
],RIG);
