// Lion Blade's ground game, authored independently of B's specials.
export function installHunt(lion,poses){
    const art={...poses};
    function cell(pose,sheet,crop,x,y,k){
        art[pose]={pose,image:'assets/lion-blade/'+sheet+'.png',crop,anchor:[220,280],
            offset:[220+crop[0]-x,280+crop[1]-y],scaleX:k,scaleY:k};
    }
    cell('draw','hunt',[0,0,508,495],280,422,.54);
    cell('pitch','hunt',[508,0,510,495],733,416,.54);
    cell('loft','hunt',[1018,0,518,495],1284,423,.54);
    cell('drive','hunt',[0,495,509,529],260,937,.54);
    cell('pounce','hunt',[509,495,505,529],803,932,.49);
    cell('reach','catch',[0,0,485,510],262,411,.54);
    cell('catch','catch',[485,0,578,510],695,413,.54);
    cell('sky-catch','catch',[1063,0,473,510],1256,454,.49);
    cell('brace','catch',[0,510,475,514],238,922,.54);
    cell('barge','catch',[475,510,523,514],717,922,.54);
    cell('crush','catch',[998,510,538,514],1226,922,.54);
    function move(id,props,start,hit,end){
        const frames=[];
        function span(phase,steps){
            let total=0;
            for(const [pose,ticks] of steps){
                if(!art[pose])throw Error('Unknown Lion Blade pose '+pose);
                frames.push({...art[pose],ticks,phase});
                total+=ticks;
            }
            return total;
        }
        lion.moves[id]={groundOnly:true,brakeOnStart:true,cancelRules:[],level:'mid',...props,
            startup:span('startup',start),active:span('contact',hit),recovery:span('recovery',end)};
        lion.animations[id]={frames,loop:false};
        lion.animationRequirements[id]={frames:frames.length,placeholder:false};
    }

    // The projectile's origin is the centre of the weapon. Project the tip
    // and guard separately on the diagonal to avoid a square invisible hit.
    function toss(up){
        const sword={image:'assets/lion-blade/hunt.png',crop:[1040,673,480,171],anchor:[238,85],
            rotation:up?-43:0,scaleX:.255,scaleY:.255,ticks:16};
        const projectile={checkMuzzle:true,life:16,speed:up?8:10,vy:up?-7.5:0,
            offsetX:up?100:146,offsetY:up?-186:-122,duckable:!up,airTargetsOnly:up,
            visual:{loop:false,frames:[sword]},
            pursuit:up?{delay:4,handX:83,handY:-181}:{delay:4,handX:135,handY:-94},
            ...(up?{hitboxes:[{x:-25,y:-4,w:31,h:31},{x:-4,y:-25,w:31,h:31},{x:17,y:-45,w:29,h:29}]}:
                {box:{x:-30,y:-10,w:84,h:20}})};
        move(up?'sky-hunt':'special',{
            name:up?'Sky Hunt':'Claymore Toss',damage:up?128:86,stun:up?28:18,block:9,stop:up?8:5,
            push:up?4:5,fallFinish:up?9:5,cooldown:up?62:45,landingRecovery:up?11:8,projectile
        },up?[['brace',2],['draw',5]]:[['breath',3],['lift',3],['draw',5]],
        [[up?'loft':'pitch',4],[up?'pounce':'reach',12]],
        up?[['sky-catch',9],['downswing',8],['dive',13]]:[['catch',6],['finish',5],['recovery',5]]);
    }
    toss(false);
    toss(true);
    move('shoulder-barge',{name:'Shoulder Barge',damage:102,stun:24,block:8,stop:7,push:8,
        cooldown:48,knockdown:true,box:{x:12,y:-133,w:109,h:88},
        movement:{start:6,duration:13,vx:12,direction:'forward',stopAtEnd:true},
        effect:{kind:'rush',color:'#ffc34c',from:6,until:19}},
        [['shield',3],['brace',5]],[['drive',5],['barge',6]],[['brace',5],['recovery',7],['guard',6]]);
    move('kings-fall',{name:"King's Fall",damage:192,stun:32,block:13,stop:11,push:9,level:'overhead',
        cost:100,cooldown:180,knockdown:true,fallFinish:12,box:{x:24,y:-177,w:178,h:175},
        movement:{start:8,duration:9,vx:8,direction:'forward',stopAtEnd:true},
        swingTrail:{arc:[[26,-210],[140,-190],[168,-8]],color:'#ffd565'}},
        [['brace',4],['lift',5],['wind-up',7],['downswing',2]],
        [['impact',3],['crush',4]],[['crush',7],['recovery',9],['guard',7]]);

    const binding=(action,button,direction,extra={})=>({action,buttons:[button],posture:'ground',
        ...(direction?{direction}:{}),priority:35,buffer:8,exclusive:true,...extra});
    const motion=(action,button,direction,steps)=>binding(action,button,direction,
        {motion:steps,resetOnStart:true,window:24,priority:40});
    lion.commands.push(
        binding('special','special','6'),
        binding('sky-hunt','special','2'),binding('sky-hunt','special','3'),
        binding('shoulder-barge','special','4'),
        motion('special','lp','6',['2','3']),motion('sky-hunt','hp','6',['2','3']),
        motion('shoulder-barge','hp','4',['2','1']),
        binding('kings-fall','signature',null,{buffer:12}),
        motion('kings-fall','hk','6',['4','1','2','3']));
    for(const id of ['lp','lk','crouch-lk'])lion.moves[id].cancelRules.push({to:'shoulder-barge',on:'hit'});
    lion.moves.hp.cancelRules.push({to:'kings-fall',on:'hit'});
    lion.moves.hk.cancelRules.push({to:'sky-hunt',on:'hit'});
    lion.classification='Heavy • Anti-air';
    lion.bio='Hold the ground with Shoulder Barge. Throw the claymore straight ahead or hunt jump-ins with Sky Hunt. Lion Blade leaps after the sword and catches it in flight.';
    Object.assign(lion.mobility,{airAcceleration:1.1,landingDuration:4});
    Object.assign(lion.mobility.abilities['air-boost'],{vx:9,duration:5});
    lion.kitVersion=2;
}
