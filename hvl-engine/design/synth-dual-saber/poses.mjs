// Pose library for the synthetic dual-saber fighter. Angles are absolute
// degrees: 0 points down, 90 forward, 180 up, -90 back. fl/bl are the front and
// back legs (t thigh, s shin); fa/ba are the arms (u upper, f forearm, s saber).
// y:null grounds the lowest foot; airborne poses give the hip height.

const AIR=-92;
const crouch={lean:20,fl:{t:75,s:-12},bl:{t:15,s:-80},fa:{u:50,f:85,s:110},ba:{u:30,f:70,s:80}};
const jumpLegs={y:AIR,fl:{t:70,s:-20},bl:{t:30,s:-60}};

export const POSES={
    'ready':{},
    'ready-b':{lean:7,flare:.22,fl:{t:24,s:3},bl:{t:-22,s:-12},fa:{s:113},ba:{s:83}},
    'walk-a':{lean:9,flare:.3,fl:{t:30,s:12},bl:{t:-24,s:-16}},
    'walk-b':{lean:9,flare:.3,fl:{t:12,s:-16},bl:{t:-6,s:2},fa:{s:114},ba:{s:82}},
    'walk-c':{lean:9,flare:.3,fl:{t:-10,s:-6},bl:{t:24,s:10}},
    'walk-d':{lean:9,flare:.3,fl:{t:4,s:-2},bl:{t:-4,s:-28},fa:{s:114},ba:{s:82}},
    'dash':{lean:30,flare:1,fl:{t:50,s:8},bl:{t:-42,s:-70},fa:{u:-30,f:-55,s:-100},ba:{u:-40,f:-60,s:-112}},
    'backdash':{y:-96,lean:-14,flare:.6,fl:{t:40,s:-10},bl:{t:-5,s:-30},fa:{u:60,f:120,s:150},ba:{u:40,f:110,s:130}},
    'crouch':crouch,
    'land':{lean:14,fl:{t:55,s:-8},bl:{t:-5,s:-55}},
    'jump':{...jumpLegs,lean:8,flare:.5,fa:{u:60,f:100,s:135},ba:{u:10,f:50,s:70}},
    'jump-fall':{y:AIR,lean:4,flare:.7,fl:{t:34,s:2},bl:{t:-12,s:-24},fa:{u:70,f:110,s:140},ba:{u:20,f:60,s:80}},
    'guard':{lean:-4,fa:{u:60,f:150,s:-160},ba:{u:50,f:140,s:160}},
    'guard-low':{...crouch,lean:14,fa:{u:70,f:110,s:-20},ba:{u:60,f:95,s:50}},
    'guard-air':{...jumpLegs,lean:-2,flare:.5,fa:{u:60,f:150,s:-160},ba:{u:50,f:140,s:160}},
    'hit':{lean:-20,tilt:-15,flare:.5,fl:{t:14,s:2},bl:{t:-26,s:-22},fa:{u:-20,f:20,s:60},ba:{u:-55,f:-80,s:-30}},
    'low-hit':{lean:34,tilt:20,fl:{t:50,s:-5},bl:{t:-10,s:-50},fa:{u:10,f:40,s:70},ba:{u:-20,f:10,s:40}},
    'air-hit':{y:-96,lean:-50,tilt:-20,flare:.9,fl:{t:60,s:40},bl:{t:30,s:10},fa:{u:-120,f:-150,s:-150},ba:{u:-100,f:-130,s:-120}},
    'fall':{y:-50,lean:-85,tilt:-10,flare:.8,fl:{t:100,s:95},bl:{t:85,s:70},fa:{u:-140,f:-170,s:-160},ba:{u:-120,f:-150,s:-140}},
    'down':{y:-24,x:20,lean:-90,tilt:-5,flare:.9,fl:{t:92,s:90},bl:{t:96,s:96},fa:{u:-10,f:30,s:70},ba:{u:-30,f:0,s:-60}},
    'rise':{lean:18,fl:{t:85,s:0},bl:{t:5,s:-90},fa:{u:40,f:90,s:120},ba:{u:10,f:40,s:60}},
    'roll':{y:-62,lean:80,tilt:30,flare:.3,fl:{t:120,s:-10},bl:{t:100,s:-30},fa:{u:120,f:200,s:140},ba:{u:100,f:180,s:120}},
    // standing attacks
    'jab-load':{lean:4,fa:{u:10,f:60,s:100}},
    'jab':{lean:16,fl:{t:30,s:8},fa:{u:72,f:86,s:88}},
    'cross-load':{lean:-6,flare:.4,fa:{u:160,f:200,s:-130},ba:{u:-160,f:-140,s:-120}},
    'cross':{lean:22,flare:.6,fl:{t:38,s:10},bl:{t:-30,s:-20},fa:{u:75,f:80,s:52},ba:{u:55,f:100,s:104}},
    'knee-chamber':{lean:-4,fl:{t:90,s:-10},bl:{t:-6,s:-4}},
    'snap-kick':{lean:-10,fl:{t:82,s:88},bl:{t:-10,s:-6},fa:{u:20,f:70,s:110},ba:{u:-10,f:40,s:90}},
    'round-load':{lean:-12,flare:.6,fl:{t:100,s:10},bl:{t:-4,s:-4},fa:{u:-20,f:20,s:-140}},
    'round-kick':{lean:-26,flare:.9,fl:{t:112,s:118},bl:{t:-12,s:-8},fa:{u:-40,f:-10,s:-130},ba:{u:20,f:80,s:150}},
    // crouching attacks
    'crouch-poke':{...crouch,lean:26,fa:{u:55,f:72,s:74}},
    'crouch-kick':{...crouch,lean:10,fl:{t:62,s:82}},
    'rise-load':{...crouch,lean:30,fa:{u:-10,f:-30,s:-50},ba:{u:-25,f:-45,s:-70}},
    'rising-fang':{lean:-8,flare:.7,fl:{t:20,s:6},bl:{t:-14,s:-6},fa:{u:165,f:172,s:176},ba:{u:120,f:140,s:142}},
    'sweep':{lean:30,flare:.7,fl:{t:58,s:86},bl:{t:20,s:-80},fa:{u:60,f:80,s:78},ba:{u:-30,f:-50,s:-80}},
    // air attacks
    'air-poke':{...jumpLegs,lean:14,fa:{u:65,f:70,s:62}},
    'air-cross-load':{...jumpLegs,lean:-4,fa:{u:170,f:190,s:-160},ba:{u:-170,f:-160,s:-150}},
    'air-cross':{y:AIR,lean:26,flare:.6,fl:{t:60,s:-10},bl:{t:20,s:-50},fa:{u:60,f:50,s:30},ba:{u:50,f:45,s:20}},
    'air-knee':{y:AIR,lean:-6,fl:{t:105,s:-15},bl:{t:10,s:-40}},
    'air-kick':{y:AIR,lean:-16,flare:.7,fl:{t:95,s:100},bl:{t:30,s:-30}},
    // throws
    'grab-load':{lean:10,fa:{u:50,f:80,s:10}},
    'grab':{lean:18,fl:{t:34,s:8},fa:{u:86,f:92,s:-10},ba:{u:30,f:80,s:100}},
    'toss':{lean:-10,flare:.6,fa:{u:150,f:170,s:-170},ba:{u:-40,f:0,s:60}},
    'air-grab':{...jumpLegs,lean:18,fa:{u:86,f:92,s:-10},ba:{u:30,f:80,s:100}},
    // specials
    'wave-load':{lean:-8,flare:.3,fl:{t:30,s:8},bl:{t:-30,s:-16},fa:{u:-30,f:-60,s:-80},ba:{u:-40,f:-70,s:-95}},
    'wave-fire':{lean:20,flare:.7,fl:{t:40,s:10},bl:{t:-30,s:-24},fa:{u:85,f:95,s:95},ba:{u:75,f:90,s:100}},
    'wave-settle':{lean:12,fa:{u:60,f:110,s:120},ba:{u:40,f:90,s:110}},
    'rush-load':{lean:-6,flare:.3,fl:{t:30,s:4},bl:{t:-30,s:-30},fa:{u:-40,f:-80,s:-120},ba:{u:-50,f:-90,s:-110}},
    'rush':{lean:32,flare:1,fl:{t:55,s:10},bl:{t:-45,s:-68},fa:{u:80,f:100,s:120},ba:{u:85,f:90,s:60}},
    'saber-throw-load':{lean:-8,flare:.3,fl:{t:32,s:8},bl:{t:-28,s:-16},fa:{u:-60,f:-120,s:-150}},
    'saber-throw-release':{lean:22,flare:.6,fl:{t:40,s:10},bl:{t:-32,s:-22},fa:{u:88,f:95,s:100,saber:false},ba:{u:30,f:70,s:110}},
    'saber-throw-recover':{lean:8,flare:.3,fa:{u:50,f:90,s:100,saber:false}},
    'thrust-load':{lean:-10,flare:.3,fl:{t:28,s:6},bl:{t:-30,s:-20},fa:{u:-20,f:40,s:88},ba:{u:-30,f:30,s:92}},
    'thrust':{lean:30,flare:1,fl:{t:56,s:10},bl:{t:-50,s:-72},fa:{u:85,f:90,s:90},ba:{u:80,f:88,s:93}},
    'drop-load':{y:AIR,lean:-6,flare:.5,fl:{t:80,s:-20},bl:{t:40,s:-50},fa:{u:170,f:180,s:185},ba:{u:160,f:170,s:175}},
    'drop-strike':{y:AIR,lean:40,flare:.9,fl:{t:-40,s:-80},bl:{t:-60,s:-100},fa:{u:60,f:40,s:30},ba:{u:50,f:30,s:22}}
};
