import {defaultCommands} from './core/commands.mjs';

export const labLessons={
    ground:{steps:['lp','lk','hp'],label:'Ground chain',guide:'U → J → Y · press each after the previous hit'},
    air:{steps:['crouch-hp','jump','air-lp','air-lk'],label:'Launcher and air chain',guide:'Hold S + tap Y → release S, tap W → U → J'},
};

export function makeCombatLab(project){
    const config=structuredClone(project);
    config.rules={comboWindow:72,juggleLimit:6};
    config.commands=defaultCommands.map(command=>({...command,buffer:command.buttons.includes('jump')?18:15}));
    config.combatRefinement=true;
    config.characters=[];
    delete config.teamMode;
    delete config.stages;
    const names=[['lab-bolt','Bolt','#47e0ff','round'],['lab-cinder','Cinder','#ffad58','square']];
    for(const [index,[id,name,color,shape]] of names.entries()){
        const source=structuredClone(project.characters[index]);
        const fighter={id,name,color,trainingRig:shape,scale:1,life:1100,meter:100,push:17,
            speed:index===0?5.6:4.9,acceleration:3.2,friction:3.4,jump:11.5,gravity:.61,
            hurt:{x:-22,y:-100,w:44,h:100},animations:{idle:source.animations.idle},
            moves:{},commands:[],states:{},defense:{airGuard:true},
            mobility:{airAcceleration:2.3,turnAcceleration:6.0,landingDuration:0},
        };
        for(const posture of ['', 'crouch-', 'air-'])for(const [button,startup,active,recovery,damage,range,push] of [
            ['lp',3,3,7,52,60,1.6],['lk',4,3,8,61,75,2.0],
            ['hp',5,4,11,85,73,4.0],['hk',6,4,12,92,84,4.5],
        ]){
            const air=posture==='air-',low=posture==='crouch-',kick=button.endsWith('k');
            const launch=low&&button==='hp';
            const route=launch?['jump']:button==='lp'?['lk','hp','hk','special']:
                button==='lk'?['hp','hk','special']:['special'];
            const top=launch?-110:air?-76:low?-48:kick?-58:-85;
            fighter.moves[posture+button]={
                startup,active,recovery,damage,push:air?1.4:push,stun:launch?31:air?19:16,
                block:8,stop:launch?6:button.startsWith('l')?4:5,
                level:air?'overhead':low&&!launch?'low':'mid',
                box:{x:launch?8:15,y:top,w:range-15,h:launch?75:kick?28:26},
                cancelRules:route.flatMap(to=>[{to,on:'hit'},{to,on:'block'}]).filter(rule=>!launch||rule.on==='hit'),
                ...(launch?{launch:13,followJump:12}:{}),
                ...(air?{airDrift:true}:{}),
            };
        }
        fighter.moves.special={startup:7,active:6,recovery:15,damage:120,push:5,stun:20,block:11,stop:6,
            level:'mid',advance:4,box:{x:12,y:-91,w:88,h:60}};
        fighter.moves.throw={startup:5,active:3,recovery:15,damage:104,push:9,stun:18,block:0,stop:5,
            level:'throw',knockdown:true,box:{x:10,y:-88,w:40,h:65}};
        fighter.mobility.abilities={
            dash:{posture:'ground',direction:'input',state:'dash',vx:12,duration:6,cooldown:11},
        };
        config.characters.push(fighter);
    }
    config.stage={id:'combat-lab',name:'Combat Lab',width:1280,ground:433,spawn:[606,661],
        palette:['#121a27','#233449','#202b3d','#192331'],
        camera:{smoothing:.25,zoomSmoothing:.2,minZoom:.75,maxZoom:1.2,neutralDistance:515,verticalTracking:.34,verticalLimit:86,shake:.35}};
    return config;
}
