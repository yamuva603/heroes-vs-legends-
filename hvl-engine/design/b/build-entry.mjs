// Builds B's project.json character entry (working ID arcane-katana-mage).
// Shared movement, defence and throw rules are copied from Ronin-7, a
// similar-sized fighter; B's own moves, animations, commands and alter form
// are defined here. Import buildB in a page served from hvl-engine, pass it the
// loaded project.json and put the returned entry in project.json's characters
// list, so the entry can always be rebuilt from this file.
const ID='arcane-katana-mage',DIR='assets/b/';
const A=[220,280];
// Poses drawn by hand on his model sheet and second sheet (cut by
// design/keyposes.mjs) stand in for the rigged frames of the same name.
const DRAWN={crouch:'crouch-drawn',hit:'hit-drawn','low-hit':'low-hit-drawn','air-hit':'air-hit-drawn',fall:'fall-drawn',down:'down-drawn'};
const frameImage=pose=>DIR+(DRAWN[pose]??pose)+'.png';
const f=(pose,ticks,extra={})=>({image:frameImage(pose),anchor:A,ticks,...extra});
const clip=(frames,loop)=>loop===undefined?{frames}:{frames,loop};
const VIOLET='#b45cff',VIOLET_CORE='#e3b8ff';

// Reuse Ronin-7's timing for every non-attack state; B has the same pose names.
const SHARED_STATES=['idle','walk','back-walk','dash','backdash','crouch','jump','land','block','block-low','block-air',
    'hit','reaction-low-hit','reaction-launch','reaction-fall','knockdown','rise','recovery-roll'];

