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
    'ready-b':{sy:.99,rU:-157,lU:53,lS:118},
    'walk-a':{leg:50,rot:1.5,rU:-162,lU:48,lS:116},
    'walk-b':{leg:57,rot:2.5,y:-10,rU:-160,lU:51},
    'walk-c':{leg:67,rot:1,rU:-156,lU:56,lS:125},
    'walk-d':{leg:60,rot:2.5,y:-10,rU:-158,lU:53},
    'dash':{rot:8,x:20,leg:42,rU:-172,rF:-110,rS:-150,lU:95,lF:130,lS:165},
    'backdash':{rot:-7,y:-24,leg:74,rU:-120,rF:-75,rS:-40,lU:25,lF:-35,lS:-75},
    'crouch':{...C,leg:56,rU:-150,rF:-20,rS:25,lU:62,lF:45,lS:150},
    'land':{sy:.86,sx:1.04,leg:57,rU:-162,rF:-60,rS:-12,lU:58,lF:70,lS:128},
    'jump':{...AIR,rot:-3,leg:22,rU:-140,rF:-95,rS:-55,lU:28,lF:30,lS:70},
    'jump-fall':{rot:3,leg:72,rU:-168,rF:-88,rS:-28,lU:44,lF:72,lS:112},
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
    'knee-chamber':{rot:-6,leg:25,rU:-150,lU:40,lF:30,lS:100},
    'snap-kick':{rot:-10,x:10,leg:-2,rU:-145,lU:35,lF:20,lS:95},
    'round-load':{rot:-12,sy:.97,leg:15,rU:-175,rF:-100,rS:-80,lU:20,lF:-20,lS:60},
    'round-kick':{rot:-18,x:10,leg:-25,rU:175,rF:-150,rS:-140,lU:10,lF:-10,lS:40},
    'crouch-poke':{...C,rot:3,leg:50,lU:30,lF:15,lS:10,rU:-150,rF:-20,rS:25},
    'crouch-kick':{...C,rot:-3,leg:15,rU:-150,rF:-20,rS:25,lU:62,lF:45,lS:150},
    'rise-load':{sy:.78,sx:1.06,leg:55,rU:150,rF:110,rS:140,lU:70,lF:50,lS:140},
    'rising-fang':{rot:-6,y:-20,sy:1.03,leg:65,rU:-60,rF:-80,rS:-85,lU:-40,lF:-70,lS:-95},
    'sweep-load':{sy:.72,sx:1.08,leg:40,rU:-150,rF:-40,rS:10,lU:90,lF:140,lS:170},
    'sweep':{sy:.66,sx:1.1,rot:8,leg:30,rU:-160,rF:-90,rS:-60,lU:40,lF:20,lS:10},
    'air-poke':{...AIR,rot:5,leg:25,lU:20,lF:30,lS:35,rU:-140,rF:-95,rS:-55},
    'air-cross-load':{...AIR,rot:-5,leg:25,rU:-120,rF:-130,rS:-170,lU:30,lF:40,lS:90},
    'air-cross':{...AIR,rot:8,leg:35,rU:20,rF:40,rS:50,lU:70,lF:110,lS:140},
    'air-knee':{...AIR,rot:-5,leg:10,rU:-140,rF:-95,lU:30,lF:20,lS:80},
    'air-kick':{rot:-6,leg:32,rU:-150,rF:-100,rS:-60,lU:-10,lF:-40,lS:60},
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
    'rush-load':{rot:-5,sy:.9,rU:-175,rF:-120,rS:-160,lU:100,lF:140,lS:170},
    'rush':{rot:12,x:30,leg:40,rU:5,rF:10,rS:15,lU:-10,lF:-5,lS:0},
    'drop-load':{...AIR,rot:-10,leg:30,rU:-110,rF:-90,rS:-90,lU:-40,lF:-80,lS:-90},
    'drop-strike':{rot:15,leg:50,rU:40,rF:70,rS:75,lU:60,lF:90,lS:70},
};
