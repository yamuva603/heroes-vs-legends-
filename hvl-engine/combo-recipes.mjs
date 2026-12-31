const ground=(move,button,keys,options={})=>({move,button,keys,...options});
const air=(move,button,keys,options={})=>ground(move,button,'Air '+keys,options);
const jump=ground('jump','jump','W',{jump:true});

export const comboRecipes=[
    {fighter:'guy',name:'Jab into Crossbow',gap:64,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),
        ground('advancing-cut','arcade-heavy','Toward+HP',{direction:'toward'}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Shin Kick Launch',gap:67,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','arcade-heavy','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'guy',name:'Plunging Blade Finish',gap:108,steps:[
        ground('crouch-hp','arcade-heavy','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),
        air('falling-slash','arcade-heavy','Down+HP',{down:true}),
    ]},
    {fighter:'guy',name:'Low Sweep Confirm',gap:70,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'guy',name:'Retreat and Vanish',gap:70,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('retreating-cut','arcade-heavy','Away+HP',{direction:'away'}),
        ground('smoke-veil','lk','214+LK',{motion:'214',utility:true}),
    ]},
    {fighter:'guy',name:'Kick Rush Crossbow',gap:66,steps:[
        ground('lk','lk','LK'),
        ground('advancing-cut','arcade-heavy','Toward+HP',{direction:'toward'}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Rising Blade Spike',gap:108,steps:[
        ground('crouch-hp','arcade-heavy','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hp','hp','HP'),
        air('falling-slash','arcade-heavy','Down+HP',{down:true}),
    ]},
    {fighter:'guy',name:'Dive Kick Drop',gap:67,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','arcade-heavy','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('dive-kick','hk','Down+HK',{down:true}),
    ]},
    {fighter:'guy',name:'Heel Rush Crossbow',gap:66,steps:[
        ground('lp','lp','LP'),ground('hk','hk','HK'),
        ground('advancing-cut','arcade-heavy','Toward+HP',{direction:'toward'}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Low Kick Launch',gap:64,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','arcade-heavy','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'guy',name:'Low Crossbow',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Overhead Crossbow',gap:70,steps:[
        ground('overhead','arcade-heavy','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Reactor Ground Chain',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Uppercut into Jet Kick',gap:75,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-hp','hp','HP'),air('air-hk','hk','HK'),
    ]},
    {fighter:'pulseforge-reactor',name:'Cross into Pulse Beam',gap:65,steps:[
        ground('hp','hp','HP'),ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Rush into Pulse Beam',gap:124,steps:[
        ground('piston-rush','hp','Toward+HP',{direction:'toward'}),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Low to Burst',gap:79,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Jet Kick Cascade',gap:75,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'pulseforge-reactor',name:'Piston Kick Burst',gap:66,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Jab Launcher',gap:66,steps:[
        ground('lp','lp','LP'),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-hp','hp','HP'),air('air-hk','hk','HK'),
    ]},
    {fighter:'pulseforge-reactor',name:'Jab Cross Beam',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Shin Kick Beam',gap:70,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Low Cross Beam',gap:70,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('hp','hp','HP'),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},

    {fighter:'vera-strike',name:'Jab into Violet Rush',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),ground('lk','lk','LK'),
    ]},
    {fighter:'vera-strike',name:'Knee Rush Confirm',gap:67,steps:[
        ground('lk','lk','LK'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Spring Uppercut Route',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-hp','hp','HP'),air('air-hk','hk','HK'),
    ]},
    {fighter:'vera-strike',name:'Ankle Tap Sweep',gap:69,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'vera-strike',name:'Backfist into Spark',gap:66,steps:[
        ground('lk','lk','LK'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},

    {fighter:'vera-strike',name:'Violet Rush Sweep',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'vera-strike',name:'Jump-in Violet Dive',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('violet-dive','hk','Down+HK',{down:true}),
    ]},
    {fighter:'vera-strike',name:'Whip Phantom Spin',gap:64,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('phantom-spin','special','Toward+Special',{direction:'toward',hits:3}),
    ]},
    {fighter:'vera-strike',name:'Low Violet Crescent',gap:60,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('violet-crescent','special','Down-Toward+Special',{down:true,direction:'toward'}),
    ]},
    {fighter:'vera-strike',name:'Crescent Knee Chain',gap:66,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Whip Kick Rush',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),ground('lk','lk','LK'),
    ]},
    {fighter:'vera-strike',name:'Low Violet Rush',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('violet-rush','hk','236+HK',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Low Spark',gap:66,cpuBias:4,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Spring Knee Cascade',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'astrid',name:'Spearline Pressure',gap:70,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Low Spear Sweep Chain',gap:58,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'astrid',name:'Sky Pillar Air Cascade',gap:58,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'astrid',name:'Long Reach Cancel',gap:62,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Ascension Wing Finish',gap:58,steps:[
        ground('crouch-hp','hp','Down+HP',{down:true}),jump,air('air-lk','lk','LK'),
        ground('ascension','signature','Signature',{utility:true}),air('wingspear','hp','HP',{wait:9}),
    ]},
    {fighter:'astrid',name:'Spear Rush Throw',gap:62,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Low Lance Launch',gap:58,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'astrid',name:'Lance Flurry',gap:62,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hp','hp','HP'),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Knee Lance Spear',gap:62,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},

    // Special-move routes: specials no longer cost meter, so these lean on
    // each fighter's signature tools.
    {fighter:'guy',name:'Veil Rush',gap:130,steps:[
        ground('smoke-veil','signature','Toward+Signature',{direction:'toward',utility:true}),
        ground('lp','lp','LP',{wait:12}),ground('lk','lk','LK'),
        ground('advancing-cut','arcade-heavy','Toward+HP',{direction:'toward'}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Jump-in Dive Kick',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('dive-kick','hk','Down+HK',{down:true}),
    ]},
    {fighter:'guy',name:'Jump-in Plunge',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('falling-slash','arcade-heavy','Down+HP',{down:true}),
    ]},
    {fighter:'guy',name:'Low Blade Rush',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('advancing-cut','arcade-heavy','Toward+HP',{direction:'toward'}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'guy',name:'Low Skyward Cut',gap:64,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('rising-slash','special','Down-Toward+Special',{down:true,direction:'toward'}),
    ]},
    {fighter:'guy',name:'Veil Ambush',gap:120,steps:[
        ground('smoke-veil','signature','Toward+Signature',{direction:'toward',utility:true}),
        ground('veil-cut','hp','HP during Veil',{wait:5}),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Reactor Charge Finish',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('reactor-charge','special','Toward+Special',{direction:'toward'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Low Pulse Blast',gap:62,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('pulse-blast','special','Down-Toward+Special',{down:true,direction:'toward'}),
    ]},
    {fighter:'pulseforge-reactor',name:'Piston Chain Beam',gap:70,steps:[
        ground('lp','lp','LP'),ground('piston-rush','hp','Toward+HP',{direction:'toward'}),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Kick Chain Beam',gap:66,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Arc Kick Beam',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Jump-in Reactor Stomp',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('reactor-stomp','hk','Down+HK',{down:true}),
    ]},
    {fighter:'vera-strike',name:'Rush Spark',gap:66,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Whip Rush Spark',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hk','hk','HK'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'vera-strike',name:'Low Rush Kick',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hk','hk','HK'),
    ]},
    {fighter:'astrid',name:'Wing Volley',gap:58,steps:[
        ground('crouch-hp','hp','Down+HP',{down:true}),jump,air('air-lk','lk','LK'),
        ground('ascension','signature','Signature',{utility:true}),
        air('wing-shot','special','P',{wait:9}),
    ]},
    {fighter:'astrid',name:'Feather Lance Dive',gap:120,steps:[
        ground('ascension','signature','Signature',{utility:true}),
        air('wing-shot','special','P',{wait:9}),air('wingspear','hp','HP'),
    ]},
    {fighter:'astrid',name:'Low Seraph Pillar',gap:62,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('seraph-pillar','special','Down-Toward+Special',{down:true,direction:'toward'}),
    ]},
    {fighter:'astrid',name:'Starfall Cascade',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('starfall-dive','special','Down+Special',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Jab into Twin Fang',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),ground('lk','lk','LK'),
    ]},
    {fighter:'synth-dual-saber',name:'Kick Fang Confirm',gap:67,steps:[
        ground('lk','lk','LK'),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
    ]},
    {fighter:'synth-dual-saber',name:'Rising Fang Route',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-hp','hp','HP'),air('air-hk','hk','HK'),
    ]},
    {fighter:'synth-dual-saber',name:'Shin Cut Reaper',gap:69,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Cross into Crimson Wave',gap:66,steps:[
        ground('lk','lk','LK'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},

    {fighter:'synth-dual-saber',name:'Twin Fang Reaper',gap:65,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Jump-in Fang Drop',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('fang-drop','hk','Down+HK',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Snap Kick Chain',gap:66,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'synth-dual-saber',name:'Hook Heel Rush',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),ground('lk','lk','LK'),
    ]},
    {fighter:'synth-dual-saber',name:'Low Twin Fang',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
    ]},
    {fighter:'synth-dual-saber',name:'Low Crimson Wave',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'synth-dual-saber',name:'Rising Fang Cascade',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hk','hk','HK'),
    ]},
    {fighter:'synth-dual-saber',name:'Fang Rush Thrust',gap:66,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hp','hp','HP'),ground('twin-thrust','special','Toward+P',{direction:'toward'}),
    ]},
    {fighter:'synth-dual-saber',name:'Heel Rush Hook',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hk','hk','HK'),
    ]},
    {fighter:'synth-dual-saber',name:'Low Fang Kick',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hk','hk','HK'),
    ]},
    {fighter:'synth-dual-saber',name:'Cross Thrust',gap:66,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('twin-thrust','special','Toward+P',{direction:'toward'}),
    ]},
    {fighter:'synth-dual-saber',name:'Low Cross Thrust',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('hp','hp','HP'),
        ground('twin-thrust','special','Toward+P',{direction:'toward'}),
    ]},
    {fighter:'synth-dual-saber',name:'Kick Saber Throw',gap:66,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),
        ground('saber-throw','special','Back+P',{direction:'away'}),
    ]},
    // Force Saber Dash enders cut through and leave Ronin-7 behind the opponent.
    {fighter:'synth-dual-saber',name:'Cross Force Dash',gap:66,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('force-dash','special','Down+P',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Heel Force Dash',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),
        ground('force-dash','special','Down+P',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Low Force Dash',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('force-dash','special','Down+P',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Fang Rush Force Dash',gap:66,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('twin-fang-rush','hk','236+HK',{motion:'236'}),
        ground('lk','lk','LK'),ground('hp','hp','HP'),ground('force-dash','special','Down+P',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Rising Fang Drop',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('fang-drop','hk','Down+HK',{down:true}),
    ]},
    {fighter:'synth-dual-saber',name:'Low Saber Throw',gap:66,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('lk','lk','LK'),
        ground('saber-throw','special','Back+P',{direction:'away'}),
    ]},
    {fighter:'synth-dual-saber',name:'Low Heel Wave',gap:66,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('hk','hk','HK'),
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'synth-dual-saber',name:'Snap Storm Fang',gap:66,cpuBias:3,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('lk','lk','LK'),
        ground('storm-fang','special','Down-Toward+Special',{down:true,direction:'toward',hits:3}),
    ]},
    {fighter:'synth-dual-saber',name:'Shin Storm Fang',gap:62,cpuBias:3,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('storm-fang','special','Down-Toward+Special',{down:true,direction:'toward',hits:3}),
    ]},
    // B (arcane-katana-mage). His specials use Special plus a direction so the
    // CPU can perform them; the same routes work in his crimson alter form.
    {fighter:'arcane-katana-mage',name:'Palm Flurry',gap:66,cpuBias:2,steps:[
        ground('lp','lp','LP'),ground('lk','lk','LK'),
        ground('violet-flurry','special','Toward+Special',{direction:'toward',hits:4}),
    ]},
    {fighter:'arcane-katana-mage',name:'Elbow Lance',gap:66,cpuBias:2,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('arcane-lance','special','Down+Special',{down:true,hits:3}),
    ]},
    {fighter:'arcane-katana-mage',name:'Low Crescent Iai',gap:62,cpuBias:2,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('hp','hp','HP'),
        ground('crescent-iai','special','Down-Toward+Special',{down:true,direction:'toward'}),
    ]},
    {fighter:'arcane-katana-mage',name:'Teep Blast',gap:66,steps:[
        ground('lk','lk','LK'),ground('hk','hk','HK'),ground('special','special','Special'),
    ]},
    {fighter:'arcane-katana-mage',name:'Rising Elbow Ascent',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-lk','lk','LK'),air('air-hp','hp','HP'),
    ]},
    {fighter:'arcane-katana-mage',name:'Low Palm Elbow',gap:64,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('violet-flurry','special','Toward+Special',{direction:'toward',hits:4}),
    ]},
];