export function buildB(project){
    const ronin=project.characters.find(c=>c.id==='synth-dual-saber');
    const copy=value=>JSON.parse(JSON.stringify(value));
    const animations={};
    for(const state of SHARED_STATES){
        const a=copy(ronin.animations[state]);
        for(const frame of a.frames){frame.image=frameImage(frame.image.split('/').pop().replace(/\.png$/,''));frame.anchor=A;}
        animations[state]=a;
    }
    const crouchHurt=[{x:-26,y:-100,w:52,h:100}];
    Object.assign(animations,{
        lp:clip([f('ready-to-palm-load',2),f('palm-load',2),f('palm',3),f('palm-load',3),f('palm-load-to-ready',3),f('ready',2)]),
        hp:clip([f('ready-to-draw-load',3),f('draw-load',5),f('draw-slash',4),f('slash-follow',5),f('slash-follow-to-ready',4),f('ready',3)]),
        lk:clip([f('ready-to-snap-chamber',2),f('snap-chamber',3),f('snap-kick',4),f('snap-chamber',3),f('snap-chamber-to-ready',3),f('ready',2)]),
        hk:clip([f('ready-to-round-load',3),f('round-load',5),f('round-kick',4),f('round-load',4),f('round-load-to-ready',4),f('ready',4)]),
        'crouch-lp':clip([f('crouch',4,{hurtboxes:crouchHurt}),f('crouch-palm',3),f('crouch',8)]),
        'crouch-lk':clip([f('crouch',5,{hurtboxes:crouchHurt}),f('crouch-kick',3),f('crouch',8)]),
        'crouch-hp':clip([f('crouch-to-rise-load',2,{hurtboxes:crouchHurt}),f('rise-load',4,{hurtboxes:crouchHurt}),f('rise-slash',4),f('slash-follow',9)]),
        'crouch-hk':clip([f('crouch-to-sweep-load',3,{hurtboxes:crouchHurt}),f('sweep-load',6,{hurtboxes:crouchHurt}),f('sweep',4),f('sweep-load',4),f('sweep-load-to-crouch',3),f('crouch',6)]),
        'air-lp':clip([f('jump',4),f('air-palm',4),f('air-palm',8)]),
        'air-lk':clip([f('jump',4),f('air-knee',4),f('air-knee',8)]),
        'air-hp':clip([f('air-slash-load',7),f('air-slash',4),f('air-slash',8)]),
        'air-hk':clip([f('jump',6),f('air-kick',4),f('air-kick',8)]),
        throw:clip([f('grab-load',5),f('grab',3),f('toss',15)]),
        'reverse-throw':clip([f('grab-load',5),f('grab',3),f('toss',15)]),
        'air-throw':clip([f('air-grab',5),f('air-grab',3),f('jump-fall',15)]),
        'reverse-air-throw':clip([f('air-grab',5),f('air-grab',3),f('jump-fall',15)]),
        special:clip([f('ready-to-palm-load',3),f('palm-load',3),f('palm',11),f('palm-to-ready',5),f('ready',6)]),
        'violet-flurry':clip([f('flurry-a',5),f('flurry-b',4),f('flurry-a',4),f('flurry-b',4),f('flurry-a',5),f('flurry-a-to-ready-b',5),f('ready-b',9)]),
        'arcane-lance':clip([f('ready-to-beam-load',4),f('beam-load',12),f('beam-fire',22),f('beam-fire-to-ready',6),f('ready',9)]),
        'crescent-iai':clip([f('ready-to-iai-load',3),f('iai-load',6),f('iai-dash',10),f('iai-end',10),f('iai-end-to-ready',6)]),
        'alter-awakening':clip([f('ready-to-awaken-load',4),f('awaken-load',8),f('awaken',22),f('awaken-to-ready',8)]),
        'crimson-cataclysm':clip([f('ready-to-beam-load',4),f('beam-load',10),f('beam-fire',30),f('beam-fire-to-ready',6),f('ready',8)]),
    });
    const box=(x,y,w,h)=>({x,y,w,h});
    const trail=arc=>({arc,color:VIOLET});
    const moves={
        lp:{name:'Palm Strike',startup:4,active:3,recovery:8,damage:45,stun:14,block:6,stop:3,level:'mid',push:2,box:box(20,-128,58,26),
            cancelRules:['lk','hp','special','violet-flurry'].map(to=>({to,on:'hit'}))},
        hp:{name:'Iai Draw Cut',startup:8,active:4,recovery:12,damage:82,stun:20,block:8,stop:4,level:'mid',push:2.2,box:box(22,-140,104,30),
            cancelRules:['special','arcane-lance','crescent-iai','violet-flurry'].map(to=>({to,on:'hit'})),
            swingTrail:trail([[20,-160],[90,-140],[130,-120]])},
        lk:{name:'Snap Kick',startup:5,active:4,recovery:8,damage:48,stun:15,block:6,stop:3,level:'mid',push:2,box:box(26,-100,62,26),
            cancelRules:['hp','hk','violet-flurry','crescent-iai'].map(to=>({to,on:'hit'}))},
        hk:{name:'Crescent Roundhouse',startup:8,active:4,recovery:12,damage:82,stun:20,block:8,stop:4,level:'mid',push:2.2,box:box(26,-150,72,34),
            cancelRules:['special','arcane-lance'].map(to=>({to,on:'hit'}))},
        'crouch-lp':{name:'Low Palm',startup:4,active:3,recovery:8,damage:42,stun:13,block:6,stop:3,level:'mid',push:2,box:box(22,-80,56,24),
            cancelRules:['lk','hp','special'].map(to=>({to,on:'hit'}))},
        'crouch-lk':{name:'Low Heel',startup:5,active:3,recovery:8,damage:44,stun:13,block:6,stop:3,level:'low',push:2,box:box(28,-30,66,24),
            cancelRules:['hp','violet-flurry','crescent-iai'].map(to=>({to,on:'hit'}))},
        'crouch-hp':{name:'Rising Cut',startup:6,active:4,recovery:9,damage:72,stun:30,block:8,stop:4,level:'mid',push:2.2,box:box(14,-210,62,130),
            cancelRules:[{to:'jump',on:'hit'}],launch:13,followJump:12,movement:{start:1,duration:5,vx:4,direction:'forward'},
            swingTrail:trail([[60,-40],[80,-140],[36,-220]])},
        'crouch-hk':{name:'Sweeping Crescent',startup:9,active:4,recovery:13,damage:80,stun:22,block:8,stop:4,level:'low',push:2.2,knockdown:true,box:box(30,-26,82,24),cancelRules:[]},
        'air-lp':{name:'Air Palm',startup:4,active:4,recovery:8,damage:46,stun:14,block:6,stop:3,level:'overhead',push:2,box:box(18,-120,56,30),
            cancelRules:['lk','hp','hk'].map(to=>({to,on:'hit'}))},
        'air-lk':{name:'Air Knee',startup:4,active:4,recovery:8,damage:46,stun:14,block:6,stop:3,level:'overhead',push:2,box:box(14,-90,50,34),
            cancelRules:['hp','hk'].map(to=>({to,on:'hit'}))},
        'air-hp':{name:'Falling Iai',startup:7,active:4,recovery:8,damage:78,stun:18,block:8,stop:4,level:'overhead',push:2.2,box:box(10,-150,96,90),
            cancelRules:[],swingTrail:trail([[-10,-200],[80,-150],[110,-60]])},
        'air-hk':{name:'Descending Heel',startup:6,active:4,recovery:8,damage:80,stun:18,block:8,stop:4,level:'overhead',push:2.2,knockdown:true,box:box(20,-70,64,40),cancelRules:[]},
        throw:{...copy(ronin.moves.throw),name:'Palm Throw'},
        'reverse-throw':{...copy(ronin.moves['reverse-throw']),name:'Reverse Palm Throw'},
        'air-throw':{...copy(ronin.moves['air-throw']),name:'Air Palm Throw'},
        'reverse-air-throw':{...copy(ronin.moves['reverse-air-throw']),name:'Reverse Air Palm Throw'},
        // Arcane Motes: a cluster of violet ki motes thrown from the palm.
        special:{name:'Arcane Motes',startup:11,active:1,recovery:16,damage:58,stun:16,block:8,stop:4,level:'mid',push:2.2,box:box(0,0,1,1),
            cancelRules:[],groundOnly:true,projectile:{speed:9,life:46,offsetX:70,offsetY:-124,box:box(-16,-14,32,28),appearance:'ki-motes',color:VIOLET}},
        // Violet Flurry: four rapid palm strikes, each releasing a burst of motes.
        'violet-flurry':{name:'Violet Flurry',startup:6,active:16,recovery:14,damage:20,stun:16,block:6,stop:2,level:'mid',push:1.2,groundOnly:true,cooldown:60,
            box:box(18,-140,84,54),windows:[[6,8],[10,12],[14,16],[18,22]],cancelRules:[],
            movement:{start:4,duration:14,vx:2,direction:'forward',posture:'ground',stopAtEnd:true},
            effect:{kind:'motes',color:VIOLET,core:VIOLET_CORE,from:4,until:24,x:70,y:-116}},
        // Arcane Lance: the long violet blast.
        'arcane-lance':{name:'Arcane Lance',startup:16,active:12,recovery:25,damage:44,stun:12,block:9,stop:2,level:'mid',push:2,groundOnly:true,
            cooldown:180,brakeOnStart:true,box:box(70,-128,320,24),windows:[[16,17],[21,22],[26,27]],cancelRules:[],
            effect:{kind:'beam',color:VIOLET,core:VIOLET_CORE,from:0,until:28}},
        // Crescent Iai: a crouched draw into a dashing cut that ends past the opponent.
        'crescent-iai':{name:'Crescent Iai',startup:9,active:10,recovery:16,damage:84,stun:22,block:6,stop:3,level:'mid',push:2,groundOnly:true,
            passThrough:true,knockdown:true,cooldown:90,brakeOnStart:true,box:box(-20,-140,150,60),cancelRules:[],
            movement:{start:7,duration:11,vx:18,direction:'forward',stopAtEnd:true},
            effect:{kind:'rush',color:VIOLET,from:7,until:19},swingTrail:trail([[-10,-120],[80,-110],[150,-100]])},
        // Alter Awakening: spends a full meter to become the crimson alter ego.
        'alter-awakening':{name:'Alter Awakening',startup:20,active:1,recovery:21,damage:0,stun:0,block:0,stop:0,level:'mid',push:0,
            groundOnly:true,noContact:true,transform:true,cost:100,cooldown:120,box:box(0,0,1,1),cancelRules:[]},
        // Crimson Cataclysm: only in the alter form, a huge three-hit crimson blast.
        'crimson-cataclysm':{name:'Crimson Cataclysm',startup:14,active:14,recovery:30,damage:48,stun:16,block:10,stop:3,level:'mid',push:2.4,
            groundOnly:true,alterOnly:true,cost:50,cooldown:240,brakeOnStart:true,box:box(40,-160,320,92),
            windows:[[14,17],[20,23],[26,28]],cancelRules:[],effect:{kind:'beam',color:'#ff2a3a',core:'#ffb0b0',darkCore:'#1a0508',from:4,until:29}},
    };
    const command=(action,buttons,extra={})=>({buttons,...extra,action});
    const motion=(dir,steps,extra={})=>({direction:dir,motion:steps,resetOnStart:true,window:24,exclusive:true,buffer:10,posture:'ground',...extra});
    const roninShared=copy(ronin.commands).filter(c=>['air-boost','super-jump','backdash','dash','reverse-throw','air-throw','reverse-air-throw'].includes(c.action));
    const commands=[...roninShared,
        command('special',['lp'],motion('6',['2','3'],{priority:30})),
        command('violet-flurry',['lp'],motion('4',['2','1'],{priority:30})),
        command('violet-flurry',['special'],{direction:'6',posture:'ground',priority:31,buffer:8}),
        command('arcane-lance',['hp'],motion('6',['2','3'],{priority:32})),
        command('arcane-lance',['special'],{direction:'2',posture:'ground',priority:31,buffer:8}),
        command('crescent-iai',['hp'],motion('4',['2','1'],{priority:34})),
        command('crescent-iai',['special'],{direction:'3',posture:'ground',priority:31,buffer:8}),
        command('alter-awakening',['signature'],{posture:'ground',priority:20,buffer:12}),
        command('crimson-cataclysm',['signature'],{posture:'ground',priority:21,buffer:12}),
        // The intricate route: half-circle back to forward plus HK.
        command('alter-awakening',['hk'],motion('6',['4','1','2','3'],{priority:46,window:30})),
        command('crimson-cataclysm',['hk'],motion('6',['4','1','2','3'],{priority:47,window:30})),
    ];
    // B's clips are hand-drawn frames wired in through design/intake.html
    // (docs/SPRITE_STANDARD.md). Rebuilding keeps them; the rig clips above only
    // stand in for a project that has none yet.
    const drawn=project.characters.find(c=>c.id===ID)?.animations;
    if(drawn?.idle?.frames?.[0]?.image===DIR+'idle-1.png'){
        for(const key of Object.keys(animations))delete animations[key];
        Object.assign(animations,copy(drawn));
    }
    const required=Object.fromEntries(Object.entries(animations).map(([k,v])=>[k,{frames:v.frames.length,placeholder:false}]));
    return {
        id:ID,name:'B',color:VIOLET,faction:'Independent',classification:'Kung-fu katana mage',
        bio:'A calm kung-fu mage who fights with one katana and controlled violet magic. When pushed, he wakes his crimson alter ego: every strike and spell grows larger, stronger and red.',
        life:980,meter:100,push:23,speed:5.6,acceleration:2.6,friction:2.2,jump:14,gravity:.86,scale:1,
        hurt:{x:-26,y:-150,w:52,h:150},
        mobility:copy(ronin.mobility),defense:copy(ronin.defense),refinedCombat:true,damageReadout:true,
        signature:'alter-awakening',assist:'hk',smoothSprites:false,reactionCels:copy(ronin.reactionCels),
        animationRequirements:required,animations,moves,commands,
        alterForm:{name:'Crimson Alter',frameFolder:'alter',duration:600,signature:'crimson-cataclysm',damageScale:1.25,reachScale:1.2,
            color:'#ff2a3a',core:'#ffb0b0',trail:'#ff4058',
            moves:{
                special:{name:'Crimson Motes',projectile:{speed:11,life:60}},
                'violet-flurry':{name:'Crimson Flurry',effect:{scale:1.6},windows:[[6,8],[9,11],[12,14],[15,17],[18,22]],cooldown:40},
                'arcane-lance':{name:'Crimson Lance',box:{x:70,y:-136,w:440,h:40},effect:{darkCore:'#1a0508'},cooldown:120},
                'crescent-iai':{name:'Crimson Iai',movement:{start:7,duration:12,vx:22,direction:'forward',stopAtEnd:true},cooldown:60},
            }},
    };
}
