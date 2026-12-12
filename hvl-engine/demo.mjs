export function makeDemo(base){
    const project=structuredClone(base);
    project.schemaVersion=1;
    const [original,vela]=project.characters;
    const heavy=structuredClone(original);
    heavy.id='pulseforge-heavy';
    heavy.name='Pulseforge Heavy';
    heavy.visualModel='heavy';
    heavy.visualModels={heavy:{scaleX:1.4,scaleY:.82,offset:[0,3]}};
    heavy.speed*=.73;heavy.jump*=.7;
    heavy.mobility={dashMultiplier:2,dashDuration:12,airAcceleration:.22};
    heavy.commands=[];
    for(const [direction,id] of [['6','drive'],['4','backhand'],['3','rising-drive']]){
        heavy.commands.push({buttons:['hp'],direction,posture:'ground',action:id,priority:10});
        heavy.animations[id]=structuredClone(heavy.animations.hp);
        heavy.moves[id]={...heavy.moves.hp,cancel:['special']};
    }
    Object.assign(heavy.moves.drive,{startup:3,active:9,windows:[[3,5],[9,12]],advance:3,stop:2});
    heavy.moves['rising-drive'].launch=12;
    heavy.assist='hp';
    const courier=structuredClone(vela);
    courier.id='sky-courier';
    courier.name='Sky Courier (development)';
    courier.life*=.8;courier.jump*=1.3;courier.gravity*=.8;
    courier.mobility={dashMultiplier:3.3,airAcceleration:1.4,landingDuration:2};
    courier.visualModels={field:{scaleX:.82,scaleY:1.12,animations:{idle:structuredClone(vela.animations['back-walk'])}}};
    courier.visualModel='field';
    courier.commands=[
        {buttons:['jump'],posture:'air',action:'second-jump',priority:30},
        {buttons:['dash'],posture:'air',action:'air-dash',priority:30},
        {buttons:[],trigger:'direction',motion:['4','5','4'],direction:'4',window:10,action:'back-dash',priority:30},
        {buttons:['hp'],direction:'6',charge:{direction:'4',ticks:24},action:'charge-strike',priority:40,exclusive:true},
        {buttons:['hk'],trigger:'release',holdTicks:12,action:'focus',priority:30},
    ];
    courier.mobility.abilities={
        'second-jump':{posture:'air',state:'jump',vy:-10,duration:1,uses:1},
        'air-dash':{posture:'air',state:'dash',vx:13,vy:0,gravity:0,duration:8,uses:1},
        'back-dash':{posture:'ground',state:'dash',direction:'back',vx:9,duration:9,cooldown:20},
    };
    courier.animations['charge-strike']=structuredClone(vela.animations.hp);
    courier.moves['charge-strike']={...vela.moves.hp,advance:4,launch:10};
    courier.states={focus:{duration:14,animation:'crouch',entryEvent:'focus',events:[{tick:6,kind:'focus-pulse'}]}};
    courier.assist='charge-strike';
    project.characters.push(heavy,courier);
    project.teamMode={rosters:[[original.id,heavy.id,courier.id],[vela.id,courier.id,original.id]],
        tagCooldown:150,assistCooldown:280,reserveRecovery:.15,sharedMeter:false,
        tagEntryDuration:10,tagEntryDistance:90,tagInvulnerability:8};
    project.effects={tag:{color:'#86dfff',scale:1.5,life:23,shake:0},
        'focus-pulse':{color:'#a6f6ce',scale:2,life:20,shake:2}};
    project.stages=[...(project.stages??[]),{
        id:'hangar',name:'Hangar Annex',width:1720,ground:413,spawn:[490,1190],
        palette:['#151429','#574372','#402d59','#261f37'],
        layers:[{color:'#a276bb',width:520,height:7,x:620,y:145,parallax:.33},
            {color:'#6c548a',width:880,height:18,x:530,y:285,parallax:.56}],
        camera:{minZoom:.58,maxZoom:1.18,margin:160,verticalTracking:.25,verticalLimit:72},
    }];
    return project;
}
