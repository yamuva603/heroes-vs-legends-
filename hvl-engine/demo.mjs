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
    const courier=structuredClone(vela);
    courier.id='sky-courier';
    courier.name='Sky Courier (development)';
    courier.life*=.8;courier.jump*=1.3;courier.gravity*=.8;
    courier.mobility={dashMultiplier:3.3,airAcceleration:1.4,landingDuration:2};
    courier.visualModels={field:{scaleX:.82,scaleY:1.12,animations:{idle:structuredClone(vela.animations['back-walk'])}}};
    courier.visualModel='field';
    project.characters.push(heavy,courier);
    project.stages=[...(project.stages??[]),{
        id:'hangar',name:'Hangar Annex',width:1720,ground:413,spawn:[490,1190],
        palette:['#151429','#574372','#402d59','#261f37'],
        layers:[{color:'#a276bb',width:520,height:7,x:620,y:145,parallax:.33},
            {color:'#6c548a',width:880,height:18,x:530,y:285,parallax:.56}],
        camera:{minZoom:.58,maxZoom:1.18,margin:160,verticalTracking:.25,verticalLimit:72},
    }];
    return project;
}