// Short confirms and launcher routes share the same input objects as the CPU.
// The final hit count is checked by the two-sided match tests.
function techniqueRoutes(fighter,entries){
    const options={lp:['lp','LP'],lk:['lk','LK'],mp:['mp','MP'],mk:['mk','MK'],
        hp:['hp','HP'],hk:['hk','HK'],jump:['jump','W',{jump:true}],
        'air-lp':['lp','Air LP'],'air-lk':['lk','Air LK'],'air-hk':['hk','Air HK']};
    for(const [name,sequence,move,button,dir,hits=1,meter=0] of entries){
        const steps=sequence.split(' ').map(key=>ground(key,...options[key]));
        const direction=dir==='4'?'away':dir==='6'||dir==='3'?'toward':undefined;
        const down=dir==='2'||dir==='3';
        const keys=[down?'Down':'',direction=== 'toward'?'Toward':direction?'Back':'',button.toUpperCase()].filter(Boolean).join('+');
        steps.push(ground(move,button,keys,{direction,down,hits}));
        comboRecipes.push({fighter,name,gap:68,steps,meter,cpuBias:1,technique:true});
    }
}
techniqueRoutes('guy',[
    ['Twin Edge','lp lk','twin-cut','mp','6',2],
    ['Trip Wire','lp lk','heel-snare','special','2'],
    ['Vault Finish','lp hk','reed-vault','mk','6',2],
    ['Reed Kick Vault','lk mk','reed-vault','mk','6',2],
]);
techniqueRoutes('pulseforge-reactor',[
    ['Pressure Cycle','lp lk','piston-cycle','mp','6',3],
    ['Heat Release','lp hp','vent-sweep','special','2'],
    ['Reactor Relay','lp mp hp','piston-cycle','mp','6',3],
    ['Quick Charge Beam','lp mp','pulse-beam','signature','',3],
]);
techniqueRoutes('vera-strike',[
    ['Orchid Bloom','lp lk','orchid-chain','mk','6',3],
    ['Ribbon Trip','lp hp','ribbon-slide','special','2'],
    ['Violet Switch','lp mp hp','petal-step','mp','6'],
    ['Orchid Kick Flurry','lk mk','orchid-chain','mk','6',3],
]);
techniqueRoutes('astrid',[
    ['First Light','lp lk','dawn-lance','mp','6',2],
    ['Setting Sun','lp hp','horizon-sweep','special','2'],
    ['Horizon Relay','lp mp hp','dawn-lance','mp','6',2],
    ['Low Horizon','lp mp','horizon-sweep','special','2'],
]);
techniqueRoutes('synth-dual-saber',[
    ['Sever the Wire','lp lk','wire-cut','mk','6',2],
    ['Servo Pop','lp lk','servo-riser','mp','4'],
    ['Steel Cascade','lp mp hp','wire-cut','mk','6',2],
    ['Stance Switch','lp mp','force-dash','special','2'],
]);
techniqueRoutes('arcane-katana-mage',[
    ['Open Palm','lp lk','palm-break','mp','6',2],
    ['Lotus Sweep','lp hp','lotus-trip','mk','6',2],
    ['Rising Moon','lp','moon-rise','mp','4'],
    ['Fourfold Palm','lp mp','violet-flurry','special','6',4],
]);
techniqueRoutes('overload',[
    ['Ignition','lp lk','ember-rush','hp','6',2],
    ['Ash Trail','lp hp','scorch','special','2'],
    ['Hot Steel','lp mp hp','brand','mp','6'],
    ['Redline Finish','lp hp','redline','signature','',3,50],
    ['Furnace Switch','lp hp','split-flare','special','6'],
    ['Flash Ignition','lp mp','split-flare','special','6'],
]);
// At sword range the opening gauntlet whiffs and the second swing connects.
// From close up the very same inputs give an extra body blow.
comboRecipes.push({fighter:'lion-blade',name:'Lion’s Pursuit',gap:235,technique:true,steps:[
    ground('hp','hp','HP'),ground('gatebreaker','mp','Toward+MP',{direction:'toward'}),
]});
comboRecipes.push({fighter:'lion-blade',name:'Pride March',gap:125,technique:true,steps:[
    ground('lp','lp','LP'),ground('mp','mp','MP'),ground('hp','hp','HP'),
    ground('gatebreaker','mp','Toward+MP',{direction:'toward',hits:2}),
]});
techniqueRoutes('lion-blade',[
    ['Break the Gate','lp lk','gatebreaker','mp','6',2],
    ['Cut the Knees','lp lk','iron-reap','mk','6'],
    ['Royal Check','lp','crown-break','mk','4'],
    ['Boot to Barge','lk hk','shoulder-barge','special','4'],
    ['Driving Shoulder','lk mk','shoulder-barge','special','4'],
]);

