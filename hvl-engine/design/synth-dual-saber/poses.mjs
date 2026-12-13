// Pose library for the synthetic dual-saber fighter. Angles are absolute
// degrees: 0 points down, 90 forward, 180 up, -90 back. fl/bl are the front and
// back legs (t thigh, s shin); fa/ba are the arms (u upper, f forearm, and
// either s, the absolute blade angle, or r, the blade angle relative to the
// forearm; r:180 is a reverse grip with the blade along the forearm).
// y:null grounds the lowest foot; airborne poses give the hip height.
//
// Style: a low, wide two-sword stance with the front blade raised and the rear
// blade low, bent elbows, and slashes that whip the blades through an arc.

const AIR=-92;
const stance={lean:14,fl:{t:50,s:-4},bl:{t:-50,s:-26}};
// Approved stance (stance-v2 reference): rear saber high over the helmet, lead
// saber angled down and forward beside the lead leg.
const guardArms={fa:{u:38,f:30,s:22},ba:{u:-165,f:125,s:104}};
const crouch={lean:24,fl:{t:78,s:-12},bl:{t:12,s:-82},fa:{u:60,f:140,s:168},ba:{u:-20,f:20,s:-70}};
const jumpLegs={y:AIR,fl:{t:70,s:-20},bl:{t:30,s:-60}};
const airArms={fa:{u:90,f:150,s:172},ba:{u:-60,f:-20,s:-20}};

