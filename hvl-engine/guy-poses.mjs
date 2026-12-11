export const guyPalette={
    ink:'#1b1724', skin:'#89513f', light:'#bf7958', shine:'#d99c73', shade:'#633649',
    pants:'#34313d', fold:'#524957', dark:'#222333', red:'#ba343b', redLight:'#f35b48',
    strap:'#563138', wood:'#824b30', metal:'#b5dce4', edge:'#eff8e6', guard:'#deab56',
};

export const guyMoves={
    lp:[3,3,7,'sword',68,[-83,24]],lk:[4,4,8,'kick',76,[-57,23]],
    hp:[6,4,11,'sword',99,[-89,19]],hk:[6,4,12,'kick',86,[-74,25]],
    'crouch-lp':[4,3,7,'sword',65,[-52,22]],'crouch-lk':[4,3,8,'kick',77,[-22,14]],
    'crouch-hp':[5,4,10,'upper',59,[-116,76]],'crouch-hk':[7,4,12,'kick',90,[-24,16]],
    'air-lp':[3,4,7,'sword',68,[-84,32]],'air-lk':[4,4,8,'kick',77,[-55,25]],
    'air-hp':[5,4,11,'sword',95,[-79,32]],'air-hk':[6,4,12,'kick',88,[-55,20]],
    special:[8,4,15,'bow',0,[0,0]],throw:[5,3,14,'grab',30,[-80,45]],
};

export const guyCoreClips={
    idle:[6,6,true],walk:[8,4,true],'back-walk':[8,4,true],dash:[6,1,false],
    backdash:[5,2,false],crouch:[3,3,false],jump:[6,6,false],land:[2,2,false],
    block:[3,3,false],'block-low':[3,3,false],hit:[4,4,false],knockdown:[5,4,false],rise:[4,3,false],
};

export function guyGeometry(key,index,count){
    const attack=guyMoves[key],low=key==='crouch'||key==='block-low'||key.startsWith('crouch-'),
        air=key==='jump'||key.startsWith('air-');
    const attackPhase=attack?index:0;
    const kind=attack?.[3];
    const phaseWeight=[.05,1,.42][attackPhase]??0;
    const walk=key==='walk'||key==='back-walk'||key==='dash'||key==='backdash';
    const stride=walk?Math.round(Math.sin(index/count*Math.PI*2)*(key.includes('dash')?22:13)):0;
    const bob=key==='idle'?Math.round(Math.sin(index/count*Math.PI*2)*1.5):0;
    const impact=key==='hit'?-11+2*index:0;
    const forward=key==='dash'?12:key==='backdash'?-9:attackPhase===1?4:0;
    const fallen=key==='knockdown',rise=key==='rise';
    const lean=fallen?-32:rise?-19+index*5:forward+impact;
    const hip=fallen?-8:rise?-15-index*8:key==='land'?-32-index*5:
        key==='crouch'?-38+index*4:low?-29:air?-45:-40;
    const shoulder=hip-(fallen?9:28)+bob;
    const head=[lean+2,shoulder-(fallen?4:16)];
    const tuck=key==='jump'?Math.sin(index/(count-1)*Math.PI):0;
    const kneeFront=[14+stride*.65+tuck*12,air?-20-tuck*10:hip*.46];
    const kneeBack=[-13-stride*.62-tuck*5,air?-16-tuck*7:hip*.51];
    const footFront=[21+stride+tuck*6,air?-5-tuck*10:0];
    const footBack=[-21-stride+tuck*5,air?-2-tuck*8:0];
    const [ceiling,extent]=attack?.[5]??[0,0];
    const reach=attack?.[4]??0;
    const handBase=[lean+14+tuck*7,shoulder+19-tuck*13],rearHand=[lean-14,shoulder+14+tuck*10];
    let hand=handBase,bladeTip=null,bow=null,kickPoint=null;
    if(kind==='sword'||kind==='upper'){
        if(attackPhase===0){hand=[lean-11,shoulder+5];bladeTip=[lean-43,shoulder-23];}
        if(attackPhase===1&&kind==='upper'){hand=[30,shoulder-11];bladeTip=[reach-3,ceiling-3];}
        if(attackPhase===1&&kind==='sword'){hand=[Math.round(reach*.43),ceiling+9];bladeTip=[reach-2,ceiling+extent*.42];}
        if(attackPhase===2){hand=[lean+21,shoulder+24];bladeTip=[lean+39,shoulder+42];}
    }else if(kind==='kick'&&attackPhase>0){
        kickPoint=[Math.round(footFront[0]+(reach-4-footFront[0])*phaseWeight),ceiling+extent/2];
    }else if(kind==='bow'){
        hand=[lean+14+attackPhase*5,shoulder+14+(attackPhase===2?9:0)];
        bow=[hand[0]+6,hand[1]-3];
    }else if(kind==='grab'&&attackPhase===1)hand=[reach-2,shoulder+12];
    if(key==='block'||key==='block-low'){hand=[lean+22-index*2,shoulder-3+index*5];}
    return {head,lean,hip,shoulder,kneeFront,kneeBack,footFront,footBack,hand,rearHand,bladeTip,bow,kickPoint,fallen,attackPhase};
}