// Launchers and air enders are played through the same buffered inputs as local play.
for(const [fighter,name,launcher,button,direction,ender,down,hits] of [
    ['guy','Bolt from Above','crouch-hp','arcade-heavy',null,'sky-bolt',true,1],
    ['pulseforge-reactor','Jet Assist','core-launch','mk','toward','jet-hammer',false,1],
    ['vera-strike','Split Sky','crouch-hp','hp',null,'sky-split',false,2],
    ['astrid','Halo Drop','halo-lift','mk','toward','starfall-dive',true,1],
    ['synth-dual-saber','Rotor Ascent','servo-riser','mp','away','rotor-fang',false,2],
    ['arcane-katana-mage','Moon Seal','moon-rise','mp','away','seal-fall',false,1],
    ['overload','Burning Sky','flare-rise','special','toward','flash-cut',false,2],
    ['lion-blade','Iron Avalanche','crouch-hp','hp',null,'anvil-drop',true,1],
]){
    const crouch=!direction||launcher==='flare-rise';
    const keys=(crouch?'Down+':'')+(direction==='toward'?'Toward+':direction?'Back+':'')+(button==='arcade-heavy'?'HP':button.toUpperCase());
    comboRecipes.push({fighter,name,gap:76,technique:true,steps:[
        ground(launcher,button,keys,{direction,down:crouch,hits:launcher==='core-launch'?2:1}),jump,
        air('air-lp','lp','LP'),air(ender,'special',(down?'Down+':'')+'SP',{down,hits}),
    ]});
}