export const POSES={
    'ready':{...stance,...guardArms},
    'ready-b':{...stance,lean:15,flare:.22,fl:{t:52,s:-3},bl:{t:-52,s:-26},fa:{u:40,f:32,s:25},ba:{u:-162,f:128,s:100}},
    'walk-a':{...guardArms,lean:16,flare:.3,fl:{t:46,s:12},bl:{t:-40,s:-26}},
    'walk-b':{...guardArms,lean:16,flare:.3,fl:{t:22,s:-18},bl:{t:-14,s:-4}},
    'walk-c':{...guardArms,lean:16,flare:.3,fl:{t:2,s:-8},bl:{t:30,s:8}},
    'walk-d':{...guardArms,lean:16,flare:.3,fl:{t:14,s:-4},bl:{t:-10,s:-36}},
    'dash':{lean:34,flare:1,fl:{t:52,s:8},bl:{t:-44,s:-72},fa:{u:-50,f:-20,r:180},ba:{u:-70,f:-40,r:180}},
    'backdash':{...guardArms,y:-96,lean:-10,flare:.6,fl:{t:40,s:-10},bl:{t:-5,s:-30}},
    'crouch':crouch,
    'land':{...crouch,lean:20,fl:{t:62,s:-8},bl:{t:-12,s:-60}},
    'jump':{...jumpLegs,...airArms,lean:8,flare:.5},
    'jump-fall':{...airArms,y:AIR,lean:6,flare:.7,fl:{t:34,s:2},bl:{t:-12,s:-24}},
    'guard':{...stance,lean:4,fa:{u:60,f:150,s:-160},ba:{u:50,f:140,s:160}},
    'guard-low':{...crouch,lean:14,fa:{u:70,f:110,s:-20},ba:{u:60,f:95,s:50}},
    'guard-air':{...jumpLegs,lean:-2,flare:.5,fa:{u:60,f:150,s:-160},ba:{u:50,f:140,s:160}},
    'hit':{lean:-20,tilt:-15,flare:.5,fl:{t:14,s:2},bl:{t:-26,s:-22},fa:{u:-20,f:20,r:180},ba:{u:-55,f:-80,r:180}},
    'low-hit':{lean:34,tilt:20,fl:{t:50,s:-5},bl:{t:-10,s:-50},fa:{u:10,f:40,r:180},ba:{u:-20,f:10,r:180}},
    'air-hit':{y:-96,lean:-50,tilt:-20,flare:.9,fl:{t:60,s:40},bl:{t:30,s:10},fa:{u:-120,f:-150,r:180},ba:{u:-100,f:-130,r:180}},
    // Knocked off his feet: both blades switch off until he rises.
    'fall':{y:-50,lean:-85,tilt:-10,flare:.8,fl:{t:100,s:95},bl:{t:85,s:70},fa:{u:-140,f:-170,r:180,lit:false},ba:{u:-120,f:-150,r:180,lit:false}},
    'down':{y:-24,x:20,lean:-90,tilt:-5,flare:.9,fl:{t:92,s:90},bl:{t:96,s:96},fa:{u:-10,f:30,r:180,lit:false},ba:{u:-30,f:0,r:180,lit:false}},
    'rise':{lean:18,fl:{t:85,s:0},bl:{t:5,s:-90},fa:{u:60,f:140,s:168},ba:{u:-20,f:20,s:-70}},
    'roll':{y:-62,lean:80,tilt:30,flare:.3,fl:{t:120,s:-10},bl:{t:100,s:-30},fa:{u:120,f:200,r:180},ba:{u:100,f:180,r:180}},
    // standing attacks: blades whip through an arc on bent arms
    'jab-load':{...stance,...guardArms,fa:{u:30,f:120,s:170}},
    'jab':{...guardArms,lean:24,fl:{t:50,s:6},bl:{t:-46,s:-26},fa:{u:80,f:110,s:85}},
    'cross-load':{...stance,lean:0,flare:.4,fa:{u:-40,f:-100,s:-150},ba:{u:-80,f:-130,s:-170}},
    'cross':{lean:28,flare:.6,fl:{t:56,s:6},bl:{t:-52,s:-32},fa:{u:75,f:125,s:62},ba:{u:55,f:100,s:118}},
    'knee-chamber':{...guardArms,lean:-4,fl:{t:90,s:-10},bl:{t:-6,s:-4}},
    'snap-kick':{lean:-10,fl:{t:82,s:88},bl:{t:-10,s:-6},fa:{u:40,f:140,s:170},ba:{u:-40,f:0,s:-30}},
    'round-load':{lean:-12,flare:.6,fl:{t:100,s:10},bl:{t:-4,s:-4},fa:{u:-20,f:20,s:-140},ba:{u:-25,f:30,s:-8}},
    'round-kick':{lean:-26,flare:.9,fl:{t:112,s:118},bl:{t:-12,s:-8},fa:{u:-40,f:-10,s:-130},ba:{u:20,f:80,s:150}},
    // crouching attacks
    'crouch-poke':{...crouch,lean:28,fa:{u:70,f:100,s:82}},
    'crouch-kick':{...crouch,lean:10,fl:{t:62,s:82}},
    'rise-load':{...crouch,lean:30,fa:{u:-10,f:-30,s:-50},ba:{u:-25,f:-45,s:-70}},
    'rising-fang':{lean:-8,flare:.7,fl:{t:20,s:6},bl:{t:-14,s:-6},fa:{u:160,f:175,s:150},ba:{u:130,f:160,s:125}},
    'sweep-load':{lean:40,flare:.6,fl:{t:85,s:-15},bl:{t:15,s:-85},fa:{u:-60,f:-30,s:-100},ba:{u:-80,f:-50,s:-110}},
    'sweep':{lean:34,flare:.9,fl:{t:80,s:94},bl:{t:40,s:-95},fa:{u:70,f:80,s:92},ba:{u:-100,f:-150,s:170}},
    // air attacks
    'air-poke':{...jumpLegs,lean:14,fa:{u:70,f:110,s:60},ba:{u:-60,f:-20,s:-20}},
    'air-cross-load':{...jumpLegs,lean:-4,fa:{u:170,f:190,s:-160},ba:{u:-170,f:-160,s:-150}},
    'air-cross':{y:AIR,lean:26,flare:.6,fl:{t:60,s:-10},bl:{t:20,s:-50},fa:{u:60,f:110,s:35},ba:{u:50,f:95,s:20}},
    'air-knee':{...airArms,y:AIR,lean:-6,fl:{t:105,s:-15},bl:{t:10,s:-40}},
    'air-kick':{...airArms,y:AIR,lean:-16,flare:.7,fl:{t:95,s:100},bl:{t:30,s:-30}},
    // throws: the grabbing hand keeps its blade reversed along the forearm
    'grab-load':{...stance,lean:10,fa:{u:50,f:80,r:180},ba:{u:-25,f:30,s:-8}},
    'grab':{lean:18,fl:{t:34,s:8},bl:{t:-40,s:-22},fa:{u:86,f:92,r:180},ba:{u:30,f:80,s:100}},
    'toss':{...stance,lean:-10,flare:.6,fa:{u:150,f:170,r:180},ba:{u:-40,f:0,s:60}},
    'air-grab':{...jumpLegs,lean:18,fa:{u:86,f:92,r:180},ba:{u:30,f:80,s:100}},
    // specials
    'wave-load':{lean:-8,flare:.3,fl:{t:30,s:8},bl:{t:-30,s:-16},fa:{u:-30,f:-60,s:-80},ba:{u:-40,f:-70,s:-95}},
    'wave-fire':{lean:20,flare:.7,fl:{t:44,s:10},bl:{t:-38,s:-24},fa:{u:85,f:115,s:95},ba:{u:75,f:105,s:110}},
    'wave-settle':{...stance,...guardArms,lean:12},
    'saber-throw-load':{lean:-8,flare:.3,fl:{t:32,s:8},bl:{t:-28,s:-16},fa:{u:-60,f:-120,s:-150},ba:{u:-25,f:30,s:-8}},
    'saber-throw-release':{lean:22,flare:.6,fl:{t:40,s:10},bl:{t:-32,s:-22},fa:{u:88,f:95,saber:false},ba:{u:30,f:70,s:110}},
    'saber-throw-recover':{...stance,lean:8,flare:.3,fa:{u:50,f:90,saber:false},ba:{u:-25,f:30,s:-8}},
    'thrust-load':{lean:-10,flare:.3,fl:{t:28,s:6},bl:{t:-30,s:-20},fa:{u:-20,f:40,s:88},ba:{u:-30,f:30,s:92}},
    'thrust':{lean:30,flare:1,fl:{t:56,s:10},bl:{t:-50,s:-72},fa:{u:85,f:90,s:90},ba:{u:80,f:88,s:93}},
    'rush-load':{lean:-6,flare:.3,fl:{t:30,s:4},bl:{t:-30,s:-30},fa:{u:-40,f:-80,s:-120},ba:{u:-50,f:-90,s:-110}},
    'rush':{lean:32,flare:1,fl:{t:55,s:10},bl:{t:-45,s:-68},fa:{u:80,f:135,s:60},ba:{u:70,f:115,s:118}},
    'drop-load':{y:AIR,lean:-6,flare:.5,fl:{t:80,s:-20},bl:{t:40,s:-50},fa:{u:170,f:180,s:185},ba:{u:160,f:170,s:175}},
    'drop-strike':{y:AIR,lean:40,flare:.9,fl:{t:-40,s:-80},bl:{t:-60,s:-100},fa:{u:60,f:100,s:30},ba:{u:50,f:90,s:22}}
};
