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
    {fighter:'guy',name:'Retreat and Vanish',gap:70,meter:40,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('retreating-cut','arcade-heavy','Away+HP',{direction:'away'}),
        ground('smoke-veil','lk','214+LK',{motion:'214',utility:true}),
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
    {fighter:'pulseforge-reactor',name:'Cross into Pulse Beam',gap:65,meter:45,steps:[
        ground('hp','hp','HP'),ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Rush into Pulse Beam',gap:124,meter:45,steps:[
        ground('piston-rush','hp','Toward+HP',{direction:'toward'}),
        ground('pulse-beam','hp','236+HP',{motion:'236',hits:3}),
    ]},
    {fighter:'pulseforge-reactor',name:'Low to Burst',gap:79,steps:[
        ground('crouch-lp','lp','Down+LP',{down:true}),
        ground('crouch-lk','lk','Down+LK',{down:true}),
        ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},

    {fighter:'vera-strike',name:'Jab into Violet Rush',gap:65,meter:50,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),ground('lk','lk','LK'),
    ]},
    {fighter:'vera-strike',name:'Knee Rush Confirm',gap:67,meter:50,steps:[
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

    {fighter:'vera-strike',name:'Violet Rush Sweep',gap:65,meter:50,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),
        ground('violet-rush','hk','236+HK',{motion:'236'}),
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'vera-strike',name:'Jump-in Violet Dive',gap:78,steps:[
        jump,air('air-lk','lk','LK'),air('violet-dive','hk','Down+HK',{down:true}),
    ]},
    {fighter:'astrid',name:'Spearline Confirm',gap:92,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Runic Sweep Launch',gap:58,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),
    ]},
    {fighter:'astrid',name:'Ascension Wing Route',gap:58,meter:40,steps:[
        ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Defensive Halo',gap:48,steps:[
        ground('crouch-hk','hk','Down+HK',{down:true}),
    ]},
    {fighter:'astrid',name:'Celestial Air Control',gap:58,meter:40,steps:[
        ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Spear Throw Pressure',gap:76,steps:[
        ground('lp','lp','LP'),ground('hp','hp','HP'),ground('special','lp','236+LP',{motion:'236'}),
    ]},
    {fighter:'astrid',name:'Skyline Spear Route',gap:72,steps:[
        ground('crouch-lk','lk','Down+LK',{down:true}),ground('crouch-hp','hp','Down+HP',{down:true}),jump,
        air('air-lp','lp','LP'),air('air-hp','hp','HP'),
    ]},
];