// A longer alternative to each short launcher. Keep the launcher and finisher
// inputs identical so the move list, training recorder and CPU agree on them.
const extensions=[
    ['guy','Bolt from Above','Crossbow Ladder',null,['mp']],
    ['pulseforge-reactor','Jet Assist','Rising Piston','lp',['hp']],
    ['vera-strike','Split Sky','Violet Staircase',null,['mp','hp']],
    ['astrid','Halo Drop','Falling Star',null,['lk']],
    ['synth-dual-saber','Rotor Ascent','Rotor Barrage',null,['mp','hp']],
    ['arcane-katana-mage','Moon Seal','Moonlit Descent','lp',['hp']],
    ['overload','Burning Sky','Flash Ascent',null,['mp']],
    ['lion-blade','Iron Avalanche','Low Anvil','crouch-lk',[]],
];
for(const [fighter,short,name,opener,followups] of extensions){
    const source=comboRecipes.find(route=>route.fighter===fighter&&route.name===short);
    const [launch,leap,jab,finish]=source.steps;
    const steps=[];
    if(opener==='crouch-lk')steps.push(ground(opener,'lk','Down+LK',{down:true}));
    if(opener==='lp')steps.push(ground(opener,'lp','LP'));
    steps.push(launch,leap,jab);
    for(const button of followups)steps.push(air('air-'+button,button,button.toUpperCase()));
    steps.push(finish);
    comboRecipes.push({fighter,name,gap:68,technique:true,steps});
}
